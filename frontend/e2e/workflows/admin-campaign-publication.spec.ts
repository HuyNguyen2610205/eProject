import { expect, test } from '@playwright/test'
import { E2E_TEST_RUN_ID, loginViaUi } from '../helpers'

test('Campaign editor keeps a deferred publication private and preserves untouched metadata', async ({ page, request }) => {
  const email = process.env.E2E_ADMIN_EMAIL
  const password = process.env.E2E_ADMIN_PASSWORD
  if (!email || !password) {
    if (process.env.CI || process.env.E2E_REQUIRE_ADMIN === 'true') throw new Error('Admin credentials required')
    test.skip(true, 'Requires a test admin')
    return
  }
  const endpoint = '/api/donations/campaigns'
  const [login] = await Promise.all([
    page.waitForResponse(r => r.url().endsWith('/api/auth/login') && r.ok()),
    loginViaUi(page, email, password),
  ])
  const headers = { Authorization: 'Bearer ' + (await login.json()).data.accessToken }
  const name = 'E2E deferred ' + E2E_TEST_RUN_ID
  const campaignIds: number[] = []
  const title = page.locator('main input[type=text]').first()
  const visibilitySwitch = page.getByRole('switch')
  const guestCanSee = async (id: number) => {
    const response = await request.get(endpoint)
    expect(response.status()).toBe(200)
    return (await response.json()).data.some((campaign: { id: number }) => campaign.id === id)
  }
  try {
    await page.goto('/admin/campaigns/new')
    await title.fill(name)
    await visibilitySwitch.click()
    await expect(visibilitySwitch).not.toBeChecked()
    const [saved] = await Promise.all([
      page.waitForResponse(r => r.url().endsWith(endpoint) && r.request().method() === 'POST'),
      page.getByRole('button', { name: /save draft|lưu.*nháp/i }).click(),
    ])
    expect(saved.ok()).toBeTruthy()
    const draft = (await saved.json()).data
    campaignIds.push(draft.id)
    expect(draft.status).toBe('DRAFT')
    expect(await guestCanSee(draft.id)).toBe(false)

    await page.goto('/admin/campaigns/' + draft.id)
    await expect(title).toHaveValue(name)
    await expect(visibilitySwitch).toHaveCount(0)
    await page.getByRole('button', { name: /cập nhật chiến dịch/i }).click()
    await expect(page).toHaveURL(/\/admin\/campaigns$/)
    expect(await guestCanSee(draft.id)).toBe(false)
    await page.getByRole('button', { name: /^Bản nháp \(/ }).click()
    await page.getByRole('searchbox', { name: 'Tìm kiếm chiến dịch' }).fill(name)
    await page.getByRole('row').filter({ hasText: name }).getByRole('button', { name: 'Công bố' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Công bố' }).click()
    await expect(page.getByRole('alertdialog')).toHaveCount(0)
    expect(await guestCanSee(draft.id)).toBe(true)

    const created = await request.post(endpoint, { headers, data: {
      name: name + ' no dates', isActive: true, fundingGoal: 12345, displayOrder: 37, startDate: null, endDate: null,
      category: 'Nourishment', shortDescription: 'A short summary', description: 'The full campaign story',
      metaTitle: 'A custom SEO title', notifyEmail: false, notifyFacebook: true,
    } })
    expect(created.ok()).toBeTruthy()
    const original = (await created.json()).data
    campaignIds.push(original.id)
    await page.goto('/admin/campaigns/' + original.id)
    await expect(title).toHaveValue(original.name)
    await expect(page.locator('input[type=date]').first()).toHaveValue('')
    await expect(page.locator('input[type=date]').last()).toHaveValue('')
    await title.fill(original.name + ' renamed')
    await page.getByRole('button', { name: /update campaign|cập nhật chiến dịch/i }).click()
    await expect(page).toHaveURL(/\/admin\/campaigns$/)
    const detail = await request.get(endpoint + '/admin/' + original.id, { headers })
    expect((await detail.json()).data).toMatchObject({
      name: original.name + ' renamed', displayOrder: 37, fundingGoal: 12345, startDate: null, endDate: null,
      category: 'Nourishment', shortDescription: 'A short summary', description: 'The full campaign story',
      metaTitle: 'A custom SEO title', notifyEmail: false, notifyFacebook: true,
    })
  } finally {
    for (const id of campaignIds) {
      await request.patch(endpoint + '/' + id + '/status', { headers, data: { action: 'complete', expectedStatus: 'ACTIVE' } })
      await request.patch(endpoint + '/' + id + '/status', { headers, data: { action: 'archive', expectedStatus: 'COMPLETED' } })
    }
  }
})

test('Admin follows the campaign lifecycle in the same list and grid on desktop and mobile', async ({ page, request }) => {
  const email = process.env.E2E_ADMIN_EMAIL
  const password = process.env.E2E_ADMIN_PASSWORD
  if (!email || !password) {
    if (process.env.CI || process.env.E2E_REQUIRE_ADMIN === 'true') throw new Error('Admin credentials required')
    test.skip(true, 'Requires a test admin')
    return
  }
  const endpoint = '/api/donations/campaigns'
  const [login] = await Promise.all([
    page.waitForResponse(r => r.url().endsWith('/api/auth/login') && r.ok()),
    loginViaUi(page, email, password),
  ])
  const headers = { Authorization: 'Bearer ' + (await login.json()).data.accessToken }
  const name = 'E2E vòng đời ' + E2E_TEST_RUN_ID
  const created = await request.post(endpoint, { headers, data: {
    name, saveAsDraft: true, fundingGoal: 3000, description: 'Nội dung kiểm tra vòng đời.',
  } })
  expect(created.ok()).toBeTruthy()
  const { id } = (await created.json()).data
  const publicDetail = async () => request.get(`${endpoint}/${id}`)
  const checkPublic = async (status: string) => {
    const reply = await publicDetail()
    expect(reply.status()).toBe(200)
    expect((await reply.json()).data.status).toBe(status)
  }
  const search = page.getByRole('searchbox', { name: 'Tìm kiếm chiến dịch' })
  const list = async () => {
    await page.goto('/admin/campaigns')
    await search.fill('  ' + name + '  ')
    await expect(page.getByRole('button', { name: 'Tất cả (1)', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Tất cả (1)', exact: true }).click()
  }
  const action = async (label: string, state: string) => {
    if (['Kết thúc', 'Lưu trữ'].includes(label)) {
      await page.getByRole('button', { name: `Thao tác khác cho ${name}`, exact: true }).click()
    }
    await page.getByRole('button', { name: label, exact: true }).click()
    const dialog = page.getByRole('alertdialog')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: label, exact: true }).click()
    await expect(dialog).toHaveCount(0)
    await expect(page.getByRole('button', { name: `${state} (1)`, exact: true })).toBeVisible()
  }
  expect((await publicDetail()).status()).toBe(404)
  await list()
  await expect(page.getByRole('button', { name: 'Bản nháp (1)', exact: true })).toBeVisible()
  await action('Công bố', 'Đang hoạt động')
  await checkPublic('ACTIVE')

  await page.setViewportSize({ width: 768, height: 1024 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(768)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Dạng thẻ trực quan' }).click()
  await action('Tạm dừng', 'Tạm dừng')
  await checkPublic('PAUSED')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await action('Tiếp tục', 'Đang hoạt động')
  await action('Kết thúc', 'Đã kết thúc')
  await checkPublic('COMPLETED')

  await page.getByRole('button', { name: 'Xem báo cáo', exact: true }).click()
  await expect(page.getByText(/Báo cáo chiến dịch/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Lịch sử trạng thái' })).toBeVisible()
  await list()
  await action('Lưu trữ', 'Đã lưu trữ')
  expect((await publicDetail()).status()).toBe(404)
  await action('Khôi phục', 'Đã kết thúc')
  await checkPublic('COMPLETED')
})
