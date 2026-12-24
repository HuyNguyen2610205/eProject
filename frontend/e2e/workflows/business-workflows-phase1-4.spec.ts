import { expect, test } from '@playwright/test'
import {
  E2E_TEST_RUN_ID,
  loginViaUi,
  registerAndVerifyUserViaMailpit,
  scopedEmail,
  waitForMailpitEmail,
} from '../helpers'

test.describe('Business Workflows (Phases 1-4) E2E', () => {
  // Approval includes two UI sessions, a registration, email delivery and a Help Desk reply.
  test.setTimeout(120_000)
  test('BW-11/12/13: Fee-free Monthly Pledge persists to Profile', async ({
    page,
    request,
  }) => {
    const email = scopedEmail('e2e.bw2')
    const password = 'StrongPass#2026'
    await registerAndVerifyUserViaMailpit(page, request, 'E2E Pledge Donor', email, password)
    await loginViaUi(page, email, password)

    await page.goto('/donate')

    // Select Monthly Pledge
    const monthlyPledgeBtn = page.locator('button', { hasText: /Cam kết hằng tháng|Monthly Pledge/i }).first()
    await expect(monthlyPledgeBtn).toBeVisible()
    await monthlyPledgeBtn.click()

    // Select $50 and verify the checkout shows the donation amount.
    await page.getByRole('button', { name: /\$50\s/ }).first().click()
    await page.locator('#continue-button').click()
    await expect(page.locator('#donor-information-form')).toBeVisible()
    await expect(page.locator('text=/Mock Payment|Thanh toán mô phỏng/i').first()).toBeVisible()

    await expect(page.locator('input[name="coverProcessingFee"]')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: '$50.00', exact: true })).toBeVisible()

    await page.locator('#full-name').fill('E2E Pledge Donor')
    await page.locator('#email').fill(email)
    await page.locator('#phone').fill('0909123456')
    await page.locator('input[placeholder="MAYA THOMPSON"]').fill('E2E PLEDGE DONOR')
    await page.locator('input[placeholder="4242 4242 4242 4242"]').fill('4242 4242 4242 4242')
    await page.locator('input[placeholder="12/28"]').fill('12/29')
    await page.locator('input[placeholder="888"]').fill('888')
    await page.locator('#continue-payment-btn').click()

    const txLocator = page.locator('text=/#?GD-\\d{8}-\\d+/').first()
    await expect(txLocator).toBeVisible()
    const txCode = ((await txLocator.textContent()) || '').replace('#', '').trim()

    // Verify the Monthly Pledge badge in Profile Donation History.
    await page.goto('/profile')
    await page.locator('button', { hasText: /Lịch sử quyên góp|Donations/i }).first().click()
    await expect(page.locator(`text=${txCode}`).first()).toBeVisible()
    await expect(page.locator('text=/Cam kết hằng tháng|Monthly Pledge/i').first()).toBeVisible()
  })

  test('BW-08: Unauthenticated user clicking Join In on Programmes redirects to Login', async ({
    page,
  }) => {
    await page.goto('/programmes')
    const joinBtn = page.locator('button', { hasText: /Tham gia ngay|Join In/i }).first()
    await expect(joinBtn).toBeVisible({ timeout: 10_000 })
    await joinBtn.click()
    await expect(page).toHaveURL(/\/login/)
  })

  test('BW-15/17: Admin Volunteer Approval & Query Reply/Reopen End-to-End', async ({
    page,
    request,
  }) => {
    const adminEmail = process.env.E2E_ADMIN_EMAIL
    const adminPassword = process.env.E2E_ADMIN_PASSWORD
    const requireAdmin = process.env.CI === 'true' || process.env.E2E_REQUIRE_ADMIN === 'true'
    if (requireAdmin && (!adminEmail || !adminPassword)) {
      throw new Error('E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD are required when CI=true or E2E_REQUIRE_ADMIN=true.')
    }
    test.skip(
      !adminEmail || !adminPassword,
      'Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD in environment to run Admin Phase 3/4 E2E.'
    )

    // 1. Verified user registers for a programme and submits a support query
    const userEmail = scopedEmail('e2e.bw34')
    const userPass = 'StrongPass#2026'
    await registerAndVerifyUserViaMailpit(page, request, 'E2E Volunteer & Query User', userEmail, userPass)
    await loginViaUi(page, userEmail, userPass)

    await page.goto('/programmes')
    const joinBtn = page.locator('button', { hasText: /Tham gia ngay|Join In/i }).first()
    await expect(joinBtn).toBeVisible({ timeout: 10_000 })
    const cardTitle = ((await page.locator('article').filter({ has: joinBtn }).first().locator('h3').textContent()) || '').trim()
    await joinBtn.click()

    const modalForm = page.locator('form').last()
    await modalForm.locator('input[type="text"]').fill('E2E Volunteer & Query User')
    await modalForm.locator('input[type="tel"]').fill('0909777666')
    await modalForm.locator('textarea').fill(`ApprovalTest-${E2E_TEST_RUN_ID}`)
    await modalForm.locator('button[type="submit"]').click()
    await expect(modalForm.locator('input[type="tel"]')).toBeHidden({ timeout: 10_000 })

    // Submit a Query on /contact
    const querySubject = `E2E Query ${E2E_TEST_RUN_ID}`
    await page.goto('/contact')
    await page.locator('form input[type="text"]').nth(0).fill('E2E Volunteer & Query User')
    await page.locator('form input[type="email"]').fill(userEmail)
    await page.locator('form input[type="text"]').nth(1).fill(querySubject)
    await page.locator('form textarea').fill('Need help with volunteer schedule.')
    await page.locator('form button[type="submit"]').click()
    await expect(page.locator('text=/thành công|submitted/i').first()).toBeVisible({ timeout: 10_000 })

    // Logout user
    await page.locator('header button[aria-expanded]').first().click()
    await page.locator('button', { hasText: /Đăng xuất|Logout/i }).first().click()
    await expect(page).toHaveURL(/\/login/)

    // 2. Admin logs in, approves volunteer registration, replies & reopens query
    await loginViaUi(page, adminEmail!, adminPassword!)

    await page.goto('/admin/programmes')
    const progRow = page.locator('tbody tr').filter({ hasText: cardTitle }).first()
    await expect(progRow).toBeVisible({ timeout: 10_000 })
    await progRow.locator('td').last().locator('button').first().click()

    const regCard = page
      .locator('div.rounded-2xl')
      .filter({ hasText: userEmail })
      .last()
    await expect(regCard).toBeVisible({ timeout: 10_000 })
    const approve = regCard.locator('button', { hasText: /^Duyệt$|^Approve$/i })
    const approvedLabel = (await approve.innerText()).trim().toLowerCase() === 'duyệt' ? 'Đã duyệt' : 'Approved'
    await approve.click()
    await expect(regCard.getByText(approvedLabel, { exact: true })).toBeVisible({ timeout: 10_000 })
    await page.keyboard.press('Escape')

    // Mailpit receives volunteer approval email
    await waitForMailpitEmail(request, userEmail, cardTitle)

    // Admin Queries: Reply + Mark Resolved -> Reopen
    await page.goto('/admin/queries')
    const queryHeader = page.locator('button', { hasText: querySubject }).first()
    await expect(queryHeader).toBeVisible({ timeout: 10_000 })
    await queryHeader.click()

    await page.locator('textarea').first().fill('Schedule confirmed for Saturday.')
    await page.locator('input[type="checkbox"]').first().check()
    await page.locator('button', { hasText: /Gửi phản hồi|Send Reply/i }).first().click()
    await expect(page.locator('textarea').first()).toBeHidden({ timeout: 10_000 })

    // Expand again and Reopen
    await queryHeader.click()
    const reopenBtn = page.locator('button', { hasText: /Mở lại câu hỏi|Reopen/i }).first()
    await expect(reopenBtn).toBeVisible({ timeout: 10_000 })
    await reopenBtn.click()
    await expect(page.locator('text=/InProgress|Mở lại/i').first()).toBeVisible({ timeout: 10_000 })
  })
})
