import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Ngo } from '@/types/content'
import { ROUTES } from '@/routes/route-paths'
import {
  Building2,
  ExternalLink,
  Loader2,
  ArrowRight,
  Sparkles,
  ShieldCheck,
} from 'lucide-react'

interface PartnersSectionProps {
  ngos: Ngo[]
  isLoading: boolean
}

export function PartnersSection({ ngos, isLoading }: PartnersSectionProps) {
  const { t } = useTranslation('home')

  return (
    <section id="partners" className="py-20 bg-[#F5FBF3] dark:bg-[#121713] border-t border-b border-[#DEC0B7] dark:border-[#2C362F] font-inter">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto space-y-3 mb-14">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#BCEECF] text-[#224F39] text-xs font-bold tracking-wide">
            <Sparkles className="w-3.5 h-3.5 text-[#224F39]" />
            <span>{t('partners.badge')}</span>
          </div>

          <h2 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-[#171D18] dark:text-[#ECF2EA]">
            {t('partners.title')}
          </h2>

          <div className="w-16 h-0.5 bg-[#DEC0B7] dark:bg-[#3A453C] mx-auto my-3" />

          <p className="text-base text-[#57423B] dark:text-[#A1B0A4] max-w-2xl mx-auto leading-relaxed">
            {t('partners.description')}
          </p>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-12 space-y-3">
            <Loader2 className="h-8 w-8 animate-spin text-[#9F3C16]" />
            <p className="font-inter text-xs text-[#57423B] dark:text-[#A1B0A4]">{t('partners.badge')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {ngos.map((ngo) => (
              <div
                key={ngo.id}
                className="rounded-2xl border border-[#DEC0B7] dark:border-[#2C362F] bg-white dark:bg-[#1A221C] p-7 flex flex-col justify-between hover:shadow-md hover:border-[#9F3C16] transition-all group shadow-xs"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="w-12 h-12 rounded-xl bg-[#EFF5ED] dark:bg-[#202821] flex items-center justify-center text-[#3A674F] dark:text-[#BCEECF]">
                      <Building2 className="h-6 w-6" />
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#224F39] bg-[#BCEECF] px-2.5 py-0.5 rounded-full">
                      <ShieldCheck className="w-3 h-3 text-[#224F39]" />
                      <span>{t('partners.verified')}</span>
                    </span>
                  </div>

                  <div>
                    <h3 className="font-serif text-xl font-bold text-[#171D18] dark:text-[#ECF2EA] group-hover:text-[#9F3C16] dark:group-hover:text-[#FFB59C] transition-colors">
                      {ngo.name}
                    </h3>
                    <p className="text-sm text-[#57423B] dark:text-[#A1B0A4] mt-2 line-clamp-3 leading-relaxed font-normal">
                      {ngo.description || t('partners.verified')}
                    </p>
                  </div>

                  {/* Lĩnh vực hoạt động */}
                  {ngo.causes && ngo.causes.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-2">
                      {ngo.causes.map((c) => (
                        <span
                          key={c.causeId}
                          className="text-[11px] font-semibold bg-[#EFF5ED] text-[#3A674F] dark:bg-[#202821] dark:text-[#BCEECF] px-2.5 py-0.5 rounded-lg border border-[#DEC0B7]/50"
                        >
                          {c.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-6 border-t border-[#DEC0B7] dark:border-[#2C362F] mt-4 flex items-center justify-between">
                  <span className="text-xs text-[#57423B] dark:text-[#A1B0A4]">
                    {ngo.totalProgrammesCount} programmes
                  </span>
                  {ngo.website && (
                    <a
                      href={ngo.website}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#3A674F] dark:text-[#BCEECF] hover:text-[#9F3C16] uppercase tracking-wider transition-colors"
                    >
                      <span>Website</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="text-center pt-10">
          <Link
            to={ROUTES.PARTNERS}
            className="inline-flex items-center gap-2 px-8 py-3.5 bg-white dark:bg-[#1A221C] hover:bg-[#EFF5ED] dark:hover:bg-[#202821] text-[#3A674F] dark:text-[#BCEECF] border border-[#3A674F] dark:border-[#BCEECF] text-xs font-bold uppercase tracking-wider rounded-xl shadow-xs transition-all"
          >
            <span>{t('partners.viewAll', { defaultValue: 'Xem Toàn Bộ Mạng Lưới Đối Tác NGO' })}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  )
}
