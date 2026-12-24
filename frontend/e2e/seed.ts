import { randomBytes } from 'node:crypto'
import { expect, type APIRequestContext } from '@playwright/test'
import { extractHrefFromEmailHtml, waitForMailpitEmail } from './helpers'

export interface SeedManifest {
  accounts: Record<string, { email: string; password: string }>
  campaigns: Record<string, number>
}

// Each invocation belongs to a disposable environment. No production database connection is used.
export async function seedTestData(api: APIRequestContext, adminToken: string): Promise<void> {
  const run = process.env.E2E_TEST_RUN_ID
  if (!run || !/^[A-Za-z0-9_-]{6,64}$/.test(run)) throw new Error('Seed requires a scoped test run ID')
  const manifest: SeedManifest = { accounts: {}, campaigns: {} }
  const adminHeaders = { Authorization: `Bearer ${adminToken}` }
  for (const role of ['member', 'memberB', 'philanthropist', 'pending', 'rejected']) {
    const email = `${role.toLowerCase()}.${run}@example.com`
    const password = `E2e!${randomBytes(16).toString('hex')}`
    const registered = await api.post('/api/auth/register', { data: { fullName: `E2E ${role}`, email, password, confirmPassword: password } })
    expect(registered.ok(), `Seed registration: ${role}`).toBeTruthy()
    const mail = await waitForMailpitEmail(api, email)
    const url = new URL(extractHrefFromEmailHtml(mail.HTML, '/verify-email'))
    const verified = await api.post('/api/auth/verify-email', { data: { userId: url.searchParams.get('userId'), token: url.searchParams.get('token') } })
    expect(verified.ok(), `Seed verification: ${role}`).toBeTruthy()
    manifest.accounts[role] = { email, password }
    if (['philanthropist', 'pending', 'rejected'].includes(role)) {
      const login = await api.post('/api/auth/login', { data: { email, password } })
      expect(login.ok()).toBeTruthy()
      const headers = { Authorization: `Bearer ${(await login.json()).data.accessToken}` }
      const application = await api.post('/api/users/philanthropist-request', { headers, data: { bio: `E2E community education fund ${run}`, organizationName: `E2E ${role}` } })
      expect(application.ok()).toBeTruthy()
      const id = (await application.json()).data.id
      if (role !== 'pending') {
        const action = role === 'rejected' ? 'reject' : 'approve'
        const reviewed = await api.put(`/api/users/philanthropist-requests/${id}/${action}`, { headers: adminHeaders, data: { adminNotes: 'E2E isolated seed review' } })
        expect(reviewed.ok()).toBeTruthy()
      }
    }
  }
  for (const status of ['DRAFT', 'ACTIVE', 'PAUSED', 'COMPLETED', 'ARCHIVED']) {
    const created = await api.post('/api/donations/campaigns', { headers: adminHeaders, data: {
      name: `E2E seed ${status} ${run}`, saveAsDraft: true, fundingGoal: 10000, description: 'Isolated automation fixture',
    } })
    expect(created.ok()).toBeTruthy()
    const id = (await created.json()).data.id
    manifest.campaigns[status] = id
    let previous = 'DRAFT'
    const transitions = status === 'DRAFT' ? [] : status === 'ACTIVE' ? ['publish'] : status === 'PAUSED' ? ['publish', 'pause'] : status === 'COMPLETED' ? ['publish', 'complete'] : ['publish', 'complete', 'archive']
    for (const action of transitions) {
      const changed = await api.patch(`/api/donations/campaigns/${id}/status`, { headers: adminHeaders, data: { action, expectedStatus: previous } })
      expect(changed.ok(), `Seed transition ${previous}/${action}`).toBeTruthy()
      previous = ({ publish: 'ACTIVE', pause: 'PAUSED', complete: 'COMPLETED', archive: 'ARCHIVED' } as Record<string, string>)[action]
    }
  }
  // Secrets are passed only to workers, never written into the seed report.
  process.env.E2E_SEED_MANIFEST = JSON.stringify(manifest)
  console.log('[E2E seed] Verified 5 accounts, 3 application states and 5 campaign states.')
}
