import { expect, test } from '@playwright/test'
import { E2E_TEST_RUN_ID, loginViaUi } from '../helpers'

test('Admin manages sponsoring partners and a separate guest sees the public order and visibility', async ({ page: admin, browser }) => {
  const email = process.env.E2E_ADMIN_EMAIL
  const password = process.env.E2E_ADMIN_PASSWORD
  if (!email || !password) {
    if (process.env.CI || process.env.E2E_REQUIRE_ADMIN === 'true') throw new Error('Admin credentials required')
    test.skip(true, 'Requires a test admin')
    return
  }
  const endpoint = '/api/content/partners'
  const prefix = E2E_TEST_RUN_ID + '-sponsor-'
  const first = prefix + 'Oak'
  const second = prefix + 'Pine'
  const renamed = prefix + 'Cedar'
  await loginViaUi(admin, email, password)
  await admin.goto('/admin/partners')
  const guest = await browser.newContext()
  const visitor = await guest.newPage()
  const sponsors = visitor.getByRole('region', { name: /Đối tác tài trợ|Sponsoring partners/i })
  const row = (name: string) => admin.getByRole('row').filter({ has: admin.getByText(name, { exact: true }) })
  const logo = new URL('/classroom-library.jpg', admin.url()).href + '?sponsor=' + E2E_TEST_RUN_ID
  const dialog = admin.getByRole('dialog')
  async function save() {
    await dialog.locator('button[type=submit]').click()
    await expect(dialog).toHaveCount(0)
  }
  async function create(name: string, order: number) {
    await admin.getByRole('button', { name: /Thêm đối tác|Add Partner/i }).click()
    await dialog.locator('#partner-name').fill(name)
    await dialog.locator('#partner-logo').fill(logo)
    await dialog.locator('#partner-order').fill(String(order))
    await save()
    await expect(row(name)).toBeVisible()
  }
  async function remove(name: string) {
    await row(name).getByRole('button', { name: /^(Delete|Xóa) / }).click()
    await dialog.getByRole('button', { name: /Xóa|Delete/i }).click()
    await expect(row(name)).toHaveCount(0)
  }
  async function checkGuest(names: string[]) {
    const read = visitor.waitForResponse(response => new URL(response.url()).pathname === endpoint)
    await visitor.goto('/partners')
    const response = await read
    expect(response.status()).toBe(200)
    const items = (await response.json()).data as { id: number, name: string }[]
    expect(items.filter(item => item.name.startsWith(prefix)).map(item => item.name)).toEqual(names)
    await expect(sponsors).toBeVisible()
    await expect(sponsors.getByRole('heading', { level: 3 })).toHaveCount(items.length)
    await expect(sponsors.getByRole('heading', { level: 3 }).filter({ hasText: prefix })).toHaveText(names)
    const ngos = visitor.getByRole('region', { name: /NGO/ })
    await expect(ngos).toBeVisible()
    await expect(ngos.getByText(prefix, { exact: false })).toHaveCount(0)
    return items
  }

  try {
    await create(first, 10)
    await create(second, 20)
    const list = await checkGuest([first, second])
    await expect(sponsors.getByRole('img', { name: first, exact: true })).toHaveAttribute('src', logo)
    const id = list.find(item => item.name === first)!.id
    expect((await visitor.request.get(endpoint + '?includeInactive=true')).status()).toBe(401)
    const payload = { name: first, logoUrl: logo, displayOrder: 10, isActive: true }
    expect((await visitor.request.post(endpoint, { data: payload })).status()).toBe(401)
    expect((await visitor.request.put(endpoint + '/' + id, { data: payload })).status()).toBe(401)
    expect((await visitor.request.delete(endpoint + '/' + id)).status()).toBe(401)

    await row(first).getByRole('button', { name: /^(Edit|Sửa) / }).click()
    await dialog.locator('#partner-name').fill(renamed)
    await dialog.locator('#partner-order').fill('30')
    await save()
    await checkGuest([second, renamed])

    await row(renamed).getByRole('button', { name: /^(Edit|Sửa) / }).click()
    await dialog.getByRole('checkbox').uncheck()
    await save()
    await admin.reload()
    await expect(row(renamed)).toBeVisible()
    await checkGuest([second])

    await remove(renamed)
    await admin.reload()
    await expect(row(second)).toBeVisible()
    await expect(row(renamed)).toHaveCount(0)
    await remove(second)
    await checkGuest([])
  } finally {
    await guest.close()
  }
})
