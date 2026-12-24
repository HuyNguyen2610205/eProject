import { useTranslation } from 'react-i18next'

export interface ImpactStatisticsProps {
  causesCount?: number
  ngosCount?: number
  programmesCount?: number
}

export function ImpactStatistics(_props?: ImpactStatisticsProps) {
  const { t } = useTranslation('home')

  return (
    <section className="bg-forest text-white py-20 font-sans">
      <div className="max-w-7xl mx-auto px-6 lg:px-10 grid grid-cols-2 lg:grid-cols-4 gap-10 text-center">
        <div>
          <p className="serif text-5xl">24k+</p>
          <p className="text-white/65 mt-2 text-sm">{t('stats.livesChanged', { defaultValue: 'Lives changed' })}</p>
        </div>
        <div>
          <p className="serif text-5xl">186</p>
          <p className="text-white/65 mt-2 text-sm">{t('stats.projectsCompleted', { defaultValue: 'Projects completed' })}</p>
        </div>
        <div>
          <p className="serif text-5xl">8.4k</p>
          <p className="text-white/65 mt-2 text-sm">{t('stats.communityMembers', { defaultValue: 'Community members' })}</p>
        </div>
        <div>
          <p className="serif text-5xl">$1.2m</p>
          <p className="text-white/65 mt-2 text-sm">{t('stats.fundsRaised', { defaultValue: 'Funds raised' })}</p>
        </div>
      </div>
    </section>
  )
}
