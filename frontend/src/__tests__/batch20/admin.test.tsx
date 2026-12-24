import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AdminQueriesPage } from '@/pages/admin/AdminQueriesPage'
import { AdminPhilanthropistRequestsPage } from '@/pages/admin/AdminPhilanthropistRequestsPage'

const api = vi.hoisted(() => ({
  getPhilanthropistRequests: vi.fn(), approvePhilanthropistRequest: vi.fn(), rejectPhilanthropistRequest: vi.fn(),
  error: vi.fn(), info: vi.fn(), success: vi.fn(), inbox: vi.fn(), reply: vi.fn(), reopen: vi.fn(),
}))
vi.mock('@/services/adminService', () => ({ adminService: api }))
vi.mock('sonner', () => ({ toast: api }))
vi.mock('@/pages/admin/useAdminQuery', () => ({
  useAdminQueriesQuery: api.inbox,
  useReplyQueryMutation: () => ({ mutate: api.reply }),
  useReopenQueryMutation: () => ({ mutate: api.reopen }),
}))
vi.mock('react-i18next', async original => ({
  ...await original<typeof import('react-i18next')>(),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}))
const pending = { id: 'A', userEmail: 'a@example.test', userFullName: 'Lan Mai', bio: 'Coastal cleanups',
  status: 'Pending', createdAt: '2026-01-01', organizationName: 'Coral NGO' }
const approved = { ...pending, id: 'B', userEmail: 'b@example.test', userFullName: null,
  status: 'Approved', bio: 'School library', organizationName: null, adminNotes: 'Verified references' }
const rejected = { ...pending, id: 'C', userFullName: 'An', userEmail: 'c@example.test', status: 'Rejected',
  bio: 'Local kitchen', organizationName: 'Rice', websiteOrSocialUrl: 'https://example.test/rice' }
const key = (label: string) => 'philanthropistRequests.' + label
const click = (label: string) => fireEvent.click(screen.getByText(label))
const decision = (name: string) => click(key(name))
function requests(rows: object[] = [pending, approved, rejected]) {
  api.getPhilanthropistRequests.mockResolvedValue({ data: rows })
  render(<MemoryRouter><AdminPhilanthropistRequestsPage /></MemoryRouter>)
  return screen.findByText(key('approveBtn'))
}
beforeEach(() => {
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  vi.spyOn(window, 'prompt').mockReturnValue(null)
})
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.resetAllMocks() })

it('B20-013 Empty API response shows no decision controls', async () => {
  api.getPhilanthropistRequests.mockResolvedValue({ data: null })
  render(<MemoryRouter><AdminPhilanthropistRequestsPage /></MemoryRouter>)
  await screen.findByText(key('emptyTitle'))
  expect(screen.queryByText(key('approveBtn'))).toBeNull()
})
it('B20-014 Load rejection exits loading state and notifies reviewer', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  api.getPhilanthropistRequests.mockRejectedValue(new Error('offline'))
  render(<MemoryRouter><AdminPhilanthropistRequestsPage /></MemoryRouter>)
  await waitFor(() => expect(api.error).toHaveBeenCalledWith(key('messages.loadError')))
  expect(screen.queryByText(key('loading'))).toBeNull()
})
it('B20-015 Biography search replaces hidden selection with approved application', async () => {
  await requests()
  fireEvent.change(screen.getByRole('textbox'), { target: { value: ' LIBRARY ' } })
  expect(screen.getByText(key('approvedDone'))).toBeTruthy()
  expect(document.body.textContent).toContain('Verified references')
  expect(screen.queryByText(key('approveBtn'))).toBeNull()
})
it('B20-016 Rejected filter allows reassessment of the correct applicant', async () => {
  await requests()
  decision('filters.rejected')
  expect(screen.getByText(rejected.websiteOrSocialUrl).closest('a')?.href).toBe(rejected.websiteOrSocialUrl)
  decision('reapproveBtn')
  expect(api.approvePhilanthropistRequest).toHaveBeenCalledWith('C', key('prompts.defaultApproveNote'))
  await waitFor(() => expect(api.success).toHaveBeenCalledOnce())
})
it('B20-017 Cancelled approval does not mutate or reload', async () => {
  vi.mocked(window.confirm).mockReturnValue(false)
  await requests()
  decision('approveBtn')
  expect(window.confirm).toHaveBeenCalledOnce()
  expect(api.approvePhilanthropistRequest).not.toHaveBeenCalled()
  expect(api.getPhilanthropistRequests).toHaveBeenCalledOnce()
})
it('B20-018 Approval disables conflicting decisions until refreshed data arrives', async () => {
  let finish!: () => void
  api.approvePhilanthropistRequest.mockReturnValue(new Promise<void>(resolve => { finish = resolve }))
  const button = await requests()
  api.getPhilanthropistRequests.mockResolvedValue({ data: [{ ...pending, status: 'Approved' }] })
  fireEvent.click(button)
  expect(button.closest('button')?.disabled).toBe(true)
  expect(screen.getByText(key('rejectBtn')).closest('button')?.disabled).toBe(true)
  finish()
  await screen.findByText(key('approvedDone'))
  expect(api.getPhilanthropistRequests).toHaveBeenCalledTimes(2)
})
it('B20-019 Approval conflict displays server reason and unlocks retry', async () => {
  api.approvePhilanthropistRequest.mockRejectedValue({ response: { data: { message: 'Already reviewed' } } })
  const button = await requests()
  fireEvent.click(button)
  await waitFor(() => expect(api.error).toHaveBeenCalledWith('Already reviewed'))
  expect(button.closest('button')?.disabled).toBe(false)
  expect(api.success).not.toHaveBeenCalled()
})
it('B20-020 Cancelled rejection keeps selected applicant pending', async () => {
  await requests()
  decision('rejectBtn')
  expect(window.prompt).toHaveBeenCalledOnce()
  expect(api.rejectPhilanthropistRequest).not.toHaveBeenCalled()
  expect(screen.getByText(key('approveBtn'))).toBeTruthy()
})
it('B20-021 Rejection trims reason and refreshes the pending list', async () => {
  vi.mocked(window.prompt).mockReturnValue('  Missing evidence  ')
  await requests()
  decision('filters.pending')
  api.getPhilanthropistRequests.mockResolvedValue({ data: [approved, rejected] })
  decision('rejectBtn')
  await screen.findByText(key('emptyTitle'))
  expect(api.rejectPhilanthropistRequest).toHaveBeenCalledWith('A', 'Missing evidence')
  expect(api.info).toHaveBeenCalledOnce()
})

const ticket = { id: 71, subject: 'Receipt', fullName: 'Linh', email: 'l@example.test', message: 'Please resend',
  status: 'Open', createdAt: '2026-01-01', replies: [] }
const closed = { ...ticket, id: 72, subject: 'Resolved ticket', status: 'Resolved', resolvedAt: '2026-01-02',
  replies: [{ id: 9, replyMessage: 'Sent earlier', createdAt: '2026-01-02' }] }
function inbox() {
  api.inbox.mockReturnValue({ data: { page: 1, totalPages: 2, totalCount: 24,
    pendingCount: 13, answeredCount: 5, resolvedCount: 6, items: [ticket, closed] } })
  render(<MemoryRouter><AdminQueriesPage /></MemoryRouter>)
}
const compose = (value: string) => fireEvent.change(screen.getByPlaceholderText('queries.actions.composePlaceholder'), { target: { value } })
const send = () => click('queries.actions.sendReply')
it('B20-022 Inbox total comes from all status counts rather than visible rows', () => {
  inbox()
  expect(screen.getByText('queries.filters.all (24)')).toBeTruthy()
  expect(screen.getByText('queries.filters.answered (5)')).toBeTruthy()
})
it('B20-023 Submitted search combines trimmed subject with active status', () => {
  inbox()
  click('queries.filters.pending (13)')
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: ' Receipt ' } })
  expect(api.inbox.mock.lastCall?.[0].search).toBeUndefined()
  fireEvent.submit(screen.getByRole('search'))
  expect(api.inbox).toHaveBeenLastCalledWith({ search: 'Receipt', status: 'pending', page: 1 })
})
it('B20-024 Empty reply cannot be sent even when resolve is checked', () => {
  inbox()
  click(ticket.subject)
  compose('   ')
  fireEvent.click(screen.getByRole('checkbox'))
  send()
  expect(api.error).toHaveBeenCalledWith('queries.messages.contentRequired')
  expect(api.reply).not.toHaveBeenCalled()
})
it('B20-025 Resolving reply closes editor only after confirmation', () => {
  inbox()
  click(ticket.subject)
  compose('  See attachment ')
  fireEvent.click(screen.getByRole('checkbox'))
  send()
  expect(api.reply.mock.calls[0][0]).toEqual({ id: 71, data: { markAsResolved: true, replyMessage: 'See attachment' } })
  act(() => api.reply.mock.calls[0][1].onSuccess({ success: true }))
  expect(screen.queryByRole('checkbox')).toBeNull()
  expect(api.success).toHaveBeenCalledOnce()
})
it('B20-026 Reply validation failure preserves draft for correction', () => {
  inbox()
  click(ticket.subject)
  compose('Draft')
  send()
  act(() => api.reply.mock.calls[0][1].onError({ isAxiosError: true, response: { data: { errors: ['Invalid', 'Too long'] } } }))
  expect(api.error).toHaveBeenCalledWith('Invalid | Too long')
  expect(screen.getByDisplayValue('Draft')).toBeTruthy()
})
it('B20-027 Moving between tickets clears draft and resolve flag', () => {
  inbox()
  click(ticket.subject)
  compose('Private reply')
  fireEvent.click(screen.getByRole('checkbox'))
  click(closed.subject)
  expect(screen.getByText('Sent earlier')).toBeTruthy()
  click(ticket.subject)
  expect(screen.queryByDisplayValue('Private reply')).toBeNull()
  expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(false)
})
it('B20-028 Reopening resolved ticket sends its id independently of replies', () => {
  inbox()
  click(closed.subject)
  click('Mở lại câu hỏi (Reopen)')
  expect(api.reopen.mock.calls[0][0]).toEqual({ id: 72 })
  act(() => api.reopen.mock.calls[0][1].onSuccess({ success: true }))
  expect(api.success).toHaveBeenCalledOnce()
  expect(api.reply).not.toHaveBeenCalled()
})
it('B20-029 Reopen refusal shows server message without losing response history', () => {
  inbox()
  click(closed.subject)
  click('Mở lại câu hỏi (Reopen)')
  act(() => api.reopen.mock.calls[0][1].onSuccess({ success: false, message: 'Read only' }))
  expect(api.error).toHaveBeenCalledWith('Read only')
  expect(screen.getByText('Sent earlier')).toBeTruthy()
  expect(api.success).not.toHaveBeenCalled()
})
