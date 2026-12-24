import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, renderHook, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AuthProvider } from '@/context/AuthContext'
import { useAuth } from '@/context/useAuth'
import { tokenStorage } from '@/services/session/tokenStorage'

const api = vi.hoisted(() => ({
  refreshToken: vi.fn(), getProfile: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn(),
  onExpired: vi.fn(),
}))
vi.mock('@/services/authService', () => ({ authService: api }))
vi.mock('@/services/apiClient', () => ({ setOnSessionExpiredCallback: api.onExpired }))
vi.mock('@/i18n', () => ({ default: { t: (key: string) => key } }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('sonner', () => ({ toast: { dismiss: vi.fn() } }))

const credentials = { email: 'first@example.test', password: 'test-only' }
const first = { userId: 'A', fullName: 'First', email: credentials.email, roles: ['User'], permissions: [] }
const ok = (data: object) => ({ success: true, data })
const loginA = ok({ ...first, accessToken: 'session-A', csrfToken: 'csrf-A' })
let client: QueryClient
beforeEach(() => {
  vi.resetAllMocks()
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})
afterEach(() => {
  cleanup()
  client.clear()
  tokenStorage.clearTokens()
  vi.restoreAllMocks()
})

function mount() {
  return renderHook(useAuth, { wrapper: ({ children }) =>
    <QueryClientProvider client={client}><AuthProvider>{children}</AuthProvider></QueryClientProvider> })
}
async function ready() {
  const { result } = mount()
  await waitFor(() => expect(result.current.isLoading).toBe(false))
  return result
}
async function signedIn() {
  tokenStorage.setAccessToken('session-A')
  api.getProfile.mockResolvedValue(ok(first))
  return ready()
}

it('B03-001 holds the loading state until cookie restoration finishes', async () => {
  let finish!: () => void
  api.refreshToken.mockReturnValue(new Promise<void>(resolve => { finish = resolve }))
  const { result } = mount()
  expect(result.current.isLoading).toBe(true)
  expect(api.getProfile).not.toHaveBeenCalled()
  await act(async () => { finish() })
  expect(result.current).toMatchObject({ isLoading: false, user: null, isAuthenticated: false })
})
it('B03-002 restores identity from the legacy id field after silent refresh', async () => {
  api.refreshToken.mockImplementation(() => tokenStorage.setAccessToken('restored'))
  api.getProfile.mockResolvedValue(ok({ id: 'legacy' }))
  const auth = await ready()
  expect(auth.current.user).toMatchObject({ id: 'legacy', userId: 'legacy', roles: [], permissions: [] })
  expect(api.getProfile).toHaveBeenCalledTimes(1)
})
it('B03-003 uses an existing access token before requesting another cookie refresh', async () => {
  const auth = await signedIn()
  expect(api.refreshToken).not.toHaveBeenCalled()
  expect(auth.current.user?.email).toBe(first.email)
})
it('B03-004 clears stale CSRF state when silent refresh fails without a token', async () => {
  tokenStorage.setCsrfToken('stale')
  api.refreshToken.mockRejectedValue(new Error('no session'))
  const auth = await ready()
  expect(auth.current.isAuthenticated).toBe(false)
  expect(tokenStorage.getCsrfToken()).toBeNull()
})
it('B03-005 blocks the application when profile response lacks both identity fields', async () => {
  tokenStorage.setAccessToken('restored')
  api.getProfile.mockResolvedValue(ok({ email: first.email }))
  mount()
  expect(await screen.findByRole('alert')).toBeTruthy()
  expect(tokenStorage.getAccessToken()).toBe('restored')
})
it('B03-006 retries temporary profile failure without rotating the session', async () => {
  tokenStorage.setAccessToken('restored')
  api.getProfile.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(ok(first))
  const { result } = mount()
  fireEvent.click(await screen.findByRole('button'))
  await waitFor(() => expect(result.current.isAuthenticated).toBe(true))
  expect(api.getProfile).toHaveBeenCalledTimes(2)
  expect(api.refreshToken).not.toHaveBeenCalled()
})
it('B03-007 login retains returned identity and CSRF if profile service fails', async () => {
  const auth = await ready()
  api.login.mockResolvedValue(loginA)
  api.getProfile.mockRejectedValue(new Error('offline'))
  await act(() => auth.current.login(credentials))
  expect(auth.current.user?.userId).toBe('A')
  expect(tokenStorage.getCsrfToken()).toBe('csrf-A')
  expect(tokenStorage.getAccessToken()).toBe('session-A')
})
it('B03-008 fresh profile replaces roles and permissions from login', async () => {
  const auth = await ready()
  api.login.mockResolvedValue(loginA)
  api.getProfile.mockResolvedValue(ok({ ...first, roles: ['Philanthropist'], permissions: ['impact.view'] }))
  await act(() => auth.current.login(credentials))
  expect(auth.current.user).toMatchObject({ roles: ['Philanthropist'], permissions: ['impact.view'] })
})
it('B03-009 rejected account switch removes previous credentials', async () => {
  const auth = await signedIn()
  api.login.mockResolvedValue({ success: false, message: 'declined' })
  await act(async () => { await expect(auth.current.login(credentials)).rejects.toThrow('declined') })
  expect(auth.current.user).toBeNull()
  expect(tokenStorage.getAccessToken()).toBeNull()
})
it('B03-010 registration never adopts a token from the signup response', async () => {
  const auth = await ready()
  api.register.mockResolvedValue(loginA)
  await act(() => auth.current.register({ ...credentials, fullName: 'First' }))
  expect(auth.current.isAuthenticated).toBe(false)
  expect(tokenStorage.getAccessToken()).toBeNull()
  expect(api.getProfile).not.toHaveBeenCalled()
})
it('B03-011 registration propagates a business rejection to the form', async () => {
  const auth = await ready()
  api.register.mockResolvedValue({ success: false, message: 'invalid registration' })
  await act(async () => {
    await expect(auth.current.register({ ...credentials, fullName: 'First' })).rejects.toThrow('invalid registration')
  })
})
it('B03-012 logout clears local session even if server revocation is unavailable', async () => {
  const auth = await signedIn()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  api.logout.mockRejectedValue(new Error('offline'))
  await act(() => auth.current.logout())
  expect(auth.current).toMatchObject({ user: null, isAuthenticated: false })
  expect(tokenStorage.getAccessToken()).toBeNull()
})
it('B03-013 expiry removes account-scoped data but retains public cache', async () => {
  const auth = await signedIn()
  await client.fetchQuery({ queryKey: ['private'], queryFn: () => 'A', meta: { accountScoped: true } })
  client.setQueryData(['public'], 'campaign')
  act(() => { api.onExpired.mock.calls.at(-1)![0]() })
  expect(auth.current.user).toBeNull()
  expect(client.getQueryData(['private'])).toBeUndefined()
  expect(client.getQueryData(['public'])).toBe('campaign')
})
it('B03-014 edited profile preserves identity and cannot recreate a logged-out user', async () => {
  const auth = await signedIn()
  act(() => auth.current.updateUser({ fullName: 'Edited' }))
  expect(auth.current.user).toMatchObject({ userId: 'A', fullName: 'Edited', roles: ['User'] })
  await act(() => auth.current.logout())
  act(() => auth.current.updateUser({ fullName: 'Late' }))
  expect(auth.current.user).toBeNull()
})
it('B03-015 late profile completion cannot undo logout', async () => {
  const auth = await signedIn()
  let finish!: (value: object) => void
  api.getProfile.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
  const pending = auth.current.refreshProfile()
  await act(() => auth.current.logout())
  await act(async () => { finish(ok(first)); await pending })
  expect(auth.current.user).toBeNull()
})
it('B03-016 a delayed login response cannot restore an explicitly ended session', async () => {
  const auth = await ready()
  let finish!: (value: object) => void
  api.login.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
  api.getProfile.mockResolvedValue(ok(first))
  let pending!: Promise<void | false>
  act(() => { pending = auth.current.login(credentials) })
  await act(() => auth.current.logout())
  expect(api.login.mock.calls[0][1].aborted).toBe(true)
  await act(async () => { finish(loginA); expect(await pending).toBe(false) })
  expect(api.getProfile).not.toHaveBeenCalled()
  expect(tokenStorage.getCsrfToken()).toBeNull()
  expect({ signedIn: auth.current.isAuthenticated, hasToken: Boolean(tokenStorage.getAccessToken()) })
    .toEqual({ signedIn: false, hasToken: false })
})
