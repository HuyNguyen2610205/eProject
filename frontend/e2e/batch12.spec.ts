import { randomUUID } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { loginViaUi, scopedEmail } from './helpers'
import type { SeedManifest } from './seed'

function seed(): SeedManifest {
  const value = process.env.E2E_SEED_MANIFEST
  if (!value || !process.env.E2E_TEST_RUN_ID) throw new Error('B12 requires the isolated E2E seed')
  return JSON.parse(value)
}

async function visit(page: Page, role: 'admin' | 'philanthropist' | 'memberB', path: string) {
  const account = role === 'admin'
    ? { email: process.env.E2E_ADMIN_EMAIL!, password: process.env.E2E_ADMIN_PASSWORD! }
    : seed().accounts[role]
  await loginViaUi(page, account.email, account.password)
  await page.goto(path)
}

test.beforeEach(async ({ page }) => {
  seed()
  await page.addInitScript(() => localStorage.setItem('rooted_together_language', 'en'))
})

const outage = { status: 503, json: { success: false, message: 'Temporary test outage' } }

async function ledger(page: Page) {
  await visit(page, 'admin', '/admin/donations')
  await page.getByRole('button', { name: 'Transaction ledger' }).click()
  await expect(page.getByRole('button', { name: 'View donation receipt' }).first()).toBeVisible()
}

test('B12-016 Admin filters pending payments without offering a receipt', async ({ page }) => {
  await ledger(page)
  await page.getByRole('combobox', { name: 'Status' }).selectOption('Pending')
  await expect(page.getByRole('row').filter({ hasText: 'Pending' }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'View donation receipt' })).toHaveCount(0)
  await expect(page.getByLabel('No receipt available').first()).toBeVisible()
})

test('B12-017 Admin restores first ledger page on changing status', async ({ page }) => {
  await ledger(page)
  const previous = page.getByRole('button', { name: 'Previous', exact: true })
  await expect(previous).toBeDisabled()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(previous).toBeEnabled()
  await page.getByRole('combobox', { name: 'Status' }).selectOption('Successful')
  await expect(previous).toBeDisabled()
  await expect(page.getByRole('button', { name: 'View donation receipt' }).first()).toBeVisible()
})

test('B12-018 Admin opens and closes a ledger receipt without leaving the list', async ({ page }) => {
  await ledger(page)
  await page.getByRole('button', { name: 'View donation receipt' }).first().click()
  const dialog = page.getByRole('dialog', { name: 'View donation receipt' })
  await expect(dialog).toBeVisible()
  await dialog.locator('button[aria-label="Close"]').click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Transaction ledger' })).toHaveAttribute('aria-pressed', 'true')
})

test('B12-019 Admin exports a nonempty CSV for the current page', async ({ page }) => {
  await ledger(page)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export this page' }).click(),
  ])
  expect(download.suggestedFilename()).toBe('transactions-page-1.csv')
  const rows = (await readFile(await download.path(), 'utf8')).trim().split(/\r?\n/)
  expect(rows.length).toBeGreaterThan(1)
  expect(rows[0]).toContain('Transaction code')
})

test('B12-020 Admin can recover from an empty donor search', async ({ page }) => {
  await visit(page, 'admin', '/admin/donations')
  const input = page.locator('#donor-search')
  await input.fill('no-match-' + process.env.E2E_TEST_RUN_ID)
  await input.press('Enter')
  await expect(page.getByText('No donors match the current filters.')).toBeVisible()
  await input.clear()
  await input.press('Enter')
  await expect(page.locator('button[aria-controls^="donor-history-"]').first()).toBeVisible()
  const tableRegion = page.locator('div[role="region"]:has(table)').first()
  for (const width of [360, 768]) {
    await page.setViewportSize({ width, height: 800 })
    await expect.poll(() => page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth
    )).toBeLessThanOrEqual(0)
    await expect.poll(() => tableRegion.evaluate(el => {
      el.scrollLeft = el.scrollWidth
      return el.scrollLeft
    })).toBeGreaterThan(0)
  }
})

test('B12-021 Admin can expand one donor history and collapse it', async ({ page }) => {
  await visit(page, 'admin', '/admin/donations')
  const toggle = page.locator('button[aria-controls^="donor-history-"]').first()
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  const history = page.getByRole('region', { name: 'Successful contributions' })
  await expect(history.getByRole('listitem').first()).toBeVisible()
  await toggle.click()
  await expect(history).toHaveCount(0)
})

test('B12-022 Admin can cancel pause without changing public availability', async ({ page, request }) => {
  await visit(page, 'admin', '/admin/campaigns')
  await page.getByRole('searchbox', { name: 'Search campaigns' }).fill('E2E seed ACTIVE')
  const row = page.getByRole('row').filter({ hasText: 'E2E seed ACTIVE' })
  await row.getByRole('button', { name: 'Pause' }).click()
  const dialog = page.getByRole('alertdialog')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toHaveCount(0)
  const detail = await request.get('/api/donations/campaigns/' + seed().campaigns.ACTIVE)
  expect((await detail.json()).data.status).toBe('ACTIVE')
})

test('B12-023 Admin archived detail keeps history but has no public shortcut', async ({ page }) => {
  await visit(page, 'admin', '/admin/campaigns/' + seed().campaigns.ARCHIVED)
  await expect(page.getByText('Chi tiết chiến dịch · Đã lưu trữ')).toBeVisible()
  await expect(page.getByText('Lưu trữ · Đã lưu trữ')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Xem trang công khai' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Quay lại danh sách' }).click()
  await expect(page).toHaveURL(/\/admin\/campaigns$/)
})

test('B12-024 Admin retries history after an outage without losing the completed report', async ({ page }) => {
  const path = '**/api/donations/campaigns/admin/' + seed().campaigns.COMPLETED + '/status-history*'
  await page.route(path, route => route.fulfill(outage))
  await visit(page, 'admin', '/admin/campaigns/' + seed().campaigns.COMPLETED + '?report=1')
  const alert = page.getByRole('alert').filter({ hasText: 'Không tải được lịch sử' })
  await expect(alert).toBeVisible()
  await expect(page.getByText('Báo cáo chiến dịch · Đã kết thúc')).toBeVisible()
  await page.unroute(path)
  await alert.getByRole('button', { name: 'Thử lại' }).click()
  await expect(page.getByText('Kết thúc · Đã kết thúc')).toBeVisible()
})

async function proposal(page: Page) {
  await visit(page, 'philanthropist', '/philanthropist')
  await page.getByRole('button', { name: 'Propose Campaign' }).click()
  const form = page.locator('form').filter({ has: page.locator('textarea') })
  const name = 'B12 library ' + randomUUID()
  await form.locator('input[type=text]').fill(name)
  await form.locator('textarea').fill('New books and equipment for a community library.')
  return { form, name, submit: form.getByRole('button', { name: 'Submit Proposal to Admin' }) }
}

test('B12-025 Philanthropist sees validation on a whitespace-only proposal', async ({ page }) => {
  const { form, submit } = await proposal(page)
  await form.locator('textarea').fill('   ')
  await submit.click()
  await expect(page.getByText('Please fill in both campaign title and description.')).toBeVisible()
  await expect(form).toBeVisible()
})

test('B12-026 Philanthropist proposal rejects malformed cover URLs before submission', async ({ page }) => {
  const { form, submit } = await proposal(page)
  const url = form.locator('input[type=url]')
  await url.fill('not a valid url')
  await submit.click()
  await expect(url).toBeFocused()
  expect(await url.evaluate((node: HTMLInputElement) => node.validity.typeMismatch)).toBe(true)
})

test('B12-027 Philanthropist cancels a mobile proposal without publishing it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const { form, name } = await proposal(page)
  await form.getByRole('button', { name: 'Cancel' }).click()
  await expect(form).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Propose Campaign' })).toBeVisible()
  await expect(page.getByRole('heading', { name })).toHaveCount(0)
})

test('B12-028 Philanthropist keeps the proposal draft after a service error', async ({ page }) => {
  const { form, name, submit } = await proposal(page)
  await page.route('**/api/donations/campaigns', route =>
    route.request().method() === 'POST' ? route.fulfill(outage) : route.continue())
  await Promise.all([page.waitForResponse(r => r.status() === 503 && r.url().endsWith('/campaigns')), submit.click()])
  await expect(submit).toBeEnabled()
  await expect(form.locator('input[type=text]')).toHaveValue(name)
  await expect(form.locator('textarea')).toHaveValue(/community library/)
})

test('B12-029 Philanthropist sees a rejected proposal after admin review', async ({ page, request }) => {
  const { name, submit } = await proposal(page)
  const [created] = await Promise.all([
    page.waitForResponse(r => r.request().method() === 'POST' && r.url().endsWith('/api/donations/campaigns')),
    submit.click(),
  ])
  const id = (await created.json()).data.id
  await expect(page.getByRole('heading', { name })).toBeVisible()
  const admin = await request.post('/api/auth/login', { data: {
    email: process.env.E2E_ADMIN_EMAIL, password: process.env.E2E_ADMIN_PASSWORD,
  } })
  const review = await request.put('/api/donations/campaigns/' + id + '/reject', {
    headers: { Authorization: 'Bearer ' + (await admin.json()).data.accessToken },
  })
  expect(review.ok()).toBeTruthy()
  await page.reload()
  const row = page.getByRole('heading', { name }).locator('..')
  await expect(row).toContainText('Rejected')
  expect((await request.get('/api/donations/campaigns/' + id)).status()).toBe(404)
})

test('B12-030 Philanthropist campaign outage leaves the impact report usable', async ({ page }) => {
  const path = '**/api/donations/campaigns/my*'
  await page.route(path, route => route.fulfill(outage))
  await visit(page, 'philanthropist', '/philanthropist')
  await expect(page.getByText('Unable to load your campaigns.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Honorary Certificate' })).toBeEnabled()
  await page.unroute(path)
  const [response] = await Promise.all([
    page.waitForResponse(r => r.url().includes('/api/donations/campaigns/my') && r.ok()), page.reload(),
  ])
  expect((await response.json()).success).toBe(true)
  await expect(page.getByText('Unable to load your campaigns.')).toHaveCount(0)
})

test('B12-031 Philanthropist already approved can return to hub without applying twice', async ({ page }) => {
  await visit(page, 'philanthropist', '/philanthropist/register')
  await expect(page.locator('#philanthropist-bio')).toHaveCount(0)
  await page.getByRole('button', { name: /workspace|dashboard|hub/i }).first().click()
  await expect(page.getByRole('button', { name: 'Honorary Certificate' })).toBeVisible()
})

test('B12-032 Philanthropist certificate code agrees with the signed-in impact report', async ({ page }) => {
  const [report] = await Promise.all([
    page.waitForResponse(r => r.url().includes('/impact-summary') && r.ok()),
    visit(page, 'philanthropist', '/philanthropist'),
  ])
  const impact = (await report.json()).data
  expect(impact.donorEmail).toBe(seed().accounts.philanthropist.email)
  await page.getByRole('button', { name: 'Honorary Certificate' }).click()
  await expect(page.getByRole('dialog').getByText(impact.certificateCode, { exact: true })).toBeVisible()
})

async function profile(page: Page) {
  await visit(page, 'memberB', '/profile')
  await expect(page.locator('#prof-email')).toHaveValue(seed().accounts.memberB.email)
}

async function checkout(page: Page, amount: string) {
  await visit(page, 'memberB', '/donate?causeId=' + seed().campaigns.ACTIVE)
  await page.locator('#custom-amount').fill(amount)
  await page.locator('#continue-button').click()
}

test('B12-033 Member cannot save a whitespace-only name', async ({ page }) => {
  await profile(page)
  await page.locator('#prof-fullname').fill('   ')
  await page.getByRole('button', { name: 'Save Profile Information' }).click()
  await expect(page.getByText('Please enter your full name.')).toBeVisible()
  await page.reload()
  await expect(page.locator('#prof-fullname')).toHaveValue('E2E memberB')
})

test('B12-034 Member phone validation blocks too few digits', async ({ page }) => {
  await profile(page)
  await page.locator('#prof-phone').fill('1234567')
  await page.getByRole('button', { name: 'Save Profile Information' }).click()
  await expect(page.getByText('Phone number is invalid (8–15 digits).')).toBeVisible()
  await expect(page.locator('#prof-email')).toBeDisabled()
})

test('B12-035 Member saves a Unicode occupation and reads it after reload', async ({ page }) => {
  await profile(page)
  const occupation = page.locator('#prof-occupation')
  const original = await occupation.inputValue()
  async function save(value: string) {
    await occupation.fill(value)
    const [response] = await Promise.all([
      page.waitForResponse(r => r.request().method() === 'PUT' && r.url().endsWith('/api/auth/profile')),
      page.getByRole('button', { name: 'Save Profile Information' }).click(),
    ])
    expect(response.ok()).toBeTruthy()
  }
  try {
    await save('  Giáo viên  ')
    await page.reload()
    await expect(occupation).toHaveValue('Giáo viên')
  } finally { await save(original) }
})

test('B12-036 Member switches from empty events back to account settings', async ({ page }) => {
  await profile(page)
  await page.getByRole('button', { name: /Registered Events/ }).click()
  await expect(page.getByText('No registered events yet')).toBeVisible()
  await page.getByRole('button', { name: 'Account & Security' }).click()
  await expect(page.locator('#prof-email')).toHaveValue(seed().accounts.memberB.email)
})

test('B12-037 Member history outage is distinguishable from an empty ledger', async ({ page }) => {
  const path = '**/api/donations/my-history*'
  await page.route(path, route => route.fulfill(outage))
  await profile(page)
  await page.getByRole('button', { name: /Donation History/ }).click()
  const alert = page.getByRole('alert').filter({ hasText: 'Your donation history and totals are unavailable' })
  await expect(alert).toBeVisible()
  await expect(page.getByText('No donation records found yet')).toHaveCount(0)
  await page.unroute(path)
  await alert.getByRole('button', { name: 'Try Again' }).click()
  await expect(page.getByText('No donation records found yet')).toBeVisible()
})

test('B12-038 Member can correct subminimum amount before entering card details', async ({ page }) => {
  await checkout(page, '0.50')
  await expect(page.locator('#amount-error')).toContainText('at least $1')
  await page.locator('#custom-amount').fill('1.00')
  await page.locator('#continue-button').click()
  await expect(page.locator('#donor-information-form')).toBeVisible()
})

test('B12-039 Member cannot silently round a payment with three fractional digits', async ({ page }) => {
  await checkout(page, '12.345')
  await expect(page.locator('#amount-error')).toContainText('two decimal places')
  await expect(page.locator('#donor-information-form')).toHaveCount(0)
})

async function contact(page: Page, email: string, subject: string) {
  const form = page.locator('form').filter({ has: page.locator('textarea') })
  await form.locator('input').first().fill('B12 Support')
  await form.locator('input[type=email]').fill(email)
  await form.locator('input').last().fill(subject)
  await form.locator('textarea').fill('Can I receive an update on the programme?')
  return form.locator('button[type=submit]')
}

test('B12-040 Member support submission is linked to their verified profile', async ({ page }) => {
  await visit(page, 'memberB', '/contact')
  const user = seed().accounts.memberB
  const submit = await contact(page, user.email, 'B12 profile assistance')
  const [sent] = await Promise.all([
    page.waitForResponse(r => r.url().endsWith('/api/content/queries') && r.request().method() === 'POST'),
    submit.click(),
  ])
  expect(sent.ok()).toBeTruthy()
  const ticket = (await sent.json()).data
  const [profileResponse] = await Promise.all([
    page.waitForResponse(r => r.url().endsWith('/api/auth/profile') && r.ok()), page.goto('/profile'),
  ])
  expect(ticket.userId).toBeTruthy()
  expect(ticket.userId).toBe((await profileResponse.json()).data.userId)
})

test('B12-041 Member logout invalidates profile access after direct navigation', async ({ page }) => {
  await profile(page)
  await page.locator('main').getByRole('button', { name: 'Logout', exact: true }).first().click()
  await expect(page).toHaveURL(/\/login/)
  await page.goto('/profile')
  await expect(page.locator('#email')).toBeVisible()
  await expect(page.locator('#prof-email')).toHaveCount(0)
})

test('B12-042 Guest admin deep link redirects to sign-in without exposing the ledger', async ({ page }) => {
  await page.goto('/admin/donations')
  await expect(page).toHaveURL(/\/login/)
  await expect(page.locator('#email')).toBeVisible()
  await expect(page.locator('#donor-search')).toHaveCount(0)
})

test('B12-043 Guest can reset a failed campaign search', async ({ page }) => {
  await page.goto('/campaigns')
  const input = page.getByPlaceholder('Search campaigns by keyword, mission or region...')
  await expect(page.locator('main article').first()).toBeVisible()
  await input.fill('B12-missing-' + process.env.E2E_TEST_RUN_ID)
  await expect(page.getByText('No matching campaigns found')).toBeVisible()
  await page.getByRole('button', { name: 'Reset filters' }).click()
  await expect(input).toHaveValue('')
  await expect(page.locator('main article').first()).toBeVisible()
})

test('B12-044 Guest legacy causes link reaches a searchable public campaign list', async ({ page }) => {
  await page.goto('/causes')
  await expect(page).toHaveURL(/\/campaigns$/)
  await page.getByPlaceholder('Search campaigns by keyword, mission or region...').fill('E2E seed PAUSED')
  const card = page.locator('article').filter({ hasText: 'E2E seed PAUSED' })
  await expect(card.getByRole('button', { name: 'Paused' })).toBeDisabled()
  await card.getByRole('link', { name: 'Details' }).click()
  await expect(page.getByRole('heading', { name: /E2E seed PAUSED/ })).toBeVisible()
})

test('B12-045 Guest direct draft link conceals the campaign and provides a way back', async ({ page }) => {
  await page.goto('/campaigns/' + seed().campaigns.DRAFT)
  await expect(page.getByRole('heading', { name: 'Campaign Not Found' })).toBeVisible()
  await expect(page.getByText(/E2E seed DRAFT/)).toHaveCount(0)
  await page.locator('main a[href="/campaigns"]').first().click()
  await expect(page).toHaveURL(/\/campaigns$/)
})

test('B12-046 Guest switches FAQ answers without leaving stale content expanded', async ({ page }) => {
  await page.goto('/contact')
  const question = page.getByRole('button', { name: 'How do I receive my donation confirmation?' })
  await expect(page.getByText(/held in an escrow account/)).toBeVisible()
  await question.click()
  await expect(page.getByText(/held in an escrow account/)).toHaveCount(0)
  const answer = page.getByText(/you receive a confirmation email/i)
  await expect(answer).toBeVisible()
  await question.click()
  await expect(answer).toHaveCount(0)
})

test('B12-047 Guest can retry contact after a transient submission outage', async ({ page }) => {
  await page.goto('/contact')
  const path = '**/api/content/queries'
  await page.route(path, route => route.fulfill(outage))
  const subject = 'B12 guest help ' + randomUUID()
  const submit = await contact(page, 'b12@example.test', subject)
  await Promise.all([page.waitForResponse(r => r.status() === 503 && r.url().endsWith('/queries')), submit.click()])
  await expect(submit).toBeEnabled()
  await expect(page.locator('form input').last()).toHaveValue(subject)
  await page.unroute(path)
  const [sent] = await Promise.all([
    page.waitForResponse(r => r.url().endsWith('/api/content/queries') && r.request().method() === 'POST'), submit.click(),
  ])
  expect(sent.ok()).toBeTruthy()
  const ticket = (await sent.json()).data
  expect(ticket.subject).toBe(subject)
  expect(ticket.userId).toBeFalsy()
})

async function registration(page: Page, confirm: string) {
  await page.goto('/register')
  await page.locator('#fullName').fill('B12 Applicant')
  await page.locator('#reg-email').fill(scopedEmail('b12'))
  await page.locator('#reg-password').fill('Fixture-B12!qa')
  await page.locator('#reg-confirm-password').fill(confirm)
  return page.locator('form button[type=submit]')
}

test('B12-048 Guest cannot register without accepting the terms', async ({ page }) => {
  const submit = await registration(page, 'Fixture-B12!qa')
  await submit.click()
  await expect(page.getByText('You must agree to the Terms of Service and Privacy Policy.')).toBeVisible()
  await expect(page.locator('#agree-terms')).not.toBeChecked()
})

test('B12-049 Guest gets inline registration feedback for mismatched passwords', async ({ page }) => {
  const submit = await registration(page, 'Other-B12!qa')
  await page.locator('#agree-terms').check()
  await submit.click()
  await expect(page.getByText('Confirmation password does not match.')).toBeVisible()
  await expect(page).toHaveURL(/\/register$/)
})

test('B12-050 Guest incomplete email verification link shows recovery instructions', async ({ page }) => {
  await page.goto('/verify-email?userId=00000000-0000-0000-0000-000000000000')
  await expect(page.getByText(/verification link is missing UserId or Token/i)).toBeVisible()
  const login = page.getByRole('link', { name: 'Proceed to Sign In' })
  await expect(login).toBeVisible()
  await expect(login).toHaveAttribute('href', '/login')
})
