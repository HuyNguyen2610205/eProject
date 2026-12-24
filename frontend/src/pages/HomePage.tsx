import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useCausesQuery } from '@/campaigns/useCausesQuery'
import {
  HeroSection,
  AboutSection,
  CausesSection,
  ImpactStatistics,
  CommunityTestimonialsSection,
  CallToActionSection,
  FooterSection,
} from '@/components/home'

export function HomePage() {
  const { t } = useTranslation(['home', 'common'])

  // Live State from React Query
  const causes = useCausesQuery(false)

  // Newsletter State
  const [newsletterEmail, setNewsletterEmail] = useState('')

  // BIZ-19: Hướng B — không giả lập đăng ký thành công khi chưa có Backend API
  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    toast.info(
      t('common:footer.newsletterComingSoonDesc', {
        defaultValue: 'Tính năng đăng ký bản tin đang được phát triển (Sắp ra mắt).',
      })
    )
  }

  return (
    <div className="min-h-screen bg-cream text-ink dark:bg-[#121713] dark:text-cream transition-colors duration-500 font-sans selection:bg-sage selection:text-ink">
      <main>
        {/* 1. Hero Section (Rooted Together Banner) */}
        <HeroSection />

        {/* 2. About Section — Why we exist / Hope grows when we grow together */}
        <AboutSection />

        {/* 3. Causes Section — Where your support goes / Make an impact today */}
        <CausesSection
          isLoading={causes.isLoading}
          isError={causes.isError}
          onRetry={() => void causes.refetch()}
        />

        {/* 4. Impact Statistics — Full-width Forest Green Stat Highlights */}
        <ImpactStatistics />

        {/* 5. From the Community — Testimonials & Real Change */}
        <CommunityTestimonialsSection />

        {/* 6. Call to Action Section — Your time matters / Bring your best self */}
        <CallToActionSection />
      </main>

      {/* 7. RootedTogether Footer */}
      <FooterSection
        newsletterEmail={newsletterEmail}
        onNewsletterEmailChange={setNewsletterEmail}
        onNewsletterSubmit={handleNewsletterSubmit}
      />
    </div>
  )
}
