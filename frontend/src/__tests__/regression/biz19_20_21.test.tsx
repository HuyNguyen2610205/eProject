import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { FooterSection } from '@/components/home/FooterSection'
import { ProfilePage } from '@/pages/ProfilePage'
import { AuthContext, AuthContextType } from '@/context/auth-context-def'
import { authService } from '@/services/authService'
import { ROUTES } from '@/routes/route-paths'

const mockNavigate = vi.fn()
const mockLogout = vi.fn().mockResolvedValue(undefined)

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

vi.mock('react-i18next', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-i18next')>()
  return {
    ...actual,
    useTranslation: () => ({
      t: (_key: string, opts?: { defaultValue?: string }) => opts?.defaultValue ?? _key,
      i18n: { language: 'vi', changeLanguage: vi.fn() },
    }),
  }
})

vi.mock('@/components/common/LanguageSwitcher', () => ({
  LanguageSwitcher: () => <div data-testid="language-switcher" />,
}))

vi.mock('@/donations/useDonationsQuery', async original => ({
  ...await original<typeof import('@/donations/useDonationsQuery')>(),
  useMyDonationHistoryQuery: () => ({ data: [], isLoading: false, error: null }),
}))
vi.mock('@/pages/programmes/useProgrammesQuery', () => ({
  useMyRegistrationsQuery: () => ({ data: [], isLoading: false, error: null }),
}))

vi.mock('@/services/authService', () => ({
  authService: {
    changePassword: vi.fn(),
    updateProfile: vi.fn(),
  },
}))

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}))

function makeAuthValue(): AuthContextType {
  return {
    user: {
      userId: 'u-1',
      id: 'u-1',
      email: 'user@example.com',
      fullName: 'Test User',
      roles: ['User'],
      permissions: [],
    },
    isAuthenticated: true,
    isLoading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: mockLogout,
    refreshProfile: vi.fn(),
    updateUser: vi.fn(),
  }
}

describe('BIZ-19, BIZ-20, BIZ-21 Frontend Behavior', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('BIZ-19: FooterSection shows Coming Soon badge and disables newsletter input & submit', () => {
    render(
      <MemoryRouter>
        <FooterSection
          newsletterEmail=""
          onNewsletterEmailChange={vi.fn()}
          onNewsletterSubmit={vi.fn()}
        />
      </MemoryRouter>
    )

    expect(screen.getByText('Coming Soon')).toBeTruthy()
    const input = screen.getByLabelText('Email address') as HTMLInputElement
    const submitBtn = screen.getByLabelText('Subscribe (Coming Soon)') as HTMLButtonElement
    expect(input.disabled).toBe(true)
    expect(submitBtn.disabled).toBe(true)
  })

  it('BIZ-20 & BIZ-21: ProfilePage disables Download Statement (Coming Soon) and logs out + redirects to Login on password change', async () => {
    vi.mocked(authService.changePassword).mockResolvedValue({
      success: true,
      data: true,
      message: 'Đổi mật khẩu thành công. Vui lòng đăng nhập lại.',
      errors: [],
    })

    const { container } = render(
      <MemoryRouter>
        <AuthContext.Provider value={makeAuthValue()}>
          <ProfilePage />
        </AuthContext.Provider>
      </MemoryRouter>
    )

    // BIZ-20: Switch to Donations tab -> Download Statement button is disabled with Coming Soon label
    const donationsTabBtn = screen.getAllByRole('button').find((b) =>
      b.textContent?.includes('tabs.donations')
    )
    if (donationsTabBtn) {
      fireEvent.click(donationsTabBtn)
      const stmtBtn = screen.getByRole('button', { name: /Sao kê PDF \(Sắp ra mắt\)/i }) as HTMLButtonElement
      expect(stmtBtn.disabled).toBe(true)
    }

    // Switch back to Account tab and submit Change Password (BIZ-21)
    const accountTabBtn = screen.getAllByRole('button').find((b) =>
      b.textContent?.includes('tabs.account')
    )
    if (accountTabBtn) {
      fireEvent.click(accountTabBtn)
    }

    const passwordInputs = container.querySelectorAll('input[type="password"]')
    expect(passwordInputs.length).toBeGreaterThanOrEqual(3)
    fireEvent.change(passwordInputs[0], { target: { value: 'OldPass#123' } })
    fireEvent.change(passwordInputs[1], { target: { value: 'NewStrongPass#456!' } })
    fireEvent.change(passwordInputs[2], { target: { value: 'NewStrongPass#456!' } })

    const changePwdForm = passwordInputs[0].closest('form')!
    fireEvent.submit(changePwdForm)

    await waitFor(() => {
      expect(authService.changePassword).toHaveBeenCalledTimes(1)
      expect(mockLogout).toHaveBeenCalledTimes(1)
      expect(mockNavigate).toHaveBeenCalledWith(ROUTES.LOGIN, { replace: true })
    })
  })
})
