import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ROUTES } from '@/routes/route-paths'
import {
  Apple,
  Activity,
  BookOpen,
  CircleDollarSign,
  Droplets,
  Ellipsis,
  Eye,
  HeartHandshake,
  LayoutGrid,
  Layers,
  List,
  Loader2,
  Plus,
  Radio,
  Search,
  Stethoscope,
  Trees,
  type LucideIcon,
} from 'lucide-react'
import { useCausesQuery } from '@/campaigns/useCausesQuery'
import type { CampaignStatus, CampaignStatusAction, Cause } from '@/types/donation'
import { campaignStatuses, getCampaignStatus } from '@/campaigns/campaignLifecycle'
import { AdminPagination } from '@/components/admin/AdminPagination'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'
import { CampaignActionDialog } from '@/components/admin/CampaignActionDialog'
import { formatCurrency } from '@/utils/format'

const pageSize = 12
const emptyCauses: Cause[] = []
const badgeColors: Record<CampaignStatus, string> = {
  DRAFT: 'border-stone-300 bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-200',
  ACTIVE: 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  PAUSED: 'border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-300',
  COMPLETED: 'border-blue-300 bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-300',
  ARCHIVED: 'border-stone-700 bg-stone-700 text-white dark:bg-stone-950',
}

function CampaignCover({ cause, icon: Icon }: { cause: Cause; icon: LucideIcon }) {
  const [failed, setFailed] = useState(false)
  if (cause.imageUrl && !failed) {
    return <img src={cause.imageUrl} alt={cause.name} onError={() => setFailed(true)}
      className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
  }
  return (
    <div className="flex h-full items-center justify-center text-[#397152] dark:text-[#A1D1B4]">
      <Icon className="h-10 w-10 opacity-60" aria-hidden="true" />
    </div>
  )
}

function CampaignBadges({ cause }: { cause: Cause }) {
  const { t } = useTranslation('admin')
  const status = getCampaignStatus(cause)
  return (
    <div className="flex flex-wrap gap-1.5">
      <Badge className={`inline-flex items-center gap-1.5 ${badgeColors[status]}`}>
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
        {t(`campaignList.status.${status}`)}
      </Badge>
      {status === 'DRAFT' && cause.approvalStatus === 'PendingApproval' && <Badge variant="outline">{t('campaignList.pending')}</Badge>}
      {status === 'DRAFT' && cause.approvalStatus === 'Rejected' && <Badge variant="outline">{t('campaignList.rejected')}</Badge>}
    </div>
  )
}

function CampaignProgress({ cause }: { cause: Cause }) {
  const { t } = useTranslation('admin')
  const goal = Number(cause.fundingGoal) || 0
  const raised = Number(cause.totalRaised) || 0
  const percentage = goal > 0 ? Math.min(100, Math.max(0, Math.round((raised / goal) * 100))) : null

  return (
    <div className="min-w-28">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-semibold text-[#203B2E] dark:text-[#FAF7F2]">{formatCurrency(raised)}</span>
        {percentage !== null && <span className="text-[10px] text-stone-400">{percentage}%</span>}
      </div>
      {percentage !== null ? (
        <div
          role="progressbar"
          aria-label={t('campaignList.progress', { name: cause.name })}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percentage}
          className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#EEF0E9] dark:bg-stone-800"
        >
          <span className="block h-full rounded-full bg-[#4A9B6F] transition-[width]" style={{ width: `${percentage}%` }} />
        </div>
      ) : (
        <p className="mt-1 text-[10px] text-stone-400">{t('campaignList.noGoal')}</p>
      )}
    </div>
  )
}

function CampaignMetric({ label, value, detail, icon: Icon, tone }: {
  label: string
  value: string | number
  detail: string
  icon: LucideIcon
  tone: string
}) {
  return (
    <article className="rounded-2xl border border-[#E7E1D8] bg-white p-4 shadow-sm dark:border-[#28352D] dark:bg-[#1A231E] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-stone-500 dark:text-stone-400">{label}</p>
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tone}`}>
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <strong className="font-serif text-[27px] leading-none text-[#18352A] dark:text-[#FAF7F2]">{value}</strong>
        <span className="text-[11px] text-stone-400">{detail}</span>
      </div>
    </article>
  )
}

function getCauseIcon(nameOrSlug: string) {
  const s = (nameOrSlug || '').toLowerCase()
  if (s.includes('water') || s.includes('nước') || s.includes('borehole')) {
    return Droplets
  }
  if (s.includes('cataract') || s.includes('surgery') || s.includes('mắt') || s.includes('sight')) {
    return Eye
  }
  if (s.includes('neonatal') || s.includes('maternal') || s.includes('clinic') || s.includes('y tế') || s.includes('healthcare')) {
    return Stethoscope
  }
  if (s.includes('nutrition') || s.includes('dinh dưỡng') || s.includes('stunting') || s.includes('food')) {
    return Apple
  }
  if (s.includes('stem') || s.includes('library') || s.includes('thư viện') || s.includes('learning') || s.includes('giáo dục') || s.includes('classroom')) {
    return BookOpen
  }
  if (s.includes('agroforestry') || s.includes('rainforest') || s.includes('rừng') || s.includes('buffer') || s.includes('roots')) {
    return Trees
  }
  return HeartHandshake
}

export function AdminCausesPage() {
  const { t, i18n } = useTranslation('admin')
  const {
    data: causes = emptyCauses,
    isLoading,
    error: loadErrorQuery,
    refetch: fetchCauses,
  } = useCausesQuery(true)

  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<CampaignStatus | 'all'>('ACTIVE')
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table')
  const [page, setPage] = useState(1)
  const [confirmation, setConfirmation] = useState<{ cause: Cause; action: CampaignStatusAction } | null>(null)
  const loadError = loadErrorQuery ? t('campaignList.loadError') : null
  const searchTerm = search.trim().toLocaleLowerCase('vi')
  const { filters, totalRaised, totalDonations } = useMemo(() => {
    const byStatus = { DRAFT: [], ACTIVE: [], PAUSED: [], COMPLETED: [], ARCHIVED: [] } as Record<CampaignStatus, Cause[]>
    const matching: Cause[] = []
    let totalRaised = 0
    let totalDonations = 0
    for (const cause of causes) {
      totalRaised += cause.totalRaised || 0
      totalDonations += cause.totalDonationsCount || 0
      if (![cause.name, cause.slug, cause.category].some(field => field?.toLocaleLowerCase('vi').includes(searchTerm))) continue
      matching.push(cause)
      byStatus[getCampaignStatus(cause)].push(cause)
    }
    const filters = [
      { value: 'all' as const, label: t('campaignList.all'), items: matching },
      ...campaignStatuses.map(value => ({ value, label: t(`campaignList.status.${value}`), items: byStatus[value] })),
    ]
    return { filters, totalRaised, totalDonations }
  }, [causes, searchTerm, t])

  const totalCauses = causes.length
  const activeTotal = causes.filter(cause => getCampaignStatus(cause) === 'ACTIVE').length
  const filtered = filters.find(({ value }) => value === statusFilter)?.items ?? []
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const pageItems = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  const renderActions = (cause: Cause, align: 'start' | 'end' = 'end') => {
    const status = getCampaignStatus(cause)
    const goToDetail = (report = false) => navigate(`/admin/campaigns/${cause.id}${report ? '?report=1' : ''}`)
    const button = (label: string, click: () => void, className = '', disabled = false) => (
      <Button key={label} type="button" variant="outline" size="sm" disabled={disabled} onClick={click}
        className={`h-8 whitespace-nowrap rounded-lg border-[#E7E1D8] px-2.5 text-[11px] dark:border-[#28352D] ${className}`}>
        {label}
      </Button>
    )
    const action = (key: CampaignStatusAction, className = '', disabled = false) =>
      button(t(`campaignList.action.${key}`), () => setConfirmation({ cause, action: key }), className, disabled)
    const menu = (actions: CampaignStatusAction[]) => actions.length > 0 && (
      <details key={`menu-${cause.id}`} className="group relative">
        <summary
          role="button"
          aria-label={t('campaignList.moreFor', { name: cause.name })}
          title={t('campaignList.more')}
          className="flex h-8 w-8 list-none cursor-pointer items-center justify-center rounded-lg text-stone-500 outline-none hover:bg-stone-100 focus-visible:ring-2 focus-visible:ring-[#4A9B6F] dark:text-stone-300 dark:hover:bg-stone-800 [&::-webkit-details-marker]:hidden"
        >
          <Ellipsis className="h-4 w-4" aria-hidden="true" />
        </summary>
        <div role="group" aria-label={t('campaignList.actionsFor', { name: cause.name })}
          className="mt-1 flex min-w-40 flex-col rounded-xl border border-[#E7E1D8] bg-white p-1 shadow-xl dark:border-[#28352D] dark:bg-[#1A231E]">
          {actions.map((key) => (
            <button
              key={key}
              type="button"
              disabled={key === 'publish' && cause.approvalStatus === 'Rejected'}
              onClick={(event) => {
                const details = event.currentTarget.closest('details')
                details?.removeAttribute('open')
                details?.querySelector('summary')?.focus()
                setConfirmation({ cause, action: key })
              }}
              className={`rounded-lg px-3 py-2 text-left text-xs transition hover:bg-[#F5F3F0] disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-[#202C24] ${
                key === 'delete' || key === 'reject' ? 'text-red-700 dark:text-red-300' : 'text-stone-700 dark:text-stone-200'
              }`}
            >
              {t(`campaignList.action.${key}`)}
            </button>
          ))}
        </div>
      </details>
    )

    switch (status) {
      case 'DRAFT':
        return <div className={`flex flex-wrap items-center gap-1.5 ${align === 'end' ? 'justify-end' : 'justify-start'}`}>
          {button(t('campaignList.edit'), () => goToDetail())}
          {cause.approvalStatus === 'PendingApproval'
            ? <>{action('approve', 'border-emerald-200 text-emerald-800 hover:bg-emerald-50')}{menu(['reject'])}</>
            : <>{action('publish', 'border-[#1E3F2F] bg-[#1E3F2F] text-white hover:bg-[#27533E] hover:text-white', cause.approvalStatus === 'Rejected')}{menu(['delete'])}</>}
        </div>
      case 'ACTIVE':
        return <div className={`flex flex-wrap items-center gap-1.5 ${align === 'end' ? 'justify-end' : 'justify-start'}`}>
          {button(t('campaignList.edit'), () => goToDetail())}
          {action('pause', 'border-amber-200 text-amber-900 hover:bg-amber-50')}
          {menu(['complete'])}
        </div>
      case 'PAUSED':
        return <div className={`flex flex-wrap items-center gap-1.5 ${align === 'end' ? 'justify-end' : 'justify-start'}`}>
          {button(t('campaignList.edit'), () => goToDetail())}
          {action('resume', 'border-emerald-200 text-emerald-800 hover:bg-emerald-50')}
          {menu(['complete'])}
        </div>
      case 'COMPLETED':
        return <div className={`flex flex-wrap items-center gap-1.5 ${align === 'end' ? 'justify-end' : 'justify-start'}`}>
          {button(t('campaignList.view'), () => goToDetail())}
          {button(t('campaignList.report'), () => goToDetail(true))}
          {menu(['archive'])}
        </div>
      case 'ARCHIVED':
        return <div className={`flex flex-wrap items-center gap-1.5 ${align === 'end' ? 'justify-end' : 'justify-start'}`}>
          {button(t('campaignList.details'), () => goToDetail())}
          {action('restore', 'border-emerald-200 text-emerald-800 hover:bg-emerald-50')}
        </div>
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] p-5 font-sans text-[#18352A] dark:text-stone-100 sm:p-7 xl:px-9 xl:py-8">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[.16em] text-[#9F3C16]">
            <span aria-hidden="true" className="h-px w-5 bg-[#D4A574]" />{t('campaignList.eyebrow')}
          </div>
          <h1 className="font-serif text-[28px] font-semibold leading-tight tracking-[-.02em] text-[#18352A] dark:text-[#FAF7F2] sm:text-[34px]">
            {t('campaignList.title')}
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-stone-500 dark:text-stone-400">
            {t('campaignList.intro')}
          </p>
        </div>
        <Button
          type="button"
          onClick={() => navigate(ROUTES.ADMIN_CAMPAIGN_CREATE)}
          className="h-11 shrink-0 gap-2 rounded-xl bg-[#1E3F2F] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#27533E]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />{t('campaignList.create')}
        </Button>
      </section>

      <section aria-label={t('campaignList.overview')} className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <CampaignMetric
          label={t('campaignList.total')}
          value={totalCauses}
          detail={t('campaignList.system')}
          icon={Layers}
          tone="bg-[#F5F3F0] text-[#53685C] dark:bg-stone-800 dark:text-stone-300"
        />
        <CampaignMetric
          label={t('campaignList.active')}
          value={activeTotal}
          detail={'/ ' + t('campaignList.count', { count: totalCauses })}
          icon={Radio}
          tone="bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
        />
        <CampaignMetric
          label={t('donations.metrics.totalRaised')}
          value={formatCurrency(totalRaised)}
          detail={t('campaignList.combined')}
          icon={CircleDollarSign}
          tone="bg-[#FBF4E8] text-[#9A6711] dark:bg-amber-950 dark:text-amber-300"
        />
        <CampaignMetric
          label={t('dashboard.totalDonations')}
          value={totalDonations.toLocaleString(i18n.language)}
          detail={t('campaignList.donations')}
          icon={Activity}
          tone="bg-[#F6EFEB] text-[#9F3C16] dark:bg-orange-950 dark:text-orange-300"
        />
      </section>

      <section className="mt-7 overflow-hidden rounded-2xl border border-[#E7E1D8] bg-white shadow-sm dark:border-[#28352D] dark:bg-[#1A231E]">
        <div className="border-b border-[#EEEAE3] px-4 pt-4 dark:border-[#28352D] sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#18352A] dark:text-[#FAF7F2]">{t('campaignList.list')}</h2>
              <p className="mt-0.5 text-xs text-stone-400">
                {t(searchTerm ? 'campaignList.matches' : 'campaignList.count', { count: filtered.length })}
                {statusFilter !== 'all' ? ` · ${t(`campaignList.status.${statusFilter}`)}` : ''}
              </p>
            </div>
          </div>
          <div role="group" aria-label={t('campaignList.filter')}
            className="mt-4 flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {filters.map(({ value, label, items }) => (
              <button
                key={value}
                type="button"
                aria-pressed={statusFilter === value}
                aria-label={`${label} (${items.length})`}
                onClick={() => { setStatusFilter(value); setPage(1) }}
                className={`relative shrink-0 whitespace-nowrap px-3 py-2.5 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A9B6F] ${
                  statusFilter === value
                    ? 'font-semibold text-[#1E3F2F] dark:text-[#BCEECF]'
                    : 'font-medium text-stone-500 hover:text-[#1E3F2F] dark:text-stone-400 dark:hover:text-stone-100'
                }`}
              >
                {label}<span className={`ml-1 text-[10px] ${statusFilter === value ? 'text-[#1E3F2F]/65 dark:text-[#BCEECF]/65' : 'text-stone-400'}`}>
                  {items.length}
                </span>
                {statusFilter === value && <span aria-hidden="true" className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-[#1E3F2F] dark:bg-[#BCEECF]" />}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3 border-b border-[#EEEAE3] p-4 dark:border-[#28352D] sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <label className="relative block w-full sm:max-w-[360px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" aria-hidden="true" />
            <Input
              type="search"
              value={search}
              onChange={(event) => { setSearch(event.target.value); setPage(1) }}
              aria-label={t('campaignList.search')}
              placeholder={t('campaignList.placeholder')}
              className="h-10 rounded-xl border-[#E7E1D8] bg-[#FCFBF9] pl-9 text-xs focus:border-[#567B63] focus:ring-2 focus:ring-[#E3EEE7] dark:border-[#28352D] dark:bg-[#151D18]"
            />
          </label>
          <div className="flex items-center justify-between gap-3 sm:justify-end">
            <span className="text-xs text-stone-400">{t('campaignList.results', { count: filtered.length })}</span>
            <span aria-hidden="true" className="h-4 w-px bg-stone-200 dark:bg-stone-700" />
            <div role="group" aria-label={t('campaignList.mode')} className="flex items-center rounded-lg border border-[#E7E1D8] bg-[#FCFBF9] p-0.5 dark:border-[#28352D] dark:bg-[#151D18]">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-pressed={viewMode === 'table'}
                aria-label={t('campaignList.table')}
                title={t('campaignList.table')}
                className={`flex h-8 w-8 items-center justify-center rounded-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A9B6F] ${viewMode === 'table' ? 'bg-[#1E3F2F] text-white shadow-sm' : 'text-stone-400 hover:text-[#18352A] dark:hover:text-white'}`}
              >
                <List className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-pressed={viewMode === 'grid'}
                aria-label={t('campaignList.grid')}
                title={t('campaignList.grid')}
                className={`flex h-8 w-8 items-center justify-center rounded-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A9B6F] ${viewMode === 'grid' ? 'bg-[#1E3F2F] text-white shadow-sm' : 'text-stone-400 hover:text-[#18352A] dark:hover:text-white'}`}
              >
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="flex min-h-72 flex-col items-center justify-center gap-3 py-16">
            <Loader2 className="h-6 w-6 animate-spin text-[#1E3F2F] dark:text-[#C5A059]" />
            <p className="text-sm font-medium text-stone-500">{t('campaignList.loading')}</p>
          </div>
        ) : loadError ? (
          <div className="p-6"><ErrorState message={loadError} onRetry={() => void fetchCauses()} /></div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center sm:p-12">
            <EmptyState
              icon={HeartHandshake}
              title={t(statusFilter === 'ARCHIVED' && !searchTerm ? 'campaigns.archive.empty' : 'campaigns.empty')}
              description={statusFilter === 'ARCHIVED' && !searchTerm ? '' : t('campaignList.tryOther')}
            />
          </div>
        ) : viewMode === 'table' ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#EEEAE3] bg-[#FCFBF9] text-[10px] font-semibold uppercase tracking-[.12em] text-stone-400 dark:border-[#28352D] dark:bg-[#18221C]">
                  <th scope="col" className="w-[38%] px-5 py-3">{t('campaignList.campaign')}</th>
                  <th scope="col" className="w-[19%] px-4 py-3">{t('campaignList.raised')}</th>
                  <th scope="col" className="w-[11%] px-4 py-3">{t('campaignList.gifts')}</th>
                  <th scope="col" className="w-[14%] px-4 py-3">{t('campaignList.state')}</th>
                  <th scope="col" className="px-4 py-3 text-right">{t('campaignList.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EDE7] dark:divide-[#28352D]">
                {pageItems.map((cause) => {
                  const Icon = getCauseIcon(cause.name)
                  return (
                    <tr key={cause.id} className="transition-colors hover:bg-[#FCFBF9] dark:hover:bg-[#202C24]">
                      <td className="px-5 py-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF5ED] text-[#397152] dark:bg-[#24362A] dark:text-[#A1D1B4]">
                            <Icon className="h-5 w-5" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-semibold text-[#203B2E] dark:text-[#FAF7F2]">{cause.name}</p>
                            <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11px] text-stone-400">
                              <span className="truncate font-mono">/{cause.slug}</span>
                              {cause.category && <><span aria-hidden="true">·</span><span className="truncate">{cause.category}</span></>}
                              {cause.imageUrl && <span className="shrink-0 text-emerald-700 dark:text-emerald-400">· {t('campaignList.image')}</span>}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4"><CampaignProgress cause={cause} /></td>
                      <td className="px-4 py-4 text-xs font-medium text-stone-600 dark:text-stone-300">
                        {(cause.totalDonationsCount || 0).toLocaleString(i18n.language)}
                      </td>
                      <td className="px-4 py-4"><CampaignBadges cause={cause} /></td>
                      <td className="px-4 py-4"><div className="flex justify-end">{renderActions(cause)}</div></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3 sm:p-5">
            {pageItems.map((cause) => {
              return (
                <article key={cause.id} className="group flex min-w-0 flex-col overflow-visible rounded-2xl border border-[#E7E1D8] bg-white shadow-sm transition hover:shadow-md dark:border-[#28352D] dark:bg-[#1A231E]">
                  <div className="relative h-32 overflow-hidden rounded-t-2xl bg-[#EFF5ED] dark:bg-[#18221C]">
                    <CampaignCover key={cause.imageUrl} cause={cause} icon={getCauseIcon(cause.name)} />
                    <div className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold text-[#18352A] backdrop-blur-sm">#{cause.displayOrder}</div>
                    <div className="absolute right-3 top-3"><CampaignBadges cause={cause} /></div>
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <h3 className="truncate font-serif text-base font-semibold text-[#203B2E] dark:text-[#FAF7F2]">{cause.name}</h3>
                    <p className="mt-0.5 truncate text-[11px] text-stone-400">/{cause.slug}{cause.category ? ` · ${cause.category}` : ''}</p>
                    <p className="mt-2 line-clamp-2 min-h-8 text-xs text-stone-500 dark:text-stone-400">
                      {cause.description || t('campaignList.noDescription')}
                    </p>
                    <div className="mt-4 border-t border-[#EEEAE3] pt-3 dark:border-[#28352D]">
                      <CampaignProgress cause={cause} />
                      <p className="mt-2 text-[11px] text-stone-500 dark:text-stone-400">
                        {(cause.totalDonationsCount || 0).toLocaleString(i18n.language)} {t('campaignList.donations')}
                      </p>
                    </div>
                  </div>
                  <div className="border-t border-[#EEEAE3] bg-[#FCFBF9] px-4 py-2.5 dark:border-[#28352D] dark:bg-[#18221C]">
                    {renderActions(cause, 'start')}
                  </div>
                </article>
              )
            })}
          </div>
        )}

        {!isLoading && !loadError && filtered.length > 0 && (
          <AdminPagination
            page={currentPage}
            totalPages={totalPages}
            totalCount={filtered.length}
            onPageChange={setPage}
            showPageNumbers
            rangeStart={(currentPage - 1) * pageSize + 1}
            rangeEnd={Math.min(currentPage * pageSize, filtered.length)}
          />
        )}
      </section>
      {confirmation && (
        <CampaignActionDialog campaign={confirmation.cause} action={confirmation.action}
          onClose={() => setConfirmation(null)} />
      )}
    </div>
  )
}
