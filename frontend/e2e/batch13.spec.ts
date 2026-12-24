import { expect, test, type Page, type APIRequestContext } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { loginViaUi, extractHrefFromEmailHtml, waitForMailpitEmail } from './helpers'
import type { SeedManifest } from './seed'

type Actor = 'admin' | 'philanthropist' | 'member' | 'memberB' | 'pending' | 'rejected'
function seed(): SeedManifest {
  const value = process.env.E2E_SEED_MANIFEST
  if (!value || !process.env.E2E_TEST_RUN_ID) throw new Error('B13 requires isolated seed data')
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
const unique = () => 'B13-' + randomUUID().slice(0, 12)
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

async function members(page: Page, role: Actor) {
  const email = account(role).email
  await visit(page, 'admin', '/admin/users')
  const search = page.locator('#member-search')
  await search.fill(email)
  await search.press('Enter')
  const row = page.getByRole('row').filter({ hasText: email })
  await expect(row).toBeVisible()
  await expect(page.locator('tbody tr')).toHaveCount(1)
  return row
}
async function csv(page: Page) {
  const [file] = await Promise.all([
    page.waitForEvent('download'), page.getByRole('button', { name: 'Export CSV', exact: true }).click(),
  ])
  return (await readFile(await file.path(), 'utf8')).trim().split(/\r?\n/)
}

test('B13-001 Admin exports only members matching the submitted search', async ({ page }) => {
  await members(page, 'memberB')
  const rows = await csv(page)
  expect(rows).toHaveLength(2)
  expect(rows[1]).toContain(account('memberB').email)
  expect(rows[1]).not.toContain(account('member').email)
})

test('B13-002 Admin cancels a role replacement without changing the membership', async ({ page }) => {
  const row = await members(page, 'memberB')
  const prompt = page.waitForEvent('dialog').then(async d => {
    await d.dismiss()
    return d.type()
  })
  await row.getByRole('combobox').selectOption('Philanthropist')
  expect(await prompt).toBe('confirm')
  await expect(row.getByRole('combobox')).toHaveValue('')
  await expect(row.getByRole('cell', { name: 'Member', exact: true })).toBeVisible()
})

test('B13-003 Admin lock filter excludes an unlocked account and restores it', async ({ page }) => {
  const row = await members(page, 'member')
  const filter = page.locator('#member-lock-filter')
  await filter.selectOption('locked')
  await expect(page.getByText('No members match the current filters.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Export CSV' })).toBeDisabled()
  await filter.selectOption('unlocked')
  await expect(row).toBeVisible()
})

test('B13-004 Admin directory recovers after a failed search without losing the keyword', async ({ page }) => {
  await visit(page, 'admin', '/admin/users')
  const input = page.locator('#member-search')
  const email = account('pending').email
  const path = '**/api/users?*'
  await page.route(path, r => r.fulfill(outage))
  await input.fill(email)
  await input.press('Enter')
  await expect(page.getByText('Could not load members.')).toBeVisible()
  await page.unroute(path)
  await page.getByRole('button', { name: 'Try Again' }).click()
  await expect(input).toHaveValue(email)
  await expect(page.getByRole('row').filter({ hasText: email })).toBeVisible()
})

async function donor(page: Page, email: string) {
  await visit(page, 'admin', '/admin/donations')
  const input = page.locator('#donor-search')
  await input.fill(email)
  await input.press('Enter')
  const row = page.getByRole('row').filter({ hasText: email })
  await expect(row).toBeVisible()
  await expect(page.getByRole('region', { name: 'Donor results' }).locator('tbody tr')).toHaveCount(1)
  return row
}

test('B13-005 Admin tier changes keep the selected donor keyword', async ({ page, request }) => {
  const item = await gift(request, 'member', 250)
  const row = await donor(page, item.donorEmail)
  await page.locator('#donor-tier').selectOption('Gold')
  await expect(page.getByText('No donors match the current filters.')).toBeVisible()
  await page.locator('#donor-tier').selectOption('Bronze')
  await expect(row).toContainText('Bronze')
  await expect(page.locator('#donor-search')).toHaveValue(item.donorEmail)
})

test('B13-006 Admin directory hides anonymous name in the row and CSV', async ({ page, request }) => {
  const name = unique()
  const item = await gift(request, 'member', 35, { donorName: name, isAnonymous: true })
  const row = await donor(page, item.donorEmail)
  await expect(row).toContainText('Anonymous donor')
  await expect(row).not.toContainText(name)
  const data = await csv(page)
  expect(data).toHaveLength(2)
  expect(data[1]).not.toContain(name)
  expect(data[1]).toContain(item.donorEmail)
})

test('B13-007 Admin date filter includes a new gift and provides its transaction code', async ({ page, request }) => {
  const item = await gift(request, 'member', 21)
  const row = await donor(page, item.donorEmail)
  const [response] = await Promise.all([
    page.waitForResponse(r => r.url().includes('/api/donations/admin/donors?') && new URL(r.url()).searchParams.get('days') === '30'),
    page.locator('#donor-days').selectOption('30'),
  ])
  expect(response.ok()).toBeTruthy()
  await row.getByRole('button').first().click()
  await expect(page.getByRole('region', { name: 'Successful contributions' })).toContainText(item.transactionCode)
})

test('B13-008 Admin receipt deep link resolves a specific payment and clears on close', async ({ page, request }) => {
  const item = await gift(request, 'member', 31.75)
  await visit(page, 'admin', '/admin/donations?receipt=' + item.id)
  const dialog = page.getByRole('dialog', { name: 'View donation receipt' })
  await expect(dialog).toContainText(item.transactionCode)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(page).toHaveURL(/\/admin\/donations$/)
})

test('B13-009 Admin missing receipt does not prevent opening the donor directory', async ({ page }) => {
  await visit(page, 'admin', '/admin/donations?receipt=' + randomUUID())
  await expect(page.getByRole('alert').filter({ hasText: 'No receipt available' })).toBeVisible()
  await page.getByRole('button', { name: /donor directory/i }).click()
  await expect(page.locator('#donor-search')).toBeVisible()
  await expect(page).toHaveURL(/\/admin\/donations$/)
})

async function ticket(request: APIRequestContext, subject: string) {
  const response = await request.post('/api/content/queries', {
    data: { fullName: 'Support Fixture', email: 'fixture@example.test', subject, message: 'Private message ' + subject },
  })
  expect(response.ok(), `Ticket setup returned HTTP ${response.status()}`).toBeTruthy()
  return (await response.json()).data.id
}
async function inbox(page: Page, subject: string) {
  await visit(page, 'admin', '/admin/queries')
  const input = page.getByRole('searchbox')
  await input.fill(subject)
  await input.press('Enter')
  const header = page.getByRole('button').filter({ hasText: subject }).first()
  await header.click()
  return page.locator('main textarea').first()
}

test('B13-010 Admin reply without resolution remains visible in the replied filter', async ({ page, request }) => {
  const subject = unique()
  const id = await ticket(request, subject)
  const box = await inbox(page, subject)
  await box.fill('We will follow up')
  const [response] = await Promise.all([
    page.waitForResponse(r => r.url().endsWith('/queries/' + id + '/reply')),
    page.getByRole('button', { name: /Send Reply/i }).click(),
  ])
  expect((await response.json()).data.status).toBe('InProgress')
  await page.getByRole('button', { name: /^Replied/ }).click()
  await expect(page.getByText(subject, { exact: true })).toBeVisible()
})

test('B13-011 Admin cannot submit an all-space reply', async ({ page, request }) => {
  const subject = unique()
  await ticket(request, subject)
  const box = await inbox(page, subject)
  await box.fill('   ')
  await page.getByRole('button', { name: /Send Reply/i }).click()
  await expect(page.getByText('Please enter a response message.')).toBeVisible()
  await expect(box).toBeVisible()
})

test('B13-012 Admin switching tickets clears the previous draft and resolution choice', async ({ page, request }) => {
  const key = unique()
  await ticket(request, key + ' first')
  await ticket(request, key + ' second')
  const box = await inbox(page, key)
  await box.fill('Not for another ticket')
  await page.locator('main input[type=checkbox]').first().check()
  await page.getByRole('button').filter({ hasText: key }).nth(1).click()
  await expect(box).toHaveValue('')
  await expect(page.locator('main input[type=checkbox]').first()).not.toBeChecked()
})

test('B13-013 Admin can resend a retained reply after a temporary server failure', async ({ page, request }) => {
  const key = unique()
  const id = await ticket(request, key)
  const box = await inbox(page, key)
  const path = '**/api/content/queries/' + id + '/reply'
  await page.route(path, route => route.fulfill(outage), { times: 1 })
  await box.fill('Please retain this reply')
  const button = page.getByRole('button', { name: /Send Reply/i })
  await Promise.all([page.waitForResponse(r => r.status() === 503 && r.url().endsWith('/reply')), button.click()])
  await expect(box).toHaveValue('Please retain this reply')
  const [sent] = await Promise.all([page.waitForResponse(r => r.url().endsWith('/reply')), button.click()])
  expect((await sent.json()).data.replies).toHaveLength(1)
})

test('B13-014 Admin campaign status filter survives switching between cards and table', async ({ page }) => {
  await visit(page, 'admin', '/admin/campaigns')
  await page.getByRole('searchbox', { name: 'Search campaigns' }).fill('E2E seed')
  await page.getByRole('button', { name: 'Paused (1)', exact: true }).click()
  await page.getByRole('button', { name: 'Grid view' }).click()
  await expect(page.getByText(/E2E seed PAUSED/).first()).toBeVisible()
  await expect(page.getByText(/E2E seed ACTIVE/)).toHaveCount(0)
  await page.getByRole('button', { name: 'Table view' }).click()
  await expect(page.getByRole('row').filter({ hasText: 'E2E seed PAUSED' })).toBeVisible()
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

test('B13-015 Philanthropist submits a saved draft and loses the submit action', async ({ page, request }) => {
  const { name } = await propose(request, true)
  await visit(page, 'philanthropist', hub)
  const card = proposalCard(page, name)
  const submit = card.getByRole('button', { name: 'Submit for Approval' })
  await submit.click()
  await expect(card.getByText('Pending approval', { exact: true })).toBeVisible()
  await expect(submit).toHaveCount(0)
  await page.reload()
  await expect(card.getByText('Pending approval', { exact: true })).toBeVisible()
})

test('B13-016 Philanthropist retries a failed draft submission without duplication', async ({ page, request }) => {
  const { id, name } = await propose(request, true)
  await visit(page, 'philanthropist', hub)
  const path = campaigns + '/' + id + '/submit'
  await page.route('**' + path, route => route.fulfill(outage), { times: 1 })
  const card = proposalCard(page, name)
  const button = card.getByRole('button', { name: 'Submit for Approval' })
  await Promise.all([page.waitForResponse(r => r.url().endsWith(path) && r.status() === 503), button.click()])
  await expect(button).toBeEnabled()
  await button.click()
  await expect(card).toContainText('Pending approval')
  await expect(page.getByRole('heading', { name, exact: true })).toHaveCount(1)
})

test('B13-017 Philanthropist sees an approved proposal become publicly readable', async ({ page, request }) => {
  const { id, name } = await propose(request)
  await visit(page, 'philanthropist', hub)
  const card = proposalCard(page, name)
  await expect(card).toContainText('Pending approval')
  await approve(request, id)
  await page.reload()
  await expect(card).toContainText('Approved')
  const result = await request.get(campaigns + '/' + id)
  expect(result.ok()).toBeTruthy()
  expect((await result.json()).data.name).toBe(name)
})

test('B13-018 Philanthropist sponsored count excludes pending and draft proposals', async ({ page, request }) => {
  const before = await impact(request)
  await propose(request)
  await propose(request, true)
  await visit(page, 'philanthropist', hub)
  await expect(metric(page, 'Campaigns Sponsored')).toHaveText(String(before.sponsoredCampaignsCount))
})

test('B13-019 Philanthropist archive removes a sponsorship but keeps the historical card', async ({ page, request }) => {
  const { id, name } = await propose(request)
  await approve(request, id)
  const before = await impact(request)
  const headers = await auth(request, 'admin')
  for (const [action, expectedStatus] of [['complete', 'ACTIVE'], ['archive', 'COMPLETED']]) {
    const result = await request.patch(campaigns + '/' + id + '/status', { headers, data: { action, expectedStatus } })
    expect(result.ok()).toBeTruthy()
  }
  await visit(page, 'philanthropist', hub)
  await expect(metric(page, 'Campaigns Sponsored')).toHaveText(String(before.sponsoredCampaignsCount - 1))
  await expect(proposalCard(page, name)).toContainText('Archived')
})

test('B13-020 Philanthropist impact rounds aggregate gifts down to whole meals and children', async ({ page, request }) => {
  const before = await impact(request)
  await gift(request, 'philanthropist', 24.99)
  await visit(page, 'philanthropist', hub)
  const total = before.totalDonatedAmount + 24.99
  await expect(metric(page, 'Nutritious Meals Provided')).toHaveText(String(Math.floor(total / 2.5)))
  await expect(metric(page, 'Children Supported')).toHaveText(String(Math.floor(total / 25)))
})

test('B13-021 Philanthropist anonymous contribution counts on the private certificate', async ({ page, request }) => {
  const before = await impact(request)
  await gift(request, 'philanthropist', 15, { isAnonymous: true })
  await visit(page, 'philanthropist', hub)
  await page.getByRole('button', { name: 'Honorary Certificate' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('$' + (before.totalDonatedAmount + 15).toLocaleString('en-US'))
  await expect(dialog).toContainText('E2E philanthropist')
})

test('B13-022 Philanthropist sees another member contribution on their campaign but not their personal total', async ({ page, request }) => {
  const { id, name } = await propose(request)
  await approve(request, id)
  const before = await impact(request)
  await gift(request, 'member', 47, { campaignId: id })
  await visit(page, 'philanthropist', hub)
  await expect(proposalCard(page, name)).toContainText('$47 / $1,250')
  await expect(metric(page, 'Total Capital Contributed')).toHaveText('$' + before.totalDonatedAmount.toLocaleString('en-US'))
})

test('B13-023 Philanthropist switching languages keeps the verified certificate identifier', async ({ page, request }) => {
  const { certificateCode } = await impact(request)
  await visit(page, 'philanthropist', hub)
  await page.getByRole('button', { name: 'VI', exact: true }).first().click()
  await page.getByRole('button', { name: /chứng nhận danh dự/i }).click()
  await expect(page.getByRole('dialog')).toContainText(certificateCode)
})

test('B13-024 Philanthropist proposal success resets all input fields before a second proposal', async ({ page }) => {
  await visit(page, 'philanthropist', hub)
  const open = page.getByRole('button', { name: 'Propose Campaign' })
  await open.click()
  const form = page.locator('form').filter({ has: page.locator('textarea') })
  const name = unique()
  await form.locator('input[type=text]').fill(name)
  await form.locator('textarea').fill('School books and notebooks for the new school year.')
  await form.locator('input[type=url]').fill(new URL('/classroom-library.jpg', page.url()).href)
  await form.locator('button[type=submit]').click()
  await expect(proposalCard(page, name)).toContainText('Pending approval')
  await open.click()
  for (const selector of ['input[type=text]', 'textarea', 'input[type=url]']) await expect(form.locator(selector)).toHaveValue('')
})

test('B13-025 Philanthropist cannot open the admin review queue from their dashboard', async ({ page }) => {
  await visit(page, 'philanthropist', hub)
  await expect(page.getByRole('button', { name: 'Propose Campaign' })).toBeVisible()
  await page.goto('/admin/philanthropist-requests')
  await expect(page).toHaveURL(url => url.pathname === '/')
  await expect(page.locator('#philanthropist-bio')).toHaveCount(0)
})

async function historyTab(page: Page) {
  await visit(page, 'member', '/profile')
  await page.getByRole('button', { name: /Donation History/ }).click()
}
async function receipt(page: Page, code: string) {
  await historyTab(page)
  await page.getByRole('row').filter({ hasText: code }).getByRole('button', { name: 'View E-Receipt' }).click()
  const dialog = page.getByRole('dialog', { name: 'Donation receipt' })
  await expect(dialog).toContainText(code)
  return dialog
}
test('B13-026 Member closes the matching card receipt without leaving history', async ({ page, request }) => {
  const { transactionCode } = await gift(request, 'member', 31)
  const dialog = await receipt(page, transactionCode)
  await expect(dialog).toContainText('Simulated card payment')
  await dialog.getByRole('button', { name: 'Close' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('row').filter({ hasText: transactionCode })).toBeVisible()
})

test('B13-027 Member sees a monthly pledge on both ledger and receipt', async ({ page, request }) => {
  const { transactionCode } = await gift(request, 'member', 33, { frequency: 'MonthlyPledge' })
  const dialog = await receipt(page, transactionCode)
  await expect(dialog).toContainText('Monthly Pledge')
  await expect(page.locator('tr').filter({ hasText: transactionCode })).toContainText('Monthly Pledge')
})

test('B13-028 Member prints just the selected receipt', async ({ page, request }) => {
  const { transactionCode } = await gift(request, 'member', 34)
  const dialog = await receipt(page, transactionCode)
  await page.evaluate(() => {
    window.print = () => { document.body.dataset.printed = document.querySelector('.donation-receipt')?.textContent ?? '' }
  })
  await dialog.getByRole('button', { name: 'Print or save PDF' }).click()
  expect(await page.locator('body').getAttribute('data-printed')).toContain(transactionCode)
})

test('B13-029 Member refresh picks up a checkout in another session once', async ({ page, request }) => {
  await historyTab(page)
  await expect(page.getByText('Issued Receipts').first()).toBeVisible()
  const { transactionCode } = await gift(request, 'member', 36)
  const row = page.getByRole('row').filter({ hasText: transactionCode })
  await expect(row).toHaveCount(0)
  await page.getByRole('button', { name: 'Refresh' }).click()
  await expect(row).toHaveCount(1)
})

const submit = (page: Page) => page.locator('form button[type=submit]').first().click()
test('B13-030 Member tracks their own gift by code in a signed-in session', async ({ page, request }) => {
  const { transactionCode } = await gift(request, 'member', 38)
  await visit(page, 'member', '/donations/track')
  await page.locator('#track-code').fill(transactionCode)
  await submit(page)
  await expect(page.getByTestId('public-track-result')).toContainText(transactionCode)
})

test('B13-031 Member cannot track a different account by code alone', async ({ page, request }) => {
  const { transactionCode } = await gift(request, 'member', 39)
  await visit(page, 'memberB', '/donations/track?code=' + transactionCode)
  await expect(page.getByText('Transaction not found or tracking token is invalid.')).toBeVisible()
  await expect(page.getByTestId('public-track-result')).toHaveCount(0)
})

test('B13-032 Member discovers programmes from empty registrations', async ({ page }) => {
  await visit(page, 'memberB', '/profile')
  await page.getByRole('button', { name: /Registered Events/ }).click()
  await page.getByText('View Programmes', { exact: true }).click()
  await expect(page).toHaveURL(url => url.pathname === '/programmes')
})

test('B13-033 Member retries an unavailable registration list', async ({ page }) => {
  const path = '**/api/content/programmes/my-registrations*'
  await page.route(path, route => route.fulfill(outage))
  await visit(page, 'memberB', '/profile')
  await page.getByRole('button', { name: /Registered Events/ }).click()
  await expect(page.getByText('Could not load your registered events.')).toBeVisible()
  await page.unroute(path)
  await page.getByRole('button', { name: 'Try Again' }).first().click()
  await expect(page.getByText('No registered events yet')).toBeVisible()
})

test('B13-034 Member can remove an optional phone number permanently', async ({ page }) => {
  await visit(page, 'memberB', '/profile')
  const phone = page.locator('#prof-phone')
  await expect(page.locator('#prof-email')).toHaveValue(account('memberB').email)
  for (const value of ['0912345678', '']) {
    await phone.fill(value)
    const [response] = await Promise.all([
      page.waitForResponse(r => r.request().method() === 'PUT' && r.url().endsWith('/api/auth/profile')),
      page.getByRole('button', { name: 'Save Profile Information' }).click(),
    ])
    expect(response.ok()).toBeTruthy()
    await page.reload()
    await expect(page.locator('#prof-email')).toHaveValue(account('memberB').email)
    await expect(phone).toHaveValue(value)
  }
})

test('B13-035 Member cannot reuse current password as new password', async ({ page }) => {
  await visit(page, 'memberB', '/profile')
  for (const field of ['currentPassword', 'newPassword', 'confirmNewPassword']) {
    await page.locator('#' + field).fill(account('memberB').password)
  }
  await page.getByRole('button', { name: 'Update Password' }).click()
  await expect(page.getByText('New password cannot be identical to current password.')).toBeVisible()
})

test('B13-036 Member pending review sees their organization without a duplicate form', async ({ page }) => {
  await visit(page, 'pending', '/philanthropist/register')
  await expect(page.getByText('Your Application Is Under Review')).toBeVisible()
  await expect(page.getByText('E2E pending', { exact: true }).first()).toBeVisible()
  await expect(page.locator('#philanthropist-bio')).toHaveCount(0)
})

test('B13-037 Member rejected by admin can read feedback and prepare a new application', async ({ page }) => {
  await visit(page, 'rejected', '/philanthropist/register')
  await expect(page.getByText('Your previous application was rejected')).toBeVisible()
  await expect(page.getByText('E2E isolated seed review')).toBeVisible()
  await expect(page.locator('#philanthropist-bio')).toBeEditable()
})

test('B13-038 Member must supply meaningful philanthropic motivation', async ({ page }) => {
  await visit(page, 'memberB', '/philanthropist/register')
  await page.locator('#philanthropist-bio').fill('   ')
  await page.locator('form').filter({ has: page.locator('#philanthropist-bio') }).locator('button[type=submit]').click()
  await expect(page.getByText('Please share your philanthropic background and motivation.')).toBeVisible()
})

test('B13-039 Guest sees neutral password recovery instructions for an unknown address', async ({ page }) => {
  await page.goto('/forgot-password')
  await page.locator('#email').fill(unique() + '@example.test')
  await submit(page)
  await expect(page.getByText('If this email is registered, we will send password reset instructions to that address.')).toBeVisible()
})

test('B13-040 Guest retries password recovery with the same address after service failure', async ({ page }) => {
  const path = '**/api/auth/forgot-password'
  await page.route(path, route => route.fulfill(outage))
  await page.goto('/forgot-password')
  const email = unique() + '@example.test'
  await page.locator('#email').fill(email)
  await submit(page)
  await expect(page.getByText('System server is encountering an issue. Please try again later.')).toBeVisible()
  await expect(page.locator('#email')).toHaveValue(email)
  await page.unroute(path)
  await submit(page)
  await expect(page.getByText(/If this email is registered/)).toBeVisible()
})

test('B13-041 Guest reset keeps the link fields when confirmation does not match', async ({ page }) => {
  const token = unique()
  const email = unique() + '@example.test'
  await page.goto('/reset-password?email=' + encodeURIComponent(email) + '&token=' + token)
  await page.locator('#newPassword').fill('ExampleGift!278')
  await page.locator('#confirmNewPassword').fill('ExampleGift!279')
  await submit(page)
  await expect(page.getByText('Confirmation password does not match.')).toBeVisible()
  await expect(page.locator('#email')).toHaveValue(email)
  await expect(page.locator('#token')).toHaveValue(token)
})

test('B13-042 Guest returns to the requested profile URL after sign in', async ({ page }) => {
  await page.goto('/profile?source=welcome')
  await expect(page).toHaveURL(url => url.pathname === '/login')
  await page.locator('#email').fill(account('memberB').email)
  await page.locator('#password').fill(account('memberB').password)
  await submit(page)
  await expect(page).toHaveURL(/\/profile\?source=welcome$/)
  await expect(page.locator('#prof-email')).toHaveValue(account('memberB').email)
})

test('B13-043 Guest completed campaign preserves results and blocks checkout', async ({ page }) => {
  await page.goto('/campaigns/' + seed().campaigns.COMPLETED)
  await expect(page.getByRole('heading', { name: /E2E seed COMPLETED/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /This campaign is closed for donations/i })).toBeDisabled()
})

test('B13-044 Guest sort changes preserve campaign search and hide private campaigns', async ({ page }) => {
  await page.goto('/campaigns')
  const input = page.getByPlaceholder('Search campaigns by keyword, mission or region...')
  await input.fill('E2E seed')
  const cards = page.locator('main article')
  await expect(cards.filter({ hasText: 'E2E seed ACTIVE' })).toHaveCount(1)
  await page.locator('main select').selectOption('goal')
  await expect(input).toHaveValue('E2E seed')
  await expect(cards.filter({ hasText: /E2E seed (DRAFT|ARCHIVED)/ })).toHaveCount(0)
  await expect(cards.filter({ hasNotText: /E2E seed/ })).toHaveCount(0)
  await expect(cards.filter({ hasText: 'E2E seed ACTIVE' })).toHaveCount(1)
})

const trackPath = '**/api/donations/track/**'
test('B13-045 Guest tracking rejects whitespace locally', async ({ page }) => {
  let calls = 0
  await page.route(trackPath, route => { calls++; return route.fulfill(outage) })
  await page.goto('/donations/track')
  await page.locator('#track-code').fill('   ')
  await submit(page)
  await expect(page.getByText('Please enter a transaction code.')).toBeVisible()
  expect(calls).toBe(0)
})

test('B13-046 Guest tracking removes link parameters and prevents referrer leakage', async ({ page }) => {
  await page.goto('/donations/track?code=B13-example&token=' + unique())
  await expect(page.locator('#track-code')).toHaveValue('B13-example')
  await expect(page).toHaveURL(/\/donations\/track$/)
  await expect(page.locator('meta[name=referrer][content=no-referrer]').first()).toBeAttached()
})

test('B13-047 Guest language switch translates tracking errors without replaying a token', async ({ page }) => {
  let calls = 0
  await page.route(trackPath, route => { calls++; return route.fulfill(outage) })
  await page.goto('/donations/track?code=B13-example&token=' + unique())
  await expect(page.getByText(/Tracking is temporarily unavailable/)).toBeVisible()
  const initial = calls
  expect(initial).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'VI', exact: true }).first().click()
  await expect(page.getByText(/Dịch vụ tra cứu tạm thời không khả dụng/)).toBeVisible()
  expect(calls).toBe(initial)
})

async function trackingLink(request: APIRequestContext) {
  const item = await gift(request, 'member', 41, { frequency: 'MonthlyPledge' })
  const mail = await waitForMailpitEmail(request, item.donorEmail, item.transactionCode)
  const url = new URL(extractHrefFromEmailHtml(mail.HTML, '/donations/track'))
  return { path: url.pathname + url.search, code: item.transactionCode, token: url.searchParams.get('token')! }
}
test('B13-048 Guest recovers the same emailed transaction after tracking downtime', async ({ page, request }) => {
  const link = await trackingLink(request)
  await page.route(trackPath, route => route.fulfill(outage))
  await page.goto(link.path)
  await expect(page.getByText(/Tracking is temporarily unavailable/)).toBeVisible()
  await page.unroute(trackPath)
  await submit(page)
  await expect(page.getByTestId('public-track-result')).toContainText(link.code)
})

test('B13-049 Guest manually pastes a monthly pledge code and token with outer spaces', async ({ page, request }) => {
  const link = await trackingLink(request)
  await page.goto('/donations/track')
  await page.locator('#track-code').fill(' ' + link.code + ' ')
  await page.locator('#track-token').fill(' ' + link.token + ' ')
  await submit(page)
  await expect(page.getByTestId('public-track-result')).toContainText('Monthly Pledge')
  await expect(page.getByTestId('public-track-result')).toContainText(link.code)
})

test('B13-050 Guest second unsuccessful lookup removes the first transaction details', async ({ page, request }) => {
  const link = await trackingLink(request)
  await page.goto(link.path)
  const result = page.getByTestId('public-track-result')
  await expect(result).toContainText(link.code)
  await page.locator('#track-code').fill(unique())
  await submit(page)
  await expect(page.getByText('Transaction not found or tracking token is invalid.')).toBeVisible()
  await expect(result).toHaveCount(0)
})
