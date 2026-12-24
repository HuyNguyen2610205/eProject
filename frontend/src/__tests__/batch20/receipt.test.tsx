import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import { DonatePage } from '@/pages/DonatePage'

const api = vi.hoisted(() => ({
  getAllCauses: vi.fn(), donate: vi.fn(), addDonation: vi.fn(), campaigns: [],
  success: vi.fn(), error: vi.fn(), writeText: vi.fn(),
}))
vi.mock('@/services/donationService', () => ({ donationService: api }))
vi.mock('@/context/useAuth', () => ({ useAuth: () => ({ user: null, isAuthenticated: false }) }))
vi.mock('@/context/DonationModalContext', () => ({ useDonationModal: () => api }))
vi.mock('sonner', () => ({ toast: api }))

const cause = { id: 4, name: 'Well & Garden', slug: 'well', status: 'ACTIVE', isActive: true,
  approvalStatus: 'Approved', fundingGoal: 500, totalRaised: 50, createdAt: '2026-01-01' }
const donation = { id: 'demo', transactionCode: 'TX-B20', status: 'Successful', causeId: cause.id,
  causeName: cause.name, amount: 25, donorName: 'Mai', donorEmail: 'mai@example.test',
  cardLastFour: '4242', createdAt: '2026-02-01', frequency: 'OneTime' }
const link = window.location.origin + '/donate?causeId=4'
const scroll = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView')
const submit = () => fireEvent.submit(document.querySelector('#donor-information-form')!)
const change = (selector: string, value: string) => fireEvent.change(document.querySelector(selector)!, { target: { value } })
beforeEach(async () => {
  await i18n.changeLanguage('en')
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  vi.spyOn(window, 'open').mockReturnValue(null)
  vi.spyOn(window, 'print').mockImplementation(() => {})
  Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() })
  vi.stubGlobal('navigator', { clipboard: { writeText: api.writeText } })
  api.getAllCauses.mockResolvedValue({ success: true, data: [cause] })
  api.donate.mockResolvedValue({ success: true, data: donation })
})
afterEach(() => {
  cleanup()
  if (scroll) Object.defineProperty(Element.prototype, 'scrollIntoView', scroll)
  else Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.resetAllMocks()
  sessionStorage.clear()
})
async function checkout() {
  render(<MemoryRouter initialEntries={['/donate?causeId=4&amount=25']}><DonatePage /></MemoryRouter>)
  await screen.findByRole('heading', { name: cause.name })
  fireEvent.click(document.querySelector('#continue-button')!)
  fireEvent.click(screen.getByText(/Fill sample card|Điền thẻ mẫu/))
  change('[placeholder="12/28"]', '12/99')
}
async function receipt(overrides = {}) {
  await checkout()
  api.donate.mockResolvedValueOnce({ success: true, data: { ...donation, ...overrides } })
  submit()
  await waitFor(() => expect(document.querySelector('#donation-receipt-heading')).toBeTruthy())
}
it('B20-001 Receipt uses server card suffix and excludes full sample card', async () => {
  await receipt({ cardLastFour: '5678' })
  expect(document.body.textContent).toContain('MockCard ending in 5678')
  expect(document.body.textContent?.replace(/\s/g, '')).not.toContain('4242424242424242')
  expect(screen.queryByText(/Mock Fee/)).toBeNull()
})
it('B20-002 Vietnamese receipt itemizes the returned fee and pledge terms', async () => {
  await i18n.changeLanguage('vi')
  await receipt({ frequency: 'MonthlyPledge', processingFee: 0.75, totalCharged: 25.75 })
  expect(document.body.textContent).toContain('Tổng: $25.75')
  expect(document.body.textContent).toContain('cam kết hằng tháng, chưa tự trừ tiền')
})
it('B20-003 Printing uses the confirmed receipt without charging again', async () => {
  await receipt()
  fireEvent.click(screen.getByText('Download PDF'))
  expect(window.print).toHaveBeenCalledOnce()
  expect(api.donate).toHaveBeenCalledOnce()
})
it('B20-004 Copy transaction code uses raw reference without display prefix', async () => {
  await receipt()
  vi.useFakeTimers()
  fireEvent.click(screen.getByTitle('Copy'))
  expect(api.writeText).toHaveBeenCalledExactlyOnceWith('TX-B20')
})
it('B20-005 Missing transaction code cannot overwrite clipboard', async () => {
  await receipt({ transactionCode: null })
  fireEvent.click(screen.getByTitle('Copy'))
  expect(api.writeText).not.toHaveBeenCalled()
  expect(api.error).toHaveBeenCalledWith('No transaction code available.')
})
it('B20-006 Public copy shares only campaign id and no transaction data', async () => {
  await receipt()
  fireEvent.click(screen.getByTitle('Copy Link'))
  expect(api.writeText).toHaveBeenCalledExactlyOnceWith(link)
})
it('B20-007 Social links preserve campaign URL across distinct provider formats', async () => {
  await receipt()
  for (const [provider, host, param] of [['Facebook', 'www.facebook.com', 'u'], ['Twitter', 'twitter.com', 'url'], ['LinkedIn', 'www.linkedin.com', 'url']]) {
    fireEvent.click(screen.getByTitle('Share on ' + provider))
    const url = new URL(String(vi.mocked(window.open).mock.lastCall?.[0]))
    expect(url.host).toBe(host)
    expect(url.searchParams.get(param)).toBe(link)
    if (provider === 'Twitter') expect(url.searchParams.get('text')).toContain(cause.name)
    expect(url.href).not.toContain(donation.transactionCode)
  }
})
it('B20-008 Monthly pledge invitation starts a new gift without automatic payment', async () => {
  await receipt()
  fireEvent.click(screen.getByText('Make a Monthly Pledge'))
  expect(document.querySelector('#donation-receipt-heading')).toBeNull()
  expect(document.querySelector('#continue-button')).toBeTruthy()
  expect(api.success).toHaveBeenCalledWith(expect.stringContaining('no automatic charge'))
  expect(api.donate).toHaveBeenCalledOnce()
})
it('B20-009 Campaign refresh failure after payment preserves the confirmed receipt', async () => {
  await checkout()
  api.getAllCauses.mockRejectedValueOnce(new Error('offline'))
  submit()
  await screen.findByText('#TX-B20')
  expect(api.getAllCauses).toHaveBeenCalledTimes(2)
  expect(api.addDonation).toHaveBeenCalledOnce()
  expect(document.querySelector('#continue-payment-btn')).toBeNull()
})
it('B20-010 Network disconnect keeps attempt key across identical resubmission', async () => {
  await checkout()
  api.donate.mockRejectedValueOnce({ isAxiosError: true })
  submit()
  await screen.findByText(/Connection error/)
  submit()
  await screen.findByText('#TX-B20')
  const keys = api.donate.mock.calls.map(([data]) => data.idempotencyKey)
  expect(keys[0]).toBeTruthy()
  expect(keys).toEqual([keys[0], keys[0]])
})
it('B20-011 Changed anonymity after timeout is a different donation intent', async () => {
  await checkout()
  api.donate.mockRejectedValueOnce({ isAxiosError: true })
  submit()
  await screen.findByText(/Connection error/)
  fireEvent.click(document.querySelector('[name="anonymous"]')!)
  submit()
  await screen.findByText('#TX-B20')
  const [first, second] = api.donate.mock.calls.map(([data]) => data)
  expect(second.isAnonymous).not.toBe(first.isAnonymous)
  expect(second.idempotencyKey).not.toBe(first.idempotencyKey)
})
it('B20-012 Unexpected failure releases form and reveals no internal exception details', async () => {
  await checkout()
  api.donate.mockRejectedValueOnce(new Error('internal marker'))
  submit()
  await screen.findByText(/Payment could not be completed/)
  expect(document.body.textContent).not.toContain('internal marker')
  expect((document.querySelector('#continue-payment-btn') as HTMLButtonElement).disabled).toBe(false)
  expect(api.addDonation).not.toHaveBeenCalled()
})
