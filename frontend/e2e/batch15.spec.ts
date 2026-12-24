import { expect, test, type Page, type APIRequestContext } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { loginViaUi } from './helpers'
import type { SeedManifest } from './seed'

type Actor = 'admin' | 'philanthropist' | 'member' | 'pending' | 'rejected'
function seed(): SeedManifest {
  const value = process.env.E2E_SEED_MANIFEST
  if (!value || !process.env.E2E_TEST_RUN_ID) throw new Error('B15 requires isolated seed data')
  return JSON.parse(value)
}
function account(role: Actor) {
  return role === 'admin' ? { email: process.env.E2E_ADMIN_EMAIL!, password: process.env.E2E_ADMIN_PASSWORD! }
    : seed().accounts[role]
}
async function auth(request: APIRequestContext, role: Actor) {
  const login = await request.post('/api/auth/login', { data: account(role) })
  expect(login.ok()).toBeTruthy()
  return { Authorization: 'Bearer ' + (await login.json()).data.accessToken }
}
async function visit(page: Page, role: Actor, path: string) {
  const user = account(role)
  await loginViaUi(page, user.email, user.password)
  await page.goto(path)
}
const unique = () => 'B15-' + randomUUID().slice(0, 12)
const outage = { status: 503, json: { success: false, message: 'Temporary test outage' } }
test.beforeEach(async ({ page }) => {
  seed()
  await page.addInitScript(() => localStorage.setItem('rooted_together_language', 'en'))
})

async function gift(request: APIRequestContext, role: Actor, amount: number, options: Record<string, unknown> = {}) {
  const donorEmail = unique().toLowerCase() + '@example.test'
  const res = await request.post('/api/donations', {
    headers: await auth(request, role),
    data: { campaignId: seed().campaigns.ACTIVE, donorName: 'Test Donor', donorEmail, amount,
      paymentMethod: 'MockCard', cardHolderName: 'TEST DONOR', cardNumber: '4242424242424242',
      expiryDate: '12/39', cvv: '123', ...options },
  })
  expect(res.ok(), 'isolated mock checkout').toBeTruthy()
  const { id, transactionCode } = (await res.json()).data
  return { id, transactionCode, donorEmail }
}

async function csv(page: Page) {
  const [file] = await Promise.all([
    page.waitForEvent('download'), page.getByRole('button', { name: 'Export CSV', exact: true }).click(),
  ])
  return (await readFile(await file.path(), 'utf8')).trim().split(/\r?\n/)
}

async function ticket(request: APIRequestContext, subject: string) {
  const response = await request.post('/api/content/queries', {
    data: { fullName: 'Support Fixture', email: 'fixture@example.test', subject, message: 'Private message ' + subject },
  })
  expect(response.ok()).toBeTruthy()
  return (await response.json()).data.id
}

async function interrupt(page: Page, path: string) {
  await page.route(path, route => route.fulfill(outage))
  return () => page.unroute(path)
}
async function retry(page: Page, error: string, restore: () => Promise<void>) {
  const alert = page.getByRole('alert').filter({ hasText: error })
  await expect(alert).toBeVisible()
  await restore()
  await alert.getByRole('button', { name: 'Try Again' }).click()
  await expect(alert).toBeHidden()
}
const donations = '/admin/donations'
async function findDonor(page: Page, email: string) {
  await visit(page, 'admin', donations)
  const search = page.locator('#donor-search')
  await search.fill(email)
  await search.press('Enter')
  const result = page.getByRole('row').filter({ hasText: email })
  await expect(result).toBeVisible()
  return result
}

test('B15-001 Admin recovers statistics without discarding donor search results', async ({ page, request }) => {
  const item = await gift(request, 'member', 27)
  const restore = await interrupt(page, '**/api/donations/admin/stats*')
  const result = await findDonor(page, item.donorEmail)
  await retry(page, 'Could not load donation statistics.', restore)
  await expect(page.getByRole('region', { name: 'Donation metrics' })).toBeVisible()
  await expect(page.locator('#donor-search')).toHaveValue(item.donorEmail)
  await expect(result).toBeVisible()
})

test('B15-002 Admin retries ledger outage with pending filter still applied', async ({ page }) => {
  await visit(page, 'admin', donations)
  await page.getByRole('button', { name: 'Transaction ledger' }).click()
  const status = page.getByRole('combobox', { name: 'Status' })
  const restore = await interrupt(page, '**/api/donations/admin/all*')
  await status.selectOption('Pending')
  await retry(page, 'Could not load donation transactions.', restore)
  await expect(status).toHaveValue('Pending')
  await expect(page.getByRole('row').filter({ hasText: 'Pending' }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'View donation receipt' })).toHaveCount(0)
})

test('B15-003 Admin recovers a deep-linked receipt without reopening the ledger', async ({ page, request }) => {
  const item = await gift(request, 'member', 28)
  const restore = await interrupt(page, '**/api/donations/admin/receipts/' + item.id)
  await visit(page, 'admin', donations + '?receipt=' + item.id)
  await retry(page, 'Could not load donation transactions.', restore)
  await expect(page.getByRole('dialog')).toContainText(item.transactionCode)
  await expect(page).toHaveURL(url => url.searchParams.get('receipt') === item.id)
})

test('B15-004 Admin retries gift history inside the same expanded donor row', async ({ page, request }) => {
  const item = await gift(request, 'member', 29)
  const result = await findDonor(page, item.donorEmail)
  const restore = await interrupt(page, '**/api/donations/admin/donors/*/gifts*')
  const expand = result.locator('button[aria-controls^="donor-history-"]')
  await expand.click()
  await retry(page, 'Could not load this donor’s history.', restore)
  await expect(expand).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('region', { name: 'Successful contributions' })).toContainText(item.transactionCode)
})

test('B15-005 Admin interrupted donor export produces no partial file and retries the same query', async ({ page, request }) => {
  const item = await gift(request, 'member', 37)
  await findDonor(page, item.donorEmail)
  let files = 0
  page.on('download', () => { files++ })
  const restore = await interrupt(page, '**/api/donations/admin/donors?*')
  await page.getByRole('button', { name: 'Export CSV', exact: true }).click()
  await expect(page.getByText(/Could not export the donor directory/)).toBeVisible()
  expect(files).toBe(0)
  await restore()
  const lines = await csv(page)
  expect(lines).toHaveLength(2)
  expect(lines[1]).toContain(item.donorEmail)
  expect(files).toBe(1)
})

test('B15-006 Admin help desk restores the submitted subject after inbox failure', async ({ page, request }) => {
  const subject = unique()
  await ticket(request, subject)
  await visit(page, 'admin', '/admin/queries')
  const search = page.getByRole('searchbox')
  const restore = await interrupt(page, '**/api/content/queries/admin/inbox*')
  await search.fill(subject)
  await search.press('Enter')
  await retry(page, 'Failed to load help centre inquiries.', restore)
  await expect(search).toHaveValue(subject)
  await expect(page.getByRole('button').filter({ hasText: subject })).toHaveCount(1)
})

test('B15-007 Admin recovers CMS list and can select a different page after failure', async ({ page, request }) => {
  const restore = await interrupt(page, '**/api/content/about/admin')
  await visit(page, 'admin', '/admin/about')
  const retryButton = page.getByRole('alert').getByRole('button', { name: 'Try Again' })
  await expect(retryButton).toBeVisible()
  await restore()
  await retryButton.click()
  const original = await request.get('/api/content/about/our-team')
  expect(original.ok()).toBeTruthy()
  await page.getByRole('button').filter({ hasText: '/our-team' }).click()
  await expect(page.locator('#cms-title')).toHaveValue((await original.json()).data.title)
})

test('B15-008 Admin failed CMS save preserves edits and leaves public article unchanged', async ({ page, request }) => {
  const path = '/api/content/about/our-mission'
  const original = (await (await request.get(path)).json()).data
  await visit(page, 'admin', '/admin/about')
  await page.getByRole('button').filter({ hasText: '/our-mission' }).click()
  const name = unique()
  await page.locator('#cms-title').fill(name)
  const restore = await interrupt(page, '**' + path)
  const [response] = await Promise.all([
    page.waitForResponse(r => r.url().endsWith(path) && r.request().method() === 'PUT'),
    page.getByRole('button', { name: /Save Page/i }).click(),
  ])
  expect(response.status()).toBe(503)
  await expect(page.locator('#cms-title')).toHaveValue(name)
  expect((await (await request.get(path)).json()).data.title).toBe(original.title)
  await restore()
  await page.reload()
  await page.getByRole('button').filter({ hasText: '/our-mission' }).click()
  await expect(page.locator('#cms-title')).toHaveValue(original.title)
})

const campaigns = '/api/donations/campaigns'
const hub = '/philanthropist'
async function propose(request: APIRequestContext, draft = false) {
  const name = unique()
  const result = await request.post(campaigns, { headers: await auth(request, 'philanthropist'),
    data: { name, description: 'School library and textbooks', fundingGoal: 1250, isActive: false, saveAsDraft: draft } })
  expect(result.ok()).toBeTruthy()
  return { name, id: (await result.json()).data.id }
}
function proposalCard(page: Page, name: string) {
  return page.getByRole('heading', { name, exact: true }).locator('../../..')
}
async function approve(request: APIRequestContext, id: number) {
  const response = await request.put(campaigns + '/' + id + '/approve', { headers: await auth(request, 'admin') })
  expect(response.ok()).toBeTruthy()
}
async function impact(request: APIRequestContext) {
  const response = await request.get('/api/donations/philanthropist/impact-summary', {
    headers: await auth(request, 'philanthropist'),
  })
  expect(response.ok()).toBeTruthy()
  return (await response.json()).data
}
const metric = (page: Page, label: string) => page.getByText(label, { exact: true }).locator('..').locator('p').first()


async function transition(request: APIRequestContext, id: number, action: string, expectedStatus: string) {
  const result = await request.patch(campaigns + '/' + id + '/status', {
    headers: await auth(request, 'admin'), data: { action, expectedStatus },
  })
  expect(result.ok(), action + ' ' + result.status()).toBeTruthy()
}

test('B15-009 Philanthropist reload reconciles a draft submitted despite a lost acknowledgment', async ({ page, request }) => {
  const draft = await propose(request, true)
  await visit(page, 'philanthropist', hub)
  const path = '**' + campaigns + '/' + draft.id + '/submit'
  let committed = false
  await page.route(path, async route => {
    const result = await route.fetch()
    committed = result.ok()
    await route.fulfill(outage)
  }, { times: 1 })
  const card = proposalCard(page, draft.name)
  const submit = card.getByRole('button', { name: 'Submit for Approval' })
  const [failure] = await Promise.all([page.waitForResponse(path), submit.click()])
  expect(failure.status()).toBe(503)
  expect(committed).toBe(true)
  await page.reload()
  await expect(card).toContainText('Pending approval')
  await expect(submit).toHaveCount(0)
  await expect(card).toHaveCount(1)
})

test('B15-010 Philanthropist sends the original proposal after a network disconnect', async ({ page }) => {
  await visit(page, 'philanthropist', hub)
  await page.getByRole('button', { name: 'Propose Campaign' }).click()
  const form = page.locator('form').filter({ has: page.locator('textarea') })
  const name = unique()
  const image = new URL('/classroom-library.jpg', page.url()).href
  await form.locator('input[type=text]').fill(name)
  await form.locator('textarea').fill('Collecting donated books for a local library')
  await form.locator('input[type=url]').fill(image)
  const submit = form.locator('button[type=submit]')
  await page.route('**' + campaigns, r => r.abort('internetdisconnected'), { times: 1 })
  await Promise.all([page.waitForEvent('requestfailed', r => r.url().endsWith(campaigns)), submit.click()])
  await expect(form.locator('input[type=url]')).toHaveValue(image)
  await expect(submit).toBeEnabled()
  const [saved] = await Promise.all([page.waitForResponse('**' + campaigns), submit.click()])
  expect((await saved.json()).data).toMatchObject({ name, imageUrl: image })
  await expect(proposalCard(page, name)).toContainText('Pending approval')
})

test('B15-011 Philanthropist recovers newly approved campaign after list outage without stale draft actions', async ({ page, request }) => {
  const item = await propose(request)
  const restore = await interrupt(page, '**' + campaigns + '/my*')
  await visit(page, 'philanthropist', hub)
  await expect(page.getByText('Unable to load your campaigns.')).toBeVisible()
  await approve(request, item.id)
  await restore()
  await page.reload()
  const card = proposalCard(page, item.name)
  await expect(card).toContainText('Approved')
  await expect(card.getByRole('button', { name: 'Submit for Approval' })).toHaveCount(0)
  await page.goto('/campaigns/' + item.id)
  await expect(page.locator('#cta-donate-campaign-btn')).toBeEnabled()
})

test('B15-012 Philanthropist paused sponsorship retains credit and blocks public giving until resume', async ({ page, request }) => {
  const before = await impact(request)
  const item = await propose(request)
  await approve(request, item.id)
  await transition(request, item.id, 'pause', 'ACTIVE')
  await visit(page, 'philanthropist', hub)
  await expect(metric(page, 'Campaigns Sponsored')).toHaveText(String(before.sponsoredCampaignsCount + 1))
  await page.goto('/campaigns/' + item.id)
  const button = page.locator('#cta-donate-campaign-btn')
  await expect(button).toBeDisabled()
  await transition(request, item.id, 'resume', 'PAUSED')
  await page.reload()
  await expect(button).toBeEnabled()
})

test('B15-013 Philanthropist restored sponsorship recovers raised amount without reopening checkout', async ({ page, request }) => {
  const item = await propose(request)
  await approve(request, item.id)
  await gift(request, 'member', 54, { campaignId: item.id })
  await transition(request, item.id, 'complete', 'ACTIVE')
  await transition(request, item.id, 'archive', 'COMPLETED')
  await transition(request, item.id, 'restore', 'ARCHIVED')
  await visit(page, 'philanthropist', hub)
  await expect(proposalCard(page, item.name)).toContainText('$54 / $1,250')
  await page.goto('/campaigns/' + item.id)
  await expect(page.getByRole('button', { name: /closed for donations/i })).toBeDisabled()
})

test('B15-014 Philanthropist certificate retry reflects a new personal gift during the outage', async ({ page, request }) => {
  const before = await impact(request)
  const restore = await interrupt(page, '**/api/donations/philanthropist/impact-summary*')
  await visit(page, 'philanthropist', hub)
  const error = 'We couldn’t load your impact report.'
  await expect(page.getByText(error, { exact: false })).toBeVisible()
  await gift(request, 'philanthropist', 39.25)
  await retry(page, error, restore)
  await page.getByRole('button', { name: 'Honorary Certificate' }).click()
  const certificate = page.getByRole('dialog')
  await expect(certificate).toContainText(before.certificateCode)
  await expect(certificate).toContainText('$' + (before.totalDonatedAmount + 39.25).toLocaleString('en-US'))
})

test('B15-015 Philanthropist rejected campaign stays private and excluded from sponsor credit', async ({ page, request }) => {
  const before = await impact(request)
  const item = await propose(request)
  const decision = await request.put(campaigns + '/' + item.id + '/reject', { headers: await auth(request, 'admin') })
  expect(decision.ok()).toBeTruthy()
  await visit(page, 'philanthropist', hub)
  await expect(proposalCard(page, item.name)).toContainText('Rejected')
  await expect(metric(page, 'Campaigns Sponsored')).toHaveText(String(before.sponsoredCampaignsCount))
  expect((await request.get(campaigns + '/' + item.id)).status()).toBe(404)
})

const applicationPath = '/philanthropist/register'
const bio = '#philanthropist-bio'
test('B15-016 Member status outage cannot expose a second application form to a pending user', async ({ page }) => {
  const restore = await interrupt(page, '**/api/users/philanthropist-request/my-status*')
  await visit(page, 'pending', applicationPath)
  const error = 'We couldn’t check your application status.'
  await expect(page.getByText(error, { exact: false })).toBeVisible()
  await expect(page.locator(bio)).toHaveCount(0)
  await retry(page, error, restore)
  await expect(page.getByText('Your Application Is Under Review')).toBeVisible()
  await expect(page.locator(bio)).toHaveCount(0)
})

test('B15-017 Member reapplication failure preserves new motivation and original review', async ({ page }) => {
  await visit(page, 'rejected', applicationPath)
  await expect(page.getByText('E2E isolated seed review')).toBeVisible()
  const org = unique()
  const motivation = 'We support the expansion of libraries in local schools.'
  await page.locator('#philanthropist-org').fill(org)
  await page.locator(bio).fill(motivation)
  const path = '**/api/users/philanthropist-request'
  const restore = await interrupt(page, path)
  const [failed] = await Promise.all([page.waitForResponse(path),
    page.locator('form').filter({ has: page.locator(bio) }).locator('button[type=submit]').click()])
  expect(failed.status()).toBe(503)
  await expect(page.locator(bio)).toHaveValue(motivation)
  await expect(page.locator('#philanthropist-org')).toHaveValue(org)
  await restore()
  await page.reload()
  await expect(page.getByText('E2E isolated seed review')).toBeVisible()
  await expect(page.locator(bio)).toBeEditable()
})

test('B15-018 Member profile write retry persists unsaved text without requiring another login', async ({ page }) => {
  await visit(page, 'member', '/profile')
  const field = page.locator('#prof-occupation')
  await expect(page.locator('#prof-email')).toHaveValue(account('member').email)
  const previous = await field.inputValue()
  const value = unique()
  await field.fill(value)
  const path = '**/api/auth/profile'
  await page.route(path, route => route.request().method() === 'PUT' ? route.fulfill(outage) : route.continue())
  const save = () => Promise.all([
    page.waitForResponse(r => r.request().method() === 'PUT' && r.url().endsWith('/api/auth/profile')),
    page.getByRole('button', { name: 'Save Profile Information' }).click(),
  ])
  expect((await save())[0].status()).toBe(503)
  await expect(field).toHaveValue(value)
  await page.unroute(path)
  expect((await save())[0].ok()).toBeTruthy()
  await page.reload()
  await expect(field).toHaveValue(value)
  await field.fill(previous)
  expect((await save())[0].ok()).toBeTruthy()
})

test('B15-019 Member history retry fetches the latest gift and opens its receipt', async ({ page, request }) => {
  const restore = await interrupt(page, '**/api/donations/my-history*')
  await visit(page, 'member', '/profile')
  await page.getByRole('button', { name: /Donation History/ }).click()
  const error = 'Your donation history and totals are unavailable.'
  await expect(page.getByText(error, { exact: false })).toBeVisible()
  const item = await gift(request, 'member', 12.25)
  await retry(page, error, restore)
  await page.getByRole('row').filter({ hasText: item.transactionCode }).getByRole('button', { name: 'View E-Receipt' }).click()
  await expect(page.getByRole('dialog')).toContainText(item.transactionCode)
})

const payments = '**/api/donations'
const pay = (page: Page) => page.locator('#continue-payment-btn').click()
const receipt = (page: Page) => page.locator('section[aria-labelledby=donation-receipt-heading]')
const paymentAlert = (page: Page) => page.locator('#donor-information-form').getByRole('alert')
async function checkout(page: Page, id = seed().campaigns.ACTIVE) {
  await visit(page, 'member', '/donate?causeId=' + id)
  await page.locator('#custom-amount').fill('18.75')
  await page.locator('#continue-button').click()
  await page.locator('#full-name').fill('B15 Donor')
  await page.locator('#email').fill(account('member').email)
  await page.getByRole('button', { name: /Fill sample card/ }).click()
}
async function complete(page: Page) {
  const [response] = await Promise.all([page.waitForResponse(payments), pay(page)])
  expect(response.ok()).toBeTruthy()
  const data = (await response.json()).data
  expect(data.status).toBe('Successful')
  await expect(receipt(page)).toContainText(data.transactionCode)
  return { data, payload: response.request().postDataJSON() }
}


test('B15-020 Member stale checkout is refused after admin pause then succeeds once on resume', async ({ page, request }) => {
  const item = await propose(request)
  await approve(request, item.id)
  await checkout(page, item.id)
  await transition(request, item.id, 'pause', 'ACTIVE')
  const [denied] = await Promise.all([page.waitForResponse(payments), pay(page)])
  expect([400, 409, 422]).toContain(denied.status())
  await expect(paymentAlert(page)).toBeVisible()
  await expect(receipt(page)).toHaveCount(0)
  const details = async () => (await (await request.get(campaigns + '/' + item.id)).json()).data
  expect((await details()).totalRaised).toBe(0)
  await transition(request, item.id, 'resume', 'PAUSED')
  await complete(page)
  expect((await details()).totalRaised).toBe(18.75)
})

test('B15-021 Member card decline allows a corrected payment with a fresh key', async ({ page }) => {
  await checkout(page)
  await page.route(payments, route => route.fulfill({ status: 402, json: { success: false } }), { times: 1 })
  const [declined] = await Promise.all([page.waitForResponse(payments), pay(page)])
  await expect(paymentAlert(page)).toContainText('The simulated payment was declined.')
  await page.getByPlaceholder('888', { exact: true }).fill('123')
  const { payload } = await complete(page)
  expect(payload.idempotencyKey).toBeTruthy()
  expect(payload.idempotencyKey).not.toBe(declined.request().postDataJSON().idempotencyKey)
})

test('B15-022 Member timeout before processing preserves key and checkout details on retry', async ({ page }) => {
  await checkout(page)
  await page.route(payments, route => route.abort('timedout'), { times: 1 })
  const [lost] = await Promise.all([page.waitForEvent('requestfailed', r => r.url().endsWith('/api/donations')), pay(page)])
  await expect(paymentAlert(page)).toContainText('Connection error.')
  await expect(page.locator('#email')).toHaveValue(account('member').email)
  const { payload } = await complete(page)
  expect(payload.idempotencyKey).toBeTruthy()
  expect(payload.idempotencyKey).toBe(lost.postDataJSON().idempotencyKey)
})

test('B15-023 Member decimal comma link settles exact cents on a monthly pledge', async ({ page }) => {
  await visit(page, 'member', '/donate?campaignId=' + seed().campaigns.ACTIVE + '&amount=17%2C35')
  await expect(page.locator('#custom-amount')).toHaveValue('17,35')
  await page.getByRole('button', { name: 'Monthly Pledge', exact: true }).click()
  await page.locator('#continue-button').click()
  await page.locator('#email').fill(account('member').email)
  await page.getByRole('button', { name: /Fill sample card/ }).click()
  const { data } = await complete(page)
  expect(data).toMatchObject({ amount: 17.35, frequency: 'MonthlyPledge' })
  await expect(receipt(page)).toContainText('$17.35')
})

test('B15-024 Guest retries unavailable article in place and sees the published content', async ({ page, request }) => {
  const path = '/api/content/about/our-mission'
  const original = (await (await request.get(path)).json()).data
  const restore = await interrupt(page, '**' + path)
  await page.goto('/about/our-mission')
  await retry(page, 'Content is temporarily unavailable', restore)
  await expect(page.getByRole('heading', { name: original.title, exact: true }).first()).toBeVisible()
  await expect(page).toHaveURL(/\/about\/our-mission$/)
})

test('B15-025 Guest missing CMS article offers navigation instead of retrying a permanent error', async ({ page }) => {
  await page.goto('/about/' + unique().toLowerCase())
  const alert = page.getByRole('alert').filter({ hasText: 'Page Not Found' })
  await expect(alert).toBeVisible()
  await expect(alert.getByRole('button', { name: 'Try Again' })).toHaveCount(0)
  await alert.locator('a[href="/about"]').click()
  await expect(page).toHaveURL(url => url.pathname === '/about')
})

const activeUrl = () => '/campaigns/' + seed().campaigns.ACTIVE
test('B15-026 Guest campaign detail recovers from outage without treating it as unpublished', async ({ page }) => {
  const restore = await interrupt(page, '**/api/donations' + activeUrl())
  await page.goto(activeUrl())
  await retry(page, 'Unable to load campaign details.', restore)
  await expect(page.getByRole('heading', { name: /E2E seed ACTIVE/ })).toBeVisible()
  await expect(page.locator('#cta-donate-campaign-btn')).toBeEnabled()
})

test('B15-027 Guest clipboard denial exposes a manual campaign link until copy succeeds', async ({ page }) => {
  await page.goto(activeUrl())
  const copy = page.getByTitle('Copy link', { exact: true })
  await expect(copy).toBeVisible()
  await page.evaluate(() => {
    let denied = true
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (url: string) => {
      if (denied) {
        denied = false
        throw new DOMException('Test permission denied', 'NotAllowedError')
      }
      document.body.dataset.copied = url
    } } })
  })
  await copy.click()
  const manual = page.getByLabel('Campaign link', { exact: true })
  await expect(manual).toHaveValue(page.url())
  await copy.click()
  await expect(manual).toHaveCount(0)
  await expect(page.locator('body')).toHaveAttribute('data-copied', page.url())
})

const serverError = 'System server is encountering an issue. Please try again later.'
test('B15-028 Guest login retry preserves the campaign and selected gift amount', async ({ page }) => {
  await page.goto(activeUrl())
  await page.getByRole('button', { name: '$250', exact: true }).click()
  await expect(page).toHaveURL(url => url.pathname === '/login')
  const restore = await interrupt(page, '**/api/auth/login')
  const user = account('member')
  await page.locator('#email').fill(user.email)
  await page.locator('#password').fill(user.password)
  const submit = page.locator('form button[type=submit]')
  await submit.click()
  await expect(page.getByText(serverError)).toBeVisible()
  await expect(page.locator('#email')).toHaveValue(user.email)
  await restore()
  await page.locator('#password').fill(user.password)
  await submit.click()
  await expect(page).toHaveURL(url => url.pathname === '/donate' && url.searchParams.get('causeId') === String(seed().campaigns.ACTIVE))
  await expect(page.locator('#custom-amount')).toHaveValue('250')
})

test('B15-029 Guest resends email verification after service interruption without losing address', async ({ page }) => {
  const restore = await interrupt(page, '**/api/auth/resend-verification-email')
  await page.goto('/verify-email')
  const email = unique().toLowerCase() + '@example.test'
  const input = page.locator('form input[type=email]')
  await input.fill(email)
  const send = page.getByRole('button', { name: 'Resend Verification Link' })
  await send.click()
  await expect(page.getByText(serverError)).toBeVisible()
  await expect(input).toHaveValue(email)
  await restore()
  await send.click()
  await expect(page.getByText(/If the email exists and is not verified yet/).first()).toBeVisible()
  await expect(page.getByText(serverError)).toHaveCount(0)
})

test('B15-030 Guest tracking shows server retry delay then clears it on the next lookup', async ({ page }) => {
  const path = '**/api/donations/track/**'
  await page.route(path, r => r.fulfill({ status: 429, headers: { 'Retry-After': '2' }, json: { success: false } }), { times: 1 })
  await page.goto('/donations/track')
  const input = page.locator('#track-code')
  const code = unique()
  await input.fill(code)
  const send = page.locator('form').filter({ has: input }).locator('button[type=submit]')
  await send.click()
  const limit = page.getByText('Too many requests. Please try again in 2 seconds.')
  await expect(limit).toBeVisible()
  await expect(input).toHaveValue(code)
  await send.click()
  await expect(page.getByText('Transaction not found or tracking token is invalid.')).toBeVisible()
  await expect(limit).toHaveCount(0)
  await expect(page.getByTestId('public-track-result')).toHaveCount(0)
})
