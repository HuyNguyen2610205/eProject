import { Link } from 'react-router-dom'
import { ROUTES } from '@/routes/route-paths'
import { useTranslation } from 'react-i18next'
import {
  ArrowRight,
  PlayCircle,
} from 'lucide-react'

export function HeroSection() {
  const { t } = useTranslation('home')

  return (
    <section id="home" className="relative min-h-[680px] lg:min-h-[740px] overflow-hidden bg-[#dfeae1]">
      {/* 1. Background Photo */}
      <div className="absolute inset-0 z-0 flex items-end md:items-center justify-center md:justify-end overflow-hidden pointer-events-none">
        <img
          src="/hero-background.jpg"
          className="hero-bg-photo"
          alt="Rooted Together community members spreading compassion"
          loading="eager"
        />
      </div>

      {/* 2a. Top Header Scrim */}
      <div className="absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-[#dfeae1] via-[#dfeae1]/85 via-50% to-transparent z-10 pointer-events-none" />

      {/* 2b. Left Vignette */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#dfeae1]/95 via-[#dfeae1]/80 to-transparent md:bg-gradient-to-r md:from-[#dfeae1] md:from-20% md:via-[#dfeae1]/95 md:via-80% md:to-transparent md:to-100% lg:via-[#dfeae1]/85 lg:via-38% lg:to-60% z-10 pointer-events-none" />

      {/* 2c. Ambient Mist Tint */}
      <div className="absolute inset-0 bg-[#dfeae1]/10 z-10 pointer-events-none" />

      {/* 3. Hero Content Container */}
      <div className="relative z-20 max-w-7xl mx-auto px-6 lg:px-10 pt-36 pb-24 grid lg:grid-cols-2 items-center min-h-[680px] lg:min-h-[740px]">
        <div className="max-w-xl rise">
          {/* Heading */}
          <h1 className="serif text-5xl md:text-7xl leading-[1.02] tracking-tight text-ink dark:text-cream dark:md:max-lg:text-ink">
            {t('hero.titlePart1', { defaultValue: 'Together, we grow a ' })}
            <em className="text-forest not-italic">
              {t('hero.titleHighlight', { defaultValue: 'better tomorrow.' })}
            </em>
          </h1>

          {/* Subtitle */}
          <p className="mt-6 text-lg leading-8 text-ink/70 dark:text-cream/80 md:max-lg:text-ink/90 dark:md:max-lg:text-ink/90 max-w-md font-normal">
            {t('hero.subtitle', {
              defaultValue:
                'We partner with local communities to create brighter futures through education, nourishment, and opportunity.',
            })}
          </p>

          {/* CTA Buttons */}
          <div className="mt-9 flex flex-wrap gap-4">
            <Link
              id="hero-donate-btn"
              to={ROUTES.DONATE}
              className="inline-flex items-center gap-2 rounded-full bg-forest px-7 py-4 text-white font-semibold hover:bg-ink transition shadow-lg shadow-forest/20 cursor-pointer"
            >
              <span>{t('hero.ctaDonate', { defaultValue: 'Make a difference' })}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              id="hero-story-link"
              to={ROUTES.ABOUT}
              className="inline-flex items-center gap-2 rounded-full bg-white/85 dark:bg-[#1A231E]/80 backdrop-blur px-7 py-4 text-ink dark:text-cream font-semibold hover:bg-white transition shadow-xs cursor-pointer"
            >
              <span>{t('hero.ctaStory', { defaultValue: 'Our story' })}</span>
              <PlayCircle className="w-4 h-4 text-forest" />
            </Link>
          </div>

          {/* Social Proof */}
          <div className="mt-10 flex w-fit items-center gap-3 rounded-2xl bg-cream/95 px-4 py-3 text-sm font-medium text-ink shadow-sm dark:bg-ink/95 dark:text-cream">
            <div className="flex shrink-0 -space-x-2">
              <img
                className="w-8 h-8 rounded-full border-2 border-cream object-cover"
                src="https://i.pravatar.cc/80?img=47"
                alt="Community supporter"
              />
              <img
                className="w-8 h-8 rounded-full border-2 border-cream object-cover"
                src="https://i.pravatar.cc/80?img=12"
                alt="Community supporter"
              />
              <img
                className="w-8 h-8 rounded-full border-2 border-cream object-cover"
                src="https://i.pravatar.cc/80?img=33"
                alt="Community supporter"
              />
            </div>
            <span>
              {t('hero.socialProof', {
                defaultValue: 'Over 12,000 people have joined our mission.',
              })}
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}
