import { expect, test } from '@playwright/test'
import {
  expectNoTokensInBrowserStorage,
  extractHrefFromEmailHtml,
  loginViaUi,
  scopedEmail,
  waitForMailpitEmail,
} from '../helpers'

test.describe('Authentication, Verification, Cookie Rotation & Password Reset E2E', () => {
  test('Scenarios 1-7: Register -> Blocked Pre-Verify -> Mailpit Verify -> Login -> Silent Refresh -> Logout', async ({
    page,
    request,
  }) => {
    const email = scopedEmail('e2e.auth')
    const password = 'StrongPass#2026'

    // 1. Register -> does NOT issue JWT or write tokens to browser storage
    const refreshRequests: string[] = []
    page.on('request', req => {
      if (new URL(req.url()).pathname.endsWith('/auth/refresh-token')) refreshRequests.push(req.method())
    })
    await page.goto('/register')
    await page.locator('#fullName').fill('E2E Auth Tester')
    await page.locator('#reg-email').fill(email)
    await page.locator('#reg-password').fill(password)
    await page.locator('#reg-confirm-password').fill(password)
    await page.locator('#agree-terms').check()
    await page.locator('form button[type="submit"]').click()

    await expect(page).toHaveURL(/\/login/)
    await expectNoTokensInBrowserStorage(page)

    // 2. Login BEFORE email verification must be blocked and issue no JWT
    await page.locator('#email').fill(email)
    await page.locator('#password').fill(password)
    await page.locator('form button[type="submit"]').click()

    await expect(page).toHaveURL(/\/login/)
    await expect(page.locator('[role="alert"], .text-rose-600, .text-red-600').first()).toBeVisible()
    await expectNoTokensInBrowserStorage(page)

    // 3. Verification email arrives in Mailpit
    const verifyEmail = await waitForMailpitEmail(request, email)
    const verifyHref = extractHrefFromEmailHtml(verifyEmail.HTML, '/verify-email')
    const verifyUrl = new URL(verifyHref)

    // 4. Open verification link -> Frontend calls POST /api/auth/verify-email and confirms
    await page.goto(`${verifyUrl.pathname}${verifyUrl.search}`)
    await expect(page.locator('text=/xác thực thành công|verified|thành công/i').first()).toBeVisible()

    expect(refreshRequests).toHaveLength(0)

    // 5. Login succeeds after email verification
    await loginViaUi(page, email, password)
    await expectNoTokensInBrowserStorage(page)

    // 6. Visit protected Profile -> reload page -> silent refresh via HttpOnly Cookie restores session
    await page.goto('/profile')
    await expect(page.locator(`text=${email}`).first()).toBeVisible()

    await page.reload()
    await expect(page).toHaveURL(/\/profile/)
    await expect(page.locator(`text=${email}`).first()).toBeVisible()
    await expectNoTokensInBrowserStorage(page)

    expect(refreshRequests).toContain('POST')

    // 7. Logout revokes session & clears HttpOnly cookie
    const userMenuTrigger = page.locator('header button[aria-expanded]').first()
    await userMenuTrigger.click()
    await page.locator('button', { hasText: /Đăng xuất|Logout/i }).first().click()
    await expect(page).toHaveURL(/\/login/)

    // Accessing protected route after logout must redirect back to /login
    await page.goto('/profile')
    await expect(page).toHaveURL(/\/login/)
  })

  test('Scenarios 8-9: Forgot Password Mailpit -> Reject Invalid Reset Token -> Reset Password & Re-login', async ({
    page,
    request,
  }) => {
    const email = scopedEmail('e2e.reset')
    const initialPass = 'StrongPass#2026'
    const newPass = 'ResetPass#2026!'

    // Prepare verified account
    await page.goto('/register')
    await page.locator('#fullName').fill('E2E Reset Tester')
    await page.locator('#reg-email').fill(email)
    await page.locator('#reg-password').fill(initialPass)
    await page.locator('#reg-confirm-password').fill(initialPass)
    await page.locator('#agree-terms').check()
    await page.locator('form button[type="submit"]').click()
    await expect(page).toHaveURL(/\/login/)

    const verifyMail = await waitForMailpitEmail(request, email)
    const verifyUrl = new URL(extractHrefFromEmailHtml(verifyMail.HTML, '/verify-email'))
    await page.goto(`${verifyUrl.pathname}${verifyUrl.search}`)
    await expect(page.locator('text=/xác thực thành công|verified|thành công/i').first()).toBeVisible()

    // 8. Request Forgot Password -> Mailpit receives reset link
    await page.goto('/forgot-password')
    await page.locator('#email').fill(email)
    await page.locator('form button[type="submit"]').click()
    await expect(page.locator('[role="alert"]').first()).toBeVisible()

    const resetMail = await waitForMailpitEmail(request, email, 'đặt lại mật khẩu')
    const resetHref = extractHrefFromEmailHtml(resetMail.HTML, '/reset-password')
    const resetUrl = new URL(resetHref)

    // 9a. Invalid reset token must be rejected
    await page.goto(`/reset-password?email=${encodeURIComponent(email)}&token=tampered-invalid-token`)
    await page.locator('#newPassword').fill(newPass)
    await page.locator('#confirmNewPassword').fill(newPass)
    await page.locator('form button[type="submit"]').click()
    await expect(page.locator('[role="alert"]').first()).toBeVisible()
    await expect(page).toHaveURL(/\/reset-password/)

    // 9b. Valid reset link succeeds and allows logging in with new password
    await page.goto(`${resetUrl.pathname}${resetUrl.search}`)
    await page.locator('#newPassword').fill(newPass)
    await page.locator('#confirmNewPassword').fill(newPass)
    const [resetResponse] = await Promise.all([
      page.waitForResponse((response) =>
        response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/auth/reset-password'
      ),
      page.locator('form button[type="submit"]').click(),
    ])
    expect(resetResponse.status()).toBe(200)
    await expect(page.getByRole('heading', { name: /đặt lại mật khẩu thành công|password reset successfully/i })).toBeVisible()

    await loginViaUi(page, email, newPass)
    await page.goto('/profile')
    await expect(page.locator(`text=${email}`).first()).toBeVisible()
  })
})
