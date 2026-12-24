import { Link } from 'react-router-dom'
import { ROUTES } from '@/routes/route-paths'
import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export function CallToActionSection() {
  const { t } = useTranslation('home')

  return (
    <section id="involved" className="mx-6 lg:mx-10 rounded-3xl overflow-hidden bg-[#dbe9dc] dark:bg-[#18281F] relative font-sans my-12 border border-sage/60 dark:border-white/10 shadow-sm">
      <div className="max-w-7xl mx-auto px-8 lg:px-16 py-16 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
        <div>
          <p className="uppercase tracking-[.2em] text-xs font-bold text-earth">
            {t('involved.eyebrow', { defaultValue: 'Your time matters' })}
          </p>
          <h2 className="serif text-3xl sm:text-4xl mt-3 text-ink dark:text-cream leading-tight">
            {t('involved.titlePart1', { defaultValue: 'Bring your best self' })}<br className="hidden sm:inline" /> {t('involved.titlePart2', { defaultValue: 'to the work.' })}
          </h2>
          <p className="text-ink/70 dark:text-cream/70 mt-4 max-w-lg text-base">
            {t('involved.description', {
              defaultValue: 'Whether you have an hour, a skill, or a story to share, there’s a place for you here.',
            })}
          </p>
        </div>

        <Link
          id="join-team-btn"
          to={ROUTES.PROGRAMMES}
          className="shrink-0 rounded-full bg-forest text-white px-7 py-4 font-semibold hover:bg-ink transition inline-flex items-center gap-2 shadow-lg shadow-forest/20"
        >
          <span>{t('involved.button', { defaultValue: 'Join our team' })}</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </section>
  )
}
