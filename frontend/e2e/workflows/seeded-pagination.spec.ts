import { expect, test } from '@playwright/test'
import { loginViaUi } from '../helpers'

test('Admin aggregates 225 successful gifts and searches Help Desk beyond the first page', async ({ page, request }) => {
  const email = process.env.E2E_ADMIN_EMAIL!
  const password = process.env.E2E_ADMIN_PASSWORD!
  const login = await request.post('/api/auth/login', { data: { email, password } })
  expect(login.ok()).toBeTruthy()
  const headers = { Authorization: `Bearer ${(await login.json()).data.accessToken}` }
  const campaign = await request.get('/api/donations/campaigns/e2e-isolated-ledger')
  expect(campaign.ok(), 'Requires disposable SQL fixtures').toBeTruthy()
  const id = (await campaign.json()).data.id
  const stats = await request.get('/api/donations/admin/stats', { headers })
  expect(stats.ok()).toBeTruthy()
  const row = (await stats.json()).data.causesStats.find((entry: { causeId: number }) => entry.causeId === id)
  expect(row).toMatchObject({ successfulDonations: 225, totalAmountRaised: 675 })
  const trends = await request.get('/api/donations/admin/trends?timeZone=UTC', { headers })
  expect(trends.ok()).toBeTruthy()
  const today = new Date().toISOString().slice(0, 10)
  const day = (await trends.json()).data.find((entry: { day: string }) => entry.day === today)
  expect(day.amount).toBeGreaterThanOrEqual(675)
  for (const status of ['Successful', 'Pending', 'Failed']) {
    const ledger = await request.get(`/api/donations/admin/all?causeId=${id}&status=${status}&pageSize=100`, { headers })
    expect(ledger.ok()).toBeTruthy()
    const body = await ledger.json()
    expect(body.data).toHaveLength(status === 'Successful' ? 100 : 1)
    expect(body.hasNextPage).toBe(status === 'Successful')
  }
  await loginViaUi(page, email, password)
  await page.goto('/admin/queries')
  const search = page.getByRole('searchbox')
  await search.fill('E2E isolated request')
  await search.press('Enter')
  const pagination = page.getByRole('navigation').filter({ hasText: /\b24\b/ })
  await expect(pagination).toContainText(/1\s*\/\s*2/)
  const oldest = page.getByText('E2E isolated request 1', { exact: true })
  await expect(oldest).toHaveCount(0)
  await pagination.getByRole('button').last().click()
  await expect(oldest).toBeVisible()
  await pagination.getByRole('button').first().click()
  await expect(pagination).toContainText(/1\s*\/\s*2/)
  await expect(oldest).toHaveCount(0)
  await search.fill('E2E isolated request 1')
  await search.press('Enter')
  await expect(oldest).toBeVisible()
})
