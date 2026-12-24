import { expect, test } from '@playwright/test'
import { loginViaUi, registerAndVerifyUserViaMailpit, scopedEmail } from '../helpers'

test('Regular member keeps their session on a profile outage and can join during session restore', async ({ page, request }) => {
  test.setTimeout(120_000) // Registration, Mailpit, login, outage recovery and delayed session restore.
  await page.addInitScript(() => localStorage.setItem('rooted_together_language', 'en'))
  const email = scopedEmail('member')
  const password = 'MemberCheck#2026'
  await registerAndVerifyUserViaMailpit(page, request, 'Member Test', email, password)
  await loginViaUi(page, email, password)
  await expect(page).toHaveURL('/')
  await page.goto('/profile')
  await expect(page.locator('#prof-email')).toHaveValue(email)
  const profile = '**/api/auth/profile'
  await page.route(profile, route => route.fulfill({ status: 503, json: { success: false } }), { times: 1 })
  await page.getByRole('button', { name: 'Refresh', exact: true }).click()
  await expect(page.getByText(/some profile information could not be refreshed/i)).toBeVisible()
  await expect(page.locator('#prof-email')).toHaveValue(email)

  await page.goto('/philanthropist')
  await expect(page).toHaveURL(/\/philanthropist\/register$/)
  await expect(page.locator('#philanthropist-bio')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Honorary Certificate' })).toHaveCount(0)

  let release!: () => void
  const pending = new Promise<void>(resolve => { release = resolve })
  await page.route(profile, async route => {
    await pending
    await route.continue()
  }, { times: 1 })
  try {
    await page.goto('/programmes', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: /Join In/i }).first().click()
    await expect(page).toHaveURL(/\/programmes$/)
  } finally {
    release()
  }
  await expect(page.locator('form input[type=tel]')).toBeVisible()
  await expect(page.locator('form input[type=email]').last()).toHaveValue(email)
})

test('Campaign outage offers recovery and transparency summaries download in both languages', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('rooted_together_language', 'en'))
  const campaigns = '**/api/donations/campaigns*'
  await page.route(campaigns, route => route.fulfill({ status: 503, json: { success: false } }))
  await page.goto('/campaigns')
  const error = page.getByRole('alert').filter({ hasText: 'Unable to load campaigns.' })
  await expect(error).toBeVisible()
  await expect(page.getByText('No matching campaigns found')).toHaveCount(0)
  await page.unroute(campaigns)
  await error.getByRole('button', { name: 'Try Again' }).click()
  await expect(page.locator('main article').first()).toBeVisible()

  await page.goto('/transparency')
  for (const lang of ['en', 'vi']) {
    if (lang === 'vi') await page.getByRole('button', { name: 'VI', exact: true }).first().click()
    for (const year of [2023, 2024, 2025]) {
      const name = `transparency-${year}-${lang}.pdf`
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.locator(`a[download][href$="${name}"]`).click(),
      ])
      expect(download.suggestedFilename()).toBe(name)
      expect(await download.failure()).toBeNull()
    }
  }
})
