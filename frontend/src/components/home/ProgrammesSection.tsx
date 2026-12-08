import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Programme } from '@/types/content'
import { ROUTES } from '@/routes/route-paths'
import { formatDate } from '@/utils/format'
import {
  Calendar,
  MapPin,
  Building2,
  Loader2,
  ArrowRight,
  Sparkles,
} from 'lucide-react'

interface ProgrammesSectionProps {
  programmes: Programme[]
  isLoading: boolean
}

export function ProgrammesSection({ programmes, isLoading }: ProgrammesSectionProps) {
  const { t } = useTranslation('home')

  return (
    <section id="programmes" className="py-20 bg-[#EFF5ED] dark:bg-[#151C17] border-y border-[#DEC0B7] dark:border-[#2C362F] font-inter">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto space-y-3 mb-14">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#BCEECF] text-[#224F39] text-xs font-bold tracking-wide">
            <Sparkles className="w-3.5 h-3.5 text-[#224F39]" />
            <span>{t('programmes.badge')}</span>
          </div>

          <h2 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-[#171D18] dark:text-[#ECF2EA]">
            {t('programmes.title')}
          </h2>

          <div className="w-16 h-0.5 bg-[#DEC0B7] dark:bg-[#3A453C] mx-auto my-3" />

          <p className="text-base text-[#57423B] dark:text-[#A1B0A4] max-w-2xl mx-auto leading-relaxed">
            {t('programmes.description')}
          </p>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-16 space-y-3">
            <Loader2 className="h-8 w-8 animate-spin text-[#9F3C16]" />
            <p className="font-inter text-xs text-[#57423B] dark:text-[#A1B0A4]">{t('programmes.badge')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {programmes.map((p) => (
              <div
                key={p.id}
                className="rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] p-6 flex flex-col justify-between hover:shadow-md hover:border-[#9F3C16] transition-all group shadow-xs"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 text-[#3A674F] dark:text-[#BCEECF] font-bold bg-[#EFF5ED] dark:bg-[#202821] px-2.5 py-1 rounded-lg">
                      <Calendar className="h-3.5 w-3.5 text-[#3A674F]" />
                      <span>{p.startDate ? formatDate(p.startDate).split(' ')[1] || p.startDate : t('programmes.upcoming')}</span>
                    </span>
                    <span className="text-[11px] font-bold text-[#9F3C16] dark:text-[#FFB59C] uppercase tracking-wider">
                      {p.category}
                    </span>
                  </div>

                  <h3 className="font-serif text-lg font-bold text-[#171D18] dark:text-[#ECF2EA] line-clamp-2 group-hover:text-[#9F3C16] dark:group-hover:text-[#FFB59C] transition-colors leading-snug">
                    {p.title}
                  </h3>

                  <p className="text-sm text-[#57423B] dark:text-[#A1B0A4] line-clamp-3 leading-relaxed font-normal">
                    {p.description}
                  </p>

                  <div className="space-y-2 pt-2 text-xs text-[#57423B] dark:text-[#A1B0A4] border-t border-[#DEC0B7] dark:border-[#2C362F]">
                    {p.location && (
                      <div className="flex items-center gap-1.5 text-xs">
                        <MapPin className="h-3.5 w-3.5 text-[#3A674F] shrink-0" />
                        <span className="truncate">{p.location}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 text-xs">
                      <Building2 className="h-3.5 w-3.5 text-[#3A674F] shrink-0" />
                      <span className="truncate">{p.ngoName}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-6 grid grid-cols-2 gap-3">
                  <Link
                    to={ROUTES.DONATE}
                    className="py-2.5 text-center bg-[#EFF5ED] dark:bg-[#202821] border border-[#DEC0B7] dark:border-[#2C362F] hover:border-[#3A674F] text-[#171D18] dark:text-[#ECF2EA] text-xs font-semibold uppercase tracking-wider rounded-xl transition-colors"
                  >
                    {t('programmes.learnMore')}
                  </Link>
                  <Link
                    to={ROUTES.DONATE}
                    className="py-2.5 text-center bg-[#9F3C16] hover:bg-[#BF542C] text-white text-xs font-bold uppercase tracking-wider rounded-xl transition-all inline-flex items-center justify-center gap-1.5 shadow-xs"
                  >
                    <span>{t('hero.donateNow')}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-white" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="text-center pt-10">
          <Link
            to={ROUTES.PROGRAMMES}
            className="inline-flex items-center gap-2 px-8 py-3.5 bg-white dark:bg-[#1A221C] hover:bg-[#EFF5ED] dark:hover:bg-[#202821] text-[#3A674F] dark:text-[#BCEECF] border border-[#3A674F] dark:border-[#BCEECF] text-xs font-bold uppercase tracking-wider rounded-xl shadow-xs transition-all"
          >
            <span>{t('programmes.viewAll', { defaultValue: 'Xem Tất Cả Các Chương Trình Thiện Nguyện' })}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  )
}
