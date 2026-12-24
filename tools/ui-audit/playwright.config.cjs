const path = require('node:path')
const env = process.env
if (!/^audit-\d{17}$/.test(env.UI_AUDIT) || !/^e2e_[a-f0-9]{12}$/.test(env.E2E_TEST_RUN_ID)
  || env.E2E_BASE_URL !== 'http://localhost:15173' || env.E2E_MAILPIT_URL !== 'http://localhost:18025'
  || env.E2E_REQUIRE_ADMIN !== 'true' || env.E2E_SEED !== 'true') throw Error('Disposable environment required')
module.exports = {
  testDir: __dirname, testMatch: /pilot\.spec\.cjs$/, workers: 1, retries: 0,
  reporter: 'list', timeout: 45000, globalTimeout: 900000,
  outputDir: path.resolve(__dirname, '../../test-results/ui-audit', env.UI_AUDIT, 'temp'),
  globalSetup: path.resolve(__dirname, '../../frontend/e2e/global-setup.ts'),
  use: { baseURL: env.E2E_BASE_URL, headless: true, reducedMotion: 'reduce', serviceWorkers: 'block',
    navigationTimeout: 20000, actionTimeout: 12000, trace: 'off', video: 'off', screenshot: 'off' }
}
