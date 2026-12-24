import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { CampaignActionDialog } from '@/components/admin/CampaignActionDialog'
import '@/i18n'
import type { CampaignStatus, CampaignStatusAction, Cause } from '@/types/donation'

const api = vi.hoisted(() => ({ patch: vi.fn(), put: vi.fn(), delete: vi.fn() }))
const notice = vi.hoisted(() => vi.fn())
vi.mock('@/services/apiClient', () => ({ apiClient: api }))
vi.mock('sonner', () => ({ toast: { success: notice } }))

const path = '/donations/campaigns/73'
const ok = { data: { success: true, message: 'Updated', data: true } }
const close = vi.fn()
let client: QueryClient
beforeEach(() => {
  vi.resetAllMocks()
  for (const call of Object.values(api)) call.mockResolvedValue(ok)
  client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  for (const key of [['causes'], ['causes', 'active'], ['causes', 73], ['donations', 'stats']])
    client.setQueryData(key, 'cached')
})
afterEach(() => {
  cleanup()
  client.clear()
})

function open(action: CampaignStatusAction = 'pause', status: CampaignStatus | undefined = 'ACTIVE', legacy = false) {
  const campaign: Cause = {
    id: 73, name: 'Water', slug: 'water', displayOrder: 4, totalRaised: 50, totalDonationsCount: 2,
    createdAt: '2026-01-01', isActive: status === 'ACTIVE', status: legacy ? undefined : status,
    isArchived: legacy, approvalStatus: 'Approved',
  }
  render(<QueryClientProvider client={client}>
    <CampaignActionDialog campaign={campaign} action={action} onClose={close} />
  </QueryClientProvider>)
  // jsdom may not implement showModal. Expose the rendered dialog to accessibility queries.
  const dialog = document.querySelector('dialog')!
  if (!dialog.open) dialog.setAttribute('open', '')
  return dialog
}
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const finished = () => waitFor(() => expect(close).toHaveBeenCalledTimes(1))

it('B03-035 deleting a draft requires explicit confirmation with a permanent deletion warning', async () => {
  open('delete', 'DRAFT')
  expect(screen.getByRole('alertdialog', { name: /Xóa.*Water/ }).textContent).toContain('xóa vĩnh viễn')
  expect(api.delete).not.toHaveBeenCalled()
  click('Xóa')
  await finished()
  expect(api.delete).toHaveBeenCalledWith(path)
  expect(api.patch).not.toHaveBeenCalled()
})
it('B03-036 cancel leaves the draft intact and does not refresh the list', () => {
  open('publish', 'DRAFT')
  click('Hủy')
  expect(close).toHaveBeenCalledTimes(1)
  expect(api.patch).not.toHaveBeenCalled()
  expect(client.getQueryState(['causes'])?.isInvalidated).toBe(false)
})
it('B03-037 keyboard cancellation dismisses an idle dialog without changing the campaign', () => {
  const dialog = open()
  const event = new Event('cancel', { cancelable: true })
  fireEvent(dialog, event)
  expect(event.defaultPrevented).toBe(true)
  expect(close).toHaveBeenCalledTimes(1)
  expect(api.patch).not.toHaveBeenCalled()
})
it('B03-038 publishing sends expected DRAFT and displays server confirmation', async () => {
  open('publish', 'DRAFT')
  click('Công bố')
  await finished()
  expect(api.patch).toHaveBeenCalledWith(path + '/status', { action: 'publish', expectedStatus: 'DRAFT' })
  expect(notice).toHaveBeenCalledWith('Updated')
})
it('B03-039 pause invalidates list, public results and detail but leaves ledger cached', async () => {
  open()
  click('Tạm dừng')
  await finished()
  for (const key of [['causes'], ['causes', 'active'], ['causes', 73]])
    expect(client.getQueryState(key)?.isInvalidated).toBe(true)
  expect(client.getQueryState(['donations', 'stats'])?.isInvalidated).toBe(false)
})
it('B03-040 completion from paused does not assume the previous state was active', async () => {
  open('complete', 'PAUSED')
  click('Kết thúc')
  await finished()
  expect(api.patch).toHaveBeenCalledWith(path + '/status', { action: 'complete', expectedStatus: 'PAUSED' })
})
it('B03-041 archiving explains history retention and uses a non-destructive transition', async () => {
  const dialog = open('archive', 'COMPLETED')
  expect(dialog.textContent).toContain('Lịch sử quyên góp vẫn được giữ')
  click('Lưu trữ')
  await finished()
  expect(api.patch).toHaveBeenCalledWith(path + '/status', { action: 'archive', expectedStatus: 'COMPLETED' })
  expect(api.delete).not.toHaveBeenCalled()
})
it('B03-042 restoring a legacy archive never sends publish or resume', async () => {
  const dialog = open('restore', 'ARCHIVED', true)
  expect(dialog.textContent).toContain('vẫn đóng quyên góp')
  click('Khôi phục')
  await finished()
  expect(api.patch).toHaveBeenCalledTimes(1)
  expect(api.patch).toHaveBeenCalledWith(path + '/status', { action: 'restore', expectedStatus: 'ARCHIVED' })
})
it('B03-043 approval targets the proposal endpoint rather than publishing directly', async () => {
  open('approve', 'DRAFT')
  click('Duyệt')
  await finished()
  expect(api.put).toHaveBeenCalledWith(path + '/approve')
  expect(api.patch).not.toHaveBeenCalled()
})
it('B03-044 failed rejection exposes business reason without closing or claiming success', async () => {
  api.put.mockResolvedValue({ data: { success: false, message: 'Already reviewed' } })
  open('reject', 'DRAFT')
  click('Từ chối')
  expect((await screen.findByRole('alert')).textContent).toBe('Already reviewed')
  expect(api.put).toHaveBeenCalledWith(path + '/reject')
  expect(close).not.toHaveBeenCalled()
  expect(notice).not.toHaveBeenCalled()
})
it('B03-045 repeated confirmation while pending only dispatches one change', async () => {
  let finish!: (response: typeof ok) => void
  api.patch.mockReturnValue(new Promise(resolve => { finish = resolve }))
  open()
  const button = screen.getByRole('button', { name: 'Tạm dừng' })
  fireEvent.click(button)
  fireEvent.click(button)
  await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(1))
  finish(ok)
  await finished()
  expect(api.patch).toHaveBeenCalledTimes(1)
})
it('B03-046 Escape and cancel cannot dismiss a pending transition', async () => {
  let finish!: (response: typeof ok) => void
  api.patch.mockReturnValue(new Promise(resolve => { finish = resolve }))
  const dialog = open()
  click('Tạm dừng')
  await screen.findByText('Đang xử lý…')
  fireEvent(dialog, new Event('cancel', { cancelable: true }))
  expect((screen.getByRole('button', { name: 'Hủy' }) as HTMLButtonElement).disabled).toBe(true)
  expect(close).not.toHaveBeenCalled()
  finish(ok)
  await finished()
})
it('B03-047 state conflict refreshes stale campaign data without auto-replaying a write', async () => {
  api.patch.mockRejectedValue({ isAxiosError: true, response: { status: 409, data: { message: 'State changed' } } })
  open('resume', 'PAUSED')
  click('Tiếp tục')
  expect((await screen.findByRole('alert')).textContent).toBe('State changed')
  expect(client.getQueryState(['causes', 73])?.isInvalidated).toBe(true)
  expect(api.patch).toHaveBeenCalledTimes(1)
  expect(close).not.toHaveBeenCalled()
})
it('B03-048 denied deletion keeps the source row cached', async () => {
  api.delete.mockRejectedValue({ isAxiosError: true, response: { status: 403, data: { message: 'Denied' } } })
  open('delete', 'DRAFT')
  click('Xóa')
  expect((await screen.findByRole('alert')).textContent).toBe('Denied')
  expect(client.getQueryState(['causes'])?.isInvalidated).toBe(false)
  expect(close).not.toHaveBeenCalled()
})
it('B03-049 an unstructured transport failure displays fallback text without internals', async () => {
  api.patch.mockRejectedValue({ isAxiosError: true, message: 'internal detail' })
  open()
  click('Tạm dừng')
  expect((await screen.findByRole('alert')).textContent).toBe('Không thể hoàn tất thao tác. Vui lòng thử lại.')
})
it('B03-050 a manual retry clears the error and completes exactly once', async () => {
  api.patch.mockRejectedValueOnce(new Error('Temporary failure'))
  open()
  click('Tạm dừng')
  await screen.findByRole('alert')
  click('Tạm dừng')
  await finished()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(api.patch).toHaveBeenCalledTimes(2)
  expect(notice).toHaveBeenCalledTimes(1)
})
