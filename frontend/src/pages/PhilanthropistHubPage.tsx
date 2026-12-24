import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Sparkles,
  Award,
  CheckCircle2,
  DollarSign,
  Utensils,
  GraduationCap,
  PlusCircle,
  Printer,
  Loader2,
  Heart,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { donationService } from '@/services/donationService'
import { ErrorState } from '@/components/common/ErrorState'
import { usePhilanthropistImpactQuery } from '@/donations/useDonationsQuery'
import { useModalDismiss } from '@/hooks/useModalDismiss'
import { useModalFocus } from '@/hooks/useModalFocus'
import { useMyCampaignsQuery, useSubmitCampaignForApprovalMutation } from '@/pages/campaigns/useCampaignEditor'
import { useAuth } from '@/context/useAuth'
import { ROUTES } from '@/routes/route-paths'
import '@/styles/philanthropist-certificate.css'

export function PhilanthropistHubPage() {
  const { t, i18n } = useTranslation('pages')
  const dateLocale = i18n.language.startsWith('en') ? 'en-US' : 'vi-VN'
  const { user } = useAuth()
  const report = usePhilanthropistImpactQuery(user?.userId)
  const impact = report.isSuccess && !report.isFetching ? report.data : undefined
  const {
    data: myCampaigns = [],
    isLoading: isMyCampaignsLoading,
    isError: isMyCampaignsError,
    refetch: refetchMyCampaigns,
  } = useMyCampaignsQuery(user?.userId)
  const submitApprovalMutation = useSubmitCampaignForApprovalMutation()

  // Certificate Modal State
  const [showCertModal, setShowCertModal] = useState(false)
  useModalDismiss(showCertModal && !!impact, () => setShowCertModal(false))
  const certificateRef = useModalFocus(showCertModal && !!impact)

  // Propose Campaign Modal State
  const [showProposeModal, setShowProposeModal] = useState(false)
  const [campaignName, setCampaignName] = useState('')
  const [campaignDesc, setCampaignDesc] = useState('')
  const [campaignImage, setCampaignImage] = useState('')
  const proposalInFlight = useRef(false)
  const [isSubmittingCampaign, setIsSubmittingCampaign] = useState(false)

  const handleProposeCampaign = async (e: React.FormEvent) => {
    e.preventDefault()
    if (proposalInFlight.current) return
    if (!campaignName.trim() || !campaignDesc.trim()) {
      toast.error(t('philanthropistHub.toastProposeRequired'))
      return
    }

    proposalInFlight.current = true
    setIsSubmittingCampaign(true)
    try {
      const res = await donationService.proposeCampaign({
        name: campaignName.trim(),
        description: campaignDesc.trim(),
        imageUrl: campaignImage.trim() || undefined,
      })

      if (res.success) {
        toast.success(res.message || t('philanthropistHub.toastProposeSuccess'))
        setShowProposeModal(false)
        setCampaignName('')
        setCampaignDesc('')
        setCampaignImage('')
        void report.refetch()
        void refetchMyCampaigns()
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || t('philanthropistHub.toastProposeError')
      toast.error(msg)
    } finally {
      proposalInFlight.current = false
      setIsSubmittingCampaign(false)
    }
  }

  return (
    <div className="min-h-screen bg-cream text-ink font-sans pb-24 dark:bg-[#121713] dark:text-[#ECF2EA] transition-colors">
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 space-y-10">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center gap-2 text-xs font-semibold text-earth">
          <Link to={ROUTES.HOME} className="hover:underline">
            {t('philanthropistHub.breadcrumbHome')}
          </Link>
          <span>/</span>
          <Link to={ROUTES.PROFILE} className="hover:underline">
            {t('philanthropistHub.breadcrumbProfile')}
          </Link>
          <span>/</span>
          <span className="text-forest font-bold">{t('philanthropistHub.breadcrumbCurrent')}</span>
        </div>

        {/* Hero Section */}
        <section className="relative rounded-3xl bg-gradient-to-br from-ink via-[#1A3326] to-forest text-white p-8 sm:p-12 overflow-hidden shadow-warm">
          <div className="absolute -top-32 -right-32 w-96 h-96 bg-amber-400/20 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-xs font-bold uppercase tracking-wider mb-4 border border-amber-400/30">
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>{t('philanthropistHub.heroBadge')}</span>
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight">
                {t('philanthropistHub.heroTitle')}
              </h1>
              <p className="text-xs sm:text-sm text-white/80 mt-3 font-normal leading-relaxed">
                {t('philanthropistHub.heroWelcome', {
                  name: impact?.donorName || user?.fullName || t('philanthropistHub.donorFallback'),
                })}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setShowCertModal(true)}
                disabled={!impact}
                className="px-6 py-3 rounded-full bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs uppercase tracking-wider transition shadow-lg shadow-amber-500/20 flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Award className="w-4 h-4 text-amber-100" />
                <span>{t('philanthropistHub.certBtn')}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowProposeModal(true)}
                className="px-6 py-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs uppercase tracking-wider transition flex items-center gap-2 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4 text-amber-300" />
                <span>{t('philanthropistHub.proposeBtn')}</span>
              </button>
            </div>
          </div>
        </section>

        {/* 4 Reconciled Impact Cards */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-2xl font-bold text-ink dark:text-cream">
                {t('philanthropistHub.reportTitle')}
              </h2>
              <p className="text-xs text-ink/60 dark:text-cream/60 mt-0.5">
                {t('philanthropistHub.reportSubtitle')}
              </p>
            </div>

            {impact?.certificateCode && (
              <span className="font-mono text-xs font-bold px-3 py-1 rounded-xl bg-forest/10 dark:bg-forest/20 text-forest dark:text-leaf border border-forest/20">
                {t('philanthropistHub.verifyCode', { code: impact.certificateCode })}
              </span>
            )}
          </div>

          {report.isFetching ? (
            <div className="py-16 text-center bg-white dark:bg-[#1A231E] rounded-3xl border border-ink/5 dark:border-white/10">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-forest mb-3" />
              <p className="text-xs text-ink/60 dark:text-cream/60">
                {t('philanthropistHub.loadingImpact')}
              </p>
            </div>
          ) : !impact ? (
            <ErrorState
              message={t('philanthropistHub.loadError')}
              onRetry={() => void report.refetch()}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Card 1: Total Contributed */}
              <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-6 border border-ink/5 dark:border-white/10 shadow-sm relative overflow-hidden group">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 grid place-items-center mb-4">
                  <DollarSign className="w-6 h-6" />
                </div>
                <span className="text-[10px] uppercase tracking-widest text-ink/50 dark:text-cream/50 font-bold block">
                  {t('philanthropistHub.card1Label')}
                </span>
                <p className="font-serif text-3xl font-bold text-ink dark:text-cream mt-1">
                  ${impact.totalDonatedAmount.toLocaleString()}
                </p>
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-2 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {t('philanthropistHub.card1Count', {
                      count: impact.successfulDonationsCount,
                    })}
                  </span>
                </p>
              </div>

              {/* Card 2: Meals Delivered */}
              <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-6 border border-ink/5 dark:border-white/10 shadow-sm relative overflow-hidden group">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 grid place-items-center mb-4">
                  <Utensils className="w-6 h-6" />
                </div>
                <span className="text-[10px] uppercase tracking-widest text-ink/50 dark:text-cream/50 font-bold block">
                  {t('philanthropistHub.card2Label')}
                </span>
                <p className="font-serif text-3xl font-bold text-ink dark:text-cream mt-1">
                  {impact.estimatedMealsDelivered.toLocaleString()}
                </p>
                <p className="text-[11px] text-ink/50 dark:text-cream/50 mt-2">
                  {t('philanthropistHub.card2Desc')}
                </p>
              </div>

              {/* Card 3: Children Supported */}
              <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-6 border border-ink/5 dark:border-white/10 shadow-sm relative overflow-hidden group">
                <div className="w-12 h-12 rounded-2xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 grid place-items-center mb-4">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <span className="text-[10px] uppercase tracking-widest text-ink/50 dark:text-cream/50 font-bold block">
                  {t('philanthropistHub.card3Label')}
                </span>
                <p className="font-serif text-3xl font-bold text-ink dark:text-cream mt-1">
                  {impact.estimatedChildrenSupported.toLocaleString()}
                </p>
                <p className="text-[11px] text-ink/50 dark:text-cream/50 mt-2">
                  {t('philanthropistHub.card3Desc')}
                </p>
              </div>

              {/* Card 4: Campaigns Sponsored */}
              <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-6 border border-ink/5 dark:border-white/10 shadow-sm relative overflow-hidden group">
                <div className="w-12 h-12 rounded-2xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 grid place-items-center mb-4">
                  <Heart className="w-6 h-6" />
                </div>
                <span className="text-[10px] uppercase tracking-widest text-ink/50 dark:text-cream/50 font-bold block">
                  {t('philanthropistHub.card4Label')}
                </span>
                <p className="font-serif text-3xl font-bold text-ink dark:text-cream mt-1">
                  {impact.sponsoredCampaignsCount}
                </p>
                <p className="text-[11px] text-purple-600 dark:text-purple-400 font-semibold mt-2">
                  {t('philanthropistHub.card4Desc')}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* My Campaigns Section (D5) */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl font-bold text-ink dark:text-cream">
                {i18n.language.startsWith('en') ? 'My Proposed Campaigns' : 'Chiến Dịch Của Tôi'}
              </h2>
              <p className="text-xs text-ink/60 dark:text-cream/60 mt-0.5">
                {i18n.language.startsWith('en')
                  ? 'Track approval status, funding progress, and submit draft campaigns for review.'
                  : 'Theo dõi trạng thái phê duyệt, tiến độ gây quỹ và gửi duyệt các chiến dịch nháp.'}
              </p>
            </div>
          </div>

          {isMyCampaignsLoading ? (
            <div className="py-12 text-center bg-white dark:bg-[#1A231E] rounded-3xl border border-ink/5 dark:border-white/10">
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-forest mb-2" />
              <p className="text-xs text-ink/60 dark:text-cream/60">
                {i18n.language.startsWith('en') ? 'Loading your campaigns...' : 'Đang tải danh sách chiến dịch...'}
              </p>
            </div>
          ) : isMyCampaignsError ? (
            <div className="p-8 text-center bg-white dark:bg-[#1A231E] rounded-3xl border border-rose-200 dark:border-rose-800">
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {i18n.language.startsWith('en')
                  ? 'Unable to load your campaigns.'
                  : 'Không thể tải danh sách chiến dịch của bạn.'}
              </p>
            </div>
          ) : myCampaigns.length === 0 ? (
            <div className="p-10 text-center bg-white dark:bg-[#1A231E] rounded-3xl border border-ink/5 dark:border-white/10">
              <p className="text-xs text-ink/60 dark:text-cream/60">
                {i18n.language.startsWith('en')
                  ? 'You have not proposed any campaigns yet.'
                  : 'Bạn chưa đề xuất chiến dịch nào.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {myCampaigns.map((c) => {
                const status = c.isArchived
                  ? 'Archived'
                  : c.approvalStatus || (c.isActive ? 'Approved' : 'Draft')
                return (
                  <div
                    key={c.id}
                    className="bg-white dark:bg-[#1A231E] rounded-3xl p-6 border border-ink/5 dark:border-white/10 shadow-sm flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-serif text-lg font-bold text-ink dark:text-cream">
                          {c.name}
                        </h3>
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-sage/60 dark:bg-forest/20 text-forest dark:text-leaf shrink-0">
                          {t([`philanthropistHub.campaignStatus.${status}`, 'philanthropistHub.campaignStatus.Unknown'])}
                        </span>
                      </div>
                      {c.description && (
                        <p className="text-xs text-ink/70 dark:text-cream/70 mt-2 line-clamp-2">
                          {c.description}
                        </p>
                      )}
                      <div className="grid grid-cols-2 gap-3 mt-4 text-xs">
                        <div className="p-3 rounded-xl bg-cream/40 dark:bg-white/5">
                          <span className="text-[10px] uppercase text-ink/50 dark:text-cream/50 block">
                            {i18n.language.startsWith('en') ? 'Raised / Goal' : 'Đã gây quỹ / Mục tiêu'}
                          </span>
                          <span className="font-bold text-ink dark:text-cream">
                            ${(c.totalRaised ?? 0).toLocaleString()} / ${(c.fundingGoal ?? 0).toLocaleString()}
                          </span>
                        </div>
                        <div className="p-3 rounded-xl bg-cream/40 dark:bg-white/5">
                          <span className="text-[10px] uppercase text-ink/50 dark:text-cream/50 block">
                            {i18n.language.startsWith('en') ? 'Timeline' : 'Thời gian'}
                          </span>
                          <span className="font-semibold text-ink dark:text-cream">
                            {c.startDate ? new Date(c.startDate).toLocaleDateString(dateLocale) : '—'} →{' '}
                            {c.endDate ? new Date(c.endDate).toLocaleDateString(dateLocale) : '—'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {c.approvalStatus === 'Draft' && !c.isArchived && (
                      <div className="pt-3 border-t border-ink/5 dark:border-white/10 flex justify-end">
                        <button
                          type="button"
                          disabled={submitApprovalMutation.isPending}
                          onClick={async () => {
                            try {
                              await submitApprovalMutation.mutateAsync(c.id)
                              toast.success(
                                i18n.language.startsWith('en')
                                  ? 'Submitted campaign for Admin approval.'
                                  : 'Đã gửi chiến dịch chờ Admin phê duyệt.'
                              )
                            } catch (err: any) {
                              toast.error(err?.response?.data?.message || 'Không thể gửi duyệt.')
                            }
                          }}
                          className="px-4 py-2 rounded-full bg-forest hover:bg-ink text-white text-xs font-bold uppercase tracking-wider transition cursor-pointer disabled:opacity-50"
                        >
                          {i18n.language.startsWith('en') ? 'Submit for Approval' : 'Gửi duyệt'}
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* Certificate Modal */}
        {showCertModal && impact && createPortal(
          <div className="philanthropist-certificate fixed inset-0 z-50 flex overflow-y-auto p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200">
            <div
              ref={certificateRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="certificate-title"
              className="relative m-auto w-full max-w-2xl bg-[#FCFAF7] dark:bg-[#18201A] rounded-3xl p-8 sm:p-12 border-4 border-amber-300/80 dark:border-amber-700 shadow-2xl text-center text-ink dark:text-cream"
            >
              <button
                type="button"
                aria-label={t('common:actions.close')}
                onClick={() => setShowCertModal(false)}
                className="absolute top-6 right-6 p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/5 transition print:hidden"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="w-16 h-16 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-300 grid place-items-center mx-auto mb-4 border border-amber-300">
                <Award className="w-8 h-8" />
              </div>

              <span className="text-xs font-bold uppercase tracking-[0.3em] text-amber-700 dark:text-amber-400 block mb-2">
                {t('philanthropistHub.certEyebrow')}
              </span>

              <h2 id="certificate-title" className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-ink dark:text-cream">
                {t('philanthropistHub.certTitle')}
              </h2>

              <p className="text-xs text-ink/60 dark:text-cream/60 mt-3 max-w-md mx-auto">
                {t('philanthropistHub.certDesc')}
              </p>

              <div className="my-8 py-6 border-y border-amber-200 dark:border-amber-800/60 space-y-3">
                <p className="text-xs uppercase text-ink/50 dark:text-cream/50 tracking-widest font-bold">
                  {t('philanthropistHub.certHonoring')}
                </p>
                <p className="font-serif text-3xl font-bold text-forest dark:text-leaf [overflow-wrap:anywhere]">
                  {impact.donorName ||
                    user?.fullName ||
                    t('philanthropistHub.honoraryDonorFallback')}
                </p>
                <p className="text-xs text-ink/70 dark:text-cream/70">
                  {t('philanthropistHub.certTotalLabel')}{' '}
                  <span className="font-bold text-amber-700 dark:text-amber-400 text-base">
                    ${impact.totalDonatedAmount.toLocaleString()}
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 text-xs font-mono text-ink/60 dark:text-cream/60 text-left">
                <div>
                  <span className="block text-[10px] uppercase text-ink/40">
                    {t('philanthropistHub.certCodeLabel')}
                  </span>
                  <span className="font-bold text-forest dark:text-leaf">
                    {impact.certificateCode}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-ink/40">
                    {t('philanthropistHub.certVerifiedAtLabel')}
                  </span>
                  <span>
                    {impact.verifiedAt && Number.isFinite(Date.parse(impact.verifiedAt))
                      ? new Date(impact.verifiedAt).toLocaleDateString(dateLocale)
                      : t('philanthropistHub.certDateUnknown')}
                  </span>
                </div>
              </div>

              <div className="mt-8 flex justify-center gap-4 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-6 py-2.5 rounded-full bg-forest text-white font-bold text-xs uppercase tracking-wider hover:bg-ink transition flex items-center gap-2 cursor-pointer shadow-md"
                >
                  <Printer className="w-4 h-4" />
                  <span>{t('philanthropistHub.certPrintBtn')}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

        {/* Propose Campaign Modal */}
        {showProposeModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="relative w-full max-w-lg bg-white dark:bg-[#1A231E] rounded-3xl p-8 border border-ink/5 dark:border-white/10 shadow-2xl text-ink dark:text-cream">
              <button
                type="button"
                onClick={() => setShowProposeModal(false)}
                className="absolute top-6 right-6 p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/5 transition"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-2.5 mb-6">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-950/40 text-amber-600 grid place-items-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif text-xl font-bold">
                    {t('philanthropistHub.proposeTitle')}
                  </h3>
                  <p className="text-xs text-ink/60 dark:text-cream/60">
                    {t('philanthropistHub.proposeSubtitle')}
                  </p>
                </div>
              </div>

              <form onSubmit={handleProposeCampaign} className="space-y-4">
                <div>
                  <label htmlFor="philanthropist-hub-campaign-name" className="block text-xs font-bold uppercase tracking-wider mb-1.5">
                    {t('philanthropistHub.campaignNameLabel')}{' '}
                    <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="philanthropist-hub-campaign-name"
                    type="text"
                    required
                    placeholder={t('philanthropistHub.campaignNamePlaceholder')}
                    value={campaignName}
                    onChange={(e) => setCampaignName(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-cream/40 dark:bg-black/20 text-xs border border-ink/10 dark:border-white/10 outline-none focus:border-forest"
                  />
                </div>

                <div>
                  <label htmlFor="philanthropist-hub-campaign-desc" className="block text-xs font-bold uppercase tracking-wider mb-1.5">
                    {t('philanthropistHub.campaignDescLabel')}{' '}
                    <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    id="philanthropist-hub-campaign-desc"
                    required
                    rows={4}
                    placeholder={t('philanthropistHub.campaignDescPlaceholder')}
                    value={campaignDesc}
                    onChange={(e) => setCampaignDesc(e.target.value)}
                    className="w-full p-4 rounded-xl bg-cream/40 dark:bg-black/20 text-xs border border-ink/10 dark:border-white/10 outline-none focus:border-forest leading-relaxed"
                  />
                </div>

                <div>
                  <label htmlFor="philanthropist-hub-campaign-image" className="block text-xs font-bold uppercase tracking-wider mb-1.5">
                    {t('philanthropistHub.campaignImgLabel')}
                  </label>
                  <input
                    id="philanthropist-hub-campaign-image"
                    type="url"
                    placeholder="https://example.com/cover.jpg"
                    value={campaignImage}
                    onChange={(e) => setCampaignImage(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-cream/40 dark:bg-black/20 text-xs border border-ink/10 dark:border-white/10 outline-none focus:border-forest"
                  />
                </div>

                <div className="pt-4 border-t border-ink/5 dark:border-white/10 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowProposeModal(false)}
                    className="px-5 py-2.5 text-xs font-semibold text-ink/60 dark:text-cream/60 hover:text-ink"
                  >
                    {t('philanthropistHub.cancelBtn')}
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingCampaign}
                    className="px-6 py-2.5 rounded-full bg-forest text-white font-bold text-xs uppercase tracking-wider hover:bg-ink transition shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isSubmittingCampaign ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    <span>{t('philanthropistHub.proposeSubmitBtn')}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
