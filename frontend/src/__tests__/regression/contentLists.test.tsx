import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from 'vitest'
import { toast } from 'sonner'
import i18n from '@/i18n'
import { apiClient } from '@/services/apiClient'
import { AdminNgosPage } from '@/pages/content/AdminNgosPage'
import { AdminPartnersPage } from '@/pages/content/AdminPartnersPage'
import { AdminGalleryPage } from '@/pages/admin/AdminGalleryPage'
import { AdminProgrammesPage } from '@/pages/programmes/AdminProgrammesPage'
import { generateAdminCsv } from '@/components/admin/adminCsv'
import { ProgrammesPage } from '@/pages/programmes/ProgrammesPage'

vi.mock('@/context/useAuth', () => ({ useAuth: () => ({ user: null, isAuthenticated: false }) }))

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

it.each([
  {
    path: '/content/ngos',
    Page: AdminNgosPage,
    placeholder: /Search by NGO name/,
    fields: { contactEmail: 'ngo@example.com', address: 'Ha Noi' },
  },
  {
    path: '/content/partners',
    Page: AdminPartnersPage,
    placeholder: /Search by partner name/,
    fields: { website: 'https://sponsor.example.com', description: 'Education funding' },
  },
])('$path trims searches across all searchable fields', async ({ path, Page, placeholder, fields }) => {
  const match = { ...realRow, ...fields }
  const other = { id: 808, name: 'Unrelated organization', displayOrder: 2, isActive: false }
  vi.spyOn(apiClient, 'get').mockImplementation(async url => ok(url === path ? [match, other] : []))
  mount(Page)
  await screen.findByText(other.name)
  const search = screen.getByPlaceholderText(placeholder)
  const paddedQueries = [match.name, ...Object.values(fields)].map(value => `  ${value.toUpperCase()}  `)

  for (const value of [match.name, ...paddedQueries]) {
    fireEvent.change(search, { target: { value } })
    expect(screen.getByText(match.name)).toBeTruthy()
    expect(screen.queryByText(other.name)).toBeNull()
  }

  fireEvent.change(search, { target: { value: '   ' } })
  expect(screen.getByText(match.name)).toBeTruthy()
  expect(screen.getByText(other.name)).toBeTruthy()
})

const programmeRows = [
  { ...realRow, title: 'Legacy programme', location: 'Ha Noi', description: null, ngoId: 1 },
  { ...realRow, id: 808, title: 'Current programme', status: 'Ongoing', ngoId: 1 },
  { ...realRow, id: 809, title: 'Future programme', status: 'Upcoming', ngoId: 1 },
]

const activeNgo = { id: 1, name: 'Partner NGO', isActive: true }

it('counts only programmes hosted by active NGOs and keeps suspended NGO programmes in the admin list', async () => {
  const rows = [
    programmeRows[1],
    programmeRows[2],
    { ...programmeRows[1], id: 810, ngoId: 2, title: 'Suspended NGO ongoing programme' },
    { ...programmeRows[2], id: 811, ngoId: 2, title: 'Suspended NGO upcoming programme' },
  ]
  vi.spyOn(apiClient, 'get').mockImplementation(async url => ok(
    url.includes('programmes') ? rows : [activeNgo, { ...activeNgo, id: 2, isActive: false }],
  ))
  mount(AdminProgrammesPage)

  await screen.findByText('Suspended NGO ongoing programme')
  expect(screen.getByText('Suspended NGO upcoming programme')).toBeTruthy()
  const activeMetric = screen.getByText('Accepting volunteer applications').parentElement!
  expect(within(activeMetric).getByText('2', { exact: true })).toBeTruthy()
})

it('marks the programme count as unavailable when NGO data fails and recovers on retry', async () => {
  let ngoUnavailable = true
  vi.spyOn(apiClient, 'get').mockImplementation(async url => {
    if (url.includes('programmes')) return ok([programmeRows[1]])
    if (ngoUnavailable) throw unavailable
    return ok([activeNgo])
  })
  mount(AdminProgrammesPage)

  await screen.findByText('Failed to load NGO directory.')
  expect(screen.getByText('Current programme')).toBeTruthy()
  const activeMetric = screen.getByText('Accepting volunteer applications').parentElement!
  expect(within(activeMetric).getByText('—', { exact: true })).toBeTruthy()
  ngoUnavailable = false
  fireEvent.click(within(activeMetric).getByRole('button', { name: 'Try Again' }))
  expect(await within(activeMetric).findByText('1', { exact: true })).toBeTruthy()
})

it('excludes expired programmes from the admin count while accepting applications through the end date', async () => {
  vi.setSystemTime(new Date('2026-12-13T12:00:00Z'))
  onTestFinished(() => { vi.useRealTimers() })
  const rows = [
    { ...programmeRows[1], title: 'Expired ongoing programme', endDate: '2026-12-12' },
    { ...programmeRows[2], title: 'Expired upcoming programme', endDate: '2026-12-12' },
    { ...programmeRows[1], id: 810, title: 'Programme ending today', endDate: '2026-12-13' },
    { ...programmeRows[2], id: 811, title: 'Future programme', startDate: '2026-12-14', endDate: '2026-12-15' },
    { ...programmeRows[1], id: 812, title: 'No deadline programme', endDate: null },
    { ...programmeRows[1], id: 813, title: 'Cancelled programme', endDate: '2026-12-15', status: 'Cancelled' },
  ]
  vi.spyOn(apiClient, 'get').mockImplementation(async url => ok(url.includes('programmes') ? rows : [activeNgo]))
  mount(AdminProgrammesPage)

  await screen.findByText('Expired ongoing programme')
  const activeMetric = screen.getByText('Accepting volunteer applications').parentElement!
  expect(within(activeMetric).getByText('3', { exact: true })).toBeTruthy()
  expect(screen.getByText('Expired upcoming programme')).toBeTruthy()
})

it('includes both status spellings in the public active tab and count', async () => {
  vi.spyOn(apiClient, 'get').mockResolvedValue(ok(programmeRows))
  mount(ProgrammesPage)
  await screen.findByText('Future programme')
  fireEvent.click(screen.getByRole('button', { name: /Active Now.*2/i }))
  expect(screen.getByText('Legacy programme')).toBeTruthy()
  expect(screen.getByText('Current programme')).toBeTruthy()
  expect(screen.queryByText('Future programme')).toBeNull()
  fireEvent.change(screen.getByPlaceholderText(/Search programmes/i), { target: { value: ' Ha Noi ' } })
  expect(screen.getByText('Legacy programme')).toBeTruthy()
  expect(screen.queryByText('Current programme')).toBeNull()
})

it('normalizes legacy status for editing and trims programme searches', async () => {
  await i18n.changeLanguage('vi')
  vi.spyOn(apiClient, 'get').mockImplementation(async url =>
    ok(url.includes('programmes') ? programmeRows : [{ id: 1, name: 'NGO', isActive: true }]))
  mount(AdminProgrammesPage)
  await screen.findByText('Legacy programme')
  fireEvent.click(screen.getByRole('button', { name: 'Đang diễn ra' }))
  expect(screen.queryByText('Future programme')).toBeNull()
  const search = screen.getByPlaceholderText(/Tìm theo tên chương trình/i)
  for (const value of ['  Legacy programme  ', '  ha noi ', ' NGO ', '   ']) {
    fireEvent.change(search, { target: { value } })
    expect(screen.getByText('Legacy programme')).toBeTruthy()
  }
  expect(screen.getByText('Current programme')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Chỉnh sửa Legacy programme' }))
  const status = document.querySelector<HTMLSelectElement>('#prog-status')
  expect(status?.value).toBe('Ongoing')
  expect(status?.selectedOptions[0].text).toBe('Đang diễn ra')
})

it('quotes the registration timestamp, commas and quotes in CSV cells', () => {
  expect(generateAdminCsv([[1, 'A, B', 'test@example.com', '', '12/13/2026, 09:47 AM', 'Approved', 'Say "Hi"']]))
    .toBe('1,"A, B","test@example.com","","12/13/2026, 09:47 AM","Approved","Say ""Hi"""')
})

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
