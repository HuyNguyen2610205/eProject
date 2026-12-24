import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { loginViaUi } from './helpers'
import type { SeedManifest } from './seed'

test('FlowAudit_Closed programme keeps pending applications visible but disables approval', async ({ page, request }) => {
  const manifest: SeedManifest = JSON.parse(process.env.E2E_SEED_MANIFEST!)
  const admin = { email: process.env.E2E_ADMIN_EMAIL!, password: process.env.E2E_ADMIN_PASSWORD! }
  const member = manifest.accounts.member
  async function login(data: { email: string, password: string }) {
    const response = await request.post('/api/auth/login', { data })
    expect(response.ok()).toBeTruthy()
    return { Authorization: 'Bearer ' + (await response.json()).data.accessToken }
  }
  const headers = await login(admin)
  const title = 'Volunteer audit ' + randomUUID().slice(0, 12)
  const host = await request.post('/api/content/ngos', {
    headers, data: { name: title, isActive: true, causeIds: [] },
  })
  expect(host.ok()).toBeTruthy()
  const date = (days: number) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10)
  const programme = {
    ngoId: (await host.json()).data.id, title, startDate: date(1), endDate: date(2), status: 'Upcoming',
  }
  const created = await request.post('/api/content/programmes', { headers, data: programme })
  expect(created.ok()).toBeTruthy()
  const url = '/api/content/programmes/' + (await created.json()).data.id
  const joined = await request.post(url + '/register', {
    headers: await login(member), data: { fullName: 'Volunteer audit', email: member.email },
  })
  expect(joined.ok()).toBeTruthy()
  const closed = await request.put(url, { headers, data: { ...programme, status: 'Cancelled' } })
  expect(closed.ok()).toBeTruthy()
  await page.addInitScript(() => localStorage.setItem('rooted_together_language', 'en'))
  await loginViaUi(page, admin.email, admin.password)
  await page.goto('/admin/programmes')
  await page.getByRole('row').filter({ hasText: title }).getByRole('button').first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText(member.email, { exact: false })).toBeVisible()
  await expect(dialog.getByText(/no longer accepting volunteers/i)).toBeVisible()
  await expect(dialog.getByRole('button', { name: /^(Duyệt|Approve)$/i })).toBeDisabled()
  await expect(dialog.getByRole('button', { name: /^(Từ chối|Reject)$/i })).toBeEnabled()
})
