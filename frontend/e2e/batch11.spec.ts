import { randomUUID } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'
import { loginViaUi } from './helpers'
import type { SeedManifest } from './seed'

function seed(): SeedManifest {
  const value = process.env.E2E_SEED_MANIFEST
  if (!value || !process.env.E2E_TEST_RUN_ID) throw new Error('B11 requires the isolated E2E seed')
  return JSON.parse(value)
}

async function signIn(page: Page, role: 'admin' | 'memberB' | 'philanthropist') {
  const account = role === 'admin'
    ? { email: process.env.E2E_ADMIN_EMAIL!, password: process.env.E2E_ADMIN_PASSWORD! }
    : seed().accounts[role]
  await loginViaUi(page, account.email, account.password)
}

test.beforeEach(async ({ page }) => {
  seed()
  await page.addInitScript(() => localStorage.setItem('rooted_together_language', 'en'))
})

test('B11-039 Admin opens active campaigns by default and can reveal seeded drafts', async ({ page }) => {
  await signIn(page, 'admin')
  await page.goto('/admin/campaigns')
  await page.getByRole('searchbox', { name: 'Search campaigns' }).fill('E2E seed')
  const rows = page.getByRole('row')
  await expect(rows.filter({ hasText: 'E2E seed ACTIVE' })).toBeVisible()
  await expect(rows.filter({ hasText: 'E2E seed DRAFT' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Draft (1)', exact: true }).click()
  await expect(rows.filter({ hasText: 'E2E seed DRAFT' })).toBeVisible()
  await expect(rows.filter({ hasText: 'E2E seed ACTIVE' })).toHaveCount(0)
})

test('B11-040 Admin opens a completed report and follows its public result', async ({ page }) => {
  await signIn(page, 'admin')
  await page.goto('/admin/campaigns/' + seed().campaigns.COMPLETED + '?report=1')
  await expect(page.getByText('Báo cáo chiến dịch · Đã kết thúc')).toBeVisible()
  await expect(page.getByText('Thông tin chiến dịch', { exact: true })).toHaveCount(0)
  await page.getByRole('link', { name: 'Xem trang công khai' }).click()
  await expect(page.getByRole('heading', { name: /E2E seed COMPLETED/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /closed for donations|ngừng nhận quyên góp/i })).toBeDisabled()
})

test('B11-041 Admin member directory replaces the previous filtered result', async ({ page }) => {
  await signIn(page, 'admin')
  await page.goto('/admin/users')
  const input = page.locator('#member-search')
  const { member, memberB } = seed().accounts
  for (const user of [member, memberB]) {
    await input.fill(user.email)
    await input.press('Enter')
    await expect(page.getByRole('row').filter({ hasText: user.email })).toBeVisible()
  }
  await expect(page.getByRole('row').filter({ hasText: member.email })).toHaveCount(0)
})

test('B11-042 Philanthropist certificate closes with Escape and can reopen', async ({ page }) => {
  await signIn(page, 'philanthropist')
  await page.goto('/philanthropist')
  const open = page.getByRole('button', { name: 'Honorary Certificate' })
  await open.click()
  const dialog = page.getByRole('dialog', { name: /PHILANTHROPIST CERTIFICATE/i })
  await expect(dialog.getByText(/^RT-PLT-/)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await open.click()
  await expect(dialog.getByText('E2E philanthropist', { exact: true })).toBeVisible()
})

test('B11-043 Philanthropist submits a proposal that stays private pending review', async ({ page, request }) => {
  await signIn(page, 'philanthropist')
  await page.goto('/philanthropist')
  await page.getByRole('button', { name: 'Propose Campaign' }).click()
  const form = page.locator('form').filter({ has: page.locator('textarea') })
  const name = 'B11 library ' + randomUUID()
  await form.locator('input[type=text]').fill(name)
  await form.locator('textarea').fill('Provide books and school supplies for the community library.')
  const [response] = await Promise.all([
    page.waitForResponse(r => r.request().method() === 'POST' && r.url().endsWith('/api/donations/campaigns')),
    form.getByRole('button', { name: 'Submit Proposal to Admin' }).click(),
  ])
  expect(response.ok()).toBeTruthy()
  const row = (await response.json()).data
  expect(row.approvalStatus).toBe('PendingApproval')
  await expect(page.getByText(name, { exact: true })).toBeVisible()
  expect((await request.get('/api/donations/campaigns/' + row.id)).status()).toBe(404)
})

test('B11-044 Philanthropist returns to their own profile from the hub', async ({ page }) => {
  await signIn(page, 'philanthropist')
  await page.goto('/philanthropist')
  await expect(page.getByRole('button', { name: 'Propose Campaign' })).toBeVisible()
  await page.locator('main a[href="/profile"]').first().click()
  await expect(page.locator('#prof-email')).toHaveValue(seed().accounts.philanthropist.email)
})

test('B11-045 Member sees their own empty history rather than other donors', async ({ page }) => {
  await signIn(page, 'memberB')
  await page.goto('/profile')
  await page.getByRole('button', { name: /Donation History/ }).click()
  await expect(page.getByText('No donation records found yet')).toBeVisible()
})

test('B11-046 Member password confirmation mismatch keeps the session intact', async ({ page }) => {
  await signIn(page, 'memberB')
  await page.goto('/profile')
  await page.locator('#currentPassword').fill(seed().accounts.memberB.password)
  await page.locator('#newPassword').fill('Fixture-Only9!')
  await page.locator('#confirmNewPassword').fill('Fixture-Only8!')
  await page.locator('form').filter({ has: page.locator('#currentPassword') }).locator('button[type=submit]').click()
  await expect(page.getByText('Confirmation password does not match new password.')).toBeVisible()
  await page.reload()
  await expect(page.locator('#prof-email')).toHaveValue(seed().accounts.memberB.email)
})

test('B11-047 Member opens checkout with the selected active campaign', async ({ page }) => {
  await signIn(page, 'memberB')
  const id = seed().campaigns.ACTIVE
  await page.goto('/campaigns/' + id)
  await page.getByRole('button', { name: 'Donate to this campaign' }).click()
  await expect(page).toHaveURL(/\/donate\?/)
  expect(new URL(page.url()).searchParams.get('causeId')).toBe(String(id))
})

test('B11-048 Guest can read paused campaign details but cannot start checkout', async ({ page }) => {
  await page.goto('/campaigns/' + seed().campaigns.PAUSED)
  await expect(page.getByRole('heading', { name: /E2E seed PAUSED/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /donations for this campaign are paused/i })).toBeDisabled()
})

test('B11-049 Guest cannot see archived content on a direct detail link', async ({ page }) => {
  await page.goto('/campaigns/' + seed().campaigns.ARCHIVED)
  await expect(page.getByRole('heading', { name: 'Campaign Not Found' })).toBeVisible()
  await expect(page.getByText(/E2E seed ARCHIVED/)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Donate to this campaign' })).toHaveCount(0)
})

test('B11-050 Guest donation action on mobile requires login', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/campaigns/' + seed().campaigns.ACTIVE)
  await page.getByRole('button', { name: 'Donate to this campaign' }).click()
  await expect(page).toHaveURL(/\/login(?:\?|$)/)
  await expect(page.locator('#email')).toBeVisible()
})
