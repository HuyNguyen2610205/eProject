import { useState, useMemo, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useAuth } from '@/context/useAuth'
import { ROUTES } from '@/routes/route-paths'
import { useDonationModal } from '@/context/DonationModalContext'
import { Campaign } from '@/types/charity'
import { CampaignCard, StoryDetailModal } from '@/components/causes'
import { filterCampaigns, calculateProgress, formatCurrency } from '@/utils/charityCalculations'
import {
  Search,
  Filter,
  HeartHandshake,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  FileText,
  Receipt,
  AlertTriangle,
  Heart,
  MapPin,
  Users,
} from 'lucide-react'

export function CampaignsPage() {
  const { t, i18n } = useTranslation('campaigns')
  const isVi = i18n.language?.startsWith('vi')
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const {
    campaigns,
    distinctDonors,
    donations,
    isLoadingCampaigns,
    isCampaignsError,
    refreshCampaigns,
  } = useDonationModal()

  useEffect(() => {
    void refreshCampaigns()
  }, [refreshCampaigns])

  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [sortBy, setSortBy] = useState<'urgent' | 'newest' | 'progress' | 'goal'>('urgent')
  const [selectedCampaignForStory, setSelectedCampaignForStory] = useState<Campaign | null>(null)

  const categories = useMemo(
    () => [
      { label: t('categories.all'), value: 'all' },
      { label: t('categories.cleanWater'), value: 'Clean Water' },
      { label: t('categories.healthcare'), value: 'Healthcare' },
      { label: t('categories.nutrition'), value: 'Child Nutrition' },
      { label: t('categories.education'), value: 'Education' },
      { label: t('categories.climate'), value: 'Climate & Agriculture' },
      { label: t('categories.opportunity'), value: 'Opportunity' },
    ],
    [t]
  )

  const getCategoryCount = (catValue: string) => {
    if (catValue === 'all') return campaigns.length
    return campaigns.filter((c) => c.category === catValue).length
  }

  const activeCampaigns = campaigns.filter(c => c.status === 'active')
  const spotlightCampaign = activeCampaigns.find(c => c.urgency === 'critical')
    ?? activeCampaigns.find(c => c.featured)
    ?? activeCampaigns[0]

  const spotlightProgress = spotlightCampaign
    ? calculateProgress(spotlightCampaign.raisedAmount, spotlightCampaign.goalAmount)
    : 0

  const spotlightRemaining = spotlightCampaign
    ? Math.max(0, spotlightCampaign.goalAmount - spotlightCampaign.raisedAmount)
    : 0

  const filteredCampaigns = useMemo(() => {
    return filterCampaigns(campaigns, {
      search: searchTerm,
      category: selectedCategory,
    })
  }, [campaigns, searchTerm, selectedCategory])

  const sortedAndFilteredCampaigns = useMemo(() => {
    const list = [...filteredCampaigns]
    switch (sortBy) {
      case 'urgent': {
        const urgencyRank: Record<string, number> = { critical: 3, urgent: 2, normal: 1 }
        return list.sort((a, b) => (urgencyRank[b.urgency] || 1) - (urgencyRank[a.urgency] || 1))
      }
      case 'newest': {
        return list.sort((a, b) =>
          (Date.parse(b.createdAt ?? '') || 0) - (Date.parse(a.createdAt ?? '') || 0) ||
          Number(b.id) - Number(a.id)
        )
      }
      case 'progress': {
        return list.sort((a, b) => {
          const progA = calculateProgress(a.raisedAmount, a.goalAmount)
          const progB = calculateProgress(b.raisedAmount, b.goalAmount)
          return progB - progA
        })
      }
      case 'goal': {
        return list.sort((a, b) => b.goalAmount - a.goalAmount)
      }
      default:
        return list
    }
  }, [filteredCampaigns, sortBy])

  const handleOpenStory = (campaign: Campaign) => {
    setSelectedCampaignForStory(campaign)
  }

  const handleDonateToCampaign = (campaign: Campaign) => {
    if (!isAuthenticated) {
      toast.info(isVi ? 'Vui lòng đăng nhập hoặc tạo tài khoản để ủng hộ chiến dịch.' : 'Please sign in or create an account to donate.')
      navigate(ROUTES.LOGIN, {
        state: {
          from: {
            pathname: ROUTES.DONATE,
            search: `?causeId=${campaign.id}`,
          },
        },
      })
      return
    }
    navigate(`${ROUTES.DONATE}?causeId=${campaign.id}`)
  }

  return (
    <div className="min-h-screen bg-cream dark:bg-[#111612] text-ink dark:text-cream transition-colors duration-500 pb-20 font-sans">
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        {/* ======================================================== */}
        {/* 1. HERO BANNER: INSPIRING INK-FOREST IMPACT HEADER       */}
        {/* ======================================================== */}
        <section className="relative rounded-3xl bg-gradient-to-br from-ink via-[#254A3C] to-forest text-white p-8 sm:p-12 lg:p-16 mb-10 overflow-hidden shadow-warm">
          {/* Ambient Botanical Glows & Radial Dots */}
          <div className="absolute -top-32 -left-32 w-96 h-96 bg-forest/30 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-80 h-80 bg-earth/25 rounded-full blur-3xl pointer-events-none" />
          <div
            className="absolute inset-0 opacity-20 pointer-events-none"
            style={{
              backgroundImage: 'radial-gradient(rgba(212, 165, 116, 0.25) 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }}
          />

          <div className="relative z-10 max-w-3xl">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-earth-light text-xs font-semibold uppercase tracking-wider mb-5">
              <Sparkles className="w-4 h-4 text-earth" />
              <span>{t('hero.badge')}</span>
            </div>

            {/* Main Heading in Playfair Display serif */}
            <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-bold text-white tracking-tight leading-tight">
              {t('hero.title')}
            </h1>

            <p className="mt-5 text-sm sm:text-base lg:text-lg text-[#F0F6F2]/85 font-normal leading-relaxed max-w-2xl">
              {t('hero.subtitle')}
            </p>

            {/* 3 Impact Metric Badges */}
            <div className="grid grid-cols-3 gap-3 sm:gap-6 mt-8 pt-8 border-t border-white/15 max-w-xl">
              <div>
                <span className="font-serif text-2xl sm:text-4xl font-bold text-earth-light block">
                  {isLoadingCampaigns || isCampaignsError ? '—' : activeCampaigns.length}
                </span>
                <span className="text-xs text-sage/80 mt-1 block font-medium">
                  {t('hero.statCampaigns')}
                </span>
              </div>
              <div>
                <span className="font-serif text-2xl sm:text-4xl font-bold text-leaf block">
                  {isLoadingCampaigns || isCampaignsError ? '—' : distinctDonors?.toLocaleString() ?? '—'}
                </span>
                <span className="text-xs text-sage/80 mt-1 block font-medium">
                  {t('hero.statDonors')}
                </span>
              </div>
              <div>
                <span className="font-serif text-2xl sm:text-4xl font-bold text-white block">
                  100%
                </span>
                <span className="text-xs text-sage/80 mt-1 block font-medium">
                  {t('hero.statTransparent')}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* ======================================================== */}
        {/* 2. SPOTLIGHT / FEATURED CAMPAIGN OF THE MONTH            */}
        {/* ======================================================== */}
        {spotlightCampaign && (
          <section className="mb-12">
            <div className="bg-white dark:bg-[#1A231E] rounded-3xl border border-sage/80 dark:border-white/10 overflow-hidden shadow-warm p-6 sm:p-8 lg:p-10 transition-all hover:border-forest/40">
              <div className="flex items-center gap-2 mb-6">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/40 text-xs font-bold uppercase tracking-wider">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>{t('spotlight.badge')}</span>
                </span>
                <span className="text-xs font-semibold text-ink/50 dark:text-cream/50">
                  · {t('spotlight.monthlySubtitle')}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                {/* Left: Featured Visual Media */}
                <div className="lg:col-span-5 relative rounded-2xl overflow-hidden shadow-md group h-72 lg:h-96">
                  <img
                    src={spotlightCampaign.coverImage}
                    alt={spotlightCampaign.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    onError={(e) => {
                      const target = e.currentTarget as HTMLImageElement
                      if (!target.src.includes('classroom-library.jpg')) {
                        target.src = '/classroom-library.jpg'
                      }
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/20 to-transparent" />

                  {/* Location Chip */}
                  {spotlightCampaign.location && (
                    <div className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-ink/75 backdrop-blur-md text-white text-xs font-medium border border-white/20">
                      <MapPin className="w-3.5 h-3.5 text-earth-light" />
                      <span>{spotlightCampaign.location}</span>
                    </div>
                  )}

                  {/* NGO Partner Badge & Days Left */}
                  <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-white text-xs">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-forest text-white grid place-items-center font-bold text-[10px]">
                        RT
                      </div>
                      <span className="font-semibold">{t('spotlight.verifiedNgo')}</span>
                    </div>
                    <span className="text-earth-light font-bold">
                      {spotlightCampaign.endDate && t('spotlight.daysLeft', { count: spotlightCampaign.daysLeft })}
                    </span>
                  </div>
                </div>

                {/* Right: Campaign Narrative & Live Progress */}
                <div className="lg:col-span-7 flex flex-col justify-between h-full space-y-4">
                  <div>
                    <span className="text-xs font-bold text-forest uppercase tracking-widest block mb-2">
                      {spotlightCampaign.category}
                    </span>

                    <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold text-ink dark:text-cream leading-snug">
                      <Link
                        to={`/campaigns/${spotlightCampaign.slug || spotlightCampaign.id}`}
                        className="hover:text-forest transition-colors"
                      >
                        {spotlightCampaign.title}
                      </Link>
                    </h2>

                    <p className="text-sm sm:text-base text-ink/70 dark:text-cream/70 mt-3 leading-relaxed font-normal">
                      {spotlightCampaign.subtitle || spotlightCampaign.story}
                    </p>
                  </div>

                  {/* Financial Progress Meter */}
                  <div className="bg-[#FAF8F5] dark:bg-white/5 rounded-2xl p-5 border border-sage dark:border-white/10 space-y-3">
                    <div className="flex items-baseline justify-between">
                      <div>
                        <span className="font-serif text-3xl font-bold text-forest">
                          {formatCurrency(spotlightCampaign.raisedAmount, isVi ? 'vi' : 'en')}
                        </span>
                        <span className="text-xs text-ink/60 dark:text-cream/60 font-medium ml-1.5">
                          {isVi ? 'đã quyên góp / mục tiêu ' : 'raised / goal '}
                          {formatCurrency(spotlightCampaign.goalAmount, isVi ? 'vi' : 'en')}
                        </span>
                      </div>
                      <span className="font-serif text-2xl font-bold text-ink dark:text-cream">
                        {spotlightProgress}%
                      </span>
                    </div>

                    <div className="h-3 bg-sage dark:bg-white/10 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-forest to-leaf rounded-full transition-all duration-700"
                        style={{ width: `${Math.min(spotlightProgress, 100)}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs text-ink/60 dark:text-cream/60 pt-1">
                      <span className="flex items-center gap-1.5 text-forest dark:text-leaf font-semibold">
                        <Users className="w-3.5 h-3.5" />
                        {t('spotlight.donorsJoined', {
                          count: spotlightCampaign.donorsCount ?? 0,
                        })}
                      </span>
                      <span className="text-earth dark:text-earth-light font-bold">
                        {t('spotlight.needMore')}{' '}
                        {formatCurrency(spotlightRemaining, isVi ? 'vi' : 'en')}
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-col sm:flex-row items-center gap-4 pt-2">
                    <button
                      type="button"
                      onClick={() => handleDonateToCampaign(spotlightCampaign)}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-full bg-forest hover:bg-ink text-white font-semibold text-sm transition-all duration-300 shadow-md shadow-forest/20 cursor-pointer"
                    >
                      <Heart className="w-4 h-4 fill-white" />
                      <span>{t('spotlight.donateCTA')}</span>
                    </button>
                    <Link
                      to={`/campaigns/${spotlightCampaign.slug || spotlightCampaign.id}`}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-4 rounded-full bg-cream dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 text-ink dark:text-cream border border-sage dark:border-white/10 font-semibold text-sm transition-all cursor-pointer"
                    >
                      <span>{t('spotlight.detailsCTA')}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ======================================================== */}
        {/* 3. INTERACTIVE CATEGORY FILTER, SEARCH & SORT TOOLBAR    */}
        {/* ======================================================== */}
        <section className="mb-8">
          <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-4 sm:p-6 border border-sage/70 dark:border-white/10 shadow-xs space-y-4">
            {/* Category Tabs Row */}
            <div className="flex items-center gap-2 sm:gap-3 overflow-x-auto pb-2 scrollbar-none">
              <div className="w-9 h-9 rounded-full border border-ink/10 dark:border-white/10 bg-[#FAF8F5] dark:bg-white/5 flex items-center justify-center text-ink/70 dark:text-cream/70 shrink-0 shadow-xs">
                <Filter className="w-4 h-4" />
              </div>
              {categories.map((cat) => {
                const isSelected = selectedCategory === cat.value
                const count = getCategoryCount(cat.value)
                return (
                  <button
                    key={cat.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedCategory(cat.value)}
                    className={`px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? 'bg-forest text-white shadow-sm shadow-forest/25'
                        : 'bg-white dark:bg-white/5 text-ink/70 dark:text-cream/70 border border-sage/70 dark:border-white/10 hover:border-forest/50'
                    }`}
                  >
                    {cat.label} {count > 0 ? `(${count})` : ''}
                  </button>
                )
              })}
            </div>

            {/* Search & Filter Options Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-3 border-t border-sage/60 dark:border-white/10">
              {/* Search Input */}
              <div className="relative w-full sm:w-96">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink/40 dark:text-cream/40" />
                <input
                  type="text"
                  aria-label={t('search.placeholder')}
                  placeholder={t('search.placeholder', {
                    defaultValue: 'Tìm chiến dịch theo tên, sứ mệnh hoặc địa phương...',
                  })}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-full border border-sage dark:border-white/10 bg-[#FAF8F5] dark:bg-white/5 text-ink dark:text-cream placeholder:text-ink/40 dark:placeholder:text-cream/40 text-xs focus:outline-none focus:ring-2 focus:ring-forest/30 focus:border-forest transition-all"
                />
              </div>

              {/* Sort Dropdown & Result Count */}
              <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto gap-4">
                <span className="text-xs font-medium text-ink/60 dark:text-cream/60">
                  {isVi ? (
                    <>
                      Đang hiển thị <b>{sortedAndFilteredCampaigns.length}</b> trên{' '}
                      <b>{campaigns.length}</b> chiến dịch
                    </>
                  ) : (
                    <>
                      Showing <b>{sortedAndFilteredCampaigns.length}</b> of{' '}
                      <b>{campaigns.length}</b> campaigns
                    </>
                  )}
                </span>
                <div className="flex items-center gap-2">
                  <label htmlFor="campaign-sort" className="text-xs font-bold text-ink/60 dark:text-cream/60 uppercase tracking-wider">
                    {t('toolbar.sortBy')}
                  </label>
                  <select
                    id="campaign-sort"
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(e.target.value as 'urgent' | 'newest' | 'progress' | 'goal')
                    }
                    className="text-xs font-bold bg-[#FAF8F5] dark:bg-[#111612] border border-sage dark:border-white/10 rounded-xl px-3 py-2 text-ink dark:text-cream focus:outline-none focus:border-forest cursor-pointer"
                  >
                    <option value="urgent">{t('toolbar.sortUrgent')}</option>
                    <option value="newest">{t('toolbar.sortNewest')}</option>
                    <option value="progress">{t('toolbar.sortProgress')}</option>
                    <option value="goal">{t('toolbar.sortGoal')}</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ======================================================== */}
        {/* 4. CAMPAIGNS CARD GRID (3 COLUMNS)                       */}
        {/* ======================================================== */}
        <section className="mb-16">
          {isLoadingCampaigns ? (
            <div className="py-16 text-center bg-white dark:bg-[#1A231E] rounded-3xl border border-ink/5 dark:border-white/10">
              <p className="text-sm text-ink/60 dark:text-cream/60">
                {isVi ? 'Đang tải danh sách chiến dịch...' : 'Loading campaigns...'}
              </p>
            </div>
          ) : isCampaignsError ? (
            <div role="alert" className="py-16 text-center bg-white dark:bg-[#1A231E] rounded-3xl border border-rose-200 dark:border-rose-800 space-y-3">
              <p className="text-sm text-rose-600 dark:text-rose-400">
                {isVi ? 'Không thể tải danh sách chiến dịch.' : 'Unable to load campaigns.'}
              </p>
              <button
                type="button"
                onClick={() => void refreshCampaigns()}
                className="px-5 py-2 rounded-full bg-forest text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                {isVi ? 'Thử lại' : 'Try Again'}
              </button>
            </div>
          ) : sortedAndFilteredCampaigns.length === 0 ? (
            <div className="text-center py-20 space-y-4 border border-dashed border-sage dark:border-white/10 rounded-3xl bg-white/50 dark:bg-[#1A231E]/50">
              <HeartHandshake className="h-12 w-12 text-forest mx-auto opacity-70" />
              <h3 className="font-serif text-xl font-bold text-ink dark:text-cream">
                {t('empty.title', { defaultValue: 'No matching campaigns found' })}
              </h3>
              <p className="text-xs text-ink/60 dark:text-cream/60 max-w-sm mx-auto">
                {t('empty.description', {
                  defaultValue:
                    'Try adjusting your search query or switching categories to explore other active campaigns.',
                })}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('')
                  setSelectedCategory('all')
                }}
                className="mt-2 px-6 py-2.5 rounded-full border border-forest text-xs font-semibold uppercase tracking-wider text-forest dark:text-leaf hover:bg-forest hover:text-white transition cursor-pointer"
              >
                {t('empty.reset', { defaultValue: 'Reset filters' })}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {sortedAndFilteredCampaigns.map((camp) => (
                <CampaignCard
                  key={camp.id}
                  campaign={camp}
                  onOpenStory={handleOpenStory}
                  onDonateToCampaign={handleDonateToCampaign}
                />
              ))}
            </div>
          )}
        </section>

        {/* ======================================================== */}
        {/* 5. BOTTOM EMERGENCY RELIEF RESERVE BANNER                */}
        {/* ======================================================== */}
        <section className="max-w-4xl mx-auto mb-16 text-center">
          <div className="p-8 sm:p-10 border border-forest/20 dark:border-white/10 bg-sage/30 dark:bg-[#1A231E] rounded-3xl space-y-4 shadow-sm relative overflow-hidden">
            <div className="w-12 h-12 rounded-full bg-forest text-white flex items-center justify-center mx-auto shadow-sm">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-ink dark:text-cream">
              {t('emergency.title', { defaultValue: 'Rooted Together Emergency Relief Reserve' })}
            </h2>
            <p className="text-sm text-ink/75 dark:text-cream/75 max-w-xl mx-auto leading-relaxed">
              {t('emergency.description', {
                defaultValue:
                  'Empower our field coordinators to instantly allocate capital to unexpected disasters, neonatal emergencies, and crisis relief where urgency is highest.',
              })}
            </p>
            <div className="pt-2">
              <Link
                to={ROUTES.DONATE}
                className="inline-flex items-center gap-2 px-8 py-3.5 bg-forest hover:bg-ink text-white font-semibold text-xs tracking-wider uppercase rounded-full shadow-md transition-all cursor-pointer"
              >
                <HeartHandshake className="w-4 h-4 text-white" />
                <span>{t('emergency.button', { defaultValue: 'Support General Relief' })}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </section>

        {/* ======================================================== */}
        {/* 6. TRANSPARENCY & TRUST GUARANTEE PILLARS                */}
        {/* ======================================================== */}
        <section className="py-12 border-t border-sage/80 dark:border-white/10 mb-6">
          <div className="text-center max-w-xl mx-auto mb-8">
            <span className="text-xs font-bold text-forest uppercase tracking-widest block mb-1">
              {t('trust.tagline')}
            </span>
            <h2 className="font-serif text-2xl font-bold text-ink dark:text-cream">
              {t('trust.title')}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white dark:bg-[#1A231E] rounded-2xl p-5 border border-sage/60 dark:border-white/10 text-center shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-forest/10 text-forest mx-auto grid place-items-center mb-3">
                <ShieldCheck className="w-5 h-5 text-forest" />
              </div>
              <h4 className="font-serif font-bold text-sm text-ink dark:text-cream">
                {t('trust.p1Title')}
              </h4>
              <p className="text-xs text-ink/65 dark:text-cream/70 mt-1">
                {t('trust.p1Desc')}
              </p>
            </div>

            <div className="bg-white dark:bg-[#1A231E] rounded-2xl p-5 border border-sage/60 dark:border-white/10 text-center shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-forest/10 text-forest mx-auto grid place-items-center mb-3">
                <FileText className="w-5 h-5 text-forest" />
              </div>
              <h4 className="font-serif font-bold text-sm text-ink dark:text-cream">
                {t('trust.p2Title')}
              </h4>
              <p className="text-xs text-ink/65 dark:text-cream/70 mt-1">
                {t('trust.p2Desc')}
              </p>
            </div>

            <div className="bg-white dark:bg-[#1A231E] rounded-2xl p-5 border border-sage/60 dark:border-white/10 text-center shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-forest/10 text-forest mx-auto grid place-items-center mb-3">
                <Receipt className="w-5 h-5 text-forest" />
              </div>
              <h4 className="font-serif font-bold text-sm text-ink dark:text-cream">
                {t('trust.p3Title')}
              </h4>
              <p className="text-xs text-ink/65 dark:text-cream/70 mt-1">
                {t('trust.p3Desc')}
              </p>
            </div>

            <div className="bg-white dark:bg-[#1A231E] rounded-2xl p-5 border border-sage/60 dark:border-white/10 text-center shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-forest/10 text-forest mx-auto grid place-items-center mb-3">
                <HeartHandshake className="w-5 h-5 text-forest" />
              </div>
              <h4 className="font-serif font-bold text-sm text-ink dark:text-cream">
                {t('trust.p4Title')}
              </h4>
              <p className="text-xs text-ink/65 dark:text-cream/70 mt-1">
                {t('trust.p4Desc')}
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Story Detail Modal */}
      <StoryDetailModal
        campaign={selectedCampaignForStory}
        isOpen={Boolean(selectedCampaignForStory)}
        onClose={() => setSelectedCampaignForStory(null)}
        onDonate={handleDonateToCampaign}
        recentDonations={donations}
      />
    </div>
  )
}

export default CampaignsPage
