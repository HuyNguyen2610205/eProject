import { expect, test } from '@playwright/test'
import {
  E2E_TEST_RUN_ID,
  extractHrefFromEmailHtml,
  loginViaUi,
  registerAndVerifyUserViaMailpit,
  scopedEmail,
  waitForMailpitEmail,
} from '../helpers'

test.describe('Donation, Tracking, Programmes, Profile & Admin Access E2E', () => {
  // These scenarios span checkout, email, a second browser context and profile/admin pages.
  test.setTimeout(120_000)
  test('Scenarios 10-15: Card Validation & Donation -> Mailpit Tracking Privacy -> Mandatory Programmes & Duplicate Block -> Profile -> User Admin Block', async ({
    page,
    browser,
    request,
  }) => {
    const donorEmail = scopedEmail('e2e.donor')
    const donorPassword = 'StrongPass#2026'
    const donorPhone = '0909888777'
    const privateNote = `E2EPrivateNote-${E2E_TEST_RUN_ID}`

    await registerAndVerifyUserViaMailpit(page, request, 'E2E Donor User', donorEmail, donorPassword)
    await loginViaUi(page, donorEmail, donorPassword)

    // Go to Donate page and move from Step 2 -> Step 3
    await page.goto('/donate')
    await page.locator('#custom-amount').fill('12.50')
    await expect(page.locator('#custom-amount')).toHaveValue('12.50')
    await page.locator('#continue-button').click()
    await expect(page.locator('#donor-information-form')).toBeVisible()

    // Ensure donor fields & card fields are filled
    await page.locator('#full-name').fill('E2E Donor User')
    await page.locator('#email').fill(donorEmail)
    await page.locator('#phone').fill(donorPhone)
    await page.locator('textarea').fill(privateNote)
    await page.locator('input[placeholder="MAYA THOMPSON"]').fill('E2E DONOR USER')

    // 11. Invalid Luhn / expired / CVV card must be rejected cleanly before API persistence
    await page.locator('input[placeholder="4242 4242 4242 4242"]').fill('4242 4242 4242 4243')
    await page.locator('input[placeholder="12/28"]').fill('01/20')
    await page.locator('input[placeholder="888"]').fill('12')
    await page.locator('#continue-payment-btn').click()

    await expect(page.locator('#donor-information-form')).toBeVisible()
    const paymentAlert = page.locator('#donor-information-form').getByRole('alert')
    await expect(paymentAlert).toContainText(/Luhn/i)
    await expect(paymentAlert).toBeInViewport()

    // 10. Valid Luhn card succeeds and shows receipt (#GD-...)
    await page.locator('input[placeholder="4242 4242 4242 4242"]').fill('4242 4242 4242 4242')
    await page.locator('input[placeholder="12/28"]').fill('12/29')
    await page.locator('input[placeholder="888"]').fill('888')
    const [payment] = await Promise.all([
      page.waitForResponse((response) =>
        new URL(response.url()).pathname === '/api/donations' && response.request().method() === 'POST'
      ),
      page.locator('#continue-payment-btn').click(),
    ])
    expect(payment.ok()).toBe(true)
    expect(payment.request().postDataJSON().amount).toBe(12.5)
    expect((await payment.json()).data.amount).toBe(12.5)

    const txLocator = page.locator('text=/#?GD-\\d{8}-\\d+/').first()
    await expect(txLocator).toBeVisible()
    const rawTxText = (await txLocator.textContent()) || ''
    const txCode = rawTxText.replace('#', '').trim()
    expect(txCode).toMatch(/^GD-/)

    const desktopViewport = page.viewportSize() ?? await page.evaluate(() => ({
      width: window.innerWidth, height: window.innerHeight,
    }))
    await page.setViewportSize({ width: 320, height: 740 })
    const receipt = page.getByRole('region', { name: /Biên lai quyên góp|Donation Receipt/i })
    const receiptAmount = receipt.getByText('$12.50', { exact: true })
    await receiptAmount.scrollIntoViewIfNeeded()
    await expect(receiptAmount).toBeInViewport({ ratio: 0.99 })
    await expect.poll(() => receipt.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0)
    await page.setViewportSize(desktopViewport)

    // Card number & CVV must NEVER be persisted in browser storage
    const storageDump = await page.evaluate(() =>
      JSON.stringify(window.localStorage) + JSON.stringify(window.sessionStorage)
    )
    expect(storageDump).not.toContain('4242424242424242')
    expect(storageDump).not.toContain('4242 4242 4242 4242')

    // 12-13. Fetch thank-you email from Mailpit and verify Anonymous Donation Tracking privacy
    const thankYouMail = await waitForMailpitEmail(request, donorEmail, txCode)
    expect(thankYouMail.HTML).toContain('$12.50 USD')
    const trackHref = extractHrefFromEmailHtml(thankYouMail.HTML, '/donations/track')
    const trackUrl = new URL(trackHref)

    const anonContext = await browser.newContext()
    const anonPage = await anonContext.newPage()

    try {
      // Missing token must fail
      await anonPage.goto(`/donations/track?code=${encodeURIComponent(txCode)}`)
      await expect(anonPage.locator('[role="alert"]').first()).toBeVisible()
      await expect(anonPage.locator('[data-testid="public-track-result"]')).toHaveCount(0)

      // Wrong token must fail
      await anonPage.goto(
        `/donations/track?code=${encodeURIComponent(txCode)}&token=tampered-wrong-token`
      )
      await expect(anonPage.locator('[role="alert"]').first()).toBeVisible()
      await expect(anonPage.locator('[data-testid="public-track-result"]')).toHaveCount(0)

      // Valid tracking link shows ONLY public fields (NO PII!)
      await anonPage.goto(`${trackUrl.pathname}${trackUrl.search}`)
      const resultCard = anonPage.locator('[data-testid="public-track-result"]')
      await expect(resultCard).toBeVisible()
      const cardText = (await resultCard.textContent()) || ''
      expect(cardText).toContain(txCode)
      expect(cardText).not.toContain(donorEmail)
      expect(cardText).not.toContain(donorPhone)
      expect(cardText).not.toContain(privateNote)
    } finally {
      await anonContext.close()
    }

    // 14. Mandatory Volunteer Programme registration, duplicate check & Profile tabs
    await page.goto('/programmes')
    const joinBtnSelector = page.locator('button', { hasText: /Tham gia ngay|Join In/i })
    const targetCard = page.locator('article').filter({ has: joinBtnSelector }).first()
    await expect(targetCard).toBeVisible({ timeout: 10_000 })

    const targetTitle = ((await targetCard.locator('h3').textContent()) || '').trim()
    expect(targetTitle.length).toBeGreaterThan(0)

    await targetCard.locator('button', { hasText: /Tham gia ngay|Join In/i }).first().click()

    const modalForm = page.locator('form').last()
    const telInput = modalForm.locator('input[type="tel"]')
    await expect(telInput).toHaveAttribute('required', '')
    await modalForm.locator('input[type="text"]').fill('E2E Volunteer User')
    const regEmailInput = modalForm.locator('input[type="email"]')
    await expect(regEmailInput).toHaveAttribute('readonly', '')
    await expect(regEmailInput).toHaveValue(donorEmail)
    await telInput.fill(donorPhone)
    await modalForm.locator('textarea').fill(`VolunteerNote-${E2E_TEST_RUN_ID}`)
    await modalForm.locator('button[type="submit"]').click()
    await expect(page.locator('form').last().locator('input[type="tel"]')).toBeHidden({ timeout: 10_000 })

    // Duplicate registration on the exact SAME programme card must be rejected by backend
    const sameCard = page.locator('article', { hasText: targetTitle }).first()
    await sameCard.locator('button', { hasText: /Tham gia ngay|Join In/i }).click()
    const dupForm = page.locator('form').last()
    await dupForm.locator('input[type="text"]').fill('E2E Volunteer User')
    await expect(dupForm.locator('input[type="email"]')).toHaveValue(donorEmail)
    await dupForm.locator('input[type="tel"]').fill(donorPhone)
    await dupForm.locator('button[type="submit"]').click()
    await expect(page.locator('text=/đã đăng ký|already registered/i').first()).toBeVisible({ timeout: 10_000 })
    await page.keyboard.press('Escape')

    // Verify Donation History & My Registrations on Profile
    await page.goto('/profile')
    await page.locator('button', { hasText: /Lịch sử quyên góp|Donations/i }).first().click()
    await expect(page.locator(`text=${txCode}`).first()).toBeVisible()

    await page.locator('button', { hasText: /Sự kiện tham gia|Registered Events|Events/i }).first().click()
    await expect(page.locator(`text=${donorEmail}`).first()).toBeVisible()

    // 15a. Regular user cannot access /admin routes (redirected away)
    await page.goto('/admin')
    await expect(page).not.toHaveURL(/\/admin/)
  })

  test('Scenario 15b: Admin Dashboard & Campaign CRUD', async ({ page }) => {
    const adminEmail = process.env.E2E_ADMIN_EMAIL
    const adminPassword = process.env.E2E_ADMIN_PASSWORD
    const requireAdmin = process.env.CI === 'true' || process.env.E2E_REQUIRE_ADMIN === 'true'

    if (requireAdmin && (!adminEmail || !adminPassword)) {
      throw new Error(
        'E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD are required when CI=true or E2E_REQUIRE_ADMIN=true.'
      )
    }

    test.skip(
      !adminEmail || !adminPassword,
      'Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD in environment to run Admin CRUD E2E.'
    )

    await loginViaUi(page, adminEmail!, adminPassword!)
    await page.goto('/admin/campaigns')
    await expect(page).toHaveURL(/\/admin\/campaigns/)

    // Create a new test campaign via Admin Campaign Editor and verify it appears in the campaign list
    const campaignName = `E2E Clean Water ${E2E_TEST_RUN_ID}`
    await page.locator('button', { hasText: /Tạo Chiến Dịch|Create Campaign/i }).first().click()
    await expect(page).toHaveURL(/\/admin\/campaigns\/new/)
    await page.locator('main input[type="text"]').first().fill(campaignName)
    page.once('dialog', dialog => dialog.accept())
    await page.locator('button', { hasText: /Xuất Bản Chiến Dịch|Publish Campaign/i }).first().click()

    await expect(page).toHaveURL(/\/admin\/campaigns$/)
    await page.getByRole('searchbox', { name: 'Tìm kiếm chiến dịch' }).fill(campaignName)
    await expect(page.locator(`text=${campaignName}`).first()).toBeVisible()

    await page.goto('/admin/users')
    await page.getByRole('textbox', { name: /Họ tên hoặc email|Name or email/i }).fill(adminEmail!)
    await page.getByRole('button', { name: /^(Tìm kiếm|Search)$/i }).click()
    await expect(page.getByRole('cell', { name: adminEmail!, exact: true })).toBeVisible()

    await page.goto('/admin/donations')
    const directory = page.getByRole('region', { name: /Danh sách nhà hảo tâm|Donor directory/i })
    await expect(directory.getByRole('combobox', { name: /Lần quyên góp gần nhất|Latest contribution/i })).toBeVisible()
    await expect(directory.getByRole('navigation')).toBeVisible()
    await page.getByRole('button', { name: /Sổ giao dịch|Transaction ledger/i }).click()
    await expect(page.getByRole('combobox', { name: /Trạng thái|Status/i })).toBeVisible()
  })
})
