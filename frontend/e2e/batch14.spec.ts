import { expect, test, type Page, type APIRequestContext } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { loginViaUi } from './helpers'
import type { SeedManifest } from './seed'

type Actor = 'admin' | 'philanthropist' | 'member' | 'memberB' | 'pending' | 'rejected'
function seed(): SeedManifest {
  const value = process.env.E2E_SEED_MANIFEST
  if (!value || !process.env.E2E_TEST_RUN_ID) throw new Error('B14 requires isolated seed data')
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
const unique = () => 'B14-' + randomUUID().slice(0, 12)
const outage = { status: 503, json: { success: false, message: 'Temporary test outage' } }
test.beforeEach(async ({ page }) => {
  seed()
  await page.addInitScript(() => localStorage.setItem('rooted_together_language', 'en'))
})


const dialog = (page: Page) => page.getByRole('dialog')
const confirmForm = (page: Page) => dialog(page).locator('button[type=submit]').click()
const row = (page: Page, name: string) => page.getByRole('row').filter({ hasText: name })
const content = '/api/content/'
async function create(request: APIRequestContext, collection: string, data: Record<string, unknown>) {
  const response = await request.post(content + collection, { headers: await auth(request, 'admin'), data })
  expect(response.ok(), collection + ' fixture ' + response.status()).toBeTruthy()
  return (await response.json()).data.id as number
}
async function ngo(request: APIRequestContext, isActive = true) {
  const data = { name: 'NGO ' + unique(), address: 'Hà Nội ' + unique(), contactEmail: unique().toLowerCase() + '@example.test',
    phone: '0901234567', displayOrder: 17, isActive, causeIds: [] }
  return { ...data, id: await create(request, 'ngos', data) }
}
async function partner(request: APIRequestContext, isActive = true) {
  const data = { name: 'Partner ' + unique(), description: 'Học bổng ' + unique(),
    logoUrl: new URL('/classroom-library.jpg', (await request.get('/')).url()).href,
    website: 'https://' + unique().toLowerCase() + '.example.test', isActive, displayOrder: 21 }
  return { ...data, id: await create(request, 'partners', data) }
}
async function directory(page: Page, type: 'partners' | 'ngos', name: string, keyword = name) {
  await visit(page, 'admin', '/admin/' + type)
  const input = page.getByRole('searchbox')
  await input.fill(keyword)
  await expect(row(page, name)).toBeVisible()
  await expect(page.locator('main tbody tr')).toHaveCount(1)
  return row(page, name)
}
async function visibleInApi(request: APIRequestContext, type: string, id: number) {
  const res = await request.get(content + type)
  expect(res.ok()).toBeTruthy()
  return (await res.json()).data.some((item: { id: number }) => item.id === id)
}
async function programme(request: APIRequestContext, status = 'Upcoming') {
  const owner = await ngo(request)
  const response = await request.head('/')
  const serverTime = Date.parse(response.headers().date)
  expect(Number.isFinite(serverTime)).toBe(true)
  const date = (days: number) => new Date(serverTime + days * 86400000).toISOString().slice(0, 10)
  const data = { title: 'Library ' + unique(), location: 'Huế ' + unique(), description: 'Community education ' + unique(),
    ngoId: owner.id, startDate: date(status === 'Upcoming' ? 5 : -10), endDate: date(status === 'Completed' ? -5 : 10), status }
  return { ...data, owner, id: await create(request, 'programmes', data) }
}

test('B14-001 Admin locates NGO by mixed-case contact email with padded input', async ({ page, request }) => {
  const item = await ngo(request)
  const result = await directory(page, 'ngos', item.name, '  ' + item.contactEmail.toUpperCase() + '  ')
  await expect(result).toContainText(item.contactEmail)
  await expect(result).toContainText('No campaigns assigned')
  await page.getByRole('button', { name: 'VI', exact: true }).first().click()
  await expect(result).toContainText('Chưa gán chiến dịch')
})

test('B14-002 Admin combines Unicode address search with inactive status', async ({ page, request }) => {
  const item = await ngo(request, false)
  await directory(page, 'ngos', item.name, item.address.toLowerCase())
  await page.getByRole('button', { name: /^Active \(/ }).click()
  await expect(row(page, item.name)).toHaveCount(0)
  await page.getByRole('button', { name: /^Inactive \(/ }).click()
  await expect(row(page, item.name)).toBeVisible()
  await expect(page.getByRole('searchbox')).toHaveValue(item.address.toLowerCase())
})

test('B14-003 Admin cancels NGO suspension without unpublishing its programme', async ({ page, request }) => {
  const item = await programme(request)
  const result = await directory(page, 'ngos', item.owner.name)
  await result.getByRole('button', { name: /deactivate/i }).click()
  await dialog(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog(page)).toBeHidden()
  expect(await visibleInApi(request, 'programmes', item.id)).toBe(true)
})

test('B14-004 Admin suspends and reactivates a programme owner without deleting its programme', async ({ page, request }) => {
  const item = await programme(request)
  const result = await directory(page, 'ngos', item.owner.name)
  for (const active of [false, true]) {
    await result.getByRole('button', { name: active ? /^activate$/i : /^deactivate$/i }).click()
    await dialog(page).getByRole('button', { name: 'Confirm' }).click()
    await expect(result.getByRole('button', { name: active ? /^deactivate$/i : /^activate$/i })).toBeVisible()
    expect(await visibleInApi(request, 'programmes', item.id)).toBe(active)
  }
})

test('B14-005 Admin clears optional NGO contact while preserving address and phone', async ({ page, request }) => {
  const item = await ngo(request)
  const result = await directory(page, 'ngos', item.name)
  const edit = result.getByRole('button', { name: 'Edit ' + item.name })
  await edit.click()
  await page.locator('#ngo-email').clear()
  await confirmForm(page)
  await expect(dialog(page)).toBeHidden()
  await page.reload()
  await edit.click()
  await expect(page.locator('#ngo-email')).toHaveValue('')
  await expect(page.locator('#ngo-address')).toHaveValue(item.address)
  await expect(page.locator('#ngo-phone')).toHaveValue(item.phone)
})

test('B14-006 Admin retries an NGO address change after interrupted save', async ({ page, request }) => {
  const item = await ngo(request)
  const result = await directory(page, 'ngos', item.name)
  await result.getByRole('button', { name: 'Edit ' + item.name }).click()
  const address = unique()
  await page.locator('#ngo-address').fill(address)
  const endpoint = content + 'ngos/' + item.id
  await page.route('**' + endpoint, route => route.fulfill(outage), { times: 1 })
  await Promise.all([page.waitForResponse(r => r.url().endsWith(endpoint) && r.status() === 503), confirmForm(page)])
  await expect(page.locator('#ngo-address')).toHaveValue(address)
  await confirmForm(page)
  await expect(dialog(page)).toBeHidden()
  await page.reload()
  await result.getByRole('button', { name: 'Edit ' + item.name }).click()
  await expect(page.locator('#ngo-address')).toHaveValue(address)
})

test('B14-007 Admin finds a sponsor by website hostname without the scheme', async ({ page, request }) => {
  const item = await partner(request)
  await directory(page, 'partners', item.name, new URL(item.website).hostname.toUpperCase())
})

test('B14-008 Admin searches hidden partners by description and switches visibility filters', async ({ page, request }) => {
  const item = await partner(request, false)
  const result = await directory(page, 'partners', item.name, '  ' + item.description.toUpperCase() + '  ')
  await page.getByRole('button', { name: /^Visible/ }).click()
  await expect(result).toHaveCount(0)
  await page.getByRole('button', { name: /^Hidden/ }).click()
  await expect(result).toBeVisible()
  expect(await visibleInApi(request, 'partners', item.id)).toBe(false)
})

test('B14-009 Admin discards partner edits before opening a blank creation form', async ({ page, request }) => {
  const item = await partner(request)
  const result = await directory(page, 'partners', item.name)
  await result.getByRole('button', { name: 'Edit ' + item.name }).click()
  await page.locator('#partner-name').fill('Discard me')
  await dialog(page).getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('button', { name: /Add Partner/i }).click()
  for (const id of ['name', 'logo', 'website', 'desc']) await expect(page.locator('#partner-' + id)).toHaveValue('')
})

test('B14-010 Admin removes website without changing partner order or description', async ({ page, request }) => {
  const item = await partner(request)
  const result = await directory(page, 'partners', item.name)
  const edit = result.getByRole('button', { name: 'Edit ' + item.name })
  await edit.click()
  await page.locator('#partner-website').clear()
  await confirmForm(page)
  await expect(dialog(page)).toBeHidden()
  await page.reload()
  await edit.click()
  await expect(page.locator('#partner-website')).toHaveValue('')
  await expect(page.locator('#partner-order')).toHaveValue('21')
  await expect(page.locator('#partner-desc')).toHaveValue(item.description)
})

test('B14-011 Admin cancelling partner deletion keeps public listing intact', async ({ page, request }) => {
  const item = await partner(request)
  const result = await directory(page, 'partners', item.name)
  await result.getByRole('button', { name: 'Delete ' + item.name }).click()
  await dialog(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog(page)).toBeHidden()
  await expect(result).toBeVisible()
  expect(await visibleInApi(request, 'partners', item.id)).toBe(true)
})

test('B14-012 Admin cannot create a sponsor with only spaces for its name', async ({ page }) => {
  await visit(page, 'admin', '/admin/partners')
  await page.getByRole('button', { name: /Add Partner/i }).click()
  await page.locator('#partner-name').fill('   ')
  await page.locator('#partner-logo').fill(new URL('/classroom-library.jpg', page.url()).href)
  await confirmForm(page)
  await expect(page.getByText('Please enter a partner name.')).toBeVisible()
  await expect(dialog(page)).toBeVisible()
})

async function photo(page: Page) {
  await visit(page, 'admin', '/admin/gallery')
  await page.getByRole('button', { name: /Upload Photo/i }).click()
  const title = unique()
  await page.locator('#gallery-title').fill(title)
  await page.locator('#gallery-image').fill(new URL('/classroom-library.jpg', page.url()).href)
  return title
}
test('B14-013 Admin associates a gallery photo with a specific programme', async ({ page, request }) => {
  const item = await programme(request)
  const title = await photo(page)
  await page.locator('#gallery-programme').selectOption(String(item.id))
  await page.locator('#gallery-caption').fill('Thư viện')
  await page.locator('#gallery-order').fill('9')
  await confirmForm(page)
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  const data = (await (await request.get(content + 'galleries')).json()).data
  expect(data.find((x: { title: string }) => x.title === title)).toMatchObject({ programmeId: item.id, caption: 'Thư viện', displayOrder: 9 })
})

test('B14-014 Admin gallery retry preserves the photo title and saves once', async ({ page }) => {
  const title = await photo(page)
  const endpoint = content + 'galleries'
  await page.route('**' + endpoint, route => route.fulfill(outage), { times: 1 })
  await Promise.all([page.waitForResponse(r => r.url().endsWith(endpoint) && r.status() === 503), confirmForm(page)])
  await expect(page.locator('#gallery-title')).toHaveValue(title)
  await confirmForm(page)
  await expect(page.getByRole('heading', { name: title })).toHaveCount(1)
})

const hub = '/philanthropist'
const report = '**/api/donations/philanthropist/impact-summary*'
const certificate = (page: Page) => page.getByRole('button', { name: 'Honorary Certificate' })
async function proposal(page: Page) {
  await visit(page, 'philanthropist', hub)
  await page.getByRole('button', { name: 'Propose Campaign' }).click()
  const form = page.locator('form').filter({ has: page.locator('textarea') })
  const title = unique()
  await form.locator('input[type=text]').fill('  ' + title + '  ')
  await form.locator('textarea').fill('  Education programme for children  ')
  return { form, title, submit: form.getByRole('button', { name: 'Submit Proposal to Admin' }) }
}

test('B14-015 Philanthropist cannot issue a certificate during report downtime but can still propose', async ({ page }) => {
  await page.route(report, r => r.fulfill(outage))
  const { form } = await proposal(page)
  await expect(form).toBeVisible()
  await form.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('button', { name: 'Try Again' }).first()).toBeVisible()
  await expect(certificate(page)).toBeDisabled()
})

test('B14-016 Philanthropist retries the impact report and opens a fresh certificate', async ({ page }) => {
  await page.route(report, r => r.fulfill(outage))
  await visit(page, 'philanthropist', hub)
  const retry = page.getByRole('button', { name: 'Try Again' }).first()
  await expect(retry).toBeVisible()
  await page.unroute(report)
  const [response] = await Promise.all([page.waitForResponse(report), retry.click()])
  expect(response.ok()).toBeTruthy()
  await certificate(page).click()
  await expect(dialog(page)).toContainText((await response.json()).data.certificateCode)
})

const proposals = '**/api/donations/campaigns'
test('B14-017 Philanthropist submits trimmed title and description without a cover', async ({ page }) => {
  const { title, submit } = await proposal(page)
  const [response] = await Promise.all([page.waitForResponse(proposals), submit.click()])
  expect(response.ok()).toBeTruthy()
  expect((await response.json()).data).toMatchObject({ name: title, description: 'Education programme for children' })
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
})

test('B14-018 Philanthropist rapid repeat submission creates a single review item', async ({ page, request }) => {
  const { title, submit, form } = await proposal(page)
  const results: Array<Promise<number>> = []
  await page.route(proposals, async route => {
    if (route.request().method() !== 'POST') return route.continue()
    const response = route.fetch()
    results.push(response.then(r => r.status()))
    await route.fulfill({ response: await response })
  })
  await submit.dblclick()
  await expect(form).toBeHidden()
  expect(await Promise.all(results), 'browser double click').toEqual([201])
  await page.reload()
  await expect(page.getByRole('heading', { name: title, exact: true })).toHaveCount(1)

  // Exercise re-entry before React commits disabled state separately from mouse input.
  await page.getByRole('button', { name: 'Propose Campaign' }).click()
  const second = unique()
  await form.locator('input[type=text]').fill(second)
  await form.locator('textarea').fill('School library for local children')
  await submit.evaluate(node => { (node as HTMLButtonElement).click(); (node as HTMLButtonElement).click() })
  await expect(form).toBeHidden()
  const statuses = (await Promise.all(results)).slice(1)
  await page.reload()
  const cards = page.getByRole('heading', { name: second, exact: true })
  await expect(cards.first()).toBeVisible()
  expect({ statuses, saved: await cards.count() }, 'two synchronous submit events').toEqual({ statuses: [201], saved: 1 })

  // Independent clients may still race even when the UI blocks repeat clicks.
  const headers = await auth(request, 'philanthropist')
  const data = { name: unique(), description: 'Concurrent library proposal', isActive: false }
  const createProposal = () => request.post('/api/donations/campaigns', { headers, data })
  const attempts = await Promise.all([createProposal(), createProposal()])
  expect(attempts.map(r => r.status()).sort()).toEqual([201, 400])
  await page.reload()
  await expect(page.getByRole('heading', { name: data.name, exact: true })).toHaveCount(1)
})

const joinForm = (page: Page) => page.locator('form').filter({ has: page.locator('input[type=tel]') })
const joinEndpoint = (id: number) => content + 'programmes/' + id + '/register'
async function volunteer(page: Page, request: APIRequestContext) {
  const item = await programme(request)
  await visit(page, 'philanthropist', '/programmes?join=' + item.id)
  const form = joinForm(page)
  await form.locator('input[type=tel]').fill('0901234567')
  return { form, item, send: form.locator('button[type=submit]') }
}

test('B14-019 Philanthropist opens the volunteer form with verified identity locked', async ({ page, request }) => {
  const { form } = await volunteer(page, request)
  await expect(form.locator('input[type=text]')).toHaveValue('E2E philanthropist')
  await expect(form.locator('input[type=email]')).toHaveValue(account('philanthropist').email)
  await expect(form.locator('input[type=email]')).not.toBeEditable()
})

test('B14-020 Philanthropist cancelling a join link prevents reopening on reload', async ({ page, request }) => {
  const { form, item } = await volunteer(page, request)
  await form.getByRole('button', { name: 'Cancel' }).click()
  await expect(page).toHaveURL(url => !url.searchParams.has('join'))
  await page.reload()
  await expect(page.getByRole('heading', { name: item.title }).first()).toBeVisible()
  await expect(joinForm(page)).toHaveCount(0)
})

test('B14-021 Philanthropist cannot register with a blank volunteer name', async ({ page, request }) => {
  const { form, send } = await volunteer(page, request)
  await form.locator('input[type=text]').fill('   ')
  await send.click()
  await expect(page.getByText('Please fill all required fields')).toBeVisible()
  await expect(form).toBeVisible()
})

test('B14-022 Philanthropist retries registration without losing motivation or duplicating it', async ({ page, request }) => {
  const { form, item, send } = await volunteer(page, request)
  const path = '**' + joinEndpoint(item.id)
  const note = unique()
  await form.locator('textarea').fill(note)
  await page.route(path, r => r.fulfill(outage), { times: 1 })
  const [failed] = await Promise.all([page.waitForResponse(path), send.click()])
  expect(failed.status()).toBe(503)
  await expect(form.locator('textarea')).toHaveValue(note)
  const [saved] = await Promise.all([page.waitForResponse(path), send.click()])
  expect(saved.ok()).toBeTruthy()
  await page.goto('/profile')
  await page.getByRole('button', { name: /Registered Events/ }).click()
  await expect(page.locator('p').filter({ hasText: note })).toHaveCount(1)
  await expect(page.getByRole('heading', { name: item.title })).toHaveCount(1)
})

async function registration(page: Page, request: APIRequestContext, action?: 'approve' | 'reject') {
  const item = await programme(request)
  const reason = unique()
  const saved = await request.post(joinEndpoint(item.id), { headers: await auth(request, 'philanthropist'),
    data: { fullName: 'E2E philanthropist', email: account('philanthropist').email, phone: '0901234567', motivation: item.description } })
  expect(saved.ok()).toBeTruthy()
  const id = (await saved.json()).data.id
  if (action) {
    const decision = await request.put(content + 'programmes/registrations/' + id + '/' + action, {
      headers: await auth(request, 'admin'), data: action === 'reject' ? { rejectionReason: reason } : undefined,
    })
    expect(decision.ok()).toBeTruthy()
  }
  await visit(page, 'philanthropist', '/profile')
  await page.getByRole('button', { name: /Registered Events/ }).click()
  const heading = page.getByRole('heading', { name: item.title })
  await expect(heading).toBeVisible()
  return { item, reason, status: heading.locator('..') }
}
test('B14-023 Philanthropist sees admin approval next to the correct volunteer application', async ({ page, request }) => {
  const { status } = await registration(page, request, 'approve')
  await expect(status.getByText('Approved', { exact: true })).toBeVisible()
  await expect(status).toContainText(account('philanthropist').email)
})

test('B14-024 Philanthropist can read a rejection reason alongside original motivation', async ({ page, request }) => {
  const { status, reason, item } = await registration(page, request, 'reject')
  await expect(status.getByText('Rejected', { exact: true })).toBeVisible()
  await expect(page.getByText(reason, { exact: true })).toBeVisible()
  await expect(page.locator('p').filter({ hasText: item.description })).toBeVisible()
})

test('B14-025 Philanthropist follows a pending event from profile to its programme details', async ({ page, request }) => {
  const { item, status } = await registration(page, request)
  await expect(status.getByText('Pending', { exact: true })).toBeVisible()
  await page.locator('a[href="/programmes?programmeId=' + item.id + '"]').click()
  await expect(page).toHaveURL(url => url.searchParams.get('programmeId') === String(item.id))
  await expect(page.getByRole('button', { name: 'Join Now' })).toBeVisible()
})

const payments = '**/api/donations'
const pay = (page: Page) => page.locator('#continue-payment-btn').click()
const receipt = (page: Page) => page.locator('section[aria-labelledby=donation-receipt-heading]')
const paymentAlert = (page: Page) => page.locator('#donor-information-form').getByRole('alert')
const donateUrl = () => '/donate?causeId=' + seed().campaigns.ACTIVE
async function checkout(page: Page, sample = true) {
  await visit(page, 'member', donateUrl())
  await page.locator('#custom-amount').fill('18.75')
  await page.locator('#continue-button').click()
  await page.locator('#full-name').fill('B14 Donor')
  await page.locator('#email').fill(account('member').email)
  if (sample) await page.getByRole('button', { name: /Fill sample card/ }).click()
}
async function complete(page: Page) {
  const [response] = await Promise.all([page.waitForResponse(payments), pay(page)])
  expect(response.ok()).toBeTruthy()
  const data = (await response.json()).data
  expect(data.status).toBe('Successful')
  await expect(receipt(page)).toContainText(data.transactionCode)
  await expect(page.getByRole('main')).toHaveCount(1)
  return { data, payload: response.request().postDataJSON() }
}

test('B14-026 Member paused checkout link cannot fall back to a different campaign', async ({ page }) => {
  await visit(page, 'member', '/donate?campaignId=' + seed().campaigns.PAUSED)
  await expect(page.getByRole('heading', { name: 'This donation link is unavailable' })).toBeVisible()
  await expect(page.locator('#continue-button')).toHaveCount(0)
  await page.getByText('Back to campaigns', { exact: true }).first().click()
  await expect(page).toHaveURL(url => url.pathname === '/campaigns')
})

test('B14-027 Member reopens checkout for the same campaign after campaign API recovery', async ({ page }) => {
  const path = '**/api/donations/campaigns*'
  await page.route(path, r => r.fulfill(outage))
  await visit(page, 'member', donateUrl())
  await expect(page.getByRole('heading', { name: 'Couldn’t check this campaign' })).toBeVisible()
  await expect(page.getByRole('main')).toHaveCount(1)
  await page.unroute(path)
  await page.reload()
  await expect(page.locator('#continue-button')).toBeEnabled()
  await expect(page.getByRole('main')).toHaveCount(1)
  await expect(page.locator('strong').filter({ hasText: 'E2E seed ACTIVE' }).first()).toBeVisible()
})

test('B14-028 Member revises amount without losing name or encouraging note', async ({ page }) => {
  await checkout(page, false)
  const note = unique()
  const message = page.locator('#donor-information-form textarea')
  await message.fill(note)
  await page.locator('#donor-back-link').click()
  await expect(page.locator('#custom-amount')).toHaveValue('18.75')
  await page.setViewportSize({ width: 320, height: 720 })
  await expect.poll(() => page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth
  )).toBeLessThanOrEqual(0)
  await page.locator('#custom-amount').fill('23.10')
  await page.locator('#continue-button').click()
  await expect(message).toHaveValue(note)
  await expect(page.locator('#full-name')).toHaveValue('B14 Donor')
})

test('B14-029 Member sample card fills payment fields without replacing contact details', async ({ page }) => {
  await checkout(page, false)
  await page.locator('#phone').fill('0901234567')
  await page.getByRole('button', { name: /Fill sample card/ }).click()
  await expect(page.getByPlaceholder('4242 4242 4242 4242')).toHaveValue('4242 4242 4242 4242')
  await expect(page.locator('#email')).toHaveValue(account('member').email)
  await expect(page.locator('#phone')).toHaveValue('0901234567')
  await expect(page.locator('#full-name')).toHaveValue('B14 Donor')
})

async function rejectCard(page: Page, placeholder: string, invalid: string, message: string) {
  await checkout(page)
  let sent = false
  await page.route(payments, route => { sent = true; return route.fulfill(outage) })
  await page.getByPlaceholder(placeholder, { exact: true }).fill(invalid)
  await pay(page)
  await expect(paymentAlert(page)).toContainText(message)
  await expect(paymentAlert(page).locator('[tabindex="-1"]')).toBeFocused()
  expect(sent).toBe(false)
}
test('B14-030 Member cannot pay with whitespace cardholder even with a valid card', async ({ page }) => {
  await rejectCard(page, 'MAYA THOMPSON', '   ', 'Please enter cardholder name.')
})

test('B14-031 Member expired sample card is rejected before checkout submission', async ({ page }) => {
  await rejectCard(page, '12/28', '01/21', 'Card has expired or expiry date format is invalid')
})

test('B14-032 Member short security code alone prevents submission', async ({ page }) => {
  await rejectCard(page, '888', '12', 'CVV security code must be 3 or 4 digits.')
})

test('B14-033 Member anonymous gift preserves cents and trimmed note without printing identity', async ({ page }) => {
  await checkout(page)
  const form = page.locator('#donor-information-form')
  await form.locator('input[type=checkbox]').last().check()
  const note = unique()
  await form.locator('textarea').fill('  ' + note + '  ')
  const { data, payload } = await complete(page)
  expect(payload).toMatchObject({ isAnonymous: true, notes: note, amount: 18.75 })
  expect(data.isAnonymous).toBe(true)
  await expect(receipt(page)).toContainText('$18.75')
  await expect(receipt(page)).not.toContainText('B14 Donor')
})

test('B14-034 Member retries after losing a successful payment response without a second charge', async ({ page }) => {
  await checkout(page)
  let committed = ''
  await page.route(payments, async route => {
    const response = await route.fetch()
    committed = (await response.json()).data?.transactionCode
    await route.fulfill(outage)
  }, { times: 1 })
  await pay(page)
  await expect(paymentAlert(page)).toBeVisible()
  expect(committed).toBeTruthy()
  const { data } = await complete(page)
  expect(data.transactionCode).toBe(committed)
  await page.goto('/profile')
  await page.getByRole('button', { name: /Donation History/ }).click()
  await expect(row(page, committed)).toHaveCount(1)
})

test('B14-035 Member changing the amount after a failed attempt starts a new payment intent', async ({ page }) => {
  await checkout(page)
  await page.route(payments, r => r.fulfill(outage), { times: 1 })
  const [failed] = await Promise.all([page.waitForResponse(payments), pay(page)])
  await expect(paymentAlert(page)).toBeVisible()
  const key = failed.request().postDataJSON().idempotencyKey
  expect(key).toBeTruthy()
  await page.locator('#donor-back-link').click()
  await page.locator('#custom-amount').fill('22.25')
  await page.locator('#continue-button').click()
  const { data, payload } = await complete(page)
  expect(data.amount).toBe(22.25)
  expect(payload.idempotencyKey).toBeTruthy()
  expect(payload.idempotencyKey).not.toBe(key)
})

test('B14-036 Member double confirmation sends one checkout request', async ({ page }) => {
  await checkout(page)
  const responses: Array<Promise<string>> = []
  await page.route(payments, async route => {
    const response = route.fetch()
    responses.push(response.then(async r => (await r.json()).data?.transactionCode))
    await route.fulfill({ response: await response })
  })
  const button = page.locator('#continue-payment-btn')
  await button.dblclick()
  await expect(receipt(page)).toContainText('$18.75')
  const mouseCodes = await Promise.all(responses)
  expect(mouseCodes, 'browser double click').toHaveLength(1)
  expect(mouseCodes[0]).toBeTruthy()

  await page.goto(donateUrl())
  await page.locator('#custom-amount').fill('19.25')
  await page.locator('#continue-button').click()
  await page.locator('#full-name').fill('B14 Donor')
  await page.locator('#email').fill(account('member').email)
  await page.getByRole('button', { name: /Fill sample card/ }).click()
  await button.evaluate(node => {
    const submit = node as HTMLButtonElement
    submit.click()
    submit.click()
  })
  await expect(receipt(page)).toContainText('$19.25')
  const codes = (await Promise.all(responses)).slice(1)
  expect(codes.every(Boolean)).toBe(true)
  await page.goto('/profile')
  await page.getByRole('button', { name: /Donation History/ }).click()
  await expect(row(page, codes[0])).toHaveCount(1)
  expect({ requests: codes.length, transactions: new Set(codes).size }, 'two synchronous submit events')
    .toEqual({ requests: 1, transactions: 1 })
})

test('B14-037 Member monthly invitation after one-time payment requires separate confirmation', async ({ page }) => {
  await checkout(page)
  await complete(page)
  let sent = false
  await page.route(payments, r => { sent = true; return r.fulfill(outage) })
  await page.getByRole('button', { name: /Make a Monthly Pledge/ }).click()
  await expect(page.locator('#custom-amount')).toBeVisible()
  await expect(page.getByText(/Switched to Monthly Pledge/)).toBeVisible()
  expect(sent).toBe(false)
})

test('B14-038 Member copies only the public campaign checkout link from the receipt', async ({ page }) => {
  await checkout(page)
  await complete(page)
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (url: string) => { document.body.dataset.shared = url } } })
  })
  await page.getByRole('button', { name: 'Copy Link' }).click()
  await expect(page.locator('body')).toHaveAttribute('data-shared', new URL(donateUrl(), page.url()).href)
})

const search = (page: Page) => page.getByPlaceholder('Search programmes, location, partner...')
const card = (page: Page, title: string) => page.locator('article').filter({ hasText: title })
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })
test('B14-039 Guest finds an ongoing programme by a padded Unicode location and status', async ({ page, request }) => {
  const item = await programme(request, 'Ongoing')
  await page.goto('/programmes')
  await search(page).fill('  ' + item.location.toUpperCase() + '  ')
  await page.getByRole('button', { name: /^Active Now/ }).click()
  await expect(card(page, item.title)).toBeVisible()
  await expect(page.locator('article')).toHaveCount(1)
})

test('B14-040 Guest can find an upcoming programme by NGO and clear conflicting filters', async ({ page, request }) => {
  const item = await programme(request)
  await page.goto('/programmes')
  await search(page).fill(item.owner.name)
  await expect(card(page, item.title)).toBeVisible()
  await page.getByRole('button', { name: /^Active Now/ }).click()
  await expect(page.getByText('No matching programmes')).toBeVisible()
  await page.getByRole('button', { name: 'Clear Filters' }).click()
  await expect(search(page)).toHaveValue('')
  await expect(card(page, item.title)).toBeVisible()
})

test('B14-041 Guest opens a programme from a description search and returns to the filtered list', async ({ page, request }) => {
  const item = await programme(request)
  await page.goto('/programmes')
  await search(page).fill(item.description)
  await card(page, item.title).getByRole('button', { name: 'Details' }).click()
  await expect(page).toHaveURL(url => url.searchParams.get('programmeId') === String(item.id))
  await page.getByRole('button', { name: 'Close', exact: true }).last().click()
  await expect(page).toHaveURL(url => !url.searchParams.has('programmeId'))
  await expect(search(page)).toHaveValue(item.description)
})

test('B14-042 Guest can inspect a completed programme but neither entry point permits joining', async ({ page, request }) => {
  const item = await programme(request, 'Completed')
  await page.goto('/programmes')
  const result = card(page, item.title)
  await expect(result.getByRole('button', { name: 'Completed' })).toBeDisabled()
  await result.getByRole('button', { name: 'Details' }).click()
  await expect(page.getByRole('button', { name: 'Close', exact: true }).last()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Join Now' })).toHaveCount(0)
})

test('B14-043 Guest dismisses an obsolete programme link without losing unrelated query parameters', async ({ page }) => {
  await page.goto('/programmes?programmeId=2147483647&source=mail')
  await expect(page.getByRole('alert').filter({ hasText: 'This programme is no longer listed.' })).toBeVisible()
  await page.getByRole('button', { name: 'Dismiss', exact: true }).click()
  await expect(page).toHaveURL(/\/programmes\?source=mail$/)
})

test('B14-044 Guest retries unavailable programme details without losing the direct link', async ({ page, request }) => {
  const item = await programme(request)
  const path = '**/api/content/programmes*'
  await page.route(path, r => r.fulfill(outage))
  await page.goto('/programmes?programmeId=' + item.id)
  await expect(page.getByText('Unable to load programmes.')).toBeVisible()
  await expect(page.getByText(/This programme is no longer listed/)).toHaveCount(0)
  await page.unroute(path)
  await page.getByRole('button', { name: 'Try Again' }).first().click()
  await expect(page.getByRole('button', { name: 'Join Now' })).toBeVisible()
  await expect(page).toHaveURL(url => url.searchParams.get('programmeId') === String(item.id))
})

test('B14-045 Guest joining from programme detail resumes with the correct verified email', async ({ page, request }) => {
  const item = await programme(request)
  await page.goto('/programmes?programmeId=' + item.id)
  await page.getByRole('button', { name: 'Join Now' }).click()
  await expect(page).toHaveURL(url => url.pathname === '/login')
  await page.locator('#email').fill(account('memberB').email)
  await page.locator('#password').fill(account('memberB').password)
  await page.locator('form button[type=submit]').click()
  await expect(page).toHaveURL(url => url.searchParams.get('join') === String(item.id))
  await expect(joinForm(page).locator('input[type=email]')).toHaveValue(account('memberB').email)
})

test('B14-046 Guest mobile details survive refresh and close via Escape', async ({ page, request }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  const item = await programme(request)
  await page.goto('/programmes?programmeId=' + item.id)
  const join = page.getByRole('button', { name: 'Join Now' })
  await expect(join).toBeVisible()
  await page.reload()
  await expect(join).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(join).toBeHidden()
  await expect(page).toHaveURL(url => !url.searchParams.has('programmeId'))
})

test('B14-047 Guest sponsor description search also filters the NGO section', async ({ page, request }) => {
  const item = await partner(request)
  const org = await ngo(request)
  await page.goto('/partners')
  await expect(heading(page, org.name)).toBeVisible()
  await page.getByRole('searchbox').fill(item.description.toLowerCase())
  await expect(heading(page, item.name)).toBeVisible()
  await expect(page.getByText('No matching NGO partners.')).toBeVisible()
  await expect(heading(page, org.name)).toHaveCount(0)
})

test('B14-048 Guest cannot reveal an inactive NGO by entering its exact name', async ({ page, request }) => {
  const hidden = await ngo(request, false)
  const visible = await ngo(request)
  await page.goto('/partners')
  await expect(heading(page, visible.name)).toBeVisible()
  await page.getByRole('searchbox').fill(hidden.name)
  await expect(page.getByText('No matching NGO partners.')).toBeVisible()
  await expect(heading(page, hidden.name)).toHaveCount(0)
})

test('B14-049 Guest NGO directory remains usable while sponsors recover', async ({ page, request }) => {
  const org = await ngo(request)
  const sponsor = await partner(request)
  const path = '**/api/content/partners*'
  await page.route(path, r => r.fulfill(outage))
  await page.goto('/partners')
  await expect(page.getByText('Unable to load sponsoring partners.')).toBeVisible()
  await expect(heading(page, org.name)).toBeVisible()
  await page.unroute(path)
  await page.getByRole('button', { name: 'Try Again' }).first().click()
  await expect(heading(page, sponsor.name)).toBeVisible()
})

test('B14-050 Guest keeps a sponsor search when retrying a failed NGO list', async ({ page, request }) => {
  const sponsor = await partner(request)
  await ngo(request)
  const path = '**/api/content/ngos*'
  await page.route(path, r => r.fulfill(outage))
  await page.goto('/partners')
  await expect(page.getByText('Unable to load NGO partners.')).toBeVisible()
  await page.getByRole('searchbox').fill(sponsor.name)
  await expect(heading(page, sponsor.name)).toBeVisible()
  await page.unroute(path)
  await page.getByRole('button', { name: 'Try Again' }).first().click()
  await expect(page.getByText('No matching NGO partners.')).toBeVisible()
  await expect(page.getByRole('searchbox')).toHaveValue(sponsor.name)
  await expect(heading(page, sponsor.name)).toBeVisible()
})
