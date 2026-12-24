import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { AdminCampaignEditorPage } from '@/pages/campaigns/AdminCampaignEditorPage'

const api = vi.hoisted(() => ({ detail: vi.fn(), create: vi.fn(), update: vi.fn(), error: vi.fn() }))
vi.mock('@/pages/campaigns/useCampaignEditor', () => ({
  useAdminCauseDetailQuery: api.detail,
  useCreateCauseMutation: () => ({ mutateAsync: api.create }),
  useUpdateCauseMutation: () => ({ mutateAsync: api.update }),
}))
vi.mock('@/i18n', () => ({ default: { language: 'vi' } }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('sonner', () => ({ toast: { error: api.error, success: vi.fn() } }))
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.resetAllMocks() })

function open(state?: object) {
  api.detail.mockReturnValue(state ?? {})
  api.create.mockResolvedValue({ success: true })
  api.update.mockResolvedValue({ success: true })
  render(<MemoryRouter initialEntries={[state ? '/editor/48' : '/editor/new']}>
    <Routes>
      <Route path="/editor/:id" element={<AdminCampaignEditorPage />} />
      <Route path="/admin/campaigns" element={<p>Campaign list</p>} />
    </Routes>
  </MemoryRouter>)
}
const change = (input: Element, value: string) => fireEvent.change(input, { target: { value } })
const title = (value: string) => change(screen.getByPlaceholderText('editor.fields.titlePlaceholder'), value)
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name: 'editor.' + name }))
const draft = () => click('saveDraft')
const saved = { id: 48, name: 'Old name', slug: 'original', status: 'ACTIVE', fundingGoal: 500, displayOrder: 37 }

it('B16-011 Editor rejects a whitespace-only draft before creating a campaign', () => {
  open()
  title('   ')
  draft()
  expect(api.error).toHaveBeenCalledWith('editor.messages.titleRequired')
  expect(api.create).not.toHaveBeenCalled()
})
it('B16-012 Editor draft rejects a relative cover image URL', () => {
  open()
  title('School')
  change(screen.getByPlaceholderText('https://images.unsplash.com/...'), '/school.jpg')
  draft()
  expect(api.error).toHaveBeenCalledWith(expect.stringContaining('đường dẫn tuyệt đối'))
  expect(api.create).not.toHaveBeenCalled()
})
it('B16-013 Editor enforces cover URL storage limit before submitting', () => {
  open()
  title('Art')
  change(screen.getByPlaceholderText('https://images.unsplash.com/...'), 'https://example.test/' + 'x'.repeat(500))
  draft()
  expect(api.error).toHaveBeenCalledWith(expect.stringContaining('500'))
  expect(api.create).not.toHaveBeenCalled()
})
it('B16-014 Editor rejects zero funding target before publication confirmation', () => {
  open()
  title('Library')
  change(screen.getByRole('spinbutton'), '0')
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  click('publish')
  expect(confirm).not.toHaveBeenCalled()
  expect(api.error).toHaveBeenCalledWith(expect.stringContaining('lớn hơn 0'))
  expect(api.create).not.toHaveBeenCalled()
})
it('B16-015 Editor rejects reverse date range even on draft save', () => {
  open()
  title('Forest')
  const dates = document.querySelectorAll('input[type=date]')
  change(dates[0], '2032-09-02')
  change(dates[1], '2032-09-01')
  draft()
  expect(api.error).toHaveBeenCalledWith(expect.stringContaining('Ngày bắt đầu'))
  expect(api.create).not.toHaveBeenCalled()
})
it('B16-016 Editor cancels immediate publication without losing title', () => {
  open()
  title('Meals')
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  click('publish')
  expect(confirm).toHaveBeenCalledOnce()
  expect(api.create).not.toHaveBeenCalled()
  expect(screen.getByDisplayValue('Meals')).toBeTruthy()
})
it('B16-017 Editor deferred creation normalizes slug and saves unpublished data', async () => {
  open()
  title('  Food __ for   Schools!  ')
  fireEvent.click(screen.getByRole('switch', { name: 'editor.publishImmediately' }))
  draft()
  await screen.findByText('Campaign list')
  expect(api.create).toHaveBeenCalledWith(expect.objectContaining({
    slug: 'food-for-schools', name: 'Food __ for   Schools!', isActive: false, saveAsDraft: true,
  }))
})
it('B16-018 Editor retains locked slug and exact time when only end date changes', async () => {
  const startDate = '2026-01-01T14:31:00Z'
  open({ data: { ...saved, startDate, endDate: '2026-06-30T17:30:00Z' } })
  title('New name')
  change(document.querySelectorAll('input[type=date]')[1], '2030-12-20')
  click('update')
  await screen.findByText('Campaign list')
  expect(api.update).toHaveBeenCalledWith({ id: 48, data: expect.objectContaining({
    slug: saved.slug, name: 'New name', displayOrder: 37, startDate, endDate: '2030-12-20T00:00:00Z',
  }) })
})
it('B16-019 Editor failed update preserves unsaved data and exposes the service message', async () => {
  open({ data: { ...saved, status: 'PAUSED' } })
  api.update.mockRejectedValueOnce({ isAxiosError: true, response: { data: { message: 'Conflicting edit' } } })
  title('New title')
  click('update')
  await waitFor(() => expect(api.error).toHaveBeenCalledWith('Conflicting edit'))
  expect(screen.getByDisplayValue('New title')).toBeTruthy()
  expect(screen.queryByText('Campaign list')).toBeNull()
})
it('B16-020 Editor failed detail load offers list navigation instead of a blank create form', () => {
  open({ isError: true })
  expect(screen.getByRole('link', { name: 'Quay lại danh sách' }).getAttribute('href')).toBe('/admin/campaigns')
  expect(screen.queryByPlaceholderText('editor.fields.titlePlaceholder')).toBeNull()
})
