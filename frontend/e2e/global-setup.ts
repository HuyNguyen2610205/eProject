import { request, type FullConfig } from '@playwright/test'
import { seedTestData } from './seed'

export default async function setup(config: FullConfig) {
  if (process.env.E2E_REQUIRE_ADMIN !== 'true' && !process.env.CI) return
  const email = process.env.E2E_ADMIN_EMAIL
  const password = process.env.E2E_ADMIN_PASSWORD
  if (!email || !password) throw new Error('E2E preflight: set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD for a test admin.')
  const api = await request.newContext({ baseURL: config.projects[0].use.baseURL, timeout: 15_000 })
  try {
    const home = await api.get('/')
    if (!home.ok()) throw new Error('E2E preflight: frontend unavailable')
    const mail = await api.get(`${process.env.E2E_MAILPIT_URL || 'http://127.0.0.1:8025'}/api/v1/messages`)
    if (!mail.ok()) throw new Error('E2E preflight: Mailpit unavailable')
    const login = await api.post('/api/auth/login', { data: { email, password } })
    if (!login.ok()) throw new Error(`E2E preflight: test admin login failed (${login.status()})`)
    const body = await login.json()
    const token = body.data?.accessToken
    if (!token) throw new Error('E2E preflight: login returned no access token')
    const admin = await api.get('/api/donations/admin/stats', { headers: { Authorization: `Bearer ${token}` } })
    if (!admin.ok()) throw new Error(`E2E preflight: admin API inaccessible (${admin.status()})`)
    if (process.env.E2E_SEED === 'true') {
      const fixture = await api.get('/api/donations/campaigns/e2e-isolated-ledger')
      if (!fixture.ok() || (await fixture.json()).data?.slug !== 'e2e-isolated-ledger') {
        throw new Error('E2E preflight: disposable SQL fixture missing. Use e2e:isolated; refusing to seed this target.')
      }
      await seedTestData(api, token)
    }
  } finally {
    await api.dispose()
  }
}
