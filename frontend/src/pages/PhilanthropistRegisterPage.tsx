import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Sparkles,
  ShieldCheck,
  Award,
  Clock,
  ArrowRight,
  ArrowLeft,
  Building2,
  BadgeCheck,
  Globe,
  Info,
  Lock,
  Loader2,
  FileCheck2,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/context/useAuth'
import { ErrorState } from '@/components/common/ErrorState'
import { queryKeys } from '@/constants/queryKeys'
import { adminService } from '@/services/adminService'
import { ROUTES } from '@/routes/route-paths'

export function PhilanthropistRegisterPage() {
  const { t, i18n } = useTranslation('pages')
  const dateLocale = i18n.language.startsWith('en') ? 'en-US' : 'vi-VN'
  const { user } = useAuth()
  const navigate = useNavigate()

  const [organizationName, setOrganizationName] = useState('')
  const [taxIdOrIdentityNumber, setTaxIdOrIdentityNumber] = useState('')
  const [bio, setBio] = useState('')
  const [websiteOrSocialUrl, setWebsiteOrSocialUrl] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const isAlreadyPhilanthropist = (user?.roles ?? []).some(
    (r) => r.toLowerCase() === 'philanthropist'
  )

  const queryClient = useQueryClient()
  const applicationKey = queryKeys.philanthropist.application(user?.userId)
  const application = useQuery({
    queryKey: applicationKey,
    meta: { accountScoped: true },
    queryFn: async () => {
      const res = await adminService.getMyPhilanthropistRequestStatus()
      if (!res.success) throw new Error(res.message)
      return res.data
    },
    enabled: !isAlreadyPhilanthropist,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  })
  const existingRequest = application.data

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!bio.trim()) {
      toast.error(t('philanthropistRegister.toastBioRequired'))
      return
    }

    setIsSubmitting(true)
    try {
      const res = await adminService.submitPhilanthropistRequest({
        organizationName: organizationName.trim() || undefined,
        taxIdOrIdentityNumber: taxIdOrIdentityNumber.trim() || undefined,
        bio: bio.trim(),
        websiteOrSocialUrl: websiteOrSocialUrl.trim() || undefined,
      })

      if (res.success && res.data) {
        toast.success(res.message || t('philanthropistRegister.toastSuccess'))
        queryClient.setQueryData(applicationKey, res.data)
      } else {
        toast.error(res.message || t('philanthropistRegister.toastError'))
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || t('philanthropistRegister.toastError')
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-cream text-ink font-sans pb-24 dark:bg-[#121713] dark:text-[#ECF2EA] transition-colors">
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 lg:pt-12">
        {/* Top Breadcrumb & Back Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-medium text-ink/60 dark:text-cream/60">
            <Link to={ROUTES.HOME} className="hover:text-forest transition-colors">
              {t('philanthropistRegister.breadcrumbHome')}
            </Link>
            <span>/</span>
            <Link to={ROUTES.PROFILE} className="hover:text-forest transition-colors">
              {t('philanthropistRegister.breadcrumbProfile')}
            </Link>
            <span>/</span>
            <span className="text-forest dark:text-leaf font-semibold">
              {t('philanthropistRegister.breadcrumbCurrent')}
            </span>
          </nav>

          <Link
            to={ROUTES.PROFILE}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-sage dark:border-white/15 bg-white dark:bg-[#1A231E] hover:border-forest/40 hover:bg-sage/40 dark:hover:bg-white/5 text-xs font-semibold text-ink dark:text-cream transition-all"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('philanthropistRegister.backToProfile')}</span>
          </Link>
        </div>

        {/* 12-Column Editorial Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Sticky Column (5 cols): Editorial Mission & Verification Timeline */}
          <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
            <section className="relative rounded-3xl bg-gradient-to-br from-ink via-[#1E3E30] to-forest text-white p-8 sm:p-9 overflow-hidden shadow-xl">
              <div className="absolute -top-20 -right-20 w-64 h-64 bg-earth/20 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute -bottom-24 -left-16 w-56 h-56 bg-leaf/20 rounded-full blur-3xl pointer-events-none" />

              <div className="relative z-10">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-earth/20 text-[#E2BD96] text-[11px] font-bold uppercase tracking-wider border border-earth/30 mb-5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{t('philanthropistRegister.heroBadge')}</span>
                </div>

                <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
                  {t('philanthropistRegister.heroTitle')}
                </h1>

                <p className="text-sm text-white/80 mt-4 leading-relaxed">
                  {t('philanthropistRegister.heroDesc')}
                </p>

                {/* 3-Step Verification Process */}
                <div className="mt-8 pt-6 border-t border-white/15 space-y-4">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-[#E2BD96]">
                    {t('philanthropistRegister.processHeading')}
                  </p>

                  <div className="flex items-start gap-3.5">
                    <span className="w-7 h-7 rounded-full bg-white/15 border border-white/25 text-xs font-bold grid place-items-center shrink-0">
                      01
                    </span>
                    <div>
                      <p className="text-xs font-bold text-white">
                        {t('philanthropistRegister.step1Title')}
                      </p>
                      <p className="text-[11px] text-white/70 mt-0.5">
                        {t('philanthropistRegister.step1Desc')}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <span className="w-7 h-7 rounded-full bg-white/15 border border-white/25 text-xs font-bold grid place-items-center shrink-0">
                      02
                    </span>
                    <div>
                      <p className="text-xs font-bold text-white">
                        {t('philanthropistRegister.step2Title')}
                      </p>
                      <p className="text-[11px] text-white/70 mt-0.5">
                        {t('philanthropistRegister.step2Desc')}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <span className="w-7 h-7 rounded-full bg-earth text-ink text-xs font-bold grid place-items-center shrink-0">
                      03
                    </span>
                    <div>
                      <p className="text-xs font-bold text-white">
                        {t('philanthropistRegister.step3Title')}
                      </p>
                      <p className="text-[11px] text-white/70 mt-0.5">
                        {t('philanthropistRegister.step3Desc')}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Compact 3 Value Pillars */}
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3">
              <div className="bg-white dark:bg-[#1A231E] rounded-2xl p-4 border border-sage dark:border-white/10 flex items-start gap-3.5 shadow-sm">
                <div className="w-10 h-10 rounded-xl bg-sage dark:bg-forest/20 text-forest dark:text-leaf grid place-items-center shrink-0">
                  <FileCheck2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xs font-bold text-ink dark:text-cream">
                    {t('philanthropistRegister.pillar1Title')}
                  </h2>
                  <p className="text-[11px] text-ink/65 dark:text-cream/65 mt-0.5 leading-relaxed">
                    {t('philanthropistRegister.pillar1Desc')}
                  </p>
                </div>
              </div>

              <div className="bg-white dark:bg-[#1A231E] rounded-2xl p-4 border border-sage dark:border-white/10 flex items-start gap-3.5 shadow-sm">
                <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-[#B88655] dark:text-amber-400 grid place-items-center shrink-0">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xs font-bold text-ink dark:text-cream">
                    {t('philanthropistRegister.pillar2Title')}
                  </h2>
                  <p className="text-[11px] text-ink/65 dark:text-cream/65 mt-0.5 leading-relaxed">
                    {t('philanthropistRegister.pillar2Desc')}
                  </p>
                </div>
              </div>

              <div className="bg-white dark:bg-[#1A231E] rounded-2xl p-4 border border-sage dark:border-white/10 flex items-start gap-3.5 shadow-sm">
                <div className="w-10 h-10 rounded-xl bg-sage dark:bg-forest/20 text-forest dark:text-leaf grid place-items-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xs font-bold text-ink dark:text-cream">
                    {t('philanthropistRegister.pillar3Title')}
                  </h2>
                  <p className="text-[11px] text-ink/65 dark:text-cream/65 mt-0.5 leading-relaxed">
                    {t('philanthropistRegister.pillar3Desc')}
                  </p>
                </div>
              </div>
            </div>
          </aside>

          {/* Right Main Column (7 cols): Runtime States & Application Form */}
          <section className="lg:col-span-7">
            {application.isLoading ? (
              <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-12 text-center border border-sage dark:border-white/10 shadow-sm">
                <Loader2 className="w-8 h-8 animate-spin mx-auto text-forest mb-3" />
                <p className="text-xs text-ink/60 dark:text-cream/60">
                  {t('philanthropistRegister.loadingStatus')}
                </p>
              </div>
            ) : isAlreadyPhilanthropist ? (
              <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-8 sm:p-12 text-center border border-amber-300 dark:border-amber-700 shadow-sm">
                <div className="w-16 h-16 rounded-3xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 grid place-items-center mx-auto mb-4">
                  <Sparkles className="w-8 h-8" />
                </div>
                <h2 className="font-serif text-2xl font-bold text-ink dark:text-cream">
                  {t('philanthropistRegister.alreadyTitle')}
                </h2>
                <p className="text-xs text-ink/70 dark:text-cream/70 max-w-md mx-auto mt-2 leading-relaxed">
                  {t('philanthropistRegister.alreadyDesc')}
                </p>
                <div className="mt-6 flex justify-center">
                  <button
                    type="button"
                    onClick={() => navigate(ROUTES.PHILANTHROPIST_HUB)}
                    className="px-8 py-3.5 bg-forest hover:bg-ink text-white font-bold text-xs uppercase tracking-wider rounded-full shadow-md flex items-center gap-2 cursor-pointer transition-all"
                  >
                    <span>{t('philanthropistRegister.openHubBtn')}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : application.isError ? (
              <ErrorState
                message={t('philanthropistRegister.statusError')}
                onRetry={() => void application.refetch()}
              />
            ) : existingRequest?.status === 'Pending' ? (
              <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-8 sm:p-12 border border-amber-200 dark:border-amber-800 shadow-sm text-center">
                <div className="w-16 h-16 rounded-3xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 grid place-items-center mx-auto mb-4">
                  <Clock className="w-8 h-8 animate-pulse" />
                </div>
                <h2 className="font-serif text-2xl font-bold text-ink dark:text-cream">
                  {t('philanthropistRegister.pendingTitle')}
                </h2>
                <p className="text-xs text-ink/70 dark:text-cream/70 max-w-md mx-auto mt-2 leading-relaxed">
                  {t('philanthropistRegister.pendingDesc', {
                    date: new Date(existingRequest.createdAt).toLocaleString(dateLocale),
                  })}
                </p>
                <div className="mt-6 p-5 max-w-lg mx-auto rounded-2xl bg-cream/60 dark:bg-white/5 border border-sage dark:border-white/10 text-left text-xs space-y-2">
                  <p>
                    <span className="font-bold text-ink/60 dark:text-cream/60">
                      {t('philanthropistRegister.pendingOrgLabel')}
                    </span>{' '}
                    {existingRequest.organizationName || t('philanthropistRegister.pendingIndividual')}
                  </p>
                  <p>
                    <span className="font-bold text-ink/60 dark:text-cream/60">
                      {t('philanthropistRegister.pendingBioLabel')}
                    </span>{' '}
                    {existingRequest.bio}
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-7 sm:p-10 border border-sage dark:border-white/10 shadow-sm">
                {existingRequest?.status === 'Rejected' && (
                  <div
                    role="status"
                    className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-100"
                  >
                    <h2 className="font-bold">{t('philanthropistRegister.rejectedTitle')}</h2>
                    <p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere]">
                      {existingRequest.adminNotes?.trim() || t('philanthropistRegister.noReason')}
                    </p>
                    <p className="mt-2">{t('philanthropistRegister.reapply')}</p>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-6 border-b border-sage dark:border-white/10">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-widest text-forest dark:text-leaf">
                      {t('philanthropistRegister.formEyebrow')}
                    </span>
                    <h2 className="font-serif text-2xl font-bold text-ink dark:text-cream mt-1">
                      {t('philanthropistRegister.formTitle')}
                    </h2>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sage/50 dark:bg-forest/20 text-forest dark:text-leaf text-[11px] font-semibold border border-sage dark:border-forest/30">
                    <Lock className="w-3 h-3" />
                    <span>{t('philanthropistRegister.sslBadge')}</span>
                  </span>
                </div>

                <form onSubmit={handleSubmit} className="mt-7 space-y-7">
                  {/* Group 1: Identity & Organization */}
                  <div className="space-y-5">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-forest text-white text-[11px] font-bold grid place-items-center">
                        1
                      </span>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-ink dark:text-cream">
                        {t('philanthropistRegister.section1Title')}
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="philanthropist-org"
                          className="flex items-center justify-between text-xs font-semibold text-ink dark:text-cream mb-2"
                        >
                          <span>{t('philanthropistRegister.orgLabel')}</span>
                          <span className="text-[10px] font-medium text-ink/50 dark:text-cream/50 bg-cream dark:bg-white/10 px-2 py-0.5 rounded-full">
                            {t('philanthropistRegister.optionalTag')}
                          </span>
                        </label>
                        <div className="relative">
                          <Building2 className="w-4 h-4 text-ink/40 dark:text-cream/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            id="philanthropist-org"
                            type="text"
                            placeholder={t('philanthropistRegister.orgPlaceholder')}
                            value={organizationName}
                            onChange={(e) => setOrganizationName(e.target.value)}
                            className="w-full pl-10 pr-4 py-3 bg-cream/40 dark:bg-black/20 rounded-xl text-xs text-ink dark:text-cream placeholder:text-ink/40 dark:placeholder:text-cream/40 outline-none border border-sage dark:border-white/10 focus:border-forest focus:bg-white dark:focus:bg-black/30 focus:ring-2 focus:ring-forest/15 transition"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="philanthropist-tax"
                          className="flex items-center justify-between text-xs font-semibold text-ink dark:text-cream mb-2"
                        >
                          <span>{t('philanthropistRegister.taxLabel')}</span>
                          <span className="text-[10px] font-medium text-ink/50 dark:text-cream/50 bg-cream dark:bg-white/10 px-2 py-0.5 rounded-full">
                            {t('philanthropistRegister.optionalTag')}
                          </span>
                        </label>
                        <div className="relative">
                          <BadgeCheck className="w-4 h-4 text-ink/40 dark:text-cream/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            id="philanthropist-tax"
                            type="text"
                            placeholder={t('philanthropistRegister.taxPlaceholder')}
                            value={taxIdOrIdentityNumber}
                            onChange={(e) => setTaxIdOrIdentityNumber(e.target.value)}
                            className="w-full pl-10 pr-4 py-3 bg-cream/40 dark:bg-black/20 rounded-xl text-xs text-ink dark:text-cream placeholder:text-ink/40 dark:placeholder:text-cream/40 outline-none border border-sage dark:border-white/10 focus:border-forest focus:bg-white dark:focus:bg-black/30 focus:ring-2 focus:ring-forest/15 transition"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="philanthropist-url"
                        className="flex items-center justify-between text-xs font-semibold text-ink dark:text-cream mb-2"
                      >
                        <span>{t('philanthropistRegister.urlLabel')}</span>
                        <span className="text-[10px] font-medium text-ink/50 dark:text-cream/50 bg-cream dark:bg-white/10 px-2 py-0.5 rounded-full">
                          {t('philanthropistRegister.optionalTag')}
                        </span>
                      </label>
                      <div className="relative">
                        <Globe className="w-4 h-4 text-ink/40 dark:text-cream/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="philanthropist-url"
                          type="url"
                          placeholder={t('philanthropistRegister.urlPlaceholder')}
                          value={websiteOrSocialUrl}
                          onChange={(e) => setWebsiteOrSocialUrl(e.target.value)}
                          className="w-full pl-10 pr-4 py-3 bg-cream/40 dark:bg-black/20 rounded-xl text-xs text-ink dark:text-cream placeholder:text-ink/40 dark:placeholder:text-cream/40 outline-none border border-sage dark:border-white/10 focus:border-forest focus:bg-white dark:focus:bg-black/30 focus:ring-2 focus:ring-forest/15 transition"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Group 2: Bio */}
                  <div className="pt-6 border-t border-sage dark:border-white/10 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-forest text-white text-[11px] font-bold grid place-items-center">
                          2
                        </span>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-ink dark:text-cream">
                          {t('philanthropistRegister.section2Title')}
                        </h3>
                      </div>
                      <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-2.5 py-0.5 rounded-full">
                        {t('philanthropistRegister.requiredTag')}
                      </span>
                    </div>

                    <div>
                      <label htmlFor="philanthropist-bio" className="sr-only">
                        {t('philanthropistRegister.bioSrLabel')}
                      </label>
                      <textarea
                        id="philanthropist-bio"
                        required
                        rows={5}
                        placeholder={t('philanthropistRegister.bioPlaceholder')}
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        className="w-full p-4 bg-cream/40 dark:bg-black/20 rounded-2xl text-xs text-ink dark:text-cream placeholder:text-ink/40 dark:placeholder:text-cream/40 outline-none border border-sage dark:border-white/10 focus:border-forest focus:bg-white dark:focus:bg-black/30 focus:ring-2 focus:ring-forest/15 transition leading-relaxed"
                      />
                      <p className="text-[11px] text-ink/60 dark:text-cream/60 mt-2 flex items-center gap-1.5">
                        <Info className="w-3.5 h-3.5 text-forest dark:text-leaf shrink-0" />
                        <span>{t('philanthropistRegister.bioHint')}</span>
                      </p>
                    </div>
                  </div>

                  {/* Submit Action Bar */}
                  <div className="pt-6 border-t border-sage dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <p className="text-[11px] text-ink/55 dark:text-cream/55 leading-relaxed max-w-sm">
                      {t('philanthropistRegister.privacyNote')}
                    </p>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-7 py-3.5 bg-forest hover:bg-ink text-white font-bold text-xs uppercase tracking-wider rounded-full shadow-lg shadow-forest/20 inline-flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50 shrink-0"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>{t('philanthropistRegister.submittingBtn')}</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4 text-amber-300" />
                          <span>{t('philanthropistRegister.submitBtn')}</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}
