import { MemoryRouter } from 'react-router-dom'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { CampaignReadOnly } from '@/components/admin/CampaignReadOnly'
import type { Cause } from '@/types/donation'

const history = vi.hoisted(() => vi.fn())
vi.mock('@/components/admin/useCampaignStatus', () => ({
  useCampaignStatusHistoryQuery: history,
}))
afterEach(() => { cleanup(); history.mockReset() })

function open(fields: Partial<Cause> = {}, report = false, state: object = { data: [] }) {
  history.mockReturnValue(state)
  const row: Cause = {
    id: 72, name: 'Library', slug: 'library', status: 'COMPLETED', isActive: false, isArchived: false,
    approvalStatus: 'Approved', displayOrder: 2, createdAt: '2026-01-01',
    totalRaised: 120, totalDonationsCount: 8, ...fields,
  }
  render(<MemoryRouter><CampaignReadOnly campaign={row} report={report} /></MemoryRouter>)
}

const metric = (title: string) => screen.getByText(title).nextElementSibling?.textContent

it('B11-011 published results point to the completed campaign slug', () => {
  open({ isVisible: true })
  expect(screen.getByRole('link', { name: 'Xem trang công khai' }).getAttribute('href')).toBe('/campaigns/library')
  expect(history).toHaveBeenCalledWith(72)
})

it('B11-012 hidden completed campaign has no public shortcut', () => {
  open({ isVisible: false })
  expect(screen.queryByText('Xem trang công khai')).toBeNull()
  expect(screen.getByText('Chi tiết chiến dịch · Đã kết thúc')).toBeTruthy()
})

it('B11-013 legacy archived record has only the admin return link', () => {
  open({ status: undefined, isArchived: true })
  expect(screen.getByText(/Đã lưu trữ/)).toBeTruthy()
  expect(screen.getByRole('link').getAttribute('href')).toBe('/admin/campaigns')
})

it('B11-014 report distinguishes unique donors from transactions and hides editorial content', () => {
  open({ distinctDonors: 3, description: 'Story', imageUrl: '/cover.jpg' }, true)
  expect(metric('Người quyên góp')).toBe('3')
  expect(metric('Giao dịch thành công')).toBe('8')
  expect(screen.queryByText('Story')).toBeNull()
  expect(screen.queryByAltText('')).toBeNull()
})

it('B11-015 detail preserves image and plain text description', () => {
  open({ imageUrl: '/cover.jpg', description: 'School library' })
  expect(screen.getByAltText('').getAttribute('src')).toBe('/cover.jpg')
  expect(screen.getByText('School library')).toBeTruthy()
})

it('B11-016 missing dates description and donor count use explicit defaults', () => {
  open()
  expect(screen.getAllByText('Chưa đặt')).toHaveLength(2)
  expect(screen.getByText('Chưa có mô tả.')).toBeTruthy()
  expect(metric('Người quyên góp')).toBe('0')
})

it('B11-017 date only and UTC end date stay on the correct calendar day', () => {
  open({ startDate: '2024-02-29', endDate: '2024-03-31T23:59:59Z' })
  expect(metric('Ngày bắt đầu')).toBe('29/2/2024')
  expect(metric('Ngày kết thúc')).toBe('31/3/2024')
})

it('B11-018 pending history does not announce an empty log', () => {
  open({}, false, { isPending: true })
  expect(screen.getByRole('status').textContent).toContain('Đang tải')
  expect(screen.queryByText(/Chưa có thay đổi/)).toBeNull()
})

it('B11-019 retry loads history again without leaving report', () => {
  const refetch = vi.fn()
  open({}, true, { isError: true, refetch })
  fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
  expect(refetch).toHaveBeenCalledTimes(1)
  expect(screen.getByText(/Báo cáo chiến dịch/)).toBeTruthy()
})

it('B11-020 history keeps order and handles unknown actions and deletion', () => {
  open({}, false, { data: [
    { id: 1, action: 'publish', newStatus: 'ACTIVE', changedAt: '2026-02-01T03:00:00Z' },
    { id: 2, action: 'legacy', newStatus: null, changedAt: '2026-02-02T03:00:00' },
  ] })
  const items = screen.getAllByRole('listitem')
  expect(items[0].textContent).toContain('Công bố · Đang hoạt động')
  expect(items[1].textContent).toContain('Thay đổi trạng thái · Đã xóa')
})
