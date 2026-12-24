import { spawnSync } from 'node:child_process'
const mode = process.argv[2]
if (!['smoke', 'full'].includes(mode)) throw new Error('Expected smoke or full')
const extra = process.argv.slice(3)
if (process.env.PILOT_DIR && process.env.PILOT_PATTERN) {
  extra.push('--grep', process.env.PILOT_PATTERN, '--workers=1', '--retries=0', '--global-timeout=1200000')
}
const result = spawnSync(process.execPath, ['node_modules/@playwright/test/cli.js', 'test', ...extra], {
  stdio: 'inherit',
  env: { ...process.env, E2E_SEED: 'true', E2E_REQUIRE_ADMIN: 'true', E2E_STRICT: extra.includes('--list') ? 'false' : 'true', E2E_SUITE: mode },
})
if (result.error) throw result.error
process.exit(result.status ?? 1)
