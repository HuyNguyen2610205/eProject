import { expect, test, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { loginViaUi } from './helpers'

const slug = 'our-team'
const endpoint = '/api/content/about/' + slug
const article = '/about/' + slug
const editor = '/admin/about'
const title = (page: Page) => page.locator('#cms-title')
const select = async (page: Page) => {
  await page.getByRole('button').filter({ hasText: '/' + slug }).click()
  await expect(title(page)).not.toHaveValue('')
}
const login = (page: Page) => loginViaUi(page, process.env.E2E_ADMIN_EMAIL!, process.env.E2E_ADMIN_PASSWORD!)
test.beforeEach(async ({ page }) => {
  if (!process.env.E2E_SEED_MANIFEST || !process.env.E2E_TEST_RUN_ID ||
      !process.env.E2E_ADMIN_EMAIL || !process.env.E2E_ADMIN_PASSWORD) throw Error('B18 requires isolated CMS seed')
  await page.addInitScript(() => localStorage.setItem('rooted_together_language', 'en'))
  await login(page)
  await page.goto(editor)
  await select(page)
})

async function save(page: Page, value: string, published = true) {
  await title(page).fill(value)
  await page.getByRole('checkbox').setChecked(published)
  const response = page.waitForResponse(r => r.url().endsWith(endpoint) && r.request().method() === 'PUT')
  await page.getByRole('button', { name: /Save Page|Lưu nội dung/i }).click()
  expect((await response).ok()).toBeTruthy()
  await expect(page.getByRole('heading', { name: value, exact: true })).toBeVisible()
}

// Restore the seeded article even if the browser tab under test disappears.
async function withArticle(page: Page, check: (name: string) => Promise<void>) {
  const original = await page.request.get(endpoint)
  expect(original.ok()).toBeTruthy()
  const { title, content, bannerUrl } = (await original.json()).data
  try {
    await check('B18-' + randomUUID())
  } finally {
    const auth = await page.request.post('/api/auth/login', { data: {
      email: process.env.E2E_ADMIN_EMAIL, password: process.env.E2E_ADMIN_PASSWORD,
    } })
    expect(auth.ok()).toBeTruthy()
    const restore = await page.request.put(endpoint, {
      headers: { Authorization: 'Bearer ' + (await auth.json()).data.accessToken },
      data: { title, content, bannerUrl, isPublished: true },
    })
    expect(restore.ok()).toBeTruthy()
    expect((await (await page.request.get(endpoint)).json()).data.title).toBe(title)
  }
}

test('B18-045 Closed guest tab before admin save can be replaced without losing publication', async ({ page, browser }) => {
  const guests = await browser.newContext()
  try {
    const old = await guests.newPage()
    await old.close()
    await withArticle(page, async name => {
      await save(page, name)
      const fresh = await guests.newPage()
      await fresh.goto(article)
      await expect(fresh.getByRole('heading', { name })).toBeVisible()
      expect((await fresh.request.get('/api/content/about/admin')).status()).toBe(401)
    })
  } finally { await guests.close() }
})

test('B18-046 Reopened admin tab restores session but discards unsaved local edits', async ({ page, context }) => {
  const stored = await title(page).inputValue()
  await title(page).fill('Uncommitted draft')
  const replacement = await context.newPage()
  await page.close()
  await replacement.goto(editor)
  await select(replacement)
  await expect(title(replacement)).toHaveValue(stored)
})

test('B18-047 Missing session cookie after reload requires login before reopening editor', async ({ page, context }) => {
  const stored = await title(page).inputValue()
  await context.clearCookies()
  await page.reload()
  await expect(page).toHaveURL(url => url.pathname === '/login')
  await expect(title(page)).toHaveCount(0)
  await login(page)
  await page.goto(editor)
  await select(page)
  await expect(title(page)).toHaveValue(stored)
})

test('B18-048 Lost response after committed CMS write recovers on reload without duplicate submission', async ({ page }) => {
  await withArticle(page, async name => {
    let writes = 0
    await page.route('**' + endpoint, async route => {
      if (route.request().method() !== 'PUT') return route.continue()
      writes++
      const result = await route.fetch()
      expect(result.ok()).toBeTruthy()
      await route.abort('connectionreset')
    })
    await title(page).fill(name)
    const failed = page.waitForEvent('requestfailed', r => r.url().endsWith(endpoint) && r.method() === 'PUT')
    await page.getByRole('button', { name: /Save Page/i }).click()
    await failed
    await page.reload()
    await select(page)
    await expect(title(page)).toHaveValue(name)
    expect(writes).toBe(1)
  })
})

test('B18-049 Fresh guest context after unpublish cannot retrieve previously visible article', async ({ page, browser }) => {
  const before = await browser.newPage()
  try {
    await before.goto(article)
    await expect(before.getByRole('heading', { name: await title(page).inputValue(), exact: true })).toBeVisible()
  } finally { await before.close() }
  await withArticle(page, async name => {
    await save(page, name, false)
    const after = await browser.newPage()
    try {
      const hidden = after.waitForResponse(r => r.url().endsWith(endpoint))
      await after.goto(article)
      expect((await hidden).status()).toBe(404)
      await expect(after.getByRole('heading', { name: /Page Not Found|Không tìm thấy trang/i })).toBeVisible()
      await expect(after.getByText(name)).toHaveCount(0)
    } finally { await after.close() }
  })
})

test('B18-050 Offline editor queues one write and publishes the retained draft on reconnect', async ({ page, context }) => {
  await withArticle(page, async name => {
    await title(page).fill(name)
    const button = page.getByRole('button', { name: /Save Page/i })
    let writes = 0
    page.on('request', r => {
      if (r.url().endsWith(endpoint) && r.method() === 'PUT') writes++
    })
    await context.setOffline(true)
    try {
      await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false)
      await button.click()
      await expect(button).toBeDisabled()
      await expect(title(page)).toHaveValue(name)
      expect(writes).toBe(0)
    } finally {
      await context.setOffline(false)
    }
    await expect(button).toBeEnabled()
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    expect((await (await page.request.get(endpoint)).json()).data.title).toBe(name)
    expect(writes).toBe(1)
  })
})
