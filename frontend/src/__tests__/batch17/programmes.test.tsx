import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { ProgrammesPage } from '@/pages/programmes/ProgrammesPage'

const api = vi.hoisted(() => ({
  language: 'en', list: vi.fn(), auth: vi.fn(), mutate: vi.fn(), refetch: vi.fn(),
  error: vi.fn(), success: vi.fn(), info: vi.fn(),
}))
vi.mock('react-i18next', () => ({ useTranslation: () => ({
  i18n: api, t: (key: string | string[]) => Array.isArray(key) ? key[0] : key,
}) }))
vi.mock('@/context/useAuth', () => ({ useAuth: api.auth }))
vi.mock('@/pages/programmes/useProgrammesQuery', () => ({
  useProgrammesQuery: api.list,
  useRegisterProgrammeMutation: () => ({ mutate: api.mutate }),
}))
vi.mock('sonner', () => ({ toast: api }))
afterEach(() => { cleanup(); vi.resetAllMocks(); api.language = 'en' })

const current = {
  id: 4, title: 'Water Lab', description: 'Repair pumps', ngoName: 'Blue River', location: 'Hue',
  status: 'Ongoing', startDate: '2024-01-01', endDate: '2099-12-01', registrationsCount: 5,
}
const data = [
  current,
  { ...current, id: 5, title: 'Forest', status: 'Upcoming', location: null, ngoName: 'Trees', description: null, endDate: null },
  { ...current, id: 6, title: 'Old lab', status: 'Completed', ngoName: null, location: null, description: null },
]
const member = { isAuthenticated: true, user: { fullName: ' An ', email: 'an@example.test', phoneNumber: '0912345678' } }
function Location() {
  const { pathname, search, state } = useLocation()
  return <output>{JSON.stringify({ pathname, search, state })}</output>
}
const route = () => JSON.parse(document.querySelector('output')!.textContent!)
function open(search = '', query: object = { data }, session: object = member) {
  api.list.mockReturnValue({ refetch: api.refetch, ...query })
  api.auth.mockReturnValue(session)
  const tree = () => <MemoryRouter initialEntries={['/programmes' + search]}><Location /><ProgrammesPage /></MemoryRouter>
  const view = render(tree())
  return () => view.rerender(tree())
}
const click = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const change = (node: Element, value: string) => fireEvent.change(node, { target: { value } })
const submit = () => fireEvent.submit(document.querySelector('form')!)
const callbacks = () => api.mutate.mock.calls[0][1]

it('B17-011 Search resolves NGO, location and description even beside incomplete records', () => {
  open()
  const input = document.querySelector<HTMLInputElement>('main input')!
  for (const term of ['  BLUE river ', 'hue', 'pumps']) {
    change(input, term)
    expect(screen.getByText('Water Lab')).toBeTruthy()
    expect(screen.queryByText('Forest')).toBeNull()
    expect(screen.queryByText('Old lab')).toBeNull()
  }
})
it('B17-012 Clear filters restores both the search and status after an empty intersection', () => {
  open()
  click(/Upcoming/)
  const input = document.querySelector<HTMLInputElement>('main input')!
  change(input, 'Water')
  expect(screen.getByText('No matching programmes')).toBeTruthy()
  click(/Clear Filters/)
  expect(input.value).toBe('')
  expect(screen.getAllByText('Details')).toHaveLength(3)
})
it('B17-013 Programme list distinguishes initial loading from an empty catalogue', () => {
  api.language = 'vi'
  const refresh = open('', { isLoading: true })
  expect(screen.getByText(/Đang tải danh sách/)).toBeTruthy()
  api.list.mockReturnValue({ data: [] })
  refresh()
  expect(screen.getByText('Chưa có chương trình')).toBeTruthy()
  expect(screen.queryByText(/Đang tải danh sách/)).toBeNull()
})
it('B17-014 Programme outage allows refetch without reporting a missing deep link', () => {
  open('?programmeId=4', { isError: true })
  expect(screen.queryByText(/no longer listed/)).toBeNull()
  click(/general.retry/)
  expect(api.refetch).toHaveBeenCalledOnce()
})
it('B17-015 Missing programme dismissal preserves unrelated parameters', () => {
  open('?programmeId=999&source=mail')
  click(/Dismiss/)
  expect(route().search).toBe('?source=mail')
  expect(screen.queryByText(/no longer listed/)).toBeNull()
})
it('B17-016 Closed programme rejects join links and omits registration from detail', () => {
  open('?programmeId=6&join=6')
  expect(screen.getByText('Timeline')).toBeTruthy()
  expect(screen.queryByText('Join Now')).toBeNull()
  expect(document.querySelector('form')).toBeNull()
  click(/^Close$/)
  expect(route().search).toBe('?join=6')
})
it('B17-017 Guest selecting join retains the target when redirected to login', () => {
  open('', { data: [current] }, { isAuthenticated: false })
  click(/Join In/)
  expect(route()).toMatchObject({ pathname: '/login', state: { from: { pathname: '/programmes', search: '?join=4' } } })
  expect(api.mutate).not.toHaveBeenCalled()
})
it('B17-018 Registration waits for the restored account before prefilling the phone', () => {
  const refresh = open('?join=4', { data }, { isLoading: true })
  expect(document.querySelector('form')).toBeNull()
  api.auth.mockReturnValue(member)
  refresh()
  expect(screen.getByDisplayValue('0912345678')).toBeTruthy()
  expect(route().pathname).toBe('/programmes')
})
it('B17-019 Joining from detail closes detail and submits trimmed volunteer data', () => {
  open('', { data: [current] })
  click(/^Details$/)
  expect(route().search).toBe('?programmeId=4')
  click(/Join Now/)
  change(document.querySelector('textarea')!, '  Fix pumps  ')
  submit()
  expect(route().search).toBe('')
  expect(api.mutate.mock.calls[0][0]).toEqual({
    programmeId: 4, data: { fullName: 'An', email: 'an@example.test', phone: '0912345678', motivation: 'Fix pumps' },
  })
})
it('B17-020 Success removes join parameter and uses a default motivation in Vietnamese', () => {
  api.language = 'vi'
  open('?join=4&source=mail')
  submit()
  expect(api.mutate.mock.calls[0][0].data.motivation).toContain('Tình nguyện viên')
  act(() => callbacks().onSuccess({ success: true }))
  expect(api.success).toHaveBeenCalledWith(expect.stringContaining('Water Lab'))
  expect(route().search).toBe('?source=mail')
  expect(document.querySelector('form')).toBeNull()
})
it('B17-021 Incomplete volunteer profile must provide a phone number', () => {
  open('?join=4', { data }, { ...member, user: { ...member.user, phoneNumber: null } })
  submit()
  expect(api.error).toHaveBeenCalledWith('Please fill all required fields')
  expect(api.mutate).not.toHaveBeenCalled()
})
it('B17-022 Business rejection preserves edited motivation for another attempt', () => {
  open('?join=4')
  change(document.querySelector('textarea')!, 'Experience')
  submit()
  act(() => callbacks().onSuccess({ success: false, message: 'Full' }))
  expect(api.error).toHaveBeenCalledWith('Full')
  expect(screen.getByDisplayValue('Experience')).toBeTruthy()
  expect(route().search).toBe('?join=4')
})
it('B17-023 Registration surfaces the first API validation error when message is missing', () => {
  open('?join=4')
  submit()
  act(() => callbacks().onError({ isAxiosError: true, response: { data: { errors: ['Invalid contact'] } } }))
  expect(api.error).toHaveBeenCalledWith('Invalid contact')
  expect(api.success).not.toHaveBeenCalled()
})
it('B17-024 Unexpected volunteer failure can be retried without reopening the form', () => {
  open('?join=4')
  submit()
  act(() => callbacks().onError(new Error('offline')))
  expect(api.error).toHaveBeenCalledWith('Unknown error')
  submit()
  expect(api.mutate).toHaveBeenCalledTimes(2)
  expect(api.mutate.mock.calls[1][0]).toEqual(api.mutate.mock.calls[0][0])
})
