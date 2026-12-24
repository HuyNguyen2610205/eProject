import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AdminAboutCmsPage } from '@/pages/content/AdminAboutCmsPage'

const api = vi.hoisted(() => ({
  query: {} as Record<string, unknown>, refetch: vi.fn(), mutateAsync: vi.fn(), isPending: false,
  success: vi.fn(), error: vi.fn(), info: vi.fn(),
}))
vi.mock('@/pages/content/useContentQuery', () => ({
  useAboutPagesQuery: () => api.query,
  useUpdateAboutPageMutation: () => api,
}))
vi.mock('sonner', () => ({ toast: api }))
vi.mock('react-i18next', async (original) => ({ ...await original<typeof import('react-i18next')>(), useTranslation: () => ({ t: (key: string) => key }) }))

const first = { id: 1, title: 'Mission', slug: 'our-mission', content: 'First body', bannerUrl: null,
  isPublished: true, updatedAt: '2026-01-01T00:00:00Z' }
const second = { ...first, id: 2, title: 'Local', slug: 'local', content: 'Local body', bannerUrl: '/x.jpg', isPublished: false }
beforeEach(() => {
  api.query = { data: [first, second], refetch: api.refetch }
  api.isPending = false
  api.mutateAsync.mockResolvedValue({ success: true })
})
afterEach(() => { cleanup(); vi.resetAllMocks() })
const open = () => render(<AdminAboutCmsPage />)
const field = (id: string) => document.querySelector<HTMLInputElement>('#cms-' + id)!
const edit = (id: string, value: string) => fireEvent.change(field(id), { target: { value } })
const click = (text: string) => fireEvent.click(screen.getByText(text))
const save = () => click('aboutCms.editor.save')

it('B18-001 Loading does not expose an editable fallback article', () => {
  api.query = { isLoading: true }
  open()
  expect(screen.getByText(/Đang tải danh sách/)).toBeTruthy()
  expect(field('title')).toBeNull()
})
it('B18-002 Failed list offers a retry and recovers to the server article', () => {
  api.query = { error: new Error('CMS unavailable'), refetch: api.refetch }
  const view = open()
  expect(screen.getByRole('alert').textContent).toContain('CMS unavailable')
  fireEvent.click(screen.getByRole('button'))
  expect(api.refetch).toHaveBeenCalledOnce()
  api.query = { data: [second] }
  view.rerender(<AdminAboutCmsPage />)
  expect(field('title').value).toBe('Local')
})
it('B18-003 Empty list clears a previously selected article', () => {
  const view = open()
  api.query.data = []
  view.rerender(<AdminAboutCmsPage />)
  expect(screen.getByText('Chưa có trang CMS nào')).toBeTruthy()
  expect(field('content')).toBeNull()
})
it('B18-004 Removed selection falls back to remaining article with its own visibility', () => {
  const view = open()
  api.query.data = [second]
  view.rerender(<AdminAboutCmsPage />)
  expect(field('banner').value).toBe('/x.jpg')
  expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(false)
  expect(field('content').value).toBe('Local body')
})
it('B18-005 Switching to custom page without preset preserves its text on reset', () => {
  open()
  click('/local')
  click('Mẫu chuẩn')
  expect(field('title').value).toBe('Local')
  expect(api.info).not.toHaveBeenCalled()
})
it('B18-006 Standard template restores banner and content without auto saving', () => {
  open()
  click('Mẫu chuẩn')
  expect(field('banner').value).toBe('/classroom-library.jpg')
  expect(field('content').value.length).toBeGreaterThan(100)
  expect(api.mutateAsync).not.toHaveBeenCalled()
})
it('B18-007 Blank title is blocked before mutation', () => {
  open()
  edit('title', '   ')
  save()
  expect(api.error).toHaveBeenCalledWith('aboutCms.editor.title')
  expect(api.mutateAsync).not.toHaveBeenCalled()
})
it('B18-008 Blank body cannot be saved even from preview', () => {
  open()
  edit('content', '  ')
  click('aboutCms.editor.preview')
  save()
  expect(api.error).toHaveBeenCalledWith('aboutCms.editor.content')
  expect(api.mutateAsync).not.toHaveBeenCalled()
})
it('B18-009 Unpublishing sends normalized body and clears an empty banner', async () => {
  open()
  edit('title', '  Revised ')
  edit('content', '  Revised body ')
  edit('banner', ' ')
  fireEvent.click(screen.getByRole('checkbox'))
  save()
  expect(api.mutateAsync).toHaveBeenCalledWith({ slug: first.slug,
    data: { title: 'Revised', content: 'Revised body', isPublished: false, bannerUrl: null } })
  await waitFor(() => expect(api.success).toHaveBeenCalledWith('aboutCms.messages.saveSuccess'))
})
it('B18-010 Preview saves a selected banner and shows the server confirmation', async () => {
  api.mutateAsync.mockResolvedValue({ success: true, message: 'Published' })
  open()
  click('Lớp học vùng cao')
  click('aboutCms.editor.preview')
  expect(document.querySelector('img')?.getAttribute('src')).toBe('/classroom-library.jpg')
  save()
  expect(api.mutateAsync.mock.calls[0][0].data.bannerUrl).toBe('/classroom-library.jpg')
  await waitFor(() => expect(api.success).toHaveBeenCalledWith('Published'))
})
it('B18-011 Preview without banner renders markdown and keeps edits when returning', () => {
  open()
  edit('content', '**New body**')
  click('aboutCms.editor.preview')
  expect(screen.getByRole('heading', { name: 'Mission', level: 1 })).toBeTruthy()
  expect(screen.getByText('New body').tagName).toBe('STRONG')
  click('campaigns.actions.edit')
  expect(field('content').value).toBe('**New body**')
})
it('B18-012 An in-flight update prevents duplicate writes from either tab', () => {
  api.isPending = true
  open()
  for (const tab of ['campaigns.actions.edit', 'aboutCms.editor.preview']) {
    click(tab)
    expect(screen.getByText('aboutCms.editor.save').closest('button')?.disabled).toBe(true)
  }
})
it('B18-013 Validation details take precedence over generic server text', async () => {
  api.mutateAsync.mockRejectedValue({ isAxiosError: true, response: { data: { errors: ['Title', 'Banner'], message: 'Bad' } } })
  open()
  save()
  await waitFor(() => expect(api.error).toHaveBeenCalledWith('Title | Banner'))
  expect(api.success).not.toHaveBeenCalled()
})
it('B18-014 Application rejection retains the draft for retry', async () => {
  api.mutateAsync.mockResolvedValueOnce({ success: false, message: 'Conflict' })
  open()
  edit('content', 'Unsaved')
  save()
  await waitFor(() => expect(api.error).toHaveBeenCalledWith('Conflict'))
  expect(field('content').value).toBe('Unsaved')
  save()
  await waitFor(() => expect(api.success).toHaveBeenCalledOnce())
  expect(api.mutateAsync.mock.calls[1][0]).toEqual(api.mutateAsync.mock.calls[0][0])
})
it('B18-015 Unknown transport failure uses localized fallback and never confirms', async () => {
  api.mutateAsync.mockRejectedValue(null)
  open()
  save()
  await waitFor(() => expect(api.error).toHaveBeenCalledWith('aboutCms.messages.saveError'))
  expect(api.success).not.toHaveBeenCalled()
})
