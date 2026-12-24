import { expect, test } from '@playwright/test'
import { loginViaUi, registerAndVerifyUserViaMailpit, scopedEmail } from '../helpers'

test('Admin edits seven seeded About pages and republishes a hidden article for guests', async ({ page: admin, browser, request }) => {
  test.setTimeout(120_000) // Seven articles, two sessions, registration and email verification.
  const email = process.env.E2E_ADMIN_EMAIL
  const password = process.env.E2E_ADMIN_PASSWORD
  if (!email || !password) {
    if (process.env.CI || process.env.E2E_REQUIRE_ADMIN === 'true') throw new Error('Admin credentials required')
    test.skip(true, 'Requires a test admin')
    return
  }
  test.setTimeout(120_000)
  const slugs = ['what-we-do', 'our-mission', 'our-team', 'career-with-us',
    'our-achievements', 'our-supporters', 'read-about-us']
  const endpoint = '/api/content/about'
  const guest = await browser.newPage()
  try {
    const userEmail = scopedEmail('about-user')
    const userPassword = 'AboutDemo#2026'
    const user = await browser.newPage()
    try {
      await registerAndVerifyUserViaMailpit(user, request, 'About CMS User', userEmail, userPassword)
    } finally {
      await user.close()
    }
    const login = await request.post('/api/auth/login', { data: { email: userEmail, password: userPassword } })
    expect(login.ok()).toBeTruthy()
    const { accessToken } = (await login.json()).data
    const headers = { Authorization: 'Bearer ' + accessToken }
    expect((await request.get(endpoint + '/admin', { headers })).status()).toBe(403)
    expect((await request.put(endpoint + '/what-we-do', {
      headers, data: { title: 'User', content: 'User' },
    })).status()).toBe(403)

    await loginViaUi(admin, email, password)
    const adminList = admin.waitForResponse(r => r.url().endsWith(endpoint + '/admin'))
    await admin.goto('/admin/about')
    const response = await adminList
    expect(response.status()).toBe(200)
    const seeded = (await response.json()).data as { id: number; slug: string }[]
    expect(seeded.map(page => page.slug).sort()).toEqual([...slugs].sort())
    expect(seeded.every(page => page.id > 0)).toBeTruthy()
    const save = admin.getByRole('button', { name: /Lưu nội dung|Save Page/i })
    const published = admin.getByRole('checkbox')
    async function select(slug: string) {
      await admin.getByRole('button').filter({ has: admin.getByText('/' + slug, { exact: true }) }).click()
    }
    async function update(slug: string, title: string, visible: boolean) {
      await admin.locator('#cms-title').fill(title)
      await admin.locator('#cms-content').fill('Edited body for ' + title)
      await published.setChecked(visible)
      const result = admin.waitForResponse(r => r.url().endsWith(endpoint + '/' + slug) && r.request().method() === 'PUT')
      await save.click()
      expect((await result).ok()).toBeTruthy()
    }
    for (const slug of slugs) {
      await select(slug)
      await update(slug, 'Demo CMS ' + slug, true)
      await guest.goto('/about/' + slug)
      await expect(guest.getByRole('heading', { name: 'Demo CMS ' + slug })).toBeVisible()
    }

    const slug = slugs[0]
    await select(slug)
    await update(slug, 'Hidden CMS article', false)
    const hidden = guest.waitForResponse(r => r.url().endsWith(endpoint + '/' + slug))
    await guest.goto('/about/' + slug)
    expect((await hidden).status()).toBe(404)
    await expect(guest.getByRole('heading', { name: /Không tìm thấy trang|Page Not Found/i })).toBeVisible()
    const list = await (await guest.request.get(endpoint)).json()
    expect(list.data.map((page: { slug: string }) => page.slug)).not.toContain(slug)
    expect((await guest.request.get(endpoint + '/admin')).status()).toBe(401)
    expect((await guest.request.put(endpoint + '/' + slug, { data: { title: 'Guest', content: 'Guest' } })).status()).toBe(401)

    await admin.reload()
    await select(slug)
    await expect(admin.locator('#cms-title')).toHaveValue('Hidden CMS article')
    await expect(published).not.toBeChecked()
    await update(slug, 'Republished CMS article', true)
    await guest.reload()
    await expect(guest.getByRole('heading', { name: 'Republished CMS article' })).toBeVisible()
    await expect(guest.getByText('Edited body for Republished CMS article')).toBeVisible()
  } finally {
    await guest.close()
  }
})
