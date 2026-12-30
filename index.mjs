/**
 * dsh-phocinae — a local, non-generative decision layer for DeepSeek Harness.
 *
 * Two contributions:
 *  1. `phocinae_ask` / `phocinae_gate` tools on `ctx.tools`, backed by a local
 *     Phocinae-Largha-150M-v1 server. Every answer carries a calibrated
 *     confidence and an advisory `escalate` flag.
 *  2. An approval gate on the `tools/pre-execute` waterfall that turns the same
 *     judgement into an allow / ask / deny verdict before a tool call runs. It
 *     fails closed: an unreachable or misbehaving service routes the call to a
 *     human instead of letting it through.
 *
 * Mounting contract (see ARCHITECTURE.md for why each piece is shaped this way):
 *  - `ctx.on('tools/pre-execute', ...)` is subscribed in the plugin body, so the
 *    gate is armed the moment the entry activates.
 *  - Tool registration waits for the `tools` service through `ctx.inject`, so the
 *    entry never touches a service it has not declared.
 *  - The plugin body throws only for configuration that cannot be honoured. A
 *    decision-service outage is never a load failure; it is a verdict.
 */
import {
  DEFAULT_ENDPOINT,
  DEFAULT_ESCALATE_AT,
  DEFAULT_MODEL,
  DEFAULT_TIMEOUT_MS,
  GATE_ACTIONS,
  MAX_ENCODER_TOKENS,
} from './lib/constants.mjs'
import { resolveConfig, toolMatches } from './lib/config.mjs'
import { ERROR_CODES, PhocinaeError } from './lib/errors.mjs'
import {
  GATE_REASONS,
  createPreExecuteGate,
  describeExecution,
  resolveDecision,
  toPreToolDecision,
} from './lib/guard.mjs'
import {
  QUESTION_INSTRUCTIONS,
  checkPhocinaeServer,
  clampState,
  coerceAnswer,
  decide,
  deriveHealthEndpoint,
  postSystemOne,
  readAnswer,
  readConfidence,
  readOptionScores,
  renderToolCall,
  validateQuestions,
} from './lib/protocol.mjs'
import { createTools } from './tools.mjs'
import { SKILL_NAME, createSkill } from './lib/skill.mjs'

export const PLUGIN_ID = 'phocinae'
export const BUNDLE_NAME = 'dsh-phocinae'
export const TOOL_NAMES = Object.freeze(['phocinae_ask', 'phocinae_gate'])

/** The shipped defaults, re-exported so callers can diff against their own. */
export const DEFAULTS = Object.freeze({
  endpoint: DEFAULT_ENDPOINT,
  model: DEFAULT_MODEL,
  timeoutMs: DEFAULT_TIMEOUT_MS,
  escalateAt: DEFAULT_ESCALATE_AT,
})

export {
  GATE_ACTIONS,
  GATE_REASONS,
  MAX_ENCODER_TOKENS,
  ERROR_CODES,
  PhocinaeError,
  QUESTION_INSTRUCTIONS,
  SKILL_NAME,
  createSkill,
  resolveConfig,
  toolMatches,
  // protocol helpers, exported for embedding and for tests
  checkPhocinaeServer,
  clampState,
  coerceAnswer,
  decide,
  deriveHealthEndpoint,
  postSystemOne,
  readAnswer,
  readConfidence,
  readOptionScores,
  renderToolCall,
  validateQuestions,
  // gate helpers
  createPreExecuteGate,
  describeExecution,
  resolveDecision,
  toPreToolDecision,
  createTools,
}

/**
 * Apply the plugin to a context.
 *
 * @param ctx - the plugin context. `ctx.on` is required; `ctx.tools` (reached
 *   through `ctx.inject`) registers the decision tools when the harness composes
 *   a tool registry.
 * @param rawConfig - deployment configuration (already merged by the loader)
 * @returns the plugin descriptor, for diagnostics and tests
 */
function readFiber(target) {
  try {
    return target?.fiber
  } catch {
    return undefined
  }
}

export function apply(ctx, rawConfig = {}) {
  const fiber = readFiber(ctx)
  if (fiber?.isDisposed || fiber?.signal?.aborted) return
  const config = resolveConfig(rawConfig ?? {})
  const logger = ctx?.logger
  const environment = {
    platform: process.platform,
    cwd: process.cwd(),
  }

  const tools = createTools(config, logger, environment)
  const registerTools = (targetCtx) => {
    const mount = () => {
      const disposers = tools.map((definition) => targetCtx.tools.register(definition))
      return () => {
        for (let i = disposers.length - 1; i >= 0; i--) {
          if (typeof disposers[i] === 'function') disposers[i]()
        }
      }
    }
    if (typeof targetCtx.effect === 'function') {
      targetCtx.effect(mount, 'dsh-phocinae: tools')
    } else {
      mount()
    }
  }

  if (typeof ctx?.inject === 'function') {
    ctx.inject(['tools'], (toolCtx) => {
      const tf = readFiber(toolCtx)
      if (tf?.isDisposed || tf?.signal?.aborted) return
      registerTools(toolCtx)
    })
    // The skill rides the same waiting pattern: a host without a skill registry
    // is not an error, the tools and the gate are unaffected.
    ctx.inject(['skills'], (skillCtx) => {
      const sf = readFiber(skillCtx)
      if (sf?.isDisposed || sf?.signal?.aborted) return
      if (typeof skillCtx.effect === 'function') {
        skillCtx.effect(() => skillCtx.skills.register(createSkill()), 'dsh-phocinae: skill')
      } else {
        skillCtx.skills.register(createSkill())
      }
    })
  } else if (ctx?.tools && typeof ctx.tools.register === 'function') {
    // Already scoped to the service registries (tests, or a host that hands them
    // in directly). No probe of undeclared names, so this cannot throw.
    registerTools(ctx)
    if (ctx.skills && typeof ctx.skills.register === 'function') {
      if (typeof ctx.effect === 'function') {
        ctx.effect(() => ctx.skills.register(createSkill()), 'dsh-phocinae: skill')
      } else {
        ctx.skills.register(createSkill())
      }
    }
  } else if (logger) {
    logger.warn?.(
      'phocinae: no tool registry on this context — the approval gate is active, ' +
      'but phocinae_ask / phocinae_gate are not registered',
    )
  }

  if (typeof ctx?.on === 'function') {
    const preExecuteGate = createPreExecuteGate(config, logger, environment.platform, environment.cwd)
    ctx.on('tools/pre-execute', (exec, next) => (
      fiber?.isDisposed || fiber?.signal?.aborted ? next() : preExecuteGate(exec, next)
    ))
  } else if (logger) {
    logger.warn?.('phocinae: context has no event bus — the approval gate is inactive')
  }

  const checkServer = (options) => checkPhocinaeServer(config, {
    ...(fiber?.signal ? { signal: fiber.signal } : {}),
    ...(options ?? {}),
  })
  if (config.startupCheck && !fiber?.isDisposed && !fiber?.signal?.aborted) {
    // Non-blocking startup reachability check: never fails plugin load, but
    // warns immediately if local phocinae-server is not listening.
    const checkTask = checkServer().then((status) => {
      if (fiber?.isDisposed || fiber?.signal?.aborted) return
      if (!status.reachable && logger) {
        logger.warn?.(
          `phocinae: local phocinae-server not detected at ${status.endpoint} ` +
          `(${status.error ?? 'unreachable'}). ${status.guidance}`,
        )
      }
    })
    if (typeof fiber?.task === 'function') {
      fiber.task(checkTask)
    } else {
      void checkTask
    }
  }

  return Object.freeze({
    id: PLUGIN_ID,
    bundle: BUNDLE_NAME,
    tools: TOOL_NAMES,
    skill: SKILL_NAME,
    gateEnabled: config.gate.enabled && config.gate.mode !== 'off',
    config,
    checkServer,
  })
}

export default apply
