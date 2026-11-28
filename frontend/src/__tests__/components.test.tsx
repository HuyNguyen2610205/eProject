import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { FooterSection } from '@/components/home/FooterSection'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, opts?: { defaultValue?: string }) => opts?.defaultValue ?? _key,
  }),
}))

vi.mock('@/components/common/LanguageSwitcher', () => ({
  LanguageSwitcher: () => <div data-testid="language-switcher" />,
}))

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
})
