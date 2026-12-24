import { isAxiosError } from 'axios'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Clock, FileText, Globe, Heart, Loader2, Sparkles } from 'lucide-react'
import { useAboutPageQuery } from '@/pages/content/useContentQuery'
import { ROUTES } from '@/routes/route-paths'
import { formatDate } from '@/utils/format'
import { SimpleMarkdown } from '@/components/common/SimpleMarkdown'

/**
 * Trang hiển thị nội dung động của một trang con About Us từ CMS (FR-04).
 * Route: /about/:slug — nội dung do Admin biên tập qua AboutPagesController.
 */
export function AboutCmsPage() {
  const { t } = useTranslation('pages')
  const { slug } = useParams<{ slug: string }>()
  const { data: page, isLoading, error, refetch } = useAboutPageQuery(slug)
  const notFound = isAxiosError(error) && error.response?.status === 404

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-sm text-[#57423B] dark:text-[#A1B0A4] bg-[#F5FBF3] dark:bg-[#111612]">
        <Loader2 className="h-6 w-6 animate-spin text-[#9F3C16]" aria-hidden="true" />
        <p className="font-medium">{t('aboutCms.loading')}</p>
      </div>
    )
  }

  if (error || !page) {
    return (
      <div className="min-h-[70vh] bg-[#F5FBF3] dark:bg-[#111612] flex items-center justify-center px-4 py-20">
        <div role="alert" className="mx-auto max-w-md rounded-3xl border border-[#DEC0B7] bg-white p-8 sm:p-10 text-center shadow-lg dark:border-[#2C362F] dark:bg-[#1A221C]">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#EFF5ED] dark:bg-[#224F39]/30 flex items-center justify-center text-[#9F3C16] dark:text-[#FFB59C] mb-4">
            <FileText className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="font-serif text-2xl font-bold text-[#171D18] dark:text-[#ECF2EA]">
            {t(notFound ? 'aboutCms.notFoundTitle' : 'aboutCms.unavailableTitle')}
          </h1>
          <p className="mt-2 text-sm text-[#57423B] dark:text-[#A1B0A4] leading-relaxed">
            {t(notFound ? 'aboutCms.notFoundDesc' : 'aboutCms.unavailableDesc')}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {!notFound && (
              <button
                type="button"
                onClick={() => void refetch()}
                className="rounded-xl border border-current px-5 py-2.5 text-sm font-semibold"
              >
                {t('errors:general.retry')}
              </button>
            )}
            <Link
              to={ROUTES.ABOUT}
              className="inline-flex items-center gap-2 rounded-xl bg-[#224F39] hover:bg-[#1B402E] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('aboutCms.backToAbout')}</span>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F5FBF3] dark:bg-[#111612] text-[#171D18] dark:text-[#ECF2EA] transition-colors duration-500 font-sans">
      {/* 1. Hero / Header Banner */}
      <section className="relative overflow-hidden border-b border-[#DEC0B7] bg-[#EFF5ED] dark:border-[#2C362F] dark:bg-[#151D16]">
        {page.bannerUrl ? (
          <div className="relative h-64 sm:h-80 w-full overflow-hidden">
            <img
              src={page.bannerUrl}
              alt={page.title}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#151D16] via-[#151D16]/50 to-transparent" />
            <div className="absolute inset-0 flex flex-col justify-end max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
              <Link
                to={ROUTES.ABOUT}
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#BCEECF] hover:text-white transition-colors mb-3 w-fit"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('aboutCms.breadcrumbAbout')}</span>
              </Link>
              <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-white">
                {page.title}
              </h1>
              <div className="flex items-center gap-4 mt-3 text-xs text-[#EFF5ED]/80 font-mono">
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#BCEECF]" />
                  {t('aboutCms.updatedAt')} {formatDate(page.updatedAt)}
                </span>
                <span>·</span>
                <span className="flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-[#BCEECF]" />
                  /{page.slug}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-16 sm:py-20 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <Link
              to={ROUTES.ABOUT}
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#9F3C16] hover:underline dark:text-[#FFB59C] mb-4"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('aboutCms.breadcrumbAbout')}</span>
            </Link>
            <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#171D18] dark:text-[#ECF2EA]">
              {page.title}
            </h1>
            <div className="flex items-center gap-4 mt-3 text-xs text-[#57423B] dark:text-[#A1B0A4] font-mono">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#3A674F] dark:text-[#BCEECF]" />
                {t('aboutCms.updatedAt')} {formatDate(page.updatedAt)}
              </span>
              <span>·</span>
              <span>/{page.slug}</span>
            </div>
          </div>
        )}
      </section>

      {/* 2. Main Article Body */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <article className="rounded-3xl border border-[#DEC0B7] bg-white p-6 sm:p-10 shadow-xs dark:border-[#2C362F] dark:bg-[#1A221C]">
          <SimpleMarkdown content={page.content} />

          {/* Navigation / Action Footer */}
          <div className="mt-12 pt-8 border-t border-[#DEC0B7] dark:border-[#2C362F] flex flex-col sm:flex-row items-center justify-between gap-4">
            <Link
              to={ROUTES.ABOUT}
              className="inline-flex items-center gap-2 rounded-xl border border-[#DEC0B7] bg-[#EFF5ED] px-4 py-2.5 text-xs font-semibold text-[#224F39] hover:bg-[#BCEECF]/30 dark:border-[#2C362F] dark:bg-[#151D16] dark:text-[#BCEECF] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{t('aboutCms.exploreOthers')}</span>
            </Link>

            <div className="flex items-center gap-3">
              <Link
                to={ROUTES.CAMPAIGNS}
                className="inline-flex items-center gap-2 rounded-xl border border-[#DEC0B7] bg-white px-4 py-2.5 text-xs font-semibold text-[#57423B] hover:text-[#171D18] hover:bg-[#F5FBF3] dark:border-[#2C362F] dark:bg-[#151D16] dark:text-[#A1B0A4] transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#3A674F]" />
                <span>{t('aboutCms.exploreCampaigns')}</span>
              </Link>

              <Link
                to={ROUTES.DONATE}
                className="inline-flex items-center gap-2 rounded-xl bg-[#9F3C16] hover:bg-[#822801] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
              >
                <Heart className="h-3.5 w-3.5 fill-white" />
                <span>{t('aboutCms.donateNow')}</span>
              </Link>
            </div>
          </div>
        </article>
      </main>
    </div>
  )
}
export default AboutCmsPage
