import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import {
  Sparkles,
  CheckCircle2,
  XCircle,
  Clock,
  Building2,
  ExternalLink,
  Loader2,
  RefreshCw,
  Search,
  Inbox,
} from 'lucide-react'
import { toast } from 'sonner'
import { adminService, PhilanthropistRequestItem } from '@/services/adminService'
import { ROUTES } from '@/routes/route-paths'

function getInitials(fullName?: string | null, email?: string) {
  const source = (fullName || email || 'U').trim()
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
  }
  return source.slice(0, 2).toUpperCase()
}

function getStatusBadge(
  status: PhilanthropistRequestItem['status'],
  t: TFunction<'admin'>,
  compact = false
) {
  const baseClass = compact
    ? 'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0'
    : 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider shrink-0'

  if (status === 'Approved') {
    return (
      <span
        className={`${baseClass} bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300`}
      >
        <CheckCircle2 className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
        <span>
          {compact
            ? t('philanthropistRequests.status.approvedCompact')
            : t('philanthropistRequests.status.approved')}
        </span>
      </span>
    )
  }

  if (status === 'Rejected') {
    return (
      <span
        className={`${baseClass} bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300`}
      >
        <XCircle className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
        <span>{t('philanthropistRequests.status.rejected')}</span>
      </span>
    )
  }

  return (
    <span
      className={`${baseClass} bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300`}
    >
      <Clock className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
      <span>
        {compact
          ? t('philanthropistRequests.status.pendingCompact')
          : t('philanthropistRequests.status.pending')}
      </span>
    </span>
  )
}

export function AdminPhilanthropistRequestsPage() {
  const { t, i18n } = useTranslation('admin')
  const dateLocale = i18n.language.startsWith('en') ? 'en-US' : 'vi-VN'

  const [requests, setRequests] = useState<PhilanthropistRequestItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<'all' | 'Pending' | 'Approved' | 'Rejected'>('all')
  const [search, setSearch] = useState('')
  const [processingId, setProcessingId] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const fetchRequests = async () => {
    setIsLoading(true)
    try {
      const res = await adminService.getPhilanthropistRequests('all')
      setRequests(res.data || [])
    } catch (err: any) {
      console.error('Failed to load philanthropist requests:', err)
      toast.error(t('philanthropistRequests.messages.loadError'))
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchRequests()
  }, [])

  const handleApprove = async (item: PhilanthropistRequestItem) => {
    if (
      !window.confirm(
        t('philanthropistRequests.prompts.confirmApprove', { email: item.userEmail })
      )
    ) {
      return
    }

    setProcessingId(item.id)
    try {
      await adminService.approvePhilanthropistRequest(
        item.id,
        t('philanthropistRequests.prompts.defaultApproveNote')
      )
      toast.success(
        t('philanthropistRequests.messages.approveSuccess', { email: item.userEmail })
      )
      fetchRequests()
    } catch (err: any) {
      const msg =
        err.response?.data?.message || t('philanthropistRequests.messages.approveError')
      toast.error(msg)
    } finally {
      setProcessingId(null)
    }
  }

  const handleReject = async (item: PhilanthropistRequestItem) => {
    const reason = window.prompt(
      t('philanthropistRequests.prompts.rejectReason', { email: item.userEmail }),
      t('philanthropistRequests.prompts.defaultRejectReason')
    )
    if (reason === null) return

    setProcessingId(item.id)
    try {
      await adminService.rejectPhilanthropistRequest(item.id, reason.trim())
      toast.info(t('philanthropistRequests.messages.rejectInfo', { email: item.userEmail }))
      fetchRequests()
    } catch (err: any) {
      const msg =
        err.response?.data?.message || t('philanthropistRequests.messages.rejectError')
      toast.error(msg)
    } finally {
      setProcessingId(null)
    }
  }

  const filteredItems = requests.filter((r) => {
    if (statusFilter !== 'all' && r.status !== statusFilter) return false
    const q = search.toLowerCase().trim()
    return (
      !q ||
      r.userEmail.toLowerCase().includes(q) ||
      (r.userFullName && r.userFullName.toLowerCase().includes(q)) ||
      (r.organizationName && r.organizationName.toLowerCase().includes(q)) ||
      r.bio.toLowerCase().includes(q)
    )
  })

  const selectedItem =
    filteredItems.find((item) => item.id === selectedId) ?? filteredItems[0] ?? null

  const totalCount = requests.length
  const pendingCount = requests.filter((r) => r.status === 'Pending').length
  const approvedCount = requests.filter((r) => r.status === 'Approved').length
  const rejectedCount = requests.filter((r) => r.status === 'Rejected').length

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-8 pb-16 space-y-6 font-sans">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-sage dark:border-white/10">
        <div>
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-xs font-semibold text-earth mb-1.5"
          >
            <Link to={ROUTES.ADMIN_USERS} className="hover:underline">
              {t('philanthropistRequests.breadcrumbParent')}
            </Link>
            <span>/</span>
            <span className="text-forest dark:text-leaf font-bold">
              {t('philanthropistRequests.breadcrumbCurrent')}
            </span>
          </nav>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink dark:text-cream flex items-center gap-2.5">
            <Sparkles className="w-6 h-6 sm:w-7 sm:h-7 text-amber-500 shrink-0" />
            <span>{t('philanthropistRequests.title')}</span>
          </h1>
          <p className="text-xs text-ink/60 dark:text-cream/60 mt-1">
            {t('philanthropistRequests.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={fetchRequests}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-sage dark:border-white/15 bg-white dark:bg-[#1A231E] text-xs font-bold uppercase tracking-wider text-ink dark:text-cream hover:bg-sage/40 dark:hover:bg-white/5 transition shadow-xs cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-forest ${isLoading ? 'animate-spin' : ''}`} />
          <span>{t('philanthropistRequests.refresh')}</span>
        </button>
      </div>

      {/* Compact KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-[#1A231E] rounded-2xl p-4 border border-sage dark:border-white/10 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink/60 dark:text-cream/60">
              {t('philanthropistRequests.kpi.total')}
            </p>
            <p className="font-serif text-2xl font-bold text-ink dark:text-cream mt-0.5">
              {totalCount}
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-sage dark:bg-forest/20 text-forest dark:text-leaf grid place-items-center">
            <Inbox className="w-5 h-5" />
          </span>
        </div>

        <div className="bg-white dark:bg-[#1A231E] rounded-2xl p-4 border border-amber-200 dark:border-amber-800/60 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              {t('philanthropistRequests.kpi.pending')}
            </p>
            <p className="font-serif text-2xl font-bold text-amber-700 dark:text-amber-300 mt-0.5">
              {pendingCount}
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 grid place-items-center">
            <Clock className="w-5 h-5" />
          </span>
        </div>

        <div className="bg-white dark:bg-[#1A231E] rounded-2xl p-4 border border-emerald-200 dark:border-emerald-800/60 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              {t('philanthropistRequests.kpi.approved')}
            </p>
            <p className="font-serif text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
              {approvedCount}
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 grid place-items-center">
            <CheckCircle2 className="w-5 h-5" />
          </span>
        </div>

        <div className="bg-white dark:bg-[#1A231E] rounded-2xl p-4 border border-rose-200 dark:border-rose-800/60 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-300">
              {t('philanthropistRequests.kpi.rejected')}
            </p>
            <p className="font-serif text-2xl font-bold text-rose-700 dark:text-rose-300 mt-0.5">
              {rejectedCount}
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 grid place-items-center">
            <XCircle className="w-5 h-5" />
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-[#1A231E] rounded-2xl p-4 shadow-xs border border-sage dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1 min-w-[260px] relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink/40 dark:text-cream/40" />
          <input
            aria-label={t('philanthropistRequests.searchPlaceholder')}
            type="text"
            placeholder={t('philanthropistRequests.searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-cream/50 dark:bg-black/20 rounded-xl text-xs outline-none border border-sage dark:border-white/10 focus:border-forest transition text-ink dark:text-cream placeholder:text-ink/40 dark:placeholder:text-cream/40"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'Pending', 'Approved', 'Rejected'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
                statusFilter === st
                  ? 'bg-forest text-white shadow-xs'
                  : 'bg-cream/60 dark:bg-white/5 text-ink/65 dark:text-cream/65 hover:text-ink dark:hover:text-cream'
              }`}
            >
              {st === 'all'
                ? t('philanthropistRequests.filters.all')
                : st === 'Pending'
                ? t('philanthropistRequests.filters.pending')
                : st === 'Approved'
                ? t('philanthropistRequests.filters.approved')
                : t('philanthropistRequests.filters.rejected')}
            </button>
          ))}
        </div>
      </div>

      {/* Master-Detail Workbench */}
      {isLoading ? (
        <div className="bg-white dark:bg-[#1A231E] rounded-3xl py-20 text-center border border-sage dark:border-white/10">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-forest mb-3" />
          <p className="text-xs text-ink/60 dark:text-cream/60">
            {t('philanthropistRequests.loading')}
          </p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white dark:bg-[#1A231E] rounded-3xl p-12 text-center border border-sage dark:border-white/10">
          <Sparkles className="w-10 h-10 mx-auto text-amber-400 mb-3" />
          <h3 className="font-serif text-lg font-bold text-ink dark:text-cream">
            {t('philanthropistRequests.emptyTitle')}
          </h3>
          <p className="text-xs text-ink/55 dark:text-cream/55 mt-1">
            {t('philanthropistRequests.emptyDesc')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Queue List (5 cols) */}
          <div className="lg:col-span-5 space-y-3">
            {filteredItems.map((item) => {
              const isSelected = selectedItem?.id === item.id
              const initials = getInitials(item.userFullName, item.userEmail)
              const avatarTone =
                item.status === 'Approved'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : item.status === 'Rejected'
                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                  : isSelected
                  ? 'bg-forest text-white'
                  : 'bg-earth/25 text-ink dark:text-cream'

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full text-left bg-white dark:bg-[#1A231E] rounded-2xl p-4 shadow-xs transition cursor-pointer ${
                    isSelected
                      ? 'border-2 border-forest ring-2 ring-forest/10'
                      : 'border border-sage dark:border-white/10 hover:border-forest/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-10 h-10 rounded-full text-xs font-bold grid place-items-center shrink-0 ${avatarTone}`}
                      >
                        {initials}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-ink dark:text-cream truncate">
                          {item.userFullName || t('philanthropistRequests.noName')}
                        </p>
                        <p className="text-[11px] text-ink/60 dark:text-cream/60 truncate">
                          {item.userEmail}
                        </p>
                      </div>
                    </div>
                    {getStatusBadge(item.status, t, true)}
                  </div>

                  <div className="mt-3 pt-3 border-t border-sage/70 dark:border-white/10 flex items-center justify-between gap-2 text-[11px] text-ink/60 dark:text-cream/60">
                    {item.organizationName ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-forest dark:text-leaf truncate">
                        <Building2 className="w-3 h-3 shrink-0" />
                        <span className="truncate">{item.organizationName}</span>
                      </span>
                    ) : (
                      <span>{t('philanthropistRequests.individual')}</span>
                    )}
                    <span className="shrink-0">
                      {new Date(item.createdAt).toLocaleDateString(dateLocale)}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Right Dossier Inspector (7 cols) */}
          {selectedItem && (
            <section className="lg:col-span-7 lg:sticky lg:top-6 bg-white dark:bg-[#1A231E] rounded-3xl p-6 sm:p-8 border border-sage dark:border-white/10 shadow-sm space-y-6">
              {/* Dossier Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-sage dark:border-white/10">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-forest text-white font-serif text-xl font-bold grid place-items-center shadow-sm shrink-0">
                    {getInitials(selectedItem.userFullName, selectedItem.userEmail)}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-serif text-2xl font-bold text-ink dark:text-cream">
                        {selectedItem.userFullName || t('philanthropistRequests.noName')}
                      </h2>
                      {getStatusBadge(selectedItem.status, t)}
                    </div>
                    <p className="text-xs text-ink/60 dark:text-cream/60 mt-1">
                      {t('philanthropistRequests.submittedAt')}{' '}
                      {new Date(selectedItem.createdAt).toLocaleString(dateLocale)}
                    </p>
                  </div>
                </div>

                {selectedItem.organizationName && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-forest dark:text-leaf bg-sage/60 dark:bg-forest/20 px-3.5 py-1.5 rounded-xl">
                    <Building2 className="w-3.5 h-3.5" />
                    <span>{selectedItem.organizationName}</span>
                  </span>
                )}
              </div>

              {/* Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-2xl bg-cream/40 dark:bg-white/5 border border-sage dark:border-white/10">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-ink/50 dark:text-cream/50 block">
                    {t('philanthropistRequests.emailLabel')}
                  </span>
                  <p className="font-bold text-ink dark:text-cream mt-1 break-all">
                    {selectedItem.userEmail}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-cream/40 dark:bg-white/5 border border-sage dark:border-white/10">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-ink/50 dark:text-cream/50 block">
                    {t('philanthropistRequests.taxIdLabel')}
                  </span>
                  <p className="font-mono font-bold text-ink dark:text-cream mt-1">
                    {selectedItem.taxIdOrIdentityNumber ||
                      t('philanthropistRequests.notProvided')}
                  </p>
                </div>

                {selectedItem.websiteOrSocialUrl && (
                  <div className="sm:col-span-2 p-3.5 rounded-2xl bg-cream/40 dark:bg-white/5 border border-sage dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-ink/50 dark:text-cream/50 block">
                        {t('philanthropistRequests.websiteLabel')}
                      </span>
                      <a
                        href={selectedItem.websiteOrSocialUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-forest dark:text-leaf hover:underline font-semibold inline-flex items-center gap-1 mt-1 break-all"
                      >
                        <span>{selectedItem.websiteOrSocialUrl}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-white dark:bg-black/20 border border-sage dark:border-white/10 text-[10px] font-semibold text-ink/60 dark:text-cream/60 shrink-0">
                      {t('philanthropistRequests.externalLink')}
                    </span>
                  </div>
                )}
              </div>

              {/* Bio Narrative */}
              <div className="p-5 rounded-2xl bg-sage/35 dark:bg-white/5 border border-sage dark:border-white/10 text-xs space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-earth block">
                  {t('philanthropistRequests.bioLabel')}
                </span>
                <p className="text-ink/85 dark:text-cream/85 whitespace-pre-wrap leading-relaxed">
                  {selectedItem.bio}
                </p>
              </div>

              {selectedItem.adminNotes && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
                  <span className="font-bold">
                    {t('philanthropistRequests.adminNotesLabel')}
                  </span>{' '}
                  {selectedItem.adminNotes}
                </div>
              )}

              {/* Decision Footer */}
              <div className="pt-5 border-t border-sage dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] text-ink/60 dark:text-cream/60">
                  {t('philanthropistRequests.roleHint')}
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  {selectedItem.status === 'Pending' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleReject(selectedItem)}
                        disabled={processingId === selectedItem.id}
                        className="px-5 py-2.5 rounded-full border border-rose-200 dark:border-rose-900/40 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-xs font-bold uppercase tracking-wider transition cursor-pointer disabled:opacity-50"
                      >
                        {t('philanthropistRequests.rejectBtn')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApprove(selectedItem)}
                        disabled={processingId === selectedItem.id}
                        className="px-6 py-2.5 rounded-full bg-forest hover:bg-ink text-white text-xs font-bold uppercase tracking-wider transition shadow-md shadow-forest/20 inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        {processingId === selectedItem.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Sparkles className="w-4 h-4 text-amber-300" />
                        )}
                        <span>{t('philanthropistRequests.approveBtn')}</span>
                      </button>
                    </>
                  ) : selectedItem.status === 'Rejected' ? (
                    <button
                      type="button"
                      onClick={() => handleApprove(selectedItem)}
                      disabled={processingId === selectedItem.id}
                      className="px-5 py-2.5 rounded-full bg-forest text-white text-xs font-bold uppercase tracking-wider hover:bg-ink transition inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {processingId === selectedItem.id && (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      )}
                      <span>{t('philanthropistRequests.reapproveBtn')}</span>
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{t('philanthropistRequests.approvedDone')}</span>
                    </span>
                  )}
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  )
}
