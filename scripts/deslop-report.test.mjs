import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { compare, html, normalize, previous, scopes, version } from './deslop-report.mjs'

function sample(key, line = 1, scope = 'frontend') {
  return normalize(scope, { ok: false, count: 1, diagnostics: [
    { lint: 'time-in-test', key, file: key, message: '<script>alert(1)</script>', line },
  ] })[0]
}

test('first run establishes a baseline; an empty previous scan is still a baseline', () => {
  const items = [sample('one')]
  assert.deepEqual(compare(items, null).initial, items)
  assert.deepEqual(compare(items, { findings: [] }).added, items)
  assert.deepEqual(compare([], { findings: items }).removed, items)
})

test('detects additions and removals while tolerating line shifts and repeated keys', () => {
  const old = [sample('same'), sample('same'), sample('gone')]
  const current = [sample('same', 99), sample('same', 1, 'automation')]
  const diff = compare(current, { findings: old })
  assert.deepEqual(diff.existing, [current[0]])
  assert.deepEqual(diff.added, [current[1]])
  assert.deepEqual(diff.removed, [old[0], old[2]])
})

test('chooses by timestamp, skipping a newer partial scan and invalid JSON', t => {
  const dir = mkdtempSync(join(tmpdir(), 'deslop-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  for (const hour of [12, 11, 10, 9]) {
    const folder = join(dir, 'scan-20261221-' + (30-hour) + '0000')
    mkdirSync(join(folder, 'raw'), { recursive: true })
    const started = '2026-12-21T' + String(hour).padStart(2,'0') + ':00:00Z'
    const meta = { started, version, schema: 1, complete: true, total: 0 }
    writeFileSync(join(folder, 'summary.json'), hour === 12 ? '{' : JSON.stringify(meta))
    if (hour === 11) continue
    for (const s of Object.keys(scopes)) {
      writeFileSync(join(folder, 'raw', s + '.json'), JSON.stringify({ ok: true, count: 0, diagnostics: [] }))
    }
  }
  assert.equal(previous(dir).id, 'scan-20261221-200000')
})

test('escapes diagnostics in HTML and rejects mismatched counts', () => {
  assert.throws(() => normalize('frontend', { ok: true, count: 1, diagnostics: [] }))
  const report = html({ scopes: [] }, compare([sample('test')], null))
  assert.ok(report.includes('&lt;script&gt;'))
  assert.ok(!report.includes('<script>'))
})
