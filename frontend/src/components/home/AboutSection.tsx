import { useTranslation } from 'react-i18next'

export function AboutSection() {
  const { t } = useTranslation('home')

  return (
    <section id="about" className="max-w-7xl mx-auto px-6 lg:px-10 py-24 grid lg:grid-cols-[1fr_1.3fr] gap-12 lg:gap-16 items-center font-sans">
      <div>
        <p className="uppercase tracking-[.2em] text-xs font-bold text-earth">
          {t('about.eyebrow', { defaultValue: 'Why we exist' })}
        </p>
        <h2 className="serif text-4xl md:text-5xl leading-tight mt-4 text-ink dark:text-cream">
          {t('about.titlePart1', { defaultValue: 'Hope grows when we ' })}
          <span className="text-forest">
            {t('about.titleHighlight', { defaultValue: 'grow together.' })}
          </span>
        </h2>
      </div>

      <div>
        <p className="text-xl leading-9 text-ink/70 dark:text-cream/80">
          {t('about.description', {
            defaultValue:
              'Rooted Together believes every person deserves the chance to thrive. We listen first, work alongside local leaders, and turn generous support into practical, lasting solutions.',
          })}
        </p>
        
        <div className="mt-7 flex items-center gap-3 text-forest font-semibold">
          <span className="w-10 h-px bg-earth" />
          <span>{t('about.motto', { defaultValue: 'Community-led. Always.' })}</span>
        </div>
      </div>
    </section>
  )
}
