import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { RegisterPage } from '@/pages/auth/RegisterPage'

const register = vi.hoisted(() => vi.fn())
vi.mock('@/context/useAuth', () => ({ useAuth: () => ({ register }) }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }) }))
vi.mock('sonner', () => ({ toast: { success: vi.fn() } }))
afterEach(() => { cleanup(); register.mockReset() })

const secret = 'SamplePass!84'
const from = { pathname: '/donate', search: '?causeId=8&amount=100', hash: '#support' }
function Login() {
  return <output>{JSON.stringify(useLocation().state)}</output>
}
const input = (id: string) => document.getElementById(id) as HTMLInputElement
const change = (id: string, value: string) => fireEvent.change(input(id), { target: { value } })
function form(values: Record<string, string> = {}) {
  render(<MemoryRouter initialEntries={[{ pathname: '/register', state: { from } }]}>
    <Routes><Route path="/register" element={<RegisterPage />} /><Route path="/login" element={<Login />} /></Routes>
  </MemoryRouter>)
  for (const [key, value] of Object.entries({
    fullName: '  An Nguyen  ', 'reg-email': 'an@example.test', 'reg-password': secret, 'reg-confirm-password': secret, ...values,
  })) change(key, value)
  fireEvent.click(input('agree-terms'))
  return () => fireEvent.submit(input('fullName').form!)
}
function invalid(id: string, value: string, key: string) {
  form({ [id]: value })()
  expect(document.activeElement).toBe(input(id))
  expect(screen.getByText('register.validation.' + key)).toBeTruthy()
  expect(register).not.toHaveBeenCalled()
}
it('B16-001 Registration rejects whitespace name before any account creation', () => {
  invalid('fullName', '   ', 'fullNameRequired')
})
it('B16-002 Registration clears the short name error as the applicant corrects it', () => {
  invalid('fullName', ' A ', 'fullNameTooShort')
  change('fullName', 'An')
  expect(screen.queryByText('register.validation.fullNameTooShort')).toBeNull()
})
it('B16-003 Registration blocks names over the 100 character limit', () => {
  invalid('fullName', 'x'.repeat(101), 'fullNameTooLong')
})
it('B16-004 Registration gives email priority over simultaneous password errors', () => {
  form({ 'reg-email': 'missing-domain', 'reg-password': 'abc' })()
  expect(document.activeElement).toBe(input('reg-email'))
  expect(screen.getByText('register.validation.emailInvalid')).toBeTruthy()
  expect(register).not.toHaveBeenCalled()
})
it('B16-005 Registration focuses password when matching inputs both violate policy', () => {
  form({ 'reg-password': 'abc', 'reg-confirm-password': 'abc' })()
  expect(document.activeElement).toBe(input('reg-password'))
  expect(register).not.toHaveBeenCalled()
})
it('B16-006 Registration distinguishes missing confirmation from mismatch', () => {
  invalid('reg-confirm-password', '', 'confirmPasswordRequired')
  expect(screen.queryByText('register.validation.passwordsDoNotMatch')).toBeNull()
})
it('B16-007 Registration maps service validation to the email field and allows correction', async () => {
  register.mockRejectedValueOnce({ isAxiosError: true, response: { status: 400, data: { errors: ['Email already registered'] } } })
  form()()
  await screen.findByText('Email already registered')
  change('reg-email', 'other@example.test')
  expect(screen.queryByText('Email already registered')).toBeNull()
})
it('B16-008 Registration handles network loss and resubmits the retained payload', async () => {
  register.mockRejectedValueOnce({ isAxiosError: true, code: 'ERR_NETWORK' }).mockResolvedValueOnce(undefined)
  const submit = form()
  submit()
  await screen.findByText('login.networkError')
  submit()
  await screen.findByRole('status')
  expect(register).toHaveBeenCalledTimes(2)
  expect(register.mock.calls[1]).toEqual(register.mock.calls[0])
})
it('B16-009 Registration masks internal server details and unlocks the form', async () => {
  register.mockRejectedValueOnce({ isAxiosError: true, response: { status: 503, data: { message: 'Internal diagnostic' } } })
  form()()
  await screen.findByText('login.serverError')
  expect(screen.queryByText('Internal diagnostic')).toBeNull()
  expect(input('reg-password').disabled).toBe(false)
})
it('B16-010 Registration returns to verification with original checkout destination and no password in state', async () => {
  register.mockResolvedValueOnce(undefined)
  form()()
  await waitFor(() => expect(register).toHaveBeenCalledWith({
    fullName: 'An Nguyen', email: 'an@example.test', password: secret, confirmPassword: secret,
  }))
  const state = JSON.parse((await screen.findByRole('status')).textContent!)
  expect(state).toMatchObject({ from, requiresVerification: true, email: 'an@example.test' })
  expect(JSON.stringify(state)).not.toContain(secret)
})
