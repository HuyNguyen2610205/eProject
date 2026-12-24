import { expect, test } from '@playwright/test'
import { E2E_TEST_RUN_ID, loginViaUi } from '../helpers'

test('admin content lists match the Gateway after create, delete and reload; guests see real programmes', async ({ page, browser }) => {
  test.setTimeout(120_000) // CRUD and reload on two admin lists, then a separate guest session.
  const email = process.env.E2E_ADMIN_EMAIL
  const password = process.env.E2E_ADMIN_PASSWORD
  if (!email || !password) {
    if (process.env.CI || process.env.E2E_REQUIRE_ADMIN === 'true') throw new Error('Admin credentials required')
    test.skip(true, 'Requires a test admin')
    return
  }

  await loginViaUi(page, email, password)
  for (const gallery of [false, true]) {
    const collection = gallery ? 'galleries' : 'partners'
    const endpoint = '/api/content/' + collection
    const title = E2E_TEST_RUN_ID + '-' + collection
    const list = async () => {
      const response = await page.request.get(endpoint)
      expect(response.ok()).toBeTruthy()
      return (await response.json()).data as { id: number, title?: string, name?: string }[]
    }
    const publicBefore = await list()
    const adminList = page.waitForResponse(response => {
      const url = new URL(response.url())
      return response.ok() && url.pathname === endpoint && (gallery || url.searchParams.get('includeInactive') === 'true')
    })
    await page.goto(gallery ? '/admin/gallery' : '/admin/partners')
    const adminCount = (await (await adminList).json()).data.length
    const deleteButtons = gallery ? page.getByTitle('Xóa ảnh') : page.getByRole('button', { name: /^(Delete|Xóa) /i })
    await expect(deleteButtons).toHaveCount(adminCount)
    await page.getByRole('button', { name: gallery ? /Thêm ảnh mới|Upload Photo/i : /Thêm đối tác|Add Partner/i }).click()
    await page.locator(gallery ? '#gallery-title' : '#partner-name').fill(title)
    await page.locator(gallery ? '#gallery-image' : '#partner-logo').fill(new URL('/classroom-library.jpg', page.url()).href)
    await page.getByRole('dialog').locator('button[type=submit]').click()
    await expect(page.getByText(title, { exact: true })).toBeVisible()
    const saved = (await list()).find(row => (row.name ?? row.title) === title)
    expect(saved).toBeDefined()
    if (gallery) {
      await page.locator('div.group').filter({ has: page.getByRole('heading', { name: title }) }).getByTitle('Xóa ảnh').click()
    } else {
      await page.getByRole('button', { name: new RegExp('^(Xóa|Delete) ' + title + '$') }).click()
    }
    const deleted = page.waitForResponse(response => response.request().method() === 'DELETE' && response.url().endsWith(endpoint + '/' + saved!.id))
    await page.getByRole('dialog').getByRole('button', { name: /Xóa|Delete/i }).click()
    expect((await deleted).ok()).toBeTruthy()
    await expect(page.getByText(title, { exact: true })).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('button', { name: gallery ? /Thêm ảnh mới|Upload Photo/i : /Thêm đối tác|Add Partner/i })).toBeVisible()
    expect((await list()).map(row => row.id)).toEqual(publicBefore.map(row => row.id))
    await expect(deleteButtons).toHaveCount(adminCount)
    if (adminCount === 0) {
      await expect(page.getByText(gallery ? /Chưa có ảnh|No photos yet/ : /Hãy thêm đối tác tài trợ đầu tiên|Add your first sponsoring partner/)).toBeVisible()
    }
  }

  const guest = await browser.newContext()
  try {
    const guestPage = await guest.newPage()
    const loaded = guestPage.waitForResponse(response => new URL(response.url()).pathname === '/api/content/programmes')
    await guestPage.goto('/programmes')
    const response = await loaded
    expect(response.ok()).toBeTruthy()
    const programmes = (await response.json()).data as { title: string }[]
    await expect(guestPage.locator('article')).toHaveCount(programmes.length)
    for (const programme of programmes) {
      await expect(guestPage.locator('article').getByRole('heading', { name: programme.title, exact: true })).toBeVisible()
    }
  } finally {
    await guest.close()
  }
})
