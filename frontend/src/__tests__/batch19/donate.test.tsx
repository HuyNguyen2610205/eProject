import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import { DonatePage } from '@/pages/DonatePage'

const api = vi.hoisted(() => ({
  getAllCauses: vi.fn(), donate: vi.fn(), addDonation: vi.fn(), campaigns: [],
  user: null as null | { fullName: string; email: string },
}))
vi.mock('@/services/donationService', () => ({ donationService: api }))
vi.mock('@/context/useAuth', () => ({ useAuth: () => ({ user: api.user, isAuthenticated: !!api.user }) }))
vi.mock('@/context/DonationModalContext', () => ({ useDonationModal: () => api }))
const cause = { id: 42, name: 'Water project', slug: 'water-project', status: 'ACTIVE', isActive: true,
  approvalStatus: 'Approved', totalRaised: 100, fundingGoal: 500, createdAt: '2026-01-01' }
const success = { success: true, data: { id: 'demo', status: 'Successful', transactionCode: 'B19-DEMO',
  donorName: 'Linh', donorEmail: 'linh@example.test', amount: 12.5, createdAt: '2026-01-01',
  causeId: 42, causeName: cause.name, cardLastFour: '4242', frequency: 'OneTime' } }
const scroll = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView')
beforeEach(async () => {
  await i18n.changeLanguage('en')
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() })
  api.getAllCauses.mockResolvedValue({ success: true, data: [cause] })
  api.donate.mockResolvedValue(success)
})
afterEach(() => {
  cleanup()
  if (scroll) Object.defineProperty(Element.prototype, 'scrollIntoView', scroll)
  else Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
  api.user = null
  sessionStorage.clear()
  vi.restoreAllMocks()
  vi.resetAllMocks()
})
const input = (selector: string) => document.querySelector<HTMLInputElement>(selector)!
const change = (selector: string, value: string) => fireEvent.change(input(selector), { target: { value } })
const click = (selector: string) => fireEvent.click(input(selector))
const submit = () => fireEvent.submit(input('#donor-information-form'))
const payload = (n = 0) => api.donate.mock.calls[n][0]
const mount = (search: string) => render(<MemoryRouter initialEntries={['/donate?' + search]}><DonatePage /></MemoryRouter>)
async function start(search = 'causeId=42&amount=12.50') {
  mount(search)
  await screen.findByRole('heading', { name: cause.name })
}
async function checkout(monthly = false) {
  await start()
  if (monthly) fireEvent.click(screen.getByRole('button', { name: 'Monthly Pledge' }))
  click('#continue-button')
  fireEvent.click(screen.getByText(/Fill sample card|Điền thẻ mẫu/))
  change('[placeholder="12/28"]', '12/99')
}
function blocked(message: RegExp) {
  submit()
  expect(screen.getAllByText(message).length).toBeGreaterThan(0)
  expect(api.donate).not.toHaveBeenCalled()
}
const failure = (status: number, data = {}) => ({ isAxiosError: true, response: { status, data } })
async function retry(error: object, message: RegExp) {
  await checkout()
  api.donate.mockRejectedValueOnce(error)
  submit()
  await screen.findByText(message)
  expect(api.addDonation).not.toHaveBeenCalled()
  submit()
  await waitFor(() => expect(api.addDonation).toHaveBeenCalledOnce())
  expect(payload().idempotencyKey).toBeTruthy()
  return [payload().idempotencyKey, payload(1).idempotencyKey]
}

it('B19-001 Direct link cannot substitute a paused campaign with an active one', async () => {
  api.getAllCauses.mockResolvedValue({ success: true, data: [cause, { ...cause, id: 43, slug: 'paused', status: 'PAUSED', isActive: false }] })
  mount('campaignId=43')
  await screen.findByText('This donation link is unavailable')
  expect(input('#continue-button')).toBeNull()
})
it('B19-002 Explicit campaign fetch failure offers exit and blocks payment', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  api.getAllCauses.mockRejectedValue(new Error('offline'))
  mount('causeId=42')
  expect((await screen.findByRole('link')).getAttribute('href')).toBe('/campaigns')
  expect(input('#continue-button')).toBeNull()
})
it('B19-003 Slug resolves with decimal amount and updates impact at the preset threshold', async () => {
  await start('campaign=water-project&amount=250.50')
  expect(input('#custom-amount').value).toBe('250.50')
  expect(input('#impact-message').textContent).toContain('$250')
  fireEvent.click(screen.getByText('Lasting impact'))
  expect(input('#impact-message').textContent).toContain('$500')
})
it('B19-004 Invalid precision blocks progress until corrected', async () => {
  await start()
  change('#custom-amount', '2.333')
  click('#continue-button')
  expect(input('#amount-error').textContent).toContain('two decimal')
  change('#custom-amount', '2.33')
  expect(input('#amount-error')).toBeNull()
  click('#continue-button')
  expect(input('#full-name')).toBeTruthy()
})
it('B19-005 Sub-dollar contribution is rejected before entering donor details', async () => {
  await start()
  change('#custom-amount', '0.99')
  click('#continue-button')
  expect(input('#amount-error').textContent).toContain('at least $1')
  expect(input('#full-name')).toBeNull()
})
it('B19-006 Sample card does not overwrite signed-in donor or edits on back navigation', async () => {
  api.user = { fullName: 'Mai', email: 'mai@example.test' }
  await checkout()
  expect(input('#full-name').value).toBe('Mai')
  expect(input('#email').value).toBe(api.user.email)
  change('#full-name', 'Mai Le')
  click('#donor-back-link')
  click('#continue-button')
  expect(input('#full-name').value).toBe('Mai Le')
})
it('B19-007 Whitespace donor name is not a payment identity', async () => {
  await checkout()
  change('#full-name', '   ')
  blocked(/Please enter your full name/)
})
it('B19-008 Incomplete donor address blocks receipt delivery', async () => {
  await checkout()
  change('#email', 'invalid@')
  blocked(/Please enter a valid email address/)
})
it('B19-009 Donor name cannot substitute for missing cardholder', async () => {
  await checkout()
  change('[placeholder="MAYA THOMPSON"]', ' ')
  blocked(/Please enter cardholder name/)
})
it('B19-010 Incorrect checksum blocks a formatted sixteen digit card', async () => {
  await checkout()
  change('[placeholder="4242 4242 4242 4242"]', '5555555555554445')
  blocked(/Luhn validation/)
})
it('B19-011 Expired sample card blocks checkout', async () => {
  await checkout()
  change('[placeholder="12/28"]', '01/01')
  blocked(/Card has expired/)
})
it('B19-012 Incomplete CVV is rejected locally', async () => {
  await checkout()
  change('[placeholder="888"]', '12')
  blocked(/CVV security code/)
})
it('B19-013 Monthly anonymous gift keeps private request details and masks public activity', async () => {
  await checkout(true)
  click('[name="anonymous"]')
  change('#full-name', ' Linh ')
  change('#phone', '')
  change('textarea', '  Hope  ')
  api.donate.mockResolvedValue({ success: true, data: { ...success.data, processingFee: 1, totalCharged: 13.5, frequency: 'MonthlyPledge' } })
  submit()
  await waitFor(() => expect(api.addDonation).toHaveBeenCalledOnce())
  expect(payload()).toMatchObject({ causeId: 42, amount: 12.5, frequency: 'MonthlyPledge', paymentMethod: 'MockCard',
    donorName: 'Linh', donorPhone: undefined, notes: 'Hope', isAnonymous: true })
  expect(api.addDonation.mock.calls[0][0]).toMatchObject({ donorName: 'Anonymous Supporter', totalAmount: 13.5 })
  expect(document.body.textContent).toContain('B19-DEMO')
})
it('B19-014 Double submit while payment is pending produces only one request', async () => {
  await checkout()
  let finish!: (value: typeof success) => void
  const pending = new Promise<typeof success>(resolve => { finish = resolve })
  api.donate.mockReturnValue(pending)
  submit()
  submit()
  expect(api.donate).toHaveBeenCalledOnce()
  expect(input('#continue-payment-btn').disabled).toBe(true)
  finish(success)
  await waitFor(() => expect(api.addDonation).toHaveBeenCalledOnce())
  expect(api.getAllCauses).toHaveBeenCalledTimes(2)
})
it('B19-015 Pending response cannot issue a successful receipt', async () => {
  await checkout()
  api.donate.mockResolvedValue({ success: true, data: { ...success.data, status: 'Pending' } })
  submit()
  await screen.findByText(/Payment could not be completed/)
  expect(input('#donation-receipt-heading')).toBeNull()
  expect(api.addDonation).not.toHaveBeenCalled()
})
it('B19-016 Server outage preserves the key for safe retry', async () => {
  const [a, b] = await retry(failure(503), /payment service is temporarily unavailable/)
  expect(b).toBe(a)
})
it('B19-017 Declined payment receives a new attempt key on resubmission', async () => {
  const [a, b] = await retry(failure(402), /simulated payment was declined/)
  expect(b).not.toBe(a)
})
it('B19-018 Conflict clears the stale key even if donor details are unchanged', async () => {
  const [a, b] = await retry(failure(409), /conflicts with a previous payment/)
  expect(b).not.toBe(a)
})
it('B19-019 Vietnamese validation joins field errors from the payment API', async () => {
  await i18n.changeLanguage('vi')
  await checkout()
  api.donate.mockRejectedValue(failure(422, { errors: { Amount: ['Sai số tiền'], Card: ['Sai thẻ'] } }))
  submit()
  await screen.findByText('Sai số tiền Sai thẻ')
  expect(api.addDonation).not.toHaveBeenCalled()
})
it('B19-020 Throttled payment displays retry hint without automatic resubmission', async () => {
  await checkout()
  api.donate.mockRejectedValue({ isAxiosError: true, response: { status: 429, headers: { 'retry-after': '17' } } })
  submit()
  await screen.findByText(/try again in 17 seconds/)
  expect(api.donate).toHaveBeenCalledOnce()
  expect(input('#continue-payment-btn').disabled).toBe(false)
})
