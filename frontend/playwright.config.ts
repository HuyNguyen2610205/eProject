import { defineConfig, devices } from '@playwright/test'

if (!process.env.E2E_TEST_RUN_ID) {
  process.env.E2E_TEST_RUN_ID = `e2e_${Date.now()}_${Math.floor(Math.random() * 10000)}`
}

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:5173'
const mode = process.env.GIVEAID_BROWSER_MODE || 'headless'
const slowMo = mode === 'headless' ? 0 : Number(process.env.GIVEAID_SLOW_MO ?? 300)
const windowFlag = mode === 'maximized' ? '--start-maximized'
  : mode === 'fullscreen' ? '--start-fullscreen' : undefined
// Native sizing requires no emulated device scale or mobile settings.
const desktop = devices['Desktop Chrome']

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  testMatch: process.env.E2E_SUITE === 'smoke'
    ? /(?:auth-security|donation-programmes-admin|philanthropist|admin-campaign-publication|guest-regression|seeded-roles)\.spec\.ts/
    : undefined,
  globalTeardown: './e2e/global-teardown.ts',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: 60_000,
  expect: {
    timeout: 15_000,
  },
  reporter: [
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
    ['list'],
    ['junit', { outputFile: 'test-results/e2e-junit.xml' }],
    ['./e2e/quality-reporter.ts'],
  ],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 25_000,
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...(windowFlag ? { browserName: 'chromium' as const, viewport: null } : desktop),
        headless: mode === 'headless',
        launchOptions: { slowMo, args: windowFlag ? [windowFlag] : [] },
      },
    },
  ],
})
