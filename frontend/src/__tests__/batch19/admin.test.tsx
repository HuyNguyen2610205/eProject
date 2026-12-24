import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { AdminProgrammesPage } from '@/pages/programmes/AdminProgrammesPage'
import { AdminNgosPage } from '@/pages/content/AdminNgosPage'

const api = vi.hoisted(() => ({
  create: vi.fn(), update: vi.fn(), remove: vi.fn(), approve: vi.fn(), reject: vi.fn(),
  addNgo: vi.fn(), editNgo: vi.fn(), toggle: vi.fn(), success: vi.fn(), error: vi.fn(),
}))
vi.mock('sonner', () => ({ toast: api }))
vi.mock('react-i18next', async original => ({
  ...await original<typeof import('react-i18next')>(),
  useTranslation: () => ({ t: (key: string | string[]) => Array.isArray(key) ? key[0] : key }),
}))
vi.mock('@/pages/programmes/useProgrammesQuery', () => ({
  useProgrammesQuery: () => ({ data: [{ id: 17, title: 'Farm', ngoId: 7, ngoName: 'Green', status: 'Upcoming',
    startDate: '2090-05-15', registrationsCount: 1, isFeatured: true }] }),
  useProgrammeRegistrationsQuery: () => ({ data: [{ id: 40, fullName: 'Mai', status: 'Pending',
    email: 'mai@example.test', registeredAt: '2026-01-01', motivation: 'Plant trees' }] }),
  useCreateProgrammeMutation: () => ({ mutate: api.create }),
  useUpdateProgrammeMutation: () => ({ mutate: api.update }),
  useDeleteProgrammeMutation: () => ({ mutate: api.remove }),
  useApproveRegistrationMutation: () => ({ mutateAsync: api.approve }),
  useRejectRegistrationMutation: () => ({ mutateAsync: api.reject }),
}))
vi.mock('@/pages/content/useContentQuery', () => ({
  useNgosQuery: () => ({ data: [
    { id: 7, name: 'Green', isActive: true, displayOrder: 13, causes: [{ causeId: 5, causeName: 'Tree' }] },
    { id: 8, name: 'River', isActive: false, displayOrder: 14 },
  ] }),
  useCreateNgoMutation: () => ({ mutate: api.addNgo }),
  useUpdateNgoMutation: () => ({ mutate: api.editNgo }),
  useToggleNgoStatusMutation: () => ({ mutate: api.toggle }),
}))
vi.mock('@/campaigns/useCausesQuery', () => ({
  useCausesQuery: () => ({ data: [{ id: 5, name: 'Tree' }, { id: 6, name: 'Water' }] }),
}))
afterEach(() => { cleanup(); vi.resetAllMocks() })
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const field = (id: string) => document.getElementById(id) as HTMLInputElement
const fill = (id: string, value: string) => fireEvent.change(field(id), { target: { value } })
const submit = () => fireEvent.submit(document.querySelector('form')!)
function createProgramme() {
  render(<AdminProgrammesPage />)
  click('programmes.createBtn')
  fill('prog-title', '  Winter camp  ')
  fill('prog-ngo', '7')
  fill('prog-start', '2090-02-12')
  fill('prog-end', '2090-02-12')
}
function registrations() {
  render(<AdminProgrammesPage />)
  fireEvent.click(screen.getAllByTitle('programmes.table.viewRegistrations')[0])
}
it('B19-031 Programme cannot be submitted without an NGO', () => {
  createProgramme()
  fill('prog-ngo', '')
  submit()
  expect(api.error).toHaveBeenCalledWith('programmes.messages.ngoRequired')
  expect(api.create).not.toHaveBeenCalled()
})
it('B19-032 Missing end date does not silently default during creation', () => {
  createProgramme()
  fill('prog-end', '')
  submit()
  expect(api.error).toHaveBeenCalledWith('programmes.messages.datesRequired')
  expect(api.create).not.toHaveBeenCalled()
})
it('B19-033 Invalid date order can be corrected to a single-day programme', () => {
  createProgramme()
  fill('prog-end', '2090-02-11')
  submit()
  expect(api.error).toHaveBeenCalledWith('programmes.messages.invalidDates')
  expect(api.create).not.toHaveBeenCalled()
  fill('prog-end', '2090-02-12')
  fill('prog-location', ' Hue ')
  submit()
  expect(api.create.mock.calls[0][0]).toMatchObject({ title: 'Winter camp', ngoId: 7,
    startDate: '2090-02-12', endDate: '2090-02-12', location: 'Hue', description: null })
  act(() => api.create.mock.calls[0][1].onSuccess({ success: true }))
  expect(field('prog-title')).toBeNull()
})
it('B19-034 Editing preserves featured flag and association while trimming category', () => {
  render(<AdminProgrammesPage />)
  click('programmes.table.edit Farm')
  fill('prog-category', ' Farming ')
  submit()
  expect(api.update.mock.calls[0][0]).toMatchObject({ id: 17, data: { isFeatured: true, ngoId: 7, category: 'Farming' } })
  act(() => api.update.mock.calls[0][1].onSuccess({ success: false, message: 'Conflict' }))
  expect(api.error).toHaveBeenCalledWith('Conflict')
  expect(field('prog-category').value.trim()).toBe('Farming')
})
it('B19-035 Delete requires confirmation and reports server refusal', () => {
  render(<AdminProgrammesPage />)
  click('programmes.table.delete Farm')
  expect(api.remove).not.toHaveBeenCalled()
  click('programmes.modals.delete')
  expect(api.remove.mock.calls[0][0]).toBe(17)
  act(() => api.remove.mock.calls[0][1].onError({ isAxiosError: true, response: { data: { message: 'Has volunteers' } } }))
  expect(api.error).toHaveBeenCalledWith('Has volunteers')
  expect(api.success).not.toHaveBeenCalled()
})
it('B19-036 Pending approval uses registration id and parent programme id', async () => {
  registrations()
  click('Duyệt')
  expect(api.approve).toHaveBeenCalledExactlyOnceWith({ registrationId: 40, programmeId: 17 })
  await waitFor(() => expect(api.success).toHaveBeenCalledOnce())
})
it('B19-037 Rejection sends trimmed reason only after confirmation', async () => {
  registrations()
  click('Từ chối')
  expect(api.reject).not.toHaveBeenCalled()
  fireEvent.change(screen.getByRole('textbox', { name: 'programmes.rejectionReason' }), { target: { value: '  Full  ' } })
  click('Xác nhận từ chối')
  expect(api.reject).toHaveBeenCalledExactlyOnceWith({ programmeId: 17, registrationId: 40, rejectionReason: 'Full' })
  await waitFor(() => expect(screen.queryByText('Xác nhận từ chối')).toBeNull())
})
it('B19-038 Failed registration approval displays server validation instead of success', async () => {
  api.approve.mockRejectedValue({ isAxiosError: true, response: { data: { errors: ['Full', 'Closed'] } } })
  registrations()
  click('Duyệt')
  await waitFor(() => expect(api.error).toHaveBeenCalledWith('Full | Closed'))
  expect(api.success).not.toHaveBeenCalled()
})

it('B19-039 Blank NGO name blocks creation', () => {
  render(<AdminNgosPage />)
  click('ngos.addBtn')
  fill('ngo-name', '  ')
  submit()
  expect(api.error).toHaveBeenCalledWith('ngos.form.name')
  expect(api.addNgo).not.toHaveBeenCalled()
})
it('B19-040 New inactive NGO normalizes optional contacts and associated causes', () => {
  render(<AdminNgosPage />)
  click('ngos.addBtn')
  fill('ngo-name', ' Friends ')
  fill('ngo-email', 'office@example.test')
  fill('ngo-address', ' Hue ')
  fireEvent.click(screen.getByLabelText('Water'))
  fireEvent.click(screen.getByLabelText('ngos.form.isActive'))
  submit()
  expect(api.addNgo.mock.calls[0][0]).toMatchObject({ name: 'Friends', contactEmail: 'office@example.test',
    address: 'Hue', website: null, phone: null, isActive: false, causeIds: [6] })
  act(() => api.addNgo.mock.calls[0][1].onSuccess({ success: true }))
  expect(field('ngo-name')).toBeNull()
})
it('B19-041 Replacing linked cause preserves custom display order', () => {
  render(<AdminNgosPage />)
  click('programmes.table.edit Green')
  fireEvent.click(screen.getByLabelText('Tree'))
  fireEvent.click(screen.getByLabelText('Water'))
  submit()
  expect(api.editNgo.mock.calls[0][0]).toMatchObject({ id: 7, data: { displayOrder: 13, causeIds: [6] } })
  act(() => api.editNgo.mock.calls[0][1].onSuccess({ success: true }))
  expect(field('ngo-name')).toBeNull()
})
it('B19-042 Server validation leaves edited NGO fields available for correction', () => {
  render(<AdminNgosPage />)
  click('programmes.table.edit River')
  fill('ngo-phone', '123')
  submit()
  act(() => api.editNgo.mock.calls[0][1].onError({ isAxiosError: true, response: { data: { errors: ['Invalid phone'] } } }))
  expect(api.error).toHaveBeenCalledWith('Invalid phone')
  expect(field('ngo-phone').value).toBe('123')
})
it('B19-043 Escape dismisses deactivation without mutation and restores page scrolling', () => {
  render(<AdminNgosPage />)
  const previous = document.body.style.overflow
  click('ngos.modals.deactivate')
  expect(document.body.style.overflow).toBe('hidden')
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByText('ngos.modals.confirm')).toBeNull()
  expect(document.body.style.overflow).toBe(previous)
  expect(api.toggle).not.toHaveBeenCalled()
})
it('B19-044 Reactivation only targets the selected inactive NGO', () => {
  render(<AdminNgosPage />)
  click('ngos.modals.activate')
  click('ngos.modals.confirm')
  expect(api.toggle.mock.calls[0][0]).toBe(8)
  act(() => api.toggle.mock.calls[0][1].onSuccess({ success: true }))
  expect(screen.queryByText('ngos.modals.confirm')).toBeNull()
  expect(api.success).toHaveBeenCalledOnce()
})
it('B19-045 Deactivation refusal retains confirmation for a deliberate cancel', () => {
  render(<AdminNgosPage />)
  click('ngos.modals.deactivate')
  click('ngos.modals.confirm')
  expect(api.toggle.mock.calls[0][0]).toBe(7)
  act(() => api.toggle.mock.calls[0][1].onSuccess({ success: false, message: 'Still active' }))
  expect(api.error).toHaveBeenCalledWith('Still active')
  click('ngos.modals.cancel')
  expect(api.toggle).toHaveBeenCalledOnce()
  expect(screen.queryByText('ngos.modals.confirm')).toBeNull()
})
