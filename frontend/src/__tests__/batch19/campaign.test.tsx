import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import { CampaignDetailsPage } from '@/pages/campaigns/CampaignDetailsPage'

const api = vi.hoisted(() => ({
  query: vi.fn(), signedIn: false, campaigns: [] as object[],
}))
vi.mock('@/context/useAuth', () => ({ useAuth: () => ({ isAuthenticated: api.signedIn }) }))
vi.mock('@/pages/campaigns/useCampaignEditor', () => ({
  useCauseDetailQuery: api.query,
}))
vi.mock('@/context/DonationModalContext', () => ({ useDonationModal: () => api }))
const cause = { id: 72, slug: 'garden', name: 'Garden', status: 'ACTIVE', fundingGoal: 800, totalRaised: 42,
  approvalStatus: 'Approved', description: 'Community garden', distinctDonors: 5 }
function Destination() {
  const { pathname, search, state } = useLocation()
  return <output>{JSON.stringify({ pathname, search, state })}</output>
}
function open(fields: object = {}) {
  api.query.mockReturnValue({ isSuccess: true, data: { ...cause, ...fields } })
  render(<MemoryRouter initialEntries={['/campaigns/garden']}>
    <Routes>
      <Route path="/campaigns/:idOrSlug" element={<CampaignDetailsPage />} />
      <Route path="*" element={<Destination />} />
    </Routes>
  </MemoryRouter>)
}
function unavailable(name: RegExp) {
  expect((screen.getByRole('button', { name }) as HTMLButtonElement).disabled).toBe(true)
  expect(screen.queryByRole('button', { name: '$25' })).toBeNull()
}
beforeEach(async () => { await i18n.changeLanguage('en') })
afterEach(() => {
  cleanup()
  api.query.mockReset()
  api.signedIn = false
  api.campaigns = []
  vi.unstubAllGlobals()
})
it('B19-021 Loading by slug has a status region and no premature payment action', () => {
  api.query.mockReturnValueOnce({ isPending: true })
  open()
  expect(api.query).toHaveBeenCalledWith('garden')
  expect(screen.getByRole('status').textContent).toContain('Loading campaign')
  expect(screen.queryByRole('button')).toBeNull()
})
it('B19-022 Transient API failure exposes retry instead of missing campaign', () => {
  const refetch = vi.fn()
  api.query.mockReturnValueOnce({ isError: true, error: new Error('offline'), refetch })
  open()
  expect(screen.getByRole('alert').textContent).toContain('Unable to load campaign details')
  fireEvent.click(screen.getByRole('button'))
  expect(refetch).toHaveBeenCalledOnce()
})
it('B19-023 Removed campaign returns to catalogue instead of retrying a 404', async () => {
  await i18n.changeLanguage('vi')
  api.query.mockReturnValueOnce({ isError: true, error: { isAxiosError: true, response: { status: 404 } } })
  open()
  expect(screen.getByRole('heading').textContent).toContain('Không tìm thấy chiến dịch')
  expect(screen.getByRole('link').getAttribute('href')).toBe('/campaigns')
})
it('B19-024 Paused campaign keeps story visible and disables gifts', () => {
  open({ status: 'PAUSED' })
  expect(screen.getByText(cause.description)).toBeTruthy()
  unavailable(/donations.*paused/i)
})
it('B19-025 Future active campaign cannot accept early gifts', async () => {
  await i18n.changeLanguage('vi')
  open({ startDate: '2099-01-01' })
  unavailable(/chưa bắt đầu/)
})
it('B19-026 Expired active campaign closes payment and removes countdown', () => {
  open({ endDate: '2000-01-01' })
  unavailable(/closed for donations/)
  expect(screen.queryByText(/Days Left/)).toBeNull()
})
it('B19-027 Guest login preserves selected gift and campaign as return destination', () => {
  open()
  fireEvent.click(screen.getByRole('button', { name: '$250' }))
  expect(JSON.parse(screen.getByRole('status').textContent!)).toMatchObject({
    pathname: '/login', state: { from: { pathname: '/donate', search: '?causeId=72&amount=250' } },
  })
})
it('B19-028 Signed in supporter goes directly to default gift on active campaign', () => {
  api.signedIn = true
  open({ endDate: '2099-01-01' })
  expect(screen.getByText(/Days Left/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Donate to this campaign' }))
  expect(JSON.parse(screen.getByRole('status').textContent!)).toMatchObject({ pathname: '/donate', search: '?causeId=72&amount=50' })
})
it('B19-029 Clipboard denial provides a selectable read-only sharing link', async () => {
  vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } })
  open()
  fireEvent.click(screen.getByTitle('Copy link'))
  const field = await screen.findByDisplayValue(window.location.href) as HTMLInputElement
  expect(field.readOnly).toBe(true)
  fireEvent.focus(field)
  expect(field.selectionEnd).toBe(field.value.length)
})
it('B19-030 Related results exclude current campaign and cap suggestions at two', () => {
  api.campaigns = ['72', '81', '82', '83'].map(id => ({ id, title: 'Related ' + id, slug: 'related-' + id,
    raisedAmount: 5, goalAmount: 15, coverImage: '/demo.jpg', category: 'Education' }))
  open()
  const rows = screen.getAllByRole('article')
  expect(rows).toHaveLength(2)
  expect(within(rows[0]).getByText('Related 81')).toBeTruthy()
  expect(within(rows[1]).getByText('Related 82')).toBeTruthy()
})
