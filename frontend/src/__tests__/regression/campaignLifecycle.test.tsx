import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import { AdminCausesPage } from '@/pages/campaigns/AdminCausesPage'
import { apiClient } from '@/services/apiClient'
import type { CampaignStatus, Cause } from '@/types/donation'
import { getCauseDonationEligibilityError, resolveCauseFromQuery } from '@/donations/campaignResolution'
import { mapCauseToCampaignViewModel } from '@/campaigns/campaignAdapter'

const campaign = (id: number, status: CampaignStatus, name: string): Cause => ({
  id, status, name, slug: `example-${id}`, displayOrder: id, isActive: status === 'ACTIVE',
  totalDonationsCount: 0, totalRaised: 0, createdAt: '2026-01-01', approvalStatus: 'Approved',
})
const draft = campaign(1, 'DRAFT', 'Nháp trường học')
const active = campaign(2, 'ACTIVE', 'Nước sạch')
const paused = campaign(3, 'PAUSED', 'Y tế địa phương')
const completed = campaign(4, 'COMPLETED', 'Trường học đã xong')
const archived = campaign(5, 'ARCHIVED', 'Trường học lưu trữ')
const ok = (data: unknown) => ({ data: { success: true, data } })

afterEach(() => { cleanup(); vi.restoreAllMocks() })

it('counts matching campaigns across statuses and keeps table and grid pagination synchronized', async () => {
  await i18n.changeLanguage('vi')
  const list = [draft, active, paused, completed, archived,
    ...Array.from({ length: 12 }, (_, i) => campaign(i + 6, 'ACTIVE', `Xây cầu ${i + 1}`))]
  vi.spyOn(apiClient, 'get').mockResolvedValue(ok(list))
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}><MemoryRouter><AdminCausesPage /></MemoryRouter></QueryClientProvider>)

  const activeFilter = await screen.findByRole('button', { name: 'Đang hoạt động (13)' })
  expect(activeFilter.getAttribute('aria-pressed')).toBe('true')
  expect(screen.getByRole('button', { name: 'Tất cả (17)' })).toBeTruthy()
  expect(screen.queryByRole('progressbar')).toBeNull()
  expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(13)
  const pagination = screen.getByRole('navigation')
  const next = within(pagination).getByRole('button', { name: 'Trang sau' })
  fireEvent.click(next)
  expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(2)
  expect(within(pagination).getByText('Hiển thị 13–13 trong 13 chiến dịch')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Dạng thẻ trực quan' }))
  expect(screen.getByText('Xây cầu 12')).toBeTruthy()
  expect(screen.queryByText('Nước sạch')).toBeNull()

  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '  TRƯỜNG HỌC  ' } })
  expect(screen.getByRole('button', { name: 'Tất cả (3)' })).toBeTruthy()
  expect(screen.queryByText('Xây cầu 12')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Đã kết thúc (1)' }))
  expect(screen.getByText(completed.name)).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Xem chi tiết' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Xem báo cáo' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: `Thao tác khác cho ${completed.name}` }))
  expect(screen.getByRole('button', { name: 'Lưu trữ' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Dạng bảng chi tiết' }))
  const completedRow = within(screen.getByRole('row', { name: /Trường học đã xong/ }))
  fireEvent.click(completedRow.getByRole('button', { name: `Thao tác khác cho ${completed.name}` }))
  expect(completedRow.getByRole('button', { name: 'Lưu trữ' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Đã lưu trữ (1)' }))
  expect(screen.getByRole('button', { name: 'Khôi phục' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Xem báo cáo' })).toBeNull()

  await act(async () => { await i18n.changeLanguage('en') })
  expect(screen.getByRole('heading', { name: 'Fundraising campaigns' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Archived (1)' }).getAttribute('aria-pressed')).toBe('true')
  expect(screen.getByRole('button', { name: 'Restore' })).toBeTruthy()
  expect(screen.getByRole('searchbox', { name: 'Search campaigns' }).getAttribute('value')).toBe('  TRƯỜNG HỌC  ')
  await act(async () => { await i18n.changeLanguage('vi') })
})

it('shows a real funding progress value when a goal is available', async () => {
  await i18n.changeLanguage('vi')
  const funded = { ...active, totalRaised: 62, fundingGoal: 100 }
  vi.spyOn(apiClient, 'get').mockResolvedValue(ok([funded]))
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}><MemoryRouter><AdminCausesPage /></MemoryRouter></QueryClientProvider>)

  expect((await screen.findByRole('progressbar', { name: `Tiến độ ${funded.name}` })).getAttribute('aria-valuenow')).toBe('62')
  expect(screen.getByText('62%')).toBeTruthy()
})

it('excludes closed campaigns from checkout without falling back for explicit links', () => {
  expect(getCauseDonationEligibilityError(active)).toBeNull()
  for (const closed of [draft, paused, completed, archived]) {
    const error = getCauseDonationEligibilityError(closed)
    expect(error).toBeTruthy()
    expect(resolveCauseFromQuery([closed, active], String(closed.id))).toEqual({ cause: closed, error })
  }
  expect(resolveCauseFromQuery([completed, active]).cause).toEqual(active)
  expect(mapCauseToCampaignViewModel(completed).status).toBe('completed')
  expect(mapCauseToCampaignViewModel(paused).status).toBe('paused')
})

it('accepts an active campaign through its final UTC calendar day', () => {
  const sameDay = { ...active, startDate: '2026-12-14T20:00:00Z', endDate: '2026-12-14T00:00:00' }
  expect(getCauseDonationEligibilityError(sameDay, new Date('2026-12-14T12:00:00Z'))).toBeNull()
  expect(getCauseDonationEligibilityError(sameDay, new Date('2026-12-15T00:00:00Z'))).toBe('expired')
})
