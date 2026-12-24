import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { DonationModal } from '@/components/donation/DonationModal'
import { campaign } from '../batch11/fixture'

const api = vi.hoisted(() => ({
  auth: vi.fn(), donate: vi.fn(), error: vi.fn(), close: vi.fn(), success: vi.fn(),
}))
vi.mock('@/context/useAuth', () => ({ useAuth: api.auth }))
vi.mock('@/i18n', () => ({ default: { language: 'en' } }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }) }))
vi.mock('sonner', () => ({ toast: { info: vi.fn(), error: api.error } }))
vi.mock('@/services/donationService', () => ({ donationService: { donate: api.donate } }))
afterEach(() => { cleanup(); vi.resetAllMocks(); vi.restoreAllMocks(); sessionStorage.clear() })

function Login() {
  return <output>{JSON.stringify(useLocation().state)}</output>
}
function open(signedIn = true, id = '71') {
  api.auth.mockReturnValue({ isAuthenticated: signedIn, user: signedIn ? {
    fullName: 'An Nguyen', email: 'an@example.test', phoneNumber: '0912345678',
  } : null })
  api.donate.mockResolvedValue({ success: true, data: {
    id: 'gift', amount: 50, transactionCode: 'TX-16', status: 'Successful',
    donorName: 'An Nguyen', donorEmail: 'an@example.test',
  } })
  render(<MemoryRouter><Routes>
    <Route path="/" element={<DonationModal isOpen onClose={api.close} campaigns={[campaign({ id })]}
      initialCampaignId={id} onDonationSuccess={api.success} />} />
    <Route path="/login" element={<Login />} />
  </Routes></MemoryRouter>)
}
const next = () => screen.getByRole('button', { name: /Continue with/ }) as HTMLButtonElement
const custom = () => screen.getByPlaceholderText('form.customAmountPlaceholder') as HTMLInputElement
const change = (node: Element, value: string) => fireEvent.change(node, { target: { value } })
const submit = () => fireEvent.submit(document.querySelector('form')!)
function payment() {
  submit()
  const fields = document.querySelectorAll('form input')
  change(fields[2], '12/39')
  return fields
}
function card() {
  open()
  fireEvent.click(next())
  return payment()
}

it('B16-021 Guest modal redirect carries a custom whole amount and closes the modal', async () => {
  open(false)
  change(custom(), '135')
  fireEvent.click(next())
  const state = JSON.parse((await screen.findByRole('status')).textContent!)
  expect(state.from).toEqual({ pathname: '/donate', search: '?causeId=71&amount=135' })
  expect(api.close).toHaveBeenCalledOnce()
  expect(api.donate).not.toHaveBeenCalled()
})
it('B16-022 Donation modal must not turn a decimal amount into a larger whole gift', async () => {
  open()
  for (const value of ['12,50', '12.50']) {
    change(custom(), value)
    expect(custom().value).toBe(value)
    expect(next().disabled).toBe(false)
    expect(next().textContent).toContain('$12.50')
  }
  // Inspect the submitted amount independently of the displayed summary.
  fireEvent.click(next())
  payment()
  submit()
  await waitFor(() => expect(api.donate).toHaveBeenCalledOnce())
  expect(api.donate.mock.calls[0][0].amount).toBe(12.50)
})
it('B16-023 Donation modal zero amount blocks progression until a preset is chosen', () => {
  open()
  for (const value of ['0', '0.99', '100000.01', '-12', '12.', '12.500', '12,5.0', '12a50']) {
    change(custom(), value)
    expect(next().disabled).toBe(true)
  }
  fireEvent.click(screen.getByRole('button', { name: /^\$?250(?:\.00)?$/ }))
  expect(next().disabled).toBe(false)
  expect(custom().value).toBe('')
  expect(next().textContent).toContain('250')
})
it('B16-024 Donation modal keeps entered contact details when navigating back from payment', () => {
  open()
  fireEvent.click(next())
  const name = document.querySelector('form input[type=text]')!
  change(name, 'An Updated')
  payment()
  fireEvent.click(document.querySelector('form button[type=button]')!)
  expect(screen.getByDisplayValue('An Updated')).toBeTruthy()
  expect(screen.getByDisplayValue('an@example.test')).toBeTruthy()
})
it('B16-025 Donation modal refuses an unresolved campaign without submitting a gift', () => {
  open(true, 'unknown')
  fireEvent.click(next())
  payment()
  submit()
  expect(api.error).toHaveBeenCalledWith(expect.stringContaining('Selected campaign is invalid'))
  expect(api.donate).not.toHaveBeenCalled()
})
it('B16-026 Donation modal card validation catches a wrong check digit before payment', () => {
  const fields = card()
  change(fields[1], '4242 4242 4242 4241')
  submit()
  expect(api.error).toHaveBeenCalledWith(expect.stringContaining('Luhn'))
  expect(api.donate).not.toHaveBeenCalled()
})
it('B16-027 Donation modal rejects invalid expiry even for a valid card number', () => {
  const fields = card()
  change(fields[2], '13/39')
  submit()
  expect(api.error).toHaveBeenCalledWith(expect.stringContaining('expiry'))
  expect(api.donate).not.toHaveBeenCalled()
})
it('B16-028 Donation modal does not issue a receipt for an unsettled response', async () => {
  card()
  api.donate.mockResolvedValueOnce({ success: true, data: { status: 'Pending' } })
  submit()
  await waitFor(() => expect(api.error).toHaveBeenCalledWith('Donation failed'))
  expect(api.success).not.toHaveBeenCalled()
})
it('B16-029 Anonymous monthly pledge sends trimmed notes and masks donor display', async () => {
  open()
  fireEvent.click(screen.getByRole('button', { name: 'Monthly Pledge' }))
  fireEvent.click(next())
  change(document.querySelector('textarea')!, '  School supplies  ')
  fireEvent.click(screen.getByRole('checkbox'))
  payment()
  submit()
  await waitFor(() => expect(api.success).toHaveBeenCalledOnce())
  expect(api.donate).toHaveBeenCalledWith(expect.objectContaining({
    causeId: 71, isAnonymous: true, notes: 'School supplies', frequency: 'MonthlyPledge',
  }))
  expect(api.success).toHaveBeenCalledWith(expect.objectContaining({
    donorName: 'Anonymous Supporter', receiptNumber: 'TX-16', totalAmount: 50, tipAmount: 0,
  }))
})
it('B16-030 Donation modal retries an unavailable service with the same payment key', async () => {
  card()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  api.donate.mockRejectedValueOnce({ isAxiosError: true, response: { status: 503, data: { message: 'Offline' } } })
  submit()
  await waitFor(() => expect(api.error).toHaveBeenCalledWith('Offline'))
  const key = api.donate.mock.calls[0][0].idempotencyKey
  expect(key).toBeTruthy()
  submit()
  await waitFor(() => expect(api.success).toHaveBeenCalledOnce())
  expect(api.donate.mock.calls[1][0].idempotencyKey).toBe(key)
})
