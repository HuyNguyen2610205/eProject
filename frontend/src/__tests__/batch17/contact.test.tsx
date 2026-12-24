import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ContactPage } from '@/pages/content/ContactPage'

const api = vi.hoisted(() => ({
  language: 'en', mutate: vi.fn(), success: vi.fn(), error: vi.fn(),
}))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ i18n: api }) }))
vi.mock('@/pages/content/useContentQuery', () => ({
  useSubmitQueryMutation: () => ({ mutate: api.mutate }),
}))
vi.mock('sonner', () => ({ toast: api }))
afterEach(() => { cleanup(); vi.clearAllMocks(); api.language = 'en' })

const submit = () => fireEvent.submit(document.querySelector('form')!)
const change = (field: Element, value: string) => fireEvent.change(field, { target: { value } })
function fill() {
  render(<ContactPage />)
  const fields = screen.getAllByRole('textbox') as HTMLInputElement[]
  const values = ['  Linh ', 'linh@example.test', ' Receipt ', '  Missing email ']
  fields.forEach((field, i) => change(field, values[i]))
  return fields
}
const callbacks = () => api.mutate.mock.calls[0][1]
it('B17-001 Contact submits trimmed details and resets only after confirmed delivery', () => {
  const fields = fill()
  submit()
  expect(api.mutate.mock.calls[0][0]).toEqual({
    fullName: 'Linh', email: 'linh@example.test', subject: 'Receipt', message: 'Missing email',
  })
  expect(fields[2].value.trim()).toBe('Receipt')
  act(() => callbacks().onSuccess({ success: true }))
  expect(fields.map(f => f.value)).toEqual(['', '', '', ''])
  expect(api.success).toHaveBeenCalledOnce()
})
it('B17-002 Subject enforces 250 trimmed characters and clears the inline error after correction', () => {
  const subject = fill()[2]
  change(subject, 'x'.repeat(251))
  submit()
  expect(api.mutate).not.toHaveBeenCalled()
  expect(subject.getAttribute('aria-invalid')).toBe('true')
  change(subject, ' ' + 'x'.repeat(250))
  submit()
  expect(subject.getAttribute('aria-invalid')).toBe('false')
  expect(api.mutate.mock.calls[0][0].subject).toHaveLength(250)
})
it('B17-003 Whitespace in any required contact field prevents ticket creation', () => {
  api.language = 'vi'
  for (const field of fill()) {
    const old = field.value
    change(field, '   ')
    submit()
    change(field, old)
  }
  expect(api.error).toHaveBeenCalledTimes(4)
  expect(api.error).toHaveBeenCalledWith(expect.stringContaining('đầy đủ'))
  expect(api.mutate).not.toHaveBeenCalled()
})
it('B17-004 Contact serializes rapid submissions and releases the lock after a network error', () => {
  fill()
  submit()
  submit()
  expect(api.mutate).toHaveBeenCalledOnce()
  act(() => { callbacks().onError(new Error()); callbacks().onSettled() })
  expect(api.error).toHaveBeenCalledWith(expect.stringContaining('connection'))
  submit()
  expect(api.mutate).toHaveBeenCalledTimes(2)
})
it('B17-005 Server subject validation associates a readable error with its field', () => {
  const subject = fill()[2]
  submit()
  act(() => callbacks().onError({ isAxiosError: true, response: { status: 400, data: { errors: { Subject: ['invalid'] } } } }))
  expect(document.getElementById(subject.getAttribute('aria-describedby')!)?.textContent).toContain('250')
  expect(api.error).not.toHaveBeenCalled()
})
it('B17-006 General bad request keeps the message editable without blaming subject', () => {
  const fields = fill()
  submit()
  act(() => callbacks().onError({ isAxiosError: true, response: { status: 400 } }))
  expect(api.error).toHaveBeenCalledWith(expect.stringContaining('check the details'))
  expect(fields[2].getAttribute('aria-invalid')).toBe('false')
  expect(fields[3].value.trim()).toBe('Missing email')
})
it('B17-007 Rejected response reports server message and preserves the draft', () => {
  const fields = fill()
  submit()
  act(() => callbacks().onSuccess({ success: false, message: 'Inbox unavailable' }))
  expect(api.error).toHaveBeenCalledWith('Inbox unavailable')
  expect(api.success).not.toHaveBeenCalled()
  expect(fields[0].value.trim()).toBe('Linh')
})
it('B17-008 Vietnamese contact form falls back to a localized rejection', () => {
  api.language = 'vi'
  fill()
  submit()
  act(() => callbacks().onSuccess({ success: false }))
  expect(api.error).toHaveBeenCalledWith(expect.stringContaining('gửi tin nhắn'))
})
it('B17-009 FAQ accordion closes the previous donor answer and toggles the selected one', () => {
  render(<ContactPage />)
  const question = screen.getByText(/How do I receive/)
  fireEvent.click(question)
  expect(screen.queryByText(/escrow account/)).toBeNull()
  expect(screen.getByText(/transaction tracking link/)).toBeTruthy()
  fireEvent.click(question)
  expect(screen.queryByText(/transaction tracking link/)).toBeNull()
})
it('B17-010 Switching NGO and donor tabs resets the expanded question for each audience', () => {
  render(<ContactPage />)
  fireEvent.click(screen.getByText(/platform fees/))
  fireEvent.click(screen.getByText(/For NGOs/))
  expect(screen.getByText(/legal non-profit/)).toBeTruthy()
  fireEvent.click(screen.getByText(/For Donors/))
  expect(screen.getByText(/escrow account/)).toBeTruthy()
  expect(screen.queryByText(/legal non-profit/)).toBeNull()
})
