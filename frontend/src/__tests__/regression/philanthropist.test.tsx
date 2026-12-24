import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import { PhilanthropistHubPage } from '@/pages/PhilanthropistHubPage'
import { PhilanthropistRegisterPage } from '@/pages/PhilanthropistRegisterPage'
import { adminService } from '@/services/adminService'
import { donationService } from '@/services/donationService'

vi.mock('@/context/useAuth', () => ({
  useAuth: () => ({ user: { userId: 'partner', fullName: 'Test Partner', roles: ['User'] } }),
}))

const ok = <T,>(data: T) => ({ success: true, data, message: '', errors: null })
const impact = {
  donorName: 'Test Partner', donorEmail: 'partner@example.com', certificateCode: 'RT-PLT-2024-ABCD1234',
  verifiedAt: '2024-12-04T08:30:00Z', totalDonatedAmount: 75, successfulDonationsCount: 2,
  estimatedMealsDelivered: 30, estimatedChildrenSupported: 3, sponsoredCampaignsCount: 0,
}

function mount(page: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}><MemoryRouter>{page}</MemoryRouter></QueryClientProvider>)
}

beforeEach(async () => {
  await i18n.changeLanguage('en')
  vi.spyOn(donationService, 'getMyCampaigns').mockResolvedValue(ok([]))
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it.each([
  ['vi', ['Đã duyệt', 'Chờ duyệt', 'Bị từ chối', 'Bản nháp', 'Đã lưu trữ']],
  ['en', ['Approved', 'Pending approval', 'Rejected', 'Draft', 'Archived']],
] as const)('localizes campaign approval and archive badges in %s', async (language, labels) => {
  await i18n.changeLanguage(language)
  const campaigns = ['Approved', 'PendingApproval', 'Rejected', 'Draft', 'Approved'].map((approvalStatus, i) => ({
    id: i + 1, name: `Campaign ${i}`, slug: `campaign-${i}`, approvalStatus,
    isActive: i === 0, isArchived: i === 4, displayOrder: i, totalRaised: 0,
    totalDonationsCount: 0, createdAt: '2026-01-01',
  }))
  vi.mocked(donationService.getMyCampaigns).mockResolvedValue(ok(campaigns))
  vi.spyOn(donationService, 'getPhilanthropistImpactSummary')
    .mockResolvedValue(ok({ ...impact, sponsoredCampaignsCount: 1 }))
  mount(<PhilanthropistHubPage />)
  await screen.findByText('Campaign 0')
  for (const label of labels) expect(screen.getByText(label)).toBeTruthy()
  expect(screen.queryByText('PendingApproval')).toBeNull()
})

it('blocks certificates during loading and errors and opens with recovered data after a retry', async () => {
  const load = vi.spyOn(donationService, 'getPhilanthropistImpactSummary')
    .mockRejectedValueOnce(new Error('503'))
    .mockResolvedValueOnce(ok(impact))
  mount(<PhilanthropistHubPage />)
  const open = screen.getByRole('button', { name: 'Honorary Certificate' })
  expect(open.hasAttribute('disabled')).toBe(true)
  const alert = await screen.findByRole('alert')
  expect(screen.queryByText('$0')).toBeNull()
  expect(open.hasAttribute('disabled')).toBe(true)
  fireEvent.click(open)
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.click(within(alert).getByRole('button', { name: 'Try Again' }))
  expect(await screen.findByText('$75')).toBeTruthy()
  expect(load).toHaveBeenCalledTimes(2)
  fireEvent.click(open)
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByText('$75')).toBeTruthy()
  expect(within(dialog).getByText(new Date(impact.verifiedAt).toLocaleDateString('en-US'))).toBeTruthy()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
})

it.each([
  { ...ok(impact), success: false },
  ok(null),
  ok({ ...impact, totalDonatedAmount: NaN }),
])('rejects unsuccessful or incomplete impact data %#', async (response) => {
  vi.spyOn(donationService, 'getPhilanthropistImpactSummary').mockResolvedValue(response)
  mount(<PhilanthropistHubPage />)
  expect(await screen.findByRole('alert')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Honorary Certificate' }).hasAttribute('disabled')).toBe(true)
  expect(screen.queryByText('Total Capital Contributed')).toBeNull()
})

it('preserves real zero contributions and never invents a missing review date', async () => {
  vi.spyOn(donationService, 'getPhilanthropistImpactSummary').mockResolvedValue(ok({
    ...impact, verifiedAt: null, totalDonatedAmount: 0, successfulDonationsCount: 0,
    estimatedMealsDelivered: 0, estimatedChildrenSupported: 0,
  }))
  mount(<PhilanthropistHubPage />)
  expect(await screen.findByText('$0')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Honorary Certificate' }))
  expect(within(screen.getByRole('dialog')).getByText('Date unavailable')).toBeTruthy()
})

it.each(['Please attach your documents', '  '])('shows rejection details and accepts a corrected application (%s)', async (adminNotes) => {
  const rejected = {
    id: '1', userId: 'partner', userFullName: impact.donorName, userEmail: impact.donorEmail,
    bio: 'First application', createdAt: '2024-12-01', status: 'Rejected', adminNotes,
  }
  vi.spyOn(adminService, 'getMyPhilanthropistRequestStatus')
    .mockRejectedValueOnce(new Error('503'))
    .mockResolvedValueOnce(ok(rejected))
  vi.spyOn(adminService, 'submitPhilanthropistRequest').mockResolvedValue(
    ok({ ...rejected, id: '2', status: 'Pending', adminNotes: undefined })
  )
  mount(<PhilanthropistRegisterPage />)
  const alert = await screen.findByRole('alert')
  expect(screen.queryByRole('textbox')).toBeNull()
  fireEvent.click(within(alert).getByRole('button', { name: 'Try Again' }))
  expect(await screen.findByText('Your previous application was rejected')).toBeTruthy()
  expect(screen.getByText(adminNotes.trim() || 'The reviewer didn’t provide a reason.')).toBeTruthy()
  const bio = screen.getByPlaceholderText(/Share why you want/)
  fireEvent.change(bio, { target: { value: 'Updated philanthropic background and documentation' } })
  fireEvent.submit(bio.closest('form')!)
  expect(await screen.findByText('Your Application Is Under Review')).toBeTruthy()
  expect(screen.queryByText('Your previous application was rejected')).toBeNull()
})
