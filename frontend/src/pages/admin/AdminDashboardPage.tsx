import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Banknote,
  Target,
  Users2,
  Sprout,
  Search,
  Filter,
  ExternalLink,
} from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import {
  useAdminDonationsQuery,
  useAdminStatsQuery,
  useAdminUsersQuery,
  useCausesQuery,
} from '@/hooks/queries'
import { ROUTES } from '@/routes/route-paths'
import { formatCurrency } from '@/utils/format'
import { ErrorState } from '@/components/common/ErrorState'
import { getLocalizedStatus } from '@/utils/statusTranslation'

export function AdminDashboardPage() {
  const { t, i18n } = useTranslation(['admin', 'common'])
  const isVi = i18n.language.startsWith('vi')
  const queryClient = useQueryClient()
  const donationsQuery = useAdminDonationsQuery({ page: 1, pageSize: 200 })
  const usersQuery = useAdminUsersQuery({ page: 1, pageSize: 10 })
  const causesQuery = useCausesQuery(true)
  const statsQuery = useAdminStatsQuery()
  const { data: donationsData } = donationsQuery
  const { data: usersData } = usersQuery
  const { data: causesData } = causesQuery

  const [chartMode, setChartMode] = useState<'daily' | 'monthly' | 'yearly'>('daily')
  const [searchTerm, setSearchTerm] = useState('')

  const currentYear = new Date().getFullYear()

  const causes = useMemo(() => causesData ?? [], [causesData])
  const totalDonations = statsQuery.data?.totalAmountRaised ?? 0
  const totalMembers = usersData?.totalCount ?? 0
  const totalGoalAll = causes.reduce((sum, cause) => sum + (cause.fundingGoal ?? 0), 0)
  const totalRaisedProgress = causes.reduce((sum, cause) => sum + cause.totalRaised, 0)
  const overallPercentage = totalGoalAll > 0
    ? Math.min(100, Math.round((totalRaisedProgress / totalGoalAll) * 100))
    : 0

  // Real-time calculation for Donation Trends
  const successfulDonations = useMemo(() => {
    return (donationsData || []).filter(
      (d) => d.status === 'Completed' || d.status === 'Successful'
    )
  }, [donationsData])

  // Helper to parse date string safely (ensuring UTC if no offset specified)
  const parseTxnDate = (val: string): Date => {
    let str = String(val).trim()
    if (str.includes('T') && !str.endsWith('Z') && !/[+-]\d{2}:\d{2}$/.test(str)) {
      str += 'Z'
    }
    return new Date(str)
  }

  // Helper to get local YYYY-MM-DD date key
  const toLocalDateKey = (date: Date) => {
    const y = date.getFullYear()
    const m = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
  }

  const monthlyTrends = useMemo(() => {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    const totals = new Array(12).fill(0)

    successfulDonations.forEach((d) => {
      if (!d.createdAt) return
      const date = parseTxnDate(d.createdAt)
      if (date.getFullYear() === currentYear) {
        const m = date.getMonth()
        if (m >= 0 && m < 12) {
          totals[m] += Number(d.amount) || 0
        }
      }
    })

    const maxAmount = Math.max(...totals, 0)
    const currentMonthIndex = new Date().getMonth()

    return monthNames.map((label, idx) => {
      const amount = totals[idx]
      const isPeak = maxAmount > 0 && amount === maxAmount
      const isCurrentMonth = idx === currentMonthIndex
      const heightPercent = maxAmount > 0
        ? Math.max(8, Math.round((amount / maxAmount) * 85))
        : 8

      return {
        label,
        amount,
        heightPercent,
        isPeak,
        isCurrentMonth,
      }
    })
  }, [successfulDonations, currentYear])

  const yearlyTrends = useMemo(() => {
    const years = [currentYear - 3, currentYear - 2, currentYear - 1, currentYear]
    const totals = [0, 0, 0, 0]

    successfulDonations.forEach((d) => {
      if (!d.createdAt) return
      const date = parseTxnDate(d.createdAt)
      const y = date.getFullYear()
      const idx = years.indexOf(y)
      if (idx !== -1) {
        totals[idx] += Number(d.amount) || 0
      }
    })

    const maxAmount = Math.max(...totals, 0)

    return years.map((year, idx) => {
      const amount = totals[idx]
      const isPeak = maxAmount > 0 && amount === maxAmount
      const heightPercent = maxAmount > 0
        ? Math.max(12, Math.round((amount / maxAmount) * 85))
        : 12

      return {
        label: String(year),
        amount,
        heightPercent,
        isPeak,
        isCurrentMonth: year === currentYear,
      }
    })
  }, [successfulDonations, currentYear])

  const dailyTrends = useMemo(() => {
    const daysCount = 7
    const result = []
    const today = new Date()

    // 7 days rolling up to today
    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date()
      d.setDate(today.getDate() - i)
      const targetDateKey = toLocalDateKey(d)
      const dayLabel = `${d.getDate()}/${d.getMonth() + 1}`

      const dayTotal = successfulDonations
        .filter((txn) => {
          if (!txn.createdAt) return false
          const parsed = parseTxnDate(txn.createdAt)
          return toLocalDateKey(parsed) === targetDateKey
        })
        .reduce((sum, txn) => sum + (Number(txn.amount) || 0), 0)

      result.push({
        label: i === 0 ? (isVi ? 'Hôm nay' : 'Today') : dayLabel,
        amount: dayTotal,
        isToday: i === 0,
      })
    }

    const maxAmount = Math.max(...result.map((r) => r.amount), 0)

    return result.map((item) => ({
      ...item,
      isPeak: maxAmount > 0 && item.amount === maxAmount,
      isCurrentMonth: item.isToday,
      heightPercent: maxAmount > 0 ? Math.max(8, Math.round((item.amount / maxAmount) * 85)) : 8,
    }))
  }, [successfulDonations, isVi])

  const chartPoints =
    chartMode === 'daily'
      ? dailyTrends
      : chartMode === 'monthly'
      ? monthlyTrends
      : yearlyTrends

  const campaignLifecycle = useMemo(() => {
    let active = 0
    let completed = 0
    for (const cause of causes) {
      if (cause.approvalStatus !== 'Approved') continue
      const goal = cause.fundingGoal ?? 0
      if (goal > 0 && cause.totalRaised >= goal) completed++
      else if (cause.isActive && !cause.isArchived) active++
    }
    const total = causes.length
    const share = (count: number) => total ? Math.round(count * 1000 / total) / 10 : 0
    return { total, active, activePercent: share(active), completedPercent: share(completed),
      pendingPercent: share(total - active - completed) }
  }, [causes])

  const topCampaigns = [...causes].sort((a, b) => b.totalRaised - a.totalRaised).slice(0, 3)
  const search = searchTerm.trim().toLowerCase()
  const filteredDonations = (donationsData ?? []).slice(0, 5).filter(donation =>
    [donation.donorName, donation.donorEmail, donation.causeName]
      .some(value => value?.toLowerCase().includes(search))
  )
  const members = usersData?.items.slice(0, 4) ?? []
  const queries = [causesQuery, donationsQuery, statsQuery, usersQuery]
  const appearance = isVi
    ? { loading: 'Đang tải tổng quan…', error: 'Không thể tải tổng quan.', lifecycle: 'Vòng đời chiến dịch',
        members: 'Thành viên mới', count: 'Tổng thành viên', inactive: 'Chờ duyệt hoặc không hoạt động', funded: 'Đạt mục tiêu',
        noCampaigns: 'Chưa có chiến dịch', noMembers: 'Chưa có thành viên', noMatch: 'Không tìm thấy giao dịch phù hợp' }
    : { loading: 'Loading dashboard…', error: 'Unable to load the dashboard.', lifecycle: 'Campaign lifecycle',
        members: 'New members', count: 'Total members', inactive: 'Pending or inactive', funded: 'Goal reached',
        noCampaigns: 'No campaigns yet', noMembers: 'No members yet', noMatch: 'No matching donations' }

  if (queries.some(query => query.isError)) {
    return <ErrorState message={appearance.error} onRetry={() => {
      queries.filter(query => query.isError).forEach(query => void query.refetch())
    }} />
  }
  if (queries.some(query => query.isLoading)) return <p role="status">{appearance.loading}</p>

  return (
    <div className="p-6 lg:p-10 max-w-7xl mx-auto space-y-8 font-sans">
      
      {/* 1. Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* Metric 1: Total Donations */}
        <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-6 shadow-sm border border-ink/5 dark:border-white/10 hover:shadow-md transition flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-2xl bg-sage text-forest grid place-items-center">
                <Banknote className="w-6 h-6" />
              </div>
            </div>
            <p className="text-ink/50 dark:text-cream/50 text-xs font-bold uppercase tracking-widest">
              {t('dashboard.totalDonations')}
            </p>
            <h3 className="serif text-3xl font-bold mt-1 text-ink dark:text-cream">
              {formatCurrency(totalDonations)}
            </h3>
          </div>
        </div>

        {/* Metric 2: Active Campaigns */}
        <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-6 shadow-sm border border-ink/5 dark:border-white/10 hover:shadow-md transition flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-2xl bg-cream dark:bg-white/10 text-earth grid place-items-center">
                <Target className="w-6 h-6" />
              </div>
              <span className="text-xs font-bold text-ink/50 dark:text-cream/50 px-2 py-1">
                {t('dashboard.liveBadge')}
              </span>
            </div>
            <p className="text-ink/50 dark:text-cream/50 text-xs font-bold uppercase tracking-widest">
              {t('dashboard.activeCampaigns')}
            </p>
            <h3 className="serif text-3xl font-bold mt-1 text-ink dark:text-cream">
              {campaignLifecycle.active}
            </h3>
          </div>
        </div>

        {/* Metric 3: Total Volunteers */}
        <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-6 shadow-sm border border-ink/5 dark:border-white/10 hover:shadow-md transition flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-2xl bg-sage text-leaf grid place-items-center">
                <Users2 className="w-6 h-6" />
              </div>
            </div>
            <p className="text-ink/50 dark:text-cream/50 text-xs font-bold uppercase tracking-widest">
              {appearance.count}
            </p>
            <h3 className="serif text-3xl font-bold mt-1 text-ink dark:text-cream">
              {totalMembers}
            </h3>
          </div>
        </div>

        {/* Metric 4: Overall Progress */}
        <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-6 shadow-sm border border-ink/5 dark:border-white/10 hover:shadow-md transition flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-2xl bg-cream dark:bg-white/10 text-ink dark:text-cream grid place-items-center">
                <Sprout className="w-6 h-6 text-earth" />
              </div>
              <span className="text-xs font-bold text-earth">
                {overallPercentage}% {t('dashboard.goalAchieved')}
              </span>
            </div>
            <p className="text-ink/50 dark:text-cream/50 text-xs font-bold uppercase tracking-widest">
              {t('dashboard.overallProgress')}
            </p>
            <h3 className="serif text-3xl font-bold mt-1 text-ink dark:text-cream">
              {formatCurrency(totalRaisedProgress)}
            </h3>
          </div>
          <div className="mt-4 h-1.5 w-full bg-cream dark:bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-forest rounded-full transition-all duration-700"
              style={{ width: `${overallPercentage}%` }}
            />
          </div>
        </div>
      </div>

      {/* 2. Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Donation Trends */}
        <div className="lg:col-span-2 bg-white dark:bg-[#1A231E] rounded-3xl p-8 shadow-sm border border-ink/5 dark:border-white/10">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="serif text-xl font-bold text-ink dark:text-cream">
                {t('dashboard.donationTrends')}
              </h2>
              <p className="text-xs text-ink/40 dark:text-cream/40 mt-1">
                {chartMode === 'daily'
                  ? (isVi ? 'Biến động đóng góp chi tiết trong 7 ngày gần đây' : 'Daily contribution breakdown for the last 7 days')
                  : chartMode === 'monthly'
                  ? (isVi ? `Phân tích đóng góp hàng tháng năm ${currentYear}` : `Monthly contribution analysis for ${currentYear}`)
                  : (isVi ? 'Phân tích xu hướng đóng góp qua các năm gần đây' : 'Multi-year contribution analysis')}
              </p>
            </div>
            
            <div className="flex items-center gap-1.5 bg-cream/50 dark:bg-white/5 p-1 rounded-xl border border-ink/5 dark:border-white/10">
              <button
                type="button"
                onClick={() => setChartMode('daily')}
                className={`px-3 py-1.5 text-[10px] font-bold uppercase rounded-lg transition cursor-pointer ${
                  chartMode === 'daily'
                    ? 'bg-white dark:bg-white/15 text-ink dark:text-cream shadow-2xs font-bold'
                    : 'text-ink/50 dark:text-cream/50 hover:text-ink dark:hover:text-cream'
                }`}
              >
                {t('dashboard.daily', 'Theo Ngày')}
              </button>
              <button
                type="button"
                onClick={() => setChartMode('monthly')}
                className={`px-3 py-1.5 text-[10px] font-bold uppercase rounded-lg transition cursor-pointer ${
                  chartMode === 'monthly'
                    ? 'bg-white dark:bg-white/15 text-ink dark:text-cream shadow-2xs font-bold'
                    : 'text-ink/50 dark:text-cream/50 hover:text-ink dark:hover:text-cream'
                }`}
              >
                {t('dashboard.monthly', 'Theo Tháng')}
              </button>
              <button
                type="button"
                onClick={() => setChartMode('yearly')}
                className={`px-3 py-1.5 text-[10px] font-bold uppercase rounded-lg transition cursor-pointer ${
                  chartMode === 'yearly'
                    ? 'bg-white dark:bg-white/15 text-ink dark:text-cream shadow-2xs font-bold'
                    : 'text-ink/50 dark:text-cream/50 hover:text-ink dark:hover:text-cream'
                }`}
              >
                {t('dashboard.yearly', 'Theo Năm')}
              </button>
            </div>
          </div>

          {/* Bar Chart Container */}
          <div className="h-[260px] w-full relative pt-4">
            <div className="absolute inset-0 flex items-end justify-between gap-1.5 sm:gap-2 px-1 sm:px-2 pb-10">
              {chartPoints.map((point, idx) => {
                const isHighlight = point.isPeak && point.amount > 0
                return (
                  <div
                    key={idx}
                    className={`flex-1 rounded-t-lg relative group transition-all duration-300 cursor-pointer ${
                      isHighlight
                        ? 'bg-forest/25 border-t-2 border-forest hover:bg-forest/35'
                        : point.amount > 0
                        ? 'bg-sage/70 dark:bg-white/10 hover:bg-forest/20'
                        : 'bg-sage/30 dark:bg-white/5 hover:bg-sage/50'
                    }`}
                    style={{ height: `${point.heightPercent}%` }}
                  >
                    {/* Tooltip on hover / permanently visible on peak */}
                    <div
                      className={`absolute -top-7 left-1/2 -translate-x-1/2 transition pointer-events-none whitespace-nowrap z-10 text-[9px] px-2 py-0.5 rounded shadow-xs font-semibold ${
                        isHighlight
                          ? 'opacity-100 bg-forest text-white'
                          : 'opacity-0 group-hover:opacity-100 bg-ink text-white'
                      }`}
                    >
                      {formatCurrency(point.amount)}
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Trục hoành (labels) */}
            <div className="absolute bottom-0 inset-x-0 flex justify-between text-[10px] text-ink/50 dark:text-cream/50 px-1 sm:px-2 border-t border-ink/5 dark:border-white/10 pt-3 font-semibold">
              {chartPoints.map((point, idx) => (
                <span
                  key={idx}
                  className={`text-center flex-1 ${
                    point.isPeak && point.amount > 0
                      ? 'text-forest dark:text-leaf font-bold'
                      : point.isCurrentMonth
                      ? 'text-ink dark:text-cream font-bold'
                      : ''
                  }`}
                >
                  {point.label}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Campaign Lifecycle */}
        <div role="region" aria-label={appearance.lifecycle} className="bg-white dark:bg-[#1A231E] rounded-3xl p-8 shadow-sm border border-ink/5 dark:border-white/10 flex flex-col justify-between">
          <div>
            <h2 className="serif text-xl font-bold text-ink dark:text-cream mb-1">
              {appearance.lifecycle}
            </h2>
            <p className="text-xs text-ink/40 dark:text-cream/40 mb-6">
              {t('dashboard.subtitle')}
            </p>
            
            {/* Dynamic SVG Donut Chart representation */}
            <div className="relative flex justify-center py-6">
              <svg className="w-40 h-40 -rotate-90" viewBox="0 0 120 120">
                {/* Background track */}
                <circle
                  cx="60"
                  cy="60"
                  r={50}
                  fill="transparent"
                  stroke="currentColor"
                  className="text-sage/40 dark:text-white/10"
                  strokeWidth="16"
                />
                {/* Active Segment (Forest Green) */}
                {campaignLifecycle.activePercent > 0 && (
                  <circle
                    cx="60"
                    cy="60"
                    r={50}
                    fill="transparent"
                    stroke="#2D5A27"
                    strokeWidth="16"
                    strokeDasharray={`${(campaignLifecycle.activePercent / 100) * 314.16} 314.16`}
                    strokeDashoffset="0"
                    className="transition-all duration-700"
                  />
                )}
                {/* Completed Segment (Earth Amber) */}
                {campaignLifecycle.completedPercent > 0 && (
                  <circle
                    cx="60"
                    cy="60"
                    r={50}
                    fill="transparent"
                    stroke="#C08A3E"
                    strokeWidth="16"
                    strokeDasharray={`${(campaignLifecycle.completedPercent / 100) * 314.16} 314.16`}
                    strokeDashoffset={`${-((campaignLifecycle.activePercent / 100) * 314.16)}`}
                    className="transition-all duration-700"
                  />
                )}
                {/* Pending Segment (Gray/Pending) */}
                {campaignLifecycle.pendingPercent > 0 && (
                  <circle
                    cx="60"
                    cy="60"
                    r={50}
                    fill="transparent"
                    stroke="#9CA3AF"
                    strokeWidth="16"
                    strokeDasharray={`${(campaignLifecycle.pendingPercent / 100) * 314.16} 314.16`}
                    strokeDashoffset={`${-(((campaignLifecycle.activePercent + campaignLifecycle.completedPercent) / 100) * 314.16)}`}
                    className="transition-all duration-700"
                  />
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-3xl font-bold text-ink dark:text-cream">
                  {campaignLifecycle.total}
                </span>
                <span className="text-[9px] uppercase tracking-widest text-ink/40 dark:text-cream/40 font-bold">
                  {isVi ? 'Chiến dịch' : 'Campaigns'}
                </span>
              </div>
            </div>
          </div>
          
          <div className="mt-6 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-forest" />
                <span className="text-ink/80 dark:text-cream/80">{t('status.active')}</span>
              </div>
              <span className="font-bold text-forest">
                {campaignLifecycle.activePercent}%
              </span>
            </div>
            
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-earth" />
                <span className="text-ink/80 dark:text-cream/80">{appearance.funded}</span>
              </div>
              <span className="font-bold text-earth">
                {campaignLifecycle.completedPercent}%
              </span>
            </div>
            
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-gray-400" />
                <span className="text-ink/80 dark:text-cream/80">{appearance.inactive}</span>
              </div>
              <span className="font-bold text-ink/50 dark:text-cream/50">
                {campaignLifecycle.pendingPercent}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Campaign Performance */}
      <div>
        <div className="flex items-center justify-between mb-6">
          <h2 className="serif text-2xl font-bold text-ink dark:text-cream">
            {t('dashboard.topCampaigns')}
          </h2>
          <Link
            to={ROUTES.ADMIN_CAMPAIGNS}
            className="text-forest dark:text-leaf text-xs font-bold uppercase tracking-widest hover:text-ink dark:hover:text-cream transition"
          >
            {t('campaigns.title')} →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {topCampaigns.length === 0 && <p>{appearance.noCampaigns}</p>}
          {topCampaigns.map(camp => {
            const goal = camp.fundingGoal ?? 0
            const progress = goal > 0 ? Math.min(100, Math.round(camp.totalRaised / goal * 100)) : 0
            return (
              <article
                key={camp.id}
                className="group bg-white dark:bg-[#1A231E] rounded-3xl overflow-hidden border border-ink/5 dark:border-white/10 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 shadow-sm"
              >
                <div className="h-40 overflow-hidden relative">
                  <img
                    src={camp.imageUrl || '/classroom-library.jpg'}
                    className="w-full h-full object-cover group-hover:scale-110 transition duration-700"
                    alt={camp.name}
                    onError={(e) => {
                      const target = e.currentTarget as HTMLImageElement
                      target.src = '/classroom-library.jpg'
                    }}
                  />
                </div>
                <div className="p-6">
                  <h3 className="serif text-xl font-bold mb-2 text-ink dark:text-cream line-clamp-1">
                    <Link to={`/admin/campaigns/${camp.id}`} className="hover:text-forest transition">
                      {camp.name}
                    </Link>
                  </h3>
                  <div className="flex justify-between text-xs mb-3">
                    <span className="text-ink/60 dark:text-cream/60">
                      {formatCurrency(camp.totalRaised)}{' '}
                      <span className="text-ink/30 dark:text-cream/30">/ {formatCurrency(goal)}</span>
                    </span>
                    <span className="font-bold text-forest dark:text-leaf">{progress}%</span>
                  </div>
                  <div className="h-1.5 bg-sage dark:bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-forest rounded-full transition-all duration-700"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </div>

      {/* 4. Recent Donations Table */}
      <div className="bg-white dark:bg-[#1A231E] rounded-3xl overflow-hidden shadow-sm border border-ink/5 dark:border-white/10">
        <div className="p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-ink/5 dark:border-white/10">
          <div>
            <h2 className="serif text-2xl font-bold text-ink dark:text-cream">
              {t('dashboard.recentDonations')}
            </h2>
            <p className="text-xs text-ink/40 dark:text-cream/40 mt-1">
              {t('dashboard.donationTrendsSubtitle')}
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink/30 dark:text-cream/40" />
              <input
                type="text"
                placeholder={t('dashboard.searchDonationsPlaceholder')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 pr-4 py-2 bg-cream/50 dark:bg-white/5 rounded-xl text-xs outline-none focus:ring-2 focus:ring-forest/20 transition text-ink dark:text-cream placeholder:text-ink/30 dark:placeholder:text-cream/30 border border-transparent focus:border-forest/30"
              />
            </div>
            <button
              type="button"
              onClick={() => void queryClient.invalidateQueries({ queryKey: ['donations'] })}
              className="p-2 bg-cream/50 dark:bg-white/5 rounded-xl text-ink/60 dark:text-cream/60 hover:text-forest transition cursor-pointer"
              title="Refresh"
            >
              <Filter className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-[10px] uppercase tracking-widest text-ink/40 dark:text-cream/40 bg-cream/30 dark:bg-white/5 border-b border-ink/5 dark:border-white/10">
                <th className="px-8 py-5 font-bold">{t('donations.table.donor')}</th>
                <th className="px-6 py-5 font-bold">{t('donations.table.campaign')}</th>
                <th className="px-6 py-5 font-bold">{t('donations.table.amount')}</th>
                <th className="px-6 py-5 font-bold">{t('donations.table.date')}</th>
                <th className="px-6 py-5 font-bold text-center">{t('donations.table.status')}</th>
                <th className="px-8 py-5"></th>
              </tr>
            </thead>
            <tbody className="text-sm text-ink/75 dark:text-cream/80 divide-y divide-ink/5 dark:divide-white/10">
              {filteredDonations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-8 py-8 text-center text-xs text-ink/40 dark:text-cream/40">
                    {search && donationsData?.length ? appearance.noMatch : t('donations.empty', 'Chưa có khoản quyên góp nào được ghi nhận')}
                  </td>
                </tr>
              ) : (
                filteredDonations.map((don) => (
                  <tr key={don.id} className="hover:bg-cream/30 dark:hover:bg-white/5 transition cursor-pointer">
                    <td className="px-8 py-4">
                      <div>
                        <p className="font-bold text-ink dark:text-cream text-xs">{don.donorName || '—'}</p>
                        <p className="text-[10px] text-ink/40 dark:text-cream/40">{don.donorEmail || '—'}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-xs font-medium text-ink dark:text-cream">
                      {don.causeName || '—'}
                    </td>
                    <td className="px-6 py-4 font-bold text-forest dark:text-leaf text-xs">
                      {formatCurrency(don.amount)}
                    </td>
                    <td className="px-6 py-4 text-xs text-ink/50 dark:text-cream/50">
                      {don.createdAt ? parseTxnDate(don.createdAt).toLocaleDateString(i18n.language) : '—'}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-sage text-forest">
                        {getLocalizedStatus(don.status, t)}
                      </span>
                    </td>
                    <td className="px-8 py-4 text-right">
                      <Link
                        to={ROUTES.ADMIN_DONATIONS}
                        className="text-ink/40 dark:text-cream/40 hover:text-forest transition"
                        title={t('donations.actions.viewReceipt')}
                      >
                        <ExternalLink className="w-4 h-4 inline" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Volunteer Roster */}
      <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-8 shadow-sm border border-ink/5 dark:border-white/10">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="serif text-2xl font-bold text-ink dark:text-cream">
              {appearance.members}
            </h2>
          </div>
          <Link
            to={ROUTES.ADMIN_USERS}
            className="text-forest dark:text-leaf text-xs font-bold uppercase tracking-widest hover:text-ink dark:hover:text-cream transition"
          >
            {t('dashboard.viewDirectory')} →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {members.length === 0 && <p>{appearance.noMembers}</p>}
          {members.map(member => (
            <div
              key={member.id}
              className="p-5 rounded-2xl bg-cream/40 dark:bg-white/5 border border-ink/5 dark:border-white/5 flex flex-col items-center text-center hover:bg-cream dark:hover:bg-white/10 transition"
            >
              <div className="w-12 h-12 rounded-2xl bg-forest/10 dark:bg-leaf/20 text-forest dark:text-leaf grid place-items-center font-bold text-base mb-3">
                {(member.fullName || member.email || '—').charAt(0).toUpperCase()}
              </div>
              <p className="font-bold text-sm text-ink dark:text-cream">{member.fullName || '—'}</p>
              <p className="text-[10px] text-ink/40 dark:text-cream/40 mb-3">{member.email || '—'}</p>
              <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-sage text-forest">
                {getLocalizedStatus(member.isActive ? 'Active' : 'Inactive', t)}
              </span>
            </div>
          ))}
        </div>
      </div>

    </div>
  )
}

export default AdminDashboardPage
