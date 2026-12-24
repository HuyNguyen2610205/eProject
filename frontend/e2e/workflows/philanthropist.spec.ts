import { expect, test } from '@playwright/test'
import { loginViaUi, registerAndVerifyUserViaMailpit, scopedEmail } from '../helpers'

test('Philanthropist can reapply after rejection and print only the verified certificate', async ({ page, request }) => {
  const adminEmail = process.env.E2E_ADMIN_EMAIL
  const adminPassword = process.env.E2E_ADMIN_PASSWORD
  if (!adminEmail || !adminPassword) {
    if (process.env.CI || process.env.E2E_REQUIRE_ADMIN === 'true') throw new Error('Admin credentials required')
    test.skip(true, 'Requires a test admin')
    return
  }
  await page.addInitScript(() => localStorage.setItem('rooted_together_language', 'en'))
  const email = scopedEmail('partner')
  const password = 'TestPartner#2026'
  await registerAndVerifyUserViaMailpit(page, request, 'Charity Partner', email, password)
  await loginViaUi(page, email, password)
  const admin = await request.post('/api/auth/login', { data: { email: adminEmail, password: adminPassword } })
  expect(admin.ok()).toBeTruthy()
  const headers = { Authorization: 'Bearer ' + (await admin.json()).data.accessToken }
  const submit = async (bio: string) => {
    await page.locator('#philanthropist-bio').fill(bio)
    const [response] = await Promise.all([
      page.waitForResponse(r => r.url().endsWith('/api/users/philanthropist-request') && r.request().method() === 'POST'),
      page.locator('main form button[type=submit]').click(),
    ])
    expect(response.ok()).toBeTruthy()
    await expect(page.getByText('Your Application Is Under Review')).toBeVisible()
    return (await response.json()).data.id
  }
  const reviews = '/api/users/philanthropist-requests/'
  await page.goto('/philanthropist/register')
  const first = await submit('We support community schools through our local education fund.')
  const adminNotes = 'Please include your location.'
  const rejection = await request.put(reviews + first + '/reject', { headers, data: { adminNotes } })
  expect(rejection.ok()).toBeTruthy()
  await page.reload()
  await expect(page.getByText('Your previous application was rejected')).toBeVisible()
  await expect(page.getByText(adminNotes)).toBeVisible()
  const second = await submit('We support community schools in Hanoi through our local education fund.')
  await expect(page.getByText(adminNotes)).toHaveCount(0)
  const approval = await request.put(reviews + second + '/approve', { headers, data: {} })
  expect(approval.ok()).toBeTruthy()

  await page.context().clearCookies()
  await loginViaUi(page, email, password)
  const report = '**/api/donations/philanthropist/impact-summary'
  await page.route(report, route => route.fulfill({ status: 503, json: { success: false } }), { times: 1 })
  await page.goto('/philanthropist')
  const open = page.getByRole('button', { name: 'Honorary Certificate' })
  const alert = page.getByRole('alert').filter({ hasText: /impact report/i })
  await expect(alert).toBeVisible()
  await expect(open).toBeDisabled()
  await expect(page.getByText('$0', { exact: true })).toHaveCount(0)
  await alert.getByRole('button', { name: 'Try Again' }).click()
  await expect(page.getByText('$0', { exact: true })).toBeVisible()
  await open.click()
  const dialog = page.getByRole('dialog', { name: /PHILANTHROPIST CERTIFICATE/ })
  await expect(dialog.getByText('Charity Partner', { exact: true })).toBeVisible()
  await expect(dialog.getByText('Date unavailable')).toHaveCount(0)
  const print = dialog.getByRole('button', { name: /Print/ })
  await expect(print).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  await expect(dialog.getByText(/^RT-PLT-/)).toBeVisible()
  await expect(page.locator('#root')).toBeHidden()
  await expect(print).toBeHidden()
  await page.emulateMedia({ media: 'screen' })
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(open).toBeVisible()
})
