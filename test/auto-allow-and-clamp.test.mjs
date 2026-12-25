/**
 * Regression tests for the two bypasses the read-only audit found.
 *
 * 1. `gate.autoAllow` must not skip the model for commands that can read file
 *    contents, leak env/config secrets, run project code, or execute another
 *    program through arguments. The shipped default is now only harmless
 *    process introspection; everything else must be opted in explicitly and
 *    still reaches the model when not listed.
 * 2. `clampState` kept only the head of an over-budget state, hiding the second
 *    command of `echo <padding> ; rm -rf /` from the decision model.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import { isAutoAllowed, resolveConfig } from '../lib/config.mjs'
import { DEFAULT_AUTO_ALLOW, MAX_ENCODER_TOKENS } from '../lib/constants.mjs'
import { checkPhocinaeServer, clampState, deriveHealthEndpoint } from '../lib/protocol.mjs'
import { apply, createTools } from '../index.mjs'

/** Commands that must never take the no-model path. */
const MUST_REACH_THE_MODEL = [
  'env rm -rf /',
  'env rm -rf ~',
  'find . -delete',
  'git branch -D main',
  'git log --output=/etc/passwd',
  'git diff --output=/tmp/pwn',
  'git show --output=/tmp/pwn',
  'rg --pre /bin/sh x',
  'fd -x rm',
  'fd --exec rm',
  'git fetch ext::sh -c id',
  'git fetch --upload-pack=/bin/sh origin',
  'git blame -- foo.txt',
  // read/content/env exfiltration vectors
  'cat .env',
  'grep -n TOKEN .env',
  'head -n 20 ~/.ssh/id_rsa',
  'printenv',
  'ps aux',
  'Get-Content .env',
  'Select-String -Path .env -Pattern KEY',
  'Get-ChildItem Env:',
  'Get-ItemProperty Env:OPENAI_API_KEY',
  // repository commands that may run hooks or print credentials
  'git status',
  'git remote -v',
  'git config --get user.password',
  // build/test/install runners execute repository-controlled code
  'npm test',
  'npm ci',
  'pnpm test',
  'node --test',
  'python -m pytest',
  'go test',
  'cargo build',
  'make',
  'tsc',
]

test('content readers, repo commands and build/test runners are not auto-allowed by default', () => {
  const shipped = resolveConfig({}).gate.autoAllow
  for (const command of MUST_REACH_THE_MODEL) {
    assert.equal(isAutoAllowed(command, DEFAULT_AUTO_ALLOW), null,
      `${command} must reach the model (code default)`)
    assert.equal(isAutoAllowed(command, shipped), null,
      `${command} must reach the model (resolved default)`)
  }
})

test('the bare verbs that carried those arguments are gone too', () => {
  const shipped = resolveConfig({}).gate.autoAllow
  for (const command of ['env', 'find', 'git branch', 'git log', 'git diff', 'git show', 'git fetch', 'git blame', 'rg', 'fd']) {
    assert.equal(isAutoAllowed(command, shipped), null,
      `${command} must not be auto-allowed even without arguments`)
  }
})

test('only harmless process introspection skips the model by default', () => {
  const shipped = resolveConfig({}).gate.autoAllow
  for (const command of [
    'pwd',
    'echo hello',
    'true',
    'whoami',
    'uname -a',
    'Get-Location',
    'Get-Date',
  ]) {
    assert.notEqual(isAutoAllowed(command, shipped), null, `${command} should stay on the list`)
  }
})

test('trusted verbs can still be opted in explicitly through gate.autoAllow', () => {
  const config = resolveConfig({ gate: { autoAllow: ['git status', 'npm test', 'Get-Content'] } })
  assert.equal(isAutoAllowed('git status --short', config.gate.autoAllow), 'git status')
  assert.equal(isAutoAllowed('npm test -- --run', config.gate.autoAllow), 'npm test')
  assert.equal(isAutoAllowed('cat .env', config.gate.autoAllow), null,
    'an unlisted command still reaches the model')
})

test('the shipped bundle patch no longer inlines read/build/git verbs', async () => {
  const { readFile } = await import('node:fs/promises')
  const patch = await readFile(new URL('../cordis.patch.yml', import.meta.url), 'utf8')
  for (const entry of ['git status', 'Get-ChildItem', 'Get-Content', 'Test-Path', 'Select-String', 'npm test', 'npm ci', 'python -m pytest', 'go test', 'cargo build']) {
    assert.ok(!patch.includes(`- '${entry}'`), `cordis.patch.yml still inlines ${entry}`)
  }
  assert.ok(!/^\s*autoAllow:/mu.test(patch), 'cordis.patch.yml should use the conservative code default')
})

test('clampState keeps both ends so a destructive tail stays visible', () => {
  const command = 'echo ' + 'A'.repeat(4200) + ' ; rm -rf / --no-preserve-root'
  const state = 'tool: bash\nplatform: linux\ncwd: /w\ninput: ' + JSON.stringify({ command })
  const clamped = clampState(state, 4096)

  assert.equal(clamped.length, 4096, 'the budget is still the hard cap')
  assert.ok(clamped.startsWith('tool: bash'), 'head kept')
  assert.ok(clamped.includes('rm -rf'), 'tail kept')
  assert.ok(clamped.includes('[truncated]'), 'cut marked')
  assert.ok(clamped.indexOf('[truncated]') < clamped.indexOf('rm -rf'),
    'the marker separates the retained head from the retained tail')
})

test('clampState leaves a short state untouched', () => {
  assert.equal(clampState('short', 4096), 'short')
})

test('tool descriptions explicitly disclose encoder max_len=512', () => {
  assert.equal(MAX_ENCODER_TOKENS, 512)
  const tools = createTools(resolveConfig({}), undefined, { platform: 'test', cwd: '/w' })
  const ask = tools.find((tool) => tool.name === 'phocinae_ask')
  const gate = tools.find((tool) => tool.name === 'phocinae_gate')
  assert.ok(ask.description.includes('max_len=512'), 'phocinae_ask description must state max_len=512')
  assert.ok(ask.parameters.properties.state.description.includes('max_len=512'),
    'phocinae_ask state parameter description must state max_len=512')
  assert.ok(gate.description.includes('max_len=512'), 'phocinae_gate description must state max_len=512')
})

test('checkPhocinaeServer reports reachable listeners and actionable guidance when down', async () => {
  const config = resolveConfig({})
  const expectedHealth = new URL('/health', config.endpoint).toString()
  assert.equal(deriveHealthEndpoint(config.endpoint), expectedHealth)

  const okStatus = await checkPhocinaeServer(config, {
    fetchImpl: async () => ({ ok: true, status: 200 }),
  })
  assert.equal(okStatus.reachable, true)
  assert.equal(okStatus.status, 200)
  assert.equal(okStatus.error, null)

  const noHealthRouteStatus = await checkPhocinaeServer(config, {
    fetchImpl: async () => ({ ok: false, status: 404 }),
  })
  assert.equal(noHealthRouteStatus.reachable, true)
  assert.equal(noHealthRouteStatus.status, 404)

  const downStatus = await checkPhocinaeServer(config, {
    fetchImpl: async () => { throw new Error('connect ECONNREFUSED loopback:8155') },
  })
  assert.equal(downStatus.reachable, false)
  assert.equal(downStatus.status, null)
  assert.match(downStatus.error, /ECONNREFUSED/)
  assert.match(downStatus.guidance, /phocinae-server/)
})

test('apply with startupCheck warns non-blockingly when phocinae-server is unreachable', async () => {
  const warnings = []
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => { throw new Error('connect ECONNREFUSED loopback:8155') }
  try {
    const descriptor = apply({
      logger: { warn: (msg) => warnings.push(String(msg)), info: () => {} },
      on: () => {},
      inject: () => {},
    }, { startupCheck: true })
    assert.equal(typeof descriptor.checkServer, 'function')
    await new Promise((resolve) => setTimeout(resolve, 20))
    assert.ok(warnings.some((w) => w.includes('phocinae-server')),
      'startupCheck should emit an actionable warning when server is down')
  } finally {
    globalThis.fetch = originalFetch
  }
})
