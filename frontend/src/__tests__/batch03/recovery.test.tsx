import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { BrowserRouter, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage'
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage'

const api = vi.hoisted(() => ({ forgotPassword: vi.fn(), resetPassword: vi.fn() }))
vi.mock('@/services/authService', () => ({ authService: api }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'vi' } }) }))
vi.mock('sonner', () => ({ toast: { success: vi.fn() } }))
const email = 'person+test@example.test'
const password = 'Test-Only9X'
const field = (id: string) => document.querySelector<HTMLInputElement>('#' + id)!
const input = (id: string, value: string) => fireEvent.change(field(id), { target: { value } })
const send = () => fireEvent.submit(document.querySelector('form')!)
const submitButton = () => document.querySelector<HTMLButtonElement>('button[type="submit"]')!
const alertText = async () => (await screen.findByRole('alert')).textContent
const http = (status: number) => ({ isAxiosError: true, response: { status, headers: { 'retry-after': '17' } } })
const initialUrl = window.location.href
afterEach(() => {
  cleanup()
  vi.resetAllMocks()
  window.history.replaceState({}, '', initialUrl)
})
function forgot(value = email) {
  render(<MemoryRouter><ForgotPasswordPage /></MemoryRouter>)
  input('email', value)
}
function Destination() {
  const location = useLocation()
  return <output>{JSON.stringify(location.state)}</output>
}
function reset() {
  render(<MemoryRouter initialEntries={['/reset-password?email=person%2Btest%40example.test&token=a%2Bb%3D']}>
    <Routes>
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/login" element={<Destination />} />
    </Routes>
  </MemoryRouter>)
  input('newPassword', password)
  input('confirmNewPassword', password)
}

it('B03-017 forgot rejects incomplete domains before contacting the service', async () => {
  forgot('person@local')
  send()
  expect(await alertText()).toContain('register.validation.emailInvalid')
  expect(api.forgotPassword).not.toHaveBeenCalled()
})
it('B03-018 forgot preserves email aliases while suppressing account-specific server text', async () => {
  api.forgotPassword.mockResolvedValue({ success: true, message: 'internal-account-info' })
  forgot('  ' + email + '  ')
  send()
  expect(await alertText()).toContain('forgotPassword.successDesc')
  expect(api.forgotPassword).toHaveBeenCalledWith({ email })
  expect(document.body.textContent).not.toContain('internal-account-info')
})
it('B03-019 forgot prevents duplicate clicks while waiting for the service', async () => {
  let finish!: () => void
  api.forgotPassword.mockReturnValue(new Promise<void>(resolve => { finish = resolve }))
  forgot()
  const button = submitButton()
  fireEvent.click(button)
  expect(button.disabled && field('email').disabled).toBe(true)
  fireEvent.click(button)
  expect(api.forgotPassword).toHaveBeenCalledTimes(1)
  await act(async () => { finish() })
})
it('B03-020 requesting another reset clears the previous recipient', async () => {
  api.forgotPassword.mockResolvedValue({ success: true })
  forgot()
  send()
  await screen.findByRole('alert')
  fireEvent.click(screen.getByRole('button', { name: 'forgotPassword.submit' }))
  expect(field('email').value).toBe('')
  expect(screen.queryByRole('alert')).toBeNull()
})
it('B03-021 forgot exposes retry delay and keeps the email available', async () => {
  api.forgotPassword.mockRejectedValue(http(429))
  forgot()
  send()
  expect(await alertText()).toContain('17 giây')
  expect(field('email').value).toBe(email)
  expect(submitButton().disabled).toBe(false)
})
it('B03-022 offline forgot can retry successfully without stale errors', async () => {
  api.forgotPassword.mockRejectedValueOnce({ isAxiosError: true }).mockResolvedValueOnce({ success: true })
  forgot()
  send()
  expect(await alertText()).toContain('login.networkError')
  send()
  await screen.findByText('forgotPassword.successDesc')
  expect(screen.queryByText('login.networkError')).toBeNull()
})
it('B03-023 forgot does not claim delivery after service failure', async () => {
  api.forgotPassword.mockRejectedValue(http(503))
  forgot()
  send()
  expect(await alertText()).toContain('login.serverError')
  expect(screen.queryByText('forgotPassword.successDesc')).toBeNull()
})

it('B03-024 reset removes the query from browser history without losing form values', () => {
  window.history.replaceState({}, '', '/reset-password?token=example%2Bcode&email=person%40example.test')
  render(<BrowserRouter><ResetPasswordPage /></BrowserRouter>)
  expect(window.location.search).toBe('')
  expect(window.location.pathname).toBe('/reset-password')
  expect(field('token').value).toBe('example+code')
  expect(field('email').value).toBe('person@example.test')
})
it('B03-025 reset applies no-referrer only while the page is mounted', () => {
  const meta = document.createElement('meta')
  meta.name = 'referrer'
  meta.content = 'same-origin'
  document.head.appendChild(meta)
  try {
    reset()
    expect(meta.content).toBe('no-referrer')
    cleanup()
    expect(meta.content).toBe('same-origin')
  } finally { meta.remove() }
})
it('B03-026 reset refuses an empty token without submitting credentials', async () => {
  reset()
  input('token', '  ')
  send()
  expect(await alertText()).toContain('resetPassword.tokenLabel')
  expect(api.resetPassword).not.toHaveBeenCalled()
})
it('B03-027 malformed reset email blocks an otherwise complete request', async () => {
  reset()
  input('email', 'a@local')
  send()
  expect(await alertText()).toContain('login.emailLabel')
  expect(api.resetPassword).not.toHaveBeenCalled()
})
it('B03-028 reset applies common password policy even if confirmation matches', async () => {
  reset()
  input('newPassword', 'Password123!')
  input('confirmNewPassword', 'Password123!')
  send()
  expect(await alertText()).toContain('register.validation.passwordTooCommon')
  expect(api.resetPassword).not.toHaveBeenCalled()
})
it('B03-029 mismatched confirmation remains editable and blocks reset', async () => {
  reset()
  input('confirmNewPassword', password + '2')
  send()
  expect(await alertText()).toContain('register.passwordsDoNotMatch')
  expect(field('confirmNewPassword').disabled).toBe(false)
  expect(api.resetPassword).not.toHaveBeenCalled()
})
it('B03-030 decodes signed link parameters exactly once and drops the form on success', async () => {
  api.resetPassword.mockResolvedValue({ success: true })
  reset()
  send()
  expect(await alertText()).toContain('resetPassword.successTitle')
  expect(api.resetPassword).toHaveBeenCalledWith({ email, token: 'a+b=', newPassword: password, confirmNewPassword: password })
  expect(document.querySelector('form')).toBeNull()
})
it('B03-031 successful reset forwards only email and confirmation to login', async () => {
  api.resetPassword.mockResolvedValue({ success: true })
  reset()
  send()
  fireEvent.click(await screen.findByRole('button', { name: 'resetPassword.loginNow' }))
  expect(JSON.parse(screen.getByRole('status').textContent!)).toEqual({ email, message: 'resetPassword.successDesc' })
})
it('B03-032 rejected reset envelope keeps the user on the form', async () => {
  api.resetPassword.mockResolvedValue({ success: false, message: 'internal detail' })
  reset()
  send()
  expect(await alertText()).toContain('resetPassword.invalidLink')
  expect(submitButton().disabled).toBe(false)
  expect(document.body.textContent).not.toContain('internal detail')
})
it('B03-033 reset distinguishes service outage from a bad link', async () => {
  api.resetPassword.mockRejectedValue(http(503))
  reset()
  send()
  expect(await alertText()).toContain('login.serverError')
  expect(field('token').value).toBe('a+b=')
})
it('B03-034 reset reports throttling rather than marking a usable link invalid', async () => {
  api.resetPassword.mockRejectedValue(http(429))
  reset()
  send()
  expect(await alertText()).toContain('17 giây')
  expect(screen.queryByText('resetPassword.invalidLink')).toBeNull()
  expect(field('token').value).toBe('a+b=')
  expect(submitButton().disabled).toBe(false)
})
