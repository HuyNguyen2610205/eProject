import { expect, test } from '@playwright/test'
import type { SeedManifest } from '../seed'
import { loginViaUi } from '../helpers'

test('Seeded roles enforce admin access and campaign visibility through the gateway', async ({ playwright, baseURL }) => {
  const raw = process.env.E2E_SEED_MANIFEST
  if (!raw) throw new Error('Run e2e:full in an isolated environment to seed test accounts')
  const seed: SeedManifest = JSON.parse(raw)
  for (const role of ['guest', 'member', 'memberB', 'philanthropist', 'pending', 'rejected', 'admin']) {
    const api = await playwright.request.newContext({ baseURL })
    try {
      let headers = {}
      if (role !== 'guest') {
        const account = role === 'admin' ? { email: process.env.E2E_ADMIN_EMAIL, password: process.env.E2E_ADMIN_PASSWORD } : seed.accounts[role]
        const login = await api.post('/api/auth/login', { data: account })
        expect(login.ok(), `${role} login`).toBeTruthy()
        headers = { Authorization: `Bearer ${(await login.json()).data.accessToken}` }
      }
      const admin = await api.get('/api/donations/admin/stats', { headers })
      expect(admin.status(), `${role} admin access`).toBe(role === 'admin' ? 200 : role === 'guest' ? 401 : 403)
      const own = await api.get('/api/donations/campaigns/my', { headers })
      expect(own.status(), `${role} philanthropist access`).toBe(role === 'philanthropist' ? 200 : role === 'guest' ? 401 : 403)
      for (const [status, id] of Object.entries(seed.campaigns)) {
        const detail = await api.get(`/api/donations/campaigns/${id}`)
        expect(detail.status(), `${role} public ${status}`).toBe(['DRAFT', 'ARCHIVED'].includes(status) ? 404 : 200)
      }
    } finally { await api.dispose() }
  }
})

test('Seeded approved philanthropist and ordinary member open their own dashboards', async ({ page }) => {
  const seed: SeedManifest = JSON.parse(process.env.E2E_SEED_MANIFEST || '{}')
  await page.addInitScript(() => localStorage.setItem('rooted_together_language', 'en'))
  await loginViaUi(page, seed.accounts.philanthropist.email, seed.accounts.philanthropist.password)
  await page.goto('/philanthropist')
  await expect(page.getByRole('button', { name: 'Honorary Certificate' })).toBeVisible()
  await page.context().clearCookies()
  await loginViaUi(page, seed.accounts.member.email, seed.accounts.member.password)
  await page.goto('/profile')
  await expect(page.getByText('E2E member', { exact: true }).first()).toBeVisible()
  await page.goto('/admin')
  await expect(page).not.toHaveURL(/\/admin$/)
})

test('Member B cannot read member A support request; only ACTIVE campaigns accept a gift', async ({ request }) => {
  const seed: SeedManifest = JSON.parse(process.env.E2E_SEED_MANIFEST || '{}')
  const login = async (role: string) => {
    const response = await request.post('/api/auth/login', { data: seed.accounts[role] })
    expect(response.ok()).toBeTruthy()
    return { Authorization: `Bearer ${(await response.json()).data.accessToken}` }
  }
  const owner = await login('member')
  const other = await login('memberB')
  const created = await request.post('/api/content/queries', { headers: owner, data: {
    fullName: 'E2E owner', email: seed.accounts.member.email, subject: 'Private seeded request', message: 'Only the owner and admin may read this.',
  } })
  expect(created.ok()).toBeTruthy()
  const id = (await created.json()).data.id
  expect((await request.get(`/api/content/queries/${id}`, { headers: owner })).status()).toBe(200)
  expect((await request.get(`/api/content/queries/${id}`, { headers: other })).status()).toBe(403)
  for (const [status, campaignId] of Object.entries(seed.campaigns)) {
    const gift = await request.post('/api/donations', { headers: owner, data: {
      campaignId, donorName: 'E2E member', donorEmail: seed.accounts.member.email, amount: 3,
      paymentMethod: 'MockCard', cardHolderName: 'E2E MEMBER', cardNumber: '4242424242424242', expiryDate: '12/39', cvv: '123',
    } })
    expect(gift.status(), `${status} donation`).toBe(status === 'ACTIVE' ? 200 : 400)
  }
})
