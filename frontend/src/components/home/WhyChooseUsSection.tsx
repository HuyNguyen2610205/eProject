import { useTranslation } from 'react-i18next'
import {
  Heart,
  Compass,
  Users2,
  Share2,
  Sparkles,
} from 'lucide-react'

export function WhyChooseUsSection() {
  const { t } = useTranslation('home')

  const features = [
    {
      index: '01',
      icon: Heart,
      title: t('whyChooseUs.reason1Title'),
      desc: t('whyChooseUs.reason1Desc'),
    },
    {
      index: '02',
      icon: Compass,
      title: t('whyChooseUs.reason2Title'),
      desc: t('whyChooseUs.reason2Desc'),
    },
    {
      index: '03',
      icon: Users2,
      title: t('whyChooseUs.reason3Title'),
      desc: t('whyChooseUs.reason3Desc'),
    },
    {
      index: '04',
      icon: Share2,
      title: t('whyChooseUs.reason4Title'),
      desc: t('whyChooseUs.reason4Desc'),
    },
  ]

  return (
    <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 font-inter">
      <div className="text-center max-w-3xl mx-auto space-y-3 mb-14">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#BCEECF] text-[#224F39] text-xs font-bold tracking-wide">
          <Sparkles className="w-3.5 h-3.5 text-[#224F39]" />
          <span>{t('whyChooseUs.badge')}</span>
        </div>

        <h2 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-[#171D18] dark:text-[#ECF2EA]">
          {t('whyChooseUs.title')}
        </h2>

        <div className="w-16 h-0.5 bg-[#DEC0B7] dark:bg-[#3A453C] mx-auto my-3" />

        <p className="text-base text-[#57423B] dark:text-[#A1B0A4] max-w-2xl mx-auto leading-relaxed">
          {t('whyChooseUs.description')}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {features.map((f, idx) => {
          const Icon = f.icon
          return (
            <div
              key={idx}
              className="p-7 rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] hover:border-[#9F3C16] hover:shadow-md transition-all flex flex-col justify-between group shadow-xs"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-xl bg-[#EFF5ED] dark:bg-[#202821] flex items-center justify-center text-[#3A674F] dark:text-[#BCEECF] group-hover:scale-105 transition-transform">
                    <Icon className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-bold text-[#3A674F] dark:text-[#BCEECF] px-2 py-0.5 rounded-full bg-[#BCEECF]/50 dark:bg-[#224F39]">
                    {f.index}
                  </span>
                </div>

                <h3 className="font-serif text-base font-bold text-[#171D18] dark:text-[#ECF2EA] group-hover:text-[#9F3C16] dark:group-hover:text-[#FFB59C] transition-colors">
                  {f.title}
                </h3>

                <p className="text-sm text-[#57423B] dark:text-[#A1B0A4] leading-relaxed font-normal">
                  {f.desc}
                </p>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
