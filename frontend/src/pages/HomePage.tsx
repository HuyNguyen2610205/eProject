import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useCausesQuery } from '@/hooks/queries'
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
  const { data: causes = [], isLoading: isLoadingCauses } = useCausesQuery(false)

  // Newsletter State
  const [newsletterEmail, setNewsletterEmail] = useState('')

  // Xử lý đăng ký nhận tin Newsletter
  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newsletterEmail.trim()) {
      toast.error(t('common:footer.newsletterError', { defaultValue: 'Vui lòng nhập địa chỉ email hợp lệ.' }))
      return
    }
    toast.success(t('common:footer.newsletterSuccess', { defaultValue: 'Đăng ký nhận bản tin thành công! Cảm ơn bạn.' }))
    setNewsletterEmail('')
  }

  return (
    <div className="min-h-screen bg-cream text-ink dark:bg-[#121713] dark:text-cream transition-colors duration-500 font-sans selection:bg-sage selection:text-ink">
      <main>
        {/* 1. Hero Section (Rooted Together Banner) */}
        <HeroSection />

        {/* 2. About Section — Why we exist / Hope grows when we grow together */}
        <AboutSection />

        {/* 3. Causes Section — Where your support goes / Make an impact today */}
        <CausesSection causes={causes} isLoading={isLoadingCauses} />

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
