import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { FooterSection } from '@/components/home/FooterSection'
import { AppHeader } from '@/components/common/AppHeader'
import { AuthContext, AuthContextType } from '@/context/auth-context-def'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, opts?: { defaultValue?: string }) => opts?.defaultValue ?? _key,
  }),
}))

vi.mock('@/components/common/LanguageSwitcher', () => ({
  LanguageSwitcher: () => <div data-testid="language-switcher" />,
}))

function makeAuthValue(roles: string[]): AuthContextType {
  return {
    user: {
      userId: 'u-1',
      id: 'u-1',
      email: 'test@eproject.com',
      fullName: roles.includes('Admin') ? 'Admin' : 'Normal User',
      roles,
      permissions: [],
    },
    isAuthenticated: true,
    isLoading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refreshProfile: vi.fn(),
    updateUser: vi.fn(),
  }
}

describe('Frontend Components', () => {
  it('FooterSection renders brand title and newsletter input', () => {
    render(
      <MemoryRouter>
        <FooterSection
          newsletterEmail=""
          onNewsletterEmailChange={vi.fn()}
          onNewsletterSubmit={vi.fn()}
        />
      </MemoryRouter>
    )

    expect(screen.getByText('Rooted Together')).toBeTruthy()
    expect(screen.getByTestId('language-switcher')).toBeTruthy()
  })

  it('AppHeader shows Mailpit inbox link in dropdown only for Admin users', () => {
    const { rerender } = render(
      <MemoryRouter>
        <AuthContext.Provider value={makeAuthValue(['Admin'])}>
          <AppHeader />
        </AuthContext.Provider>
      </MemoryRouter>
    )

    const userMenuButton = screen.getByRole('button', { name: 'Admin', expanded: false })
    fireEvent.click(userMenuButton)

    const mailpitLink = screen.getByRole('link', { name: /Mailpit/i })
    expect(mailpitLink.getAttribute('href')).toBe('http://localhost:8025')
    expect(mailpitLink.getAttribute('target')).toBe('_blank')
    expect(mailpitLink.getAttribute('rel')).toBe('noopener noreferrer')

    rerender(
      <MemoryRouter>
        <AuthContext.Provider value={makeAuthValue(['User'])}>
          <AppHeader />
        </AuthContext.Provider>
      </MemoryRouter>
    )

    expect(screen.queryByRole('link', { name: /Mailpit/i })).toBeNull()
  })

  it('dismisses the mobile navigation on Android Back and returns focus to its trigger', () => {
    render(
      <MemoryRouter>
        <AuthContext.Provider value={makeAuthValue(['User'])}>
          <AppHeader />
        </AuthContext.Provider>
      </MemoryRouter>
    )

    const menuButton = screen.getByRole('button', { name: 'Toggle menu' })
    fireEvent.click(menuButton)
    expect(menuButton.getAttribute('aria-expanded')).toBe('true')

    const back = new Event('giveaid:android-back', { bubbles: true, cancelable: true })
    fireEvent(document, back)

    expect(back.defaultPrevented).toBe(true)
    expect(menuButton.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(menuButton)
  })
})
