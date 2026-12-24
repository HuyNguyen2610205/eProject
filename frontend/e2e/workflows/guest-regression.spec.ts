import { expect, test } from '@playwright/test'
import { registerAndVerifyUserViaMailpit, scopedEmail } from '../helpers'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('rooted_together_language')) {
      localStorage.setItem('rooted_together_language', 'en')
    }
  })
})

test('Guest resumes the selected programme and only a remembered session gets an expiry', async ({ page, request }) => {
  const email = scopedEmail('join-guest')
  const password = 'GuestTrial#2951'
  await registerAndVerifyUserViaMailpit(page, request, 'Guest Volunteer', email, password)
  await page.goto('/programmes')
  await page.getByRole('button', { name: 'Join In', exact: true }).first().click()
  await expect(page).toHaveURL(/\/login$/)
  await page.locator('#email').fill(email)
  await page.locator('#password').fill(password)
  await page.locator('form input[type=checkbox]').check()
  await page.locator('form button[type=submit]').click()
  await expect(page).toHaveURL(/\/programmes\?join=\d+/)
  await expect(page.locator('form input[type=email]').last()).toHaveValue(email)
  const reload = await page.reload()
  const serverTime = Date.parse(reload!.headers().date)
  await expect(page.locator('form input[type=tel]')).toBeVisible()
  const refreshExpiry = async () => (await page.context().cookies()).find(c => c.name === 'giveaid_refresh_token')?.expires
  expect(await refreshExpiry()).toBeGreaterThan(serverTime / 1000)
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/programmes$/)
  await page.context().clearCookies()
  await page.goto('/login')
  await page.locator('#email').fill(email)
  await page.locator('#password').fill(password)
  await page.locator('form input[type=checkbox]').uncheck()
  await page.locator('form button[type=submit]').click()
  await expect(page).toHaveURL('/')
  await page.goto('/profile')
  await expect(page.locator('#prof-email')).toHaveValue(email)
  await page.reload()
  await expect(page.locator('#prof-email')).toHaveValue(email)
  expect(await refreshExpiry()).toBe(-1)
})

test('Guest tracking never replays a prior lookup when the language changes', async ({ page }) => {
  const lookups: string[] = []
  await page.route('**/api/donations/track/**', async route => {
    const path = new URL(route.request().url()).pathname
    lookups.push(path)
    if (!path.endsWith('/GD-EXAMPLE')) {
      await route.fulfill({ status: 404, json: { success: false } })
      return
    }
    await route.fulfill({ json: { success: true, data: {
      transactionCode: 'GD-EXAMPLE', causeName: 'Example', causeSlug: 'example',
      amount: 12.5, status: 'Successful', createdAt: '2026-01-01T00:00:00Z',
    } } })
  })
  await page.goto('/donations/track?code=GD-EXAMPLE&token=example')
  const result = page.getByTestId('public-track-result')
  await expect(result).toContainText('GD-EXAMPLE')
  await expect(result).toContainText('Successful')
  await page.getByRole('button', { name: 'VI', exact: true }).first().click()
  await expect(result).toContainText('Thành công')
  await page.getByRole('button', { name: 'EN', exact: true }).first().click()
  await expect(result).toContainText('Successful')
  await page.locator('#track-code').fill('GD-MISSING')
  await page.locator('#track-token').fill('other')
  await page.locator('form button[type=submit]').click()
  await expect(page.getByRole('alert')).toContainText('Transaction not found')
  await page.getByRole('button', { name: 'VI', exact: true }).first().click()
  await expect(page.getByRole('alert')).toContainText('Không tìm thấy giao dịch')
  await expect(result).toHaveCount(0)
  expect(lookups).toHaveLength(2)
})

test('Guest contact validates the subject and submits once on a double click', async ({ page }) => {
  let submissions = 0
  let release!: () => void
  const pending = new Promise<void>(resolve => { release = resolve })
  await page.route('**/api/content/queries', async route => {
    submissions++
    await pending
    await route.fulfill({ json: { success: true, data: { id: 1 } } })
  })
  await page.goto('/contact')
  await page.locator('form input').first().fill('Guest Example')
  await page.locator('form input[type=email]').fill('guest@example.com')
  await page.locator('form textarea').fill('When can I volunteer?')
  const submit = page.locator('form button[type=submit]')
  const subject = page.locator('form input').last()
  await subject.fill('x'.repeat(251))
  await submit.click()
  await expect(page.locator('#subject-error')).toContainText('250')
  expect(submissions).toBe(0)
  await subject.fill('x'.repeat(250))
  try {
    await submit.dblclick()
    await expect(submit).toBeDisabled()
  } finally {
    release()
  }
  await expect(subject).toHaveValue('')
  expect(submissions).toBe(1)
})

test('Guest consent, narrow authentication pages and illustrative reports use the right labels', async ({ page }) => {
  await page.goto('/register')
  await expect(page.locator('#agree-terms')).not.toBeChecked()
  for (const [label, target] of [['Terms of Service', '/terms'], ['Privacy Policy', '/privacy']]) {
    await expect(page.getByRole('link', { name: label })).toHaveAttribute('href', target)
  }
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/reset-password')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.locator('#confirmNewPassword')).toHaveAttribute('placeholder', 'Re-enter new password')
  // A visible vertical scrollbar takes space away from the document viewport.
  expect(await page.evaluate(() => {
    const root = document.documentElement
    return root.scrollWidth - root.clientWidth
  })).toBeLessThanOrEqual(0)
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/transparency')
  await expect(page.getByRole('button', { name: /Original file unavailable/i })).toBeDisabled()
  await page.getByRole('button', { name: /Audited Public Filings/i }).click()
  await expect(page.locator('button:disabled').filter({ hasText: /Original file unavailable/i })).toHaveCount(4)
  await page.locator('a[href="#ledger"]').click()
  await expect(page.locator('#ledger h2')).toBeInViewport()
  await expect(page.locator('#ledger')).toContainText('Sample data')
})
