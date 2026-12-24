import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import { ProfilePage } from '@/pages/ProfilePage'
import { donationService } from '@/services/donationService'
import { contentService } from '@/services/contentService'
import type { DonationResponse } from '@/types/donation'

const account = vi.hoisted(() => ({
  userId: 'user-a', fullName: 'Test member', email: 'member@example.com',
  createdAt: '2025-09-14T12:00:00Z', roles: ['User'],
}))
vi.mock('@/context/useAuth', () => ({
  useAuth: () => ({ user: account, refreshProfile: vi.fn().mockResolvedValue(undefined) }),
}))

const success = <T,>(data: T) => ({ success: true, message: '', errors: null, data })
const gift: DonationResponse = {
  id: '1', transactionCode: 'GD-TEST-1', causeId: 1, causeName: 'Community schools', causeSlug: 'schools',
  donorName: account.fullName, donorEmail: account.email, amount: 3, paymentMethod: 'MockCard',
  status: 'Successful', createdAt: '2025-10-01T03:00:00Z',
}
const summary = { totalCount: 26, totalAmount: 75, receiptCount: 25, campaignCount: 1 }
const history = (data: DonationResponse[]) => ({ ...success(data), summary })
const tab = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }))

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 120000 } } })
  const view = () => (
    <QueryClientProvider client={client}><MemoryRouter><ProfilePage /></MemoryRouter></QueryClientProvider>
  )
  const { rerender } = render(view())
  return () => rerender(view())
}

beforeEach(async () => {
  account.userId = 'user-a'
  await i18n.changeLanguage('en')
  vi.spyOn(contentService, 'getMyRegistrations').mockResolvedValue(success([]))
})
afterEach(() => { cleanup(); vi.restoreAllMocks() })

it('translates donation and registration states in Vietnamese', async () => {
  await i18n.changeLanguage('vi')
  vi.spyOn(donationService, 'getMyDonationHistory').mockResolvedValue(history([gift, { ...gift, id: '2', status: 'Failed' }]))
  vi.mocked(contentService.getMyRegistrations).mockResolvedValue(success([{
    id: 7, programmeId: 42, programmeTitle: 'School visit', fullName: account.fullName,
    email: 'partner@example.com', status: 'Pending', registeredAt: '2025-10-05T10:30:00Z',
  }]))
  mount()
  tab(/lịch sử quyên góp/i)
  expect(await screen.findByText('Thành công')).toBeTruthy()
  expect(screen.getByText('Thất bại')).toBeTruthy()
  tab(/sự kiện tham gia/i)
  expect(await screen.findByText('Chờ duyệt')).toBeTruthy()
})

it('keeps totals across pages and only opens receipts for successful donations', async () => {
  const failed = { ...gift, id: '2', transactionCode: 'GD-FAILED', status: 'Failed' }
  vi.spyOn(donationService, 'getMyDonationHistory').mockImplementation(async page =>
    history(page === 1 ? [gift, failed] : [{ ...gift, id: '26', transactionCode: 'GD-OLDEST' }])
  )
  mount()
  expect(screen.getByText('09/2025')).toBeTruthy()
  expect(screen.getByText('Apply to become a philanthropist')).toBeTruthy()
  tab(/donation history/i)
  const row = (await screen.findByText('GD-FAILED')).closest('tr')!
  expect(within(row).queryByRole('button')).toBeNull()
  expect(screen.getByText('25')).toBeTruthy()
  tab(/view e-receipt/i)
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByText('GD-TEST-1')).toBeTruthy()
  expect(within(dialog).getByText('$3')).toBeTruthy()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  tab(/^Next$/)
  expect(await screen.findByText('GD-OLDEST')).toBeTruthy()
  expect(screen.getAllByText('$75').length).toBeGreaterThan(0)
  tab(/^Previous$/)
  expect(await screen.findByText('GD-TEST-1')).toBeTruthy()
})

it('keeps unknown totals separate from real zeroes and retries the failed history request', async () => {
  const load = vi.spyOn(donationService, 'getMyDonationHistory')
    .mockRejectedValueOnce(new Error('503')).mockResolvedValue(history([gift]))
  mount()
  tab(/donation history/i)
  const alert = await screen.findByRole('alert')
  expect(screen.queryByText('$0')).toBeNull()
  fireEvent.click(within(alert).getByRole('button', { name: /try again/i }))
  expect(await screen.findByText('GD-TEST-1')).toBeTruthy()
  expect(load).toHaveBeenCalledTimes(2)
})

it('never renders the previous account’s cached gifts or event details after an identity change', async () => {
  vi.spyOn(donationService, 'getMyDonationHistory').mockResolvedValueOnce(history([gift]))
    .mockResolvedValue({ ...success([]), summary: { totalCount: 0, totalAmount: 0, receiptCount: 0, campaignCount: 0 } })
  vi.mocked(contentService.getMyRegistrations).mockResolvedValueOnce(success([{
    id: 7, programmeId: 42, programmeTitle: 'School visit', fullName: account.fullName,
    email: 'private-a@example.com', status: 'Pending', registeredAt: '2025-10-05T10:30:00Z',
  }]))
  const rerender = mount()
  tab(/donation history/i)
  expect(await screen.findByText('GD-TEST-1')).toBeTruthy()
  tab(/registered events/i)
  expect(await screen.findByText('private-a@example.com')).toBeTruthy()
  expect(screen.getByRole('link', { name: /view schedule details/i }).getAttribute('href'))
    .toBe('/programmes?programmeId=42')
  account.userId = 'user-b'
  rerender()
  expect(screen.queryByText('private-a@example.com')).toBeNull()
  expect(screen.queryByText('$75')).toBeNull()
  expect(await screen.findByText('No registered events yet')).toBeTruthy()
  tab(/donation history/i)
  expect(screen.queryByText('GD-TEST-1')).toBeNull()
  expect(await screen.findByText('No donation records found yet')).toBeTruthy()
})
