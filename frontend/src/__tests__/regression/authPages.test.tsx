import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { VerifyEmailPage } from '@/pages/auth/VerifyEmailPage'
import { authService } from '@/services/authService'
import { apiClient } from '@/services/apiClient'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
  initReactI18next: {
    type: '3rdParty',
    init: () => {},
  },
}))

describe('VerifyEmailPage & AuthService P0 Flows', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('calls POST /api/auth/verify-email with userId and token and shows success only after backend confirms', async () => {
    const spy = vi.spyOn(authService, 'verifyEmail').mockResolvedValueOnce({
      success: true,
      message: 'Verified OK',
      data: true,
      errors: null,
    })

    render(
      <MemoryRouter initialEntries={['/verify-email?userId=11111111-1111-1111-1111-111111111111&token=abc-token']}>
        <Routes>
          <Route path="/verify-email" element={<VerifyEmailPage />} />
        </Routes>
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith({
        userId: '11111111-1111-1111-1111-111111111111',
        token: 'abc-token',
      })
    })

    expect(await screen.findByText('verifyEmail.successTitle')).toBeTruthy()
  })

  it('shows error and resend form when params are missing without falsely showing success', async () => {
    const spy = vi.spyOn(authService, 'verifyEmail')

    render(
      <MemoryRouter initialEntries={['/verify-email']}>
        <Routes>
          <Route path="/verify-email" element={<VerifyEmailPage />} />
        </Routes>
      </MemoryRouter>
    )

    expect(await screen.findByText('verifyEmail.errorTitle')).toBeTruthy()
    expect(screen.queryByText('verifyEmail.successTitle')).toBeNull()
    expect(spy).not.toHaveBeenCalled()
  })

  it('authService.verifyEmail and resendVerificationEmail call expected endpoints', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { success: true, message: 'OK', data: true, errors: null },
    })

    await authService.verifyEmail({ userId: 'u1', token: 't1' })
    expect(postSpy).toHaveBeenCalledWith('/auth/verify-email', { userId: 'u1', token: 't1' })

    await authService.resendVerificationEmail({ email: 'user@example.com' })
    expect(postSpy).toHaveBeenCalledWith('/auth/resend-verification-email', { email: 'user@example.com' })
  })
})
