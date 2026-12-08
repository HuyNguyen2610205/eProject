import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import i18n from '@/i18n'
import { apiClient } from '@/services/apiClient'
import { AdminPartnersPage } from '@/pages/admin/AdminPartnersPage'
import { AdminGalleryPage } from '@/pages/admin/AdminGalleryPage'
import { ProgrammesPage } from '@/pages/ProgrammesPage'

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null, isAuthenticated: false }) }))

const pages = [
  { path: '/content/partners', Page: AdminPartnersPage, empty: 'Add your first sponsoring partner.', add: 'Add Partner' },
  { path: '/content/galleries', Page: AdminGalleryPage, empty: 'No photos yet', add: 'Upload Photo' },
  { path: '/content/programmes', Page: ProgrammesPage, empty: 'No programmes yet', add: null },
]
const realRow = { id: 807, title: 'API record', name: 'API record', displayOrder: 1,
  createdAt: '2026-01-01', startDate: '2026-01-01', status: 'Active', isActive: true,
  ngoName: 'NGO', description: 'Description', registrationsCount: 2, programmeId: 9 }
const ok = (data: unknown) => ({ status: 200, data: { success: true, data } })
const unavailable = Object.assign(new Error('Unavailable'), { response: { status: 503 } })

function mount(Page: typeof ProgrammesPage) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}><MemoryRouter><Page /></MemoryRouter></QueryClientProvider>)
}

beforeEach(async () => { await i18n.changeLanguage('en') })
afterEach(() => { cleanup(); vi.restoreAllMocks() })

for (const { path, Page, empty, add } of pages) {
  it(path + ' shows an empty collection after a successful empty response and reload', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue(ok([]))
    for (let load = 0; load < 2; load++) {
      const view = mount(Page)
      expect(await screen.findByText(empty)).toBeTruthy()
      expect(screen.queryByRole('button', { name: /edit |delete |xóa ảnh|join in/i })).toBeNull()
      if (add) expect(screen.getByRole('button', { name: add })).toBeTruthy()
      view.unmount()
    }
  })

  it(path + ' recovers from 503 on retry', async () => {
    let failed = false
    vi.spyOn(apiClient, 'get').mockImplementation(async url => {
      if (url !== path) return ok([])
      if (!failed) { failed = true; throw unavailable }
      return ok([realRow])
    })
    mount(Page)
    const alert = await screen.findByRole('alert')
    expect(screen.queryByRole('button', { name: /edit |delete |xóa ảnh|join in/i })).toBeNull()
    fireEvent.click(within(alert).getByRole('button'))
    expect(await screen.findByText('API record')).toBeTruthy()
  })

  it(path + ' distinguishes a filtered miss from an empty collection', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async url => ok(url === path ? [realRow] : []))
    mount(Page)
    await screen.findByText('API record')
    if (Page === AdminPartnersPage) fireEvent.click(screen.getByRole('button', { name: /Hidden/ }))
    else if (Page === AdminGalleryPage) fireEvent.change(screen.getByRole('combobox'), { target: { value: 'general' } })
    else fireEvent.change(screen.getByPlaceholderText(/Search programmes/i), { target: { value: 'missing' } })
    expect(screen.queryByText('API record')).toBeNull()
    expect(screen.queryByText(empty)).toBeNull()
    expect(screen.getByText(/no (results|matching)/i)).toBeTruthy()
  })

  if (!add) continue
  it(path + ' retains the row after a failed delete and refetches after deleting the last row', async () => {
    let rows = [realRow]
    vi.spyOn(apiClient, 'get').mockImplementation(async url => ok(url === path ? rows : []))
    const remove = vi.spyOn(apiClient, 'delete').mockRejectedValueOnce(unavailable).mockImplementation(async () => {
      rows = []
      return ok(null)
    })
    const error = vi.spyOn(toast, 'error')
    mount(Page)
    await screen.findByText('API record')
    fireEvent.click(screen.getByRole('button', { name: /Delete API record|Xóa ảnh/ }))
    const confirm = within(screen.getByRole('dialog')).getByRole('button', { name: /Delete/i })
    fireEvent.click(confirm)
    await waitFor(() => expect(error).toHaveBeenCalled())
    expect(screen.getAllByText('API record').length).toBeGreaterThan(0)
    fireEvent.click(confirm)
    expect(await screen.findByText(empty)).toBeTruthy()
    expect(remove.mock.calls.map(([url]) => url)).toEqual([path + '/807', path + '/807'])
    expect(screen.getAllByText('0').length).toBeGreaterThanOrEqual(3)
  })
}

it('keeps gallery photos visible when the programme selector fails and can retry independently', async () => {
  let tries = 0
  vi.spyOn(apiClient, 'get').mockImplementation(async url => {
    if (url === '/content/galleries') return ok([realRow])
    if (++tries === 1) throw unavailable
    return ok([{ id: 9, title: 'Linked programme' }])
  })
  mount(AdminGalleryPage)
  expect(await screen.findByText('API record')).toBeTruthy()
  const alert = await screen.findByRole('alert')
  fireEvent.click(within(alert).getByRole('button'))
  expect(await screen.findByRole('option', { name: 'Linked programme' })).toBeTruthy()
})

for (const { path, Page, empty, add } of pages) {
  it(path + ' keeps the loading state until the list resolves', async () => {
    let finish!: (result: ReturnType<typeof ok>) => void
    const pending = new Promise<ReturnType<typeof ok>>(resolve => { finish = resolve })
    vi.spyOn(apiClient, 'get').mockImplementation(url => url === path ? pending : Promise.resolve(ok([])))
    mount(Page)
    expect(await screen.findByText(/loading/i)).toBeTruthy()
    expect(screen.queryByText(empty)).toBeNull()
    expect(screen.queryByRole('button', { name: /edit |delete |xóa ảnh|join in/i })).toBeNull()
    finish(ok([]))
    expect(await screen.findByText(empty)).toBeTruthy()
  })

  if (!add) continue
  it(path + ' retries the list without repeating a successful deletion when its refetch fails', async () => {
    let reads = 0
    vi.spyOn(apiClient, 'get').mockImplementation(async url => {
      if (url !== path) return ok([])
      reads++
      if (reads === 2) throw unavailable
      return ok(reads === 1 ? [realRow] : [])
    })
    const remove = vi.spyOn(apiClient, 'delete').mockResolvedValue(ok(null))
    mount(Page)
    await screen.findByText('API record')
    fireEvent.click(screen.getByRole('button', { name: /Delete API record|Xóa ảnh/ }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Delete/i }))
    const alert = await screen.findByRole('alert')
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(within(alert).getByRole('button'))
    expect(await screen.findByText(empty)).toBeTruthy()
    expect(remove).toHaveBeenCalledTimes(1)
  })
}
