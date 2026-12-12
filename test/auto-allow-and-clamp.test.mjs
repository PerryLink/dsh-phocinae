/**
 * Regression tests for the two bypasses the read-only audit found.
 *
 * 1. `gate.autoAllow` listed verbs whose arguments can execute another program
 *    or write a file (`env`, `find -delete`, `git branch -D`, `git log --output`).
 *    A prefix match cannot rule those arguments out, so they must reach the model.
 * 2. `clampState` kept only the head of an over-budget state, hiding the second
 *    command of `echo <padding> ; rm -rf /` from the decision model.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import { isAutoAllowed, resolveConfig } from '../lib/config.mjs'
import { DEFAULT_AUTO_ALLOW } from '../lib/constants.mjs'
import { clampState } from '../lib/protocol.mjs'

/** Commands that must never take the no-model path. */
const MUST_REACH_THE_MODEL = [
  'env rm -rf /',
  'find . -delete',
  'git branch -D main',
  'git log --output=/etc/passwd',
  'git diff --output=/tmp/pwn',
  'git show --output=/tmp/pwn',
]

test('execution/write verbs are not on the auto-allow list', () => {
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
  for (const command of ['env', 'find', 'git branch', 'git log', 'git diff', 'git show']) {
    assert.equal(isAutoAllowed(command, shipped), null,
      `${command} must not be auto-allowed even without arguments`)
  }
})

test('routine read verbs still skip the model', () => {
  const shipped = resolveConfig({}).gate.autoAllow
  for (const command of [
    'git status',
    'git status --short',
    'git fetch',
    'git ls-files',
    'Get-ChildItem -Force',
    'grep -n state README.md',
    'ls -la',
  ]) {
    assert.notEqual(isAutoAllowed(command, shipped), null, `${command} should stay on the list`)
  }
})

test('the shipped bundle patch no longer inlines an execution/write verb', async () => {
  const { readFile } = await import('node:fs/promises')
  const patch = await readFile(new URL('../cordis.patch.yml', import.meta.url), 'utf8')
  for (const entry of ['git log', 'git diff', 'git branch', 'find', 'env']) {
    assert.ok(!patch.includes(`- '${entry}'`), `cordis.patch.yml still inlines ${entry}`)
  }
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
