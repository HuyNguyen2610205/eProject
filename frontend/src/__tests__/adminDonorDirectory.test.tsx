import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { AdminDonationsPage } from '@/pages/admin/AdminDonationsPage'
import { donationService } from '@/services/donationService'
import { DonorSummary } from '@/types/donation'
import * as csv from '@/components/admin/adminCsv'
import i18n from '@/i18n'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it('keeps donor filters separate from the ledger and exports all matching donors in both languages', async () => {
  await i18n.changeLanguage('vi')
  const donor: DonorSummary = {
    id: 'donor-1', name: 'Nguyễn Hà', email: 'donor@example.com', isAnonymous: false,
    totalDonated: 340.5, giftCount: 17, averageGift: 20.03, lastGiftAmount: 100.5,
    lastGiftAt: '2026-12-08T08:00:00Z', tier: 'Bronze', frequency: 'Mixed',
  }
  const directory = vi.spyOn(donationService, 'getDonors').mockImplementation(async ({ page, pageSize }) => ({
    items: [page === 1 ? donor : { ...donor, id: 'donor-2', name: 'Hà Nguyễn', email: 'other@example.com' }],
    page, pageSize: pageSize ?? 15, totalPages: pageSize === 100 ? 2 : 1, totalCount: 101,
  }))
  vi.spyOn(donationService, 'getDonorGifts').mockImplementation(async (_id, page) => ({
    page, pageSize: 15, totalPages: 2, totalCount: 17,
    items: [{ id: `gift-${page}`, amount: page === 1 ? 100.5 : 15, transactionCode: `GD-${page}`,
      causeName: 'Campaign', frequency: page === 1 ? 'MonthlyPledge' : 'OneTime', createdAt: donor.lastGiftAt }],
  }))
  vi.spyOn(donationService, 'getAdminStats').mockResolvedValue({ success: true, message: '', errors: null, data: {
    totalAmountRaised: 1234.5, totalDonationsCount: 23, successfulDonationsCount: 19,
    pendingDonationsCount: 3, failedDonationsCount: 1, causesStats: [],
  } })
  const ledger = vi.spyOn(donationService, 'getAllDonations').mockResolvedValue({ success: true, message: '', errors: null, data: [], hasNextPage: false })
  const download = vi.spyOn(csv, 'downloadAdminCsv').mockImplementation(() => {})
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}><MemoryRouter><AdminDonationsPage /></MemoryRouter></QueryClientProvider>)

  fireEvent.change(await screen.findByLabelText('Lần quyên góp gần nhất'), { target: { value: '30' } })
  await screen.findByRole('cell', { name: '$340.50' })
  expect(screen.getByText('Tổng tiền quyên góp')).toBeTruthy()
  expect(screen.getByText('Lượt quyên góp')).toBeTruthy()
  expect(screen.getByText('$1,234.50')).toBeTruthy()
  expect(screen.getByText('23')).toBeTruthy()
  expect(screen.getByText('Hiển thị 1–15 trong 101 nhà hảo tâm')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: donor.name }))
  const history = screen.getByRole('region', { name: 'Các khoản quyên góp thành công' })
  expect(await within(history).findByText('Cam kết hằng tháng')).toBeTruthy()
  fireEvent.click(within(history).getByRole('button', { name: 'Trang sau' }))
  expect(await within(history).findByText('GD-2')).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Sổ giao dịch' }))
  fireEvent.change(screen.getByRole('combobox', { name: /trạng thái/i }), { target: { value: 'Failed' } })
  await waitFor(() => expect(ledger).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'Failed' })))
  fireEvent.click(screen.getByRole('button', { name: 'Danh sách nhà hảo tâm' }))
  expect(screen.getByRole('cell', { name: '$340.50' })).toBeTruthy()
  expect((screen.getByLabelText('Lần quyên góp gần nhất') as HTMLSelectElement).value).toBe('30')

  await act(() => i18n.changeLanguage('en'))
  fireEvent.click(await screen.findByRole('button', { name: 'Export CSV' }))
  await waitFor(() => expect(download).toHaveBeenCalledWith('donors.csv', [
    expect.arrayContaining(['Total donated', 'Contributions']),
    expect.arrayContaining(['Nguyễn Hà', 340.5, 17, 'One-time and monthly pledge']),
    expect.arrayContaining(['Hà Nguyễn', 340.5, 17]),
  ]))
  expect(directory).toHaveBeenCalledWith(expect.objectContaining({ days: 30, pageSize: 100, page: 2 }))
})
