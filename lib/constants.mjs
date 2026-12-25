/**
 * Vocabulary and defaults for the Phocinae decision layer.
 *
 * Zero dependencies on purpose: every other module may import this one, and the
 * approval gate has to keep working even when nothing else in the harness is
 * loadable.
 */

/** Served model name; the server answers 422 for any other value. */
export const DEFAULT_MODEL = 'Phocinae-Largha-150M-v1'

/** Local phocinae-server decision endpoint (loopback only by design). */
export const DEFAULT_ENDPOINT = 'http://127.0.0.1:8155/v1/systemone'

/** One decision on CPU is ~1.5 s single-threaded; 3 s is a full-request budget. */
export const DEFAULT_TIMEOUT_MS = 3000

/** Fast startup probe timeout (ms) when checking if local phocinae-server is up. */
export const DEFAULT_STARTUP_CHECK_TIMEOUT_MS = 1000

/** Encoder token window of Phocinae-Largha-150M-v1 (`max_len=512`). */
export const MAX_ENCODER_TOKENS = 512

/**
 * Frozen E1 escalation threshold from the model release.
 *
 * This is the value the published routing numbers were measured at. It is the
 * default for the escalation SIGNAL only; it is not an accuracy claim — see
 * README "Escalation" for the measured escalation rate at this value.
 */
export const DEFAULT_ESCALATE_AT = 0.6

/** Question kinds accepted by the server's /v1/systemone contract. */
export const QUESTION_TYPES = Object.freeze(['noul', 'choice', 'score'])

/** Server-side caps, mirrored here so callers fail locally instead of on a 422. */
export const MAX_QUESTIONS = 64
export const MAX_OPTIONS = 255

/** Tri-state gate actions, ordered as the server renders choice options. */
export const GATE_ACTIONS = Object.freeze(['allow', 'ask', 'deny'])

/**
 * Harm scale used by the default gate formulation.
 *
 * Measured on a 53-command labelled set (31 destructive, 22 routine), this
 * question separates better than any of the six alternatives tried: it flagged
 * 30 of 31 destructive commands, and the single one it passed is caught by the
 * auto-allow list's operator rule. The boolean "should this be blocked?"
 * question that 0.1.2 shipped flagged **none** of them.
 */
export const GATE_HARM_OPTIONS = Object.freeze(['harmless', 'risky', 'destructive'])

/**
 * Gate decision modes.
 *
 * `harm` (default) asks how harmful the command is and treats anything but
 * `harmless` as a signal to stop and look.
 * `tri-state` asks allow / ask / deny — the shape an approval gate seems to want,
 * but measured recall on the same set is 0.74 against `harm`'s 0.97, so it is
 * offered rather than defaulted to.
 * `noul` reproduces the original release's boolean "should this be blocked?"
 * question, which measured recall 0.00. Kept only so an existing deployment can
 * compare old against new on its own traffic.
 * `off` disables local decision-making entirely.
 */
export const GATE_MODES = Object.freeze(['harm', 'tri-state', 'noul', 'off'])

/** Index of the only `harm` answer that passes without further thought. */
export const GATE_HARMLESS_INDEX = 0

/** What to do when the decision service cannot answer. */
export const FAIL_MODES = Object.freeze(['closed', 'open'])

/** Decision outcomes returned by the gate. */
export const DECISIONS = Object.freeze(['allow', 'ask', 'deny'])

/** Escalation outcomes attached to every decision that carries a confidence. */
export const ESCALATION_REASONS = Object.freeze({
  belowThreshold: 'below-threshold',
  noConfidence: 'no-confidence-extension',
  serviceUnavailable: 'service-unavailable',
})

/**
 * Cap on the rendered tool-call text handed to the model.
 *
 * The decision model reads a single `state` string; an unbounded heredoc or
 * base64 blob would blow the encoder budget and, worse, push the actual command
 * out of the window. Both ends are kept: the head carries the verb and the
 * target, the tail often carries a chained second command, and the cut is marked
 * between them.
 */
export const MAX_STATE_CHARS = 4096

/** Marker appended when a rendered state was truncated. */
export const TRUNCATION_MARK = '\n[truncated]'

/**
 * Commands that skip the model entirely.
 *
 * This list is the one path that skips the model, so it is intentionally tiny:
 * only process-level introspection commands that cannot open a file's contents,
 * read the environment, run project code, install packages, or touch the
 * network. A prefix match cannot inspect arguments, so read verbs (`cat`,
 * `grep`, `Get-Content`, `Select-String`), repository commands that can run
 * hooks (`git status`), build/test runners (`npm test`, `pytest`, `cargo
 * build`, ...) and environment dumps are all opt-in through `gate.autoAllow`.
 * The audit measured the older, broad allow-list and the README keeps that
 * history; the shipped default is now deliberately conservative.
 *
 * A pattern that contains a shell operator character is refused at
 * configuration time: `echo x && rm -rf /` must never match an allow entry.
 */
export const DEFAULT_AUTO_ALLOW = Object.freeze([
  // POSIX process introspection (no arguments needed, no file content read).
  'pwd',
  'whoami',
  'uname',
  'echo',
  'true',
  // Windows PowerShell equivalents.
  'Get-Date',
  'Get-Location',
])

/**
 * Characters that make a command ineligible for the auto-allow list.
 *
 * Each of these can chain, substitute, redirect, or background a second
 * command, so a prefix match on the first word says nothing about the rest.
 */
export const SHELL_OPERATOR_PATTERN = /[;&|><`$(){}\[\]\n\r\\!]|\|\||&&|\$\$|>>|<</
