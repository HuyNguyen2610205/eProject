import { randomUUID } from 'node:crypto'
import { APIRequestContext, expect, Page } from '@playwright/test'

export const MAILPIT_URL = process.env.E2E_MAILPIT_URL || 'http://127.0.0.1:8025'
export const E2E_TEST_RUN_ID =
  process.env.E2E_TEST_RUN_ID || `run${randomUUID().slice(0, 12)}`

export function scopedEmail(prefix: string): string {
  return `${prefix}.${E2E_TEST_RUN_ID}.${randomUUID().slice(0, 8)}@example.com`
}

interface MailpitAddress {
  Address?: string
  address?: string
}

interface MailpitListItem {
  ID?: string
  id?: string
  Subject?: string
  subject?: string
  To?: MailpitAddress[]
  to?: MailpitAddress[]
}

interface MailpitDetail {
  ID?: string
  id?: string
  Subject?: string
  subject?: string
  HTML?: string
  html?: string
  Text?: string
  text?: string
}

export async function waitForMailpitEmail(
  request: APIRequestContext,
  recipientEmail: string,
  subjectFragment?: string
): Promise<{ HTML: string; Subject: string }> {
  let matchedId: string | null = null

  await expect
    .poll(
      async () => {
        const res = await request.get(`${MAILPIT_URL}/api/v1/messages`)
        if (!res.ok()) return null
        const body = (await res.json()) as { messages?: MailpitListItem[] }
        const hit = (body.messages ?? []).find((msg) => {
          const toList = msg.To ?? msg.to ?? []
          const toMatch = toList.some(
            (to) => (to.Address ?? to.address ?? '').toLowerCase() === recipientEmail.toLowerCase()
          )
          if (!toMatch) return false
          const subject = msg.Subject ?? msg.subject ?? ''
          return subjectFragment
            ? subject.toLowerCase().includes(subjectFragment.toLowerCase())
            : true
        })
        matchedId = hit ? (hit.ID ?? hit.id ?? null) : null
        return matchedId
      },
      { timeout: 30_000, intervals: [400, 600, 1000] }
    )
    .not.toBeNull()

  const detailRes = await request.get(`${MAILPIT_URL}/api/v1/message/${matchedId}`)
  expect(detailRes.ok()).toBeTruthy()
  const detail = (await detailRes.json()) as MailpitDetail
  return {
    HTML: detail.HTML ?? detail.html ?? '',
    Subject: detail.Subject ?? detail.subject ?? '',
  }
}

export function extractHrefFromEmailHtml(html: string, pathPrefix: string): string {
  const escaped = pathPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(`href=["']([^"']*${escaped}[^"']*)["']`, 'i')
  const match = regex.exec(html)
  if (!match?.[1]) {
    throw new Error(`Could not find link containing '${pathPrefix}' in email HTML.`)
  }
  return match[1].replace(/&amp;/g, '&')
}

export async function registerAndVerifyUserViaMailpit(
  page: Page,
  request: APIRequestContext,
  fullName: string,
  email: string,
  password: string
): Promise<void> {
  await page.goto('/register')
  await page.locator('#fullName').fill(fullName)
  await page.locator('#reg-email').fill(email)
  await page.locator('#reg-password').fill(password)
  await page.locator('#reg-confirm-password').fill(password)
  await page.locator('#agree-terms').check()
  await page.locator('form button[type="submit"]').click()

  await expect(page).toHaveURL(/\/login/)

  const mail = await waitForMailpitEmail(request, email)
  const verifyHref = extractHrefFromEmailHtml(mail.HTML, '/verify-email')
  const targetUrl = new URL(verifyHref)

  await page.goto(`${targetUrl.pathname}${targetUrl.search}`)
  await expect(page.getByText(/^(xác thực thành công|verification successful)!?$/i)).toBeVisible()
}

export async function loginViaUi(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/login')
  await page.locator('#email').fill(email)
  await page.locator('#password').fill(password)
  await page.locator('form button[type="submit"]').click()
  await expect(page).not.toHaveURL(/\/login$/)
}

export async function expectNoTokensInBrowserStorage(page: Page): Promise<void> {
  const storageSnapshot = await page.evaluate(() => ({
    localStorageKeys: Object.keys(window.localStorage),
    sessionStorageKeys: Object.keys(window.sessionStorage),
    documentCookie: document.cookie,
  }))

  expect(storageSnapshot.localStorageKeys).not.toContain('eproject_access_token')
  expect(storageSnapshot.localStorageKeys).not.toContain('eproject_refresh_token')
  expect(storageSnapshot.sessionStorageKeys).not.toContain('eproject_access_token')
  expect(storageSnapshot.sessionStorageKeys).not.toContain('eproject_refresh_token')
  expect(storageSnapshot.documentCookie).not.toContain('giveaid_refresh_token')
}
