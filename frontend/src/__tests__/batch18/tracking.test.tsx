import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { DonationTrackPage } from '@/pages/DonationTrackPage'
import { formatCurrency } from '@/utils/format'

const api = vi.hoisted(() => ({ language: 'en', trackDonation: vi.fn() }))
vi.mock('@/services/donationService', () => ({ donationService: api }))
vi.mock('react-i18next', async (original) => ({ ...await original<typeof import('react-i18next')>(), useTranslation: () => ({
  i18n: api, t: (keys: string[]) => keys[0],
}) }))
afterEach(() => { cleanup(); api.language = 'en'; vi.resetAllMocks() })
const page = (query = '') => <MemoryRouter initialEntries={['/track' + query]}><DonationTrackPage /></MemoryRouter>
const submit = () => fireEvent.submit(document.querySelector('form')!)
const fill = (n: number, value: string) => fireEvent.change(screen.getAllByRole('textbox')[n], { target: { value } })
const failure = (status: number) => ({ isAxiosError: true, response: { status } })
const date = '2026-01-02T00:00:00Z'
const record = { transactionCode: 'TX42', status: 'Pending', causeName: 'Classroom', amount: 100, createdAt: date }
async function found(fields: object) {
  api.trackDonation.mockResolvedValue({ success: true, data: { ...record, ...fields } })
  render(page('?code=TX42'))
  return (await screen.findByTestId('public-track-result')).textContent!
}
it('B18-016 Token without a transaction code never triggers automatic lookup', () => {
  render(page('?code=%20&token=demo'))
  submit()
  expect(screen.getByText('Please enter a transaction code.')).toBeTruthy()
  expect(api.trackDonation).not.toHaveBeenCalled()
})
it('B18-017 Deep link strips parameters from browser history while retaining the request', async () => {
  const previous = window.location.href
  try {
    const query = '?code=%20TX42&token=test%2Babc%20'
    window.history.replaceState(null, '', '/track' + query)
    api.trackDonation.mockResolvedValue({ success: false })
    render(page(query))
    await screen.findByRole('alert')
    expect(window.location.search).toBe('')
    expect(api.trackDonation).toHaveBeenCalledWith('TX42', 'test+abc', expect.any(AbortSignal))
  } finally { window.history.replaceState(null, '', previous) }
})
it('B18-018 Existing referrer policy is restored on departure', () => {
  const meta = document.createElement('meta')
  meta.name = 'referrer'
  meta.content = 'same-origin'
  document.head.appendChild(meta)
  try {
    const view = render(page())
    expect(meta.content).toBe('no-referrer')
    view.unmount()
    expect(meta.content).toBe('same-origin')
  } finally { meta.remove() }
})
it('B18-019 Closing a pending link aborts the automatic request', () => {
  api.trackDonation.mockReturnValue(new Promise(() => {}))
  const view = render(page('?code=TX42'))
  const signal = api.trackDonation.mock.calls[0][2]
  expect(signal.aborted).toBe(false)
  view.unmount()
  expect(signal.aborted).toBe(true)
})
it('B18-020 Pending manual lookup suppresses repeat submissions and omits whitespace token', () => {
  api.trackDonation.mockReturnValue(new Promise(() => {}))
  render(page())
  fill(0, ' TX42 ')
  fill(1, '  ')
  submit()
  submit()
  expect(api.trackDonation).toHaveBeenCalledExactlyOnceWith('TX42', undefined, undefined)
  expect((screen.getByRole('button') as HTMLButtonElement).disabled).toBe(true)
})
it('B18-021 Service outage permits a corrected manual retry', async () => {
  api.trackDonation.mockRejectedValueOnce(failure(503)).mockResolvedValueOnce({ success: true, data: record })
  render(page('?code=TX42'))
  await screen.findByText(/Tracking is temporarily unavailable/)
  fill(1, ' updated ')
  submit()
  expect((await screen.findByTestId('public-track-result')).textContent).toContain('Classroom')
  expect(api.trackDonation).toHaveBeenLastCalledWith('TX42', 'updated', undefined)
  expect(screen.queryByRole('alert')).toBeNull()
})
it('B18-022 Rejected tracking link does not expose server error details', async () => {
  api.trackDonation.mockRejectedValue({ ...failure(403), message: 'internal details' })
  render(page('?code=TX42'))
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toContain('Transaction not found')
  expect(alert.textContent).not.toContain('internal details')
})
it('B18-023 Successful envelope without a record is not a verified donation', async () => {
  api.language = 'vi-VN'
  api.trackDonation.mockResolvedValue({ success: true, data: null })
  render(page('?code=TX42'))
  expect((await screen.findByRole('alert')).textContent).toContain('Không tìm thấy giao dịch')
  expect(screen.queryByTestId('public-track-result')).toBeNull()
})
it('B18-024 Language switch translates throttling without replaying token', async () => {
  api.trackDonation.mockRejectedValue(failure(429))
  const view = render(page('?code=TX42&token=demo'))
  const before = (await screen.findByRole('alert')).textContent
  api.language = 'vi'
  view.rerender(page('?code=TX42&token=demo'))
  expect(screen.getByRole('alert').textContent).not.toEqual(before)
  expect(screen.getByRole('alert').textContent).toContain('quá nhanh')
  expect(api.trackDonation).toHaveBeenCalledOnce()
})
it('B18-025 Offline failure is distinguishable from an invalid code', async () => {
  api.language = 'vi'
  api.trackDonation.mockRejectedValue(new Error('offline'))
  render(page('?code=TX42'))
  expect((await screen.findByRole('alert')).textContent).toContain('tạm thời không khả dụng')
})
it('B18-026 Anonymous monthly pledge has a safe display name and no zero fee row', async () => {
  const text = await found({ isAnonymous: true, frequency: 'MonthlyPledge', processingFee: 0 })
  expect(text).toContain('Anonymous Supporter')
  expect(text).toContain('Monthly Pledge')
  expect(text).not.toContain('Mock Processing Fee')
})
it('B18-027 Completed transaction displays charged total and completion date only', async () => {
  const text = await found({ donorDisplayName: 'Linh', processingFee: 3, totalCharged: 103, status: 'Completed', completedAt: date })
  expect(text).toContain('Linh')
  expect(text).toContain('Total: ' + formatCurrency(103))
  expect(text).toContain('Completed At')
  expect(text).not.toContain('Failed At')
})
it('B18-028 Failed localized one-time donation has a failure date and no completion', async () => {
  api.language = 'vi'
  const text = await found({ status: 'Failed', failedAt: date })
  expect(text).toContain('Thất bại lúc')
  expect(text).toContain('Một lần')
  expect(text).not.toContain('Hoàn tất lúc')
})
it('B18-029 Legacy fee record without total falls back to displayed amount', async () => {
  const text = await found({ processingFee: 3 })
  expect(text).toContain('Total: ' + formatCurrency(100))
  expect(text).not.toContain('NaN')
})
it('B18-030 Invalid replacement lookup clears the previous verified record', async () => {
  await found({ donorDisplayName: 'Linh' })
  api.trackDonation.mockResolvedValue({ success: false, data: record })
  fill(0, 'TX43')
  submit()
  await screen.findByRole('alert')
  expect(screen.queryByTestId('public-track-result')).toBeNull()
  expect(screen.queryByText('Linh')).toBeNull()
})
