import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  HelpCircle,
  Inbox,
  Loader2,
  Mail,
  MessageSquare,
  Search,
  Send,
} from 'lucide-react'
import { toast } from 'sonner'
import axios from 'axios'
import { useAdminQueriesQuery, useReplyQueryMutation, useReopenQueryMutation } from '@/pages/admin/useAdminQuery'
import { QueryInboxStatus, QueryResponse } from '@/types/content'
import { AdminPagination } from '@/components/admin/AdminPagination'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'
import { formatDate } from '@/utils/format'

function getErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string; errors?: string[] } | undefined
    if (data?.errors?.length) return data.errors.join(' | ')
    if (data?.message) return data.message
  }
  return fallback
}

function normalizeStatus(status?: string): 'pending' | 'answered' | 'resolved' {
  const s = (status || '').toLowerCase()
  if (s === 'open' || s === 'pending') return 'pending'
  if (s === 'inprogress' || s === 'answered') return 'answered'
  if (s === 'resolved') return 'resolved'
  return 'pending'
}

function statusBadge(status: string, t: (key: string) => string): { label: string; className: string } {
  const norm = normalizeStatus(status)
  switch (norm) {
    case 'pending':
      return {
        label: t('queries.status.pending'),
        className:
          'rounded-full border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300',
      }
    case 'answered':
      return {
        label: t('queries.status.answered'),
        className:
          'rounded-full border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-800/60 dark:bg-blue-950/40 dark:text-blue-300',
      }
    case 'resolved':
      return {
        label: t('queries.status.resolved'),
        className:
          'rounded-full border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300',
      }
  }
}

export function AdminQueriesPage() {
  const { t } = useTranslation(['admin', 'common'])
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<QueryInboxStatus | 'all'>('all')
  const [page, setPage] = useState(1)
  const inbox = useAdminQueriesQuery({ page, search: search || undefined, status: statusFilter === 'all' ? undefined : statusFilter })
  const replyMutation = useReplyQueryMutation()
  const reopenMutation = useReopenQueryMutation()
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [replyMessage, setReplyMessage] = useState('')
  const [markAsResolved, setMarkAsResolved] = useState(false)
  const isReplying = replyMutation.isPending

  const handleToggleExpand = (query: QueryResponse) => {
    if (expandedId === query.id) {
      setExpandedId(null)
      return
    }
    setExpandedId(query.id)
    setReplyMessage('')
    setMarkAsResolved(false)
  }

  const handleReopen = (query: QueryResponse) => {
    reopenMutation.mutate(
      { id: query.id },
      {
        onSuccess: (response) => {
          if (response.success) {
            toast.success('Đã mở lại câu hỏi (InProgress).')
          } else {
            toast.error(response.message || 'Không thể mở lại câu hỏi.')
          }
        },
        onError: (err) => {
          toast.error(getErrorMessage(err, 'Không thể mở lại câu hỏi.'))
        },
      }
    )
  }

  const handleReply = async (query: QueryResponse) => {
    if (!replyMessage.trim()) {
      toast.error(t('queries.messages.contentRequired'))
      return
    }

    replyMutation.mutate(
      {
        id: query.id,
        data: {
          replyMessage: replyMessage.trim(),
          markAsResolved,
        },
      },
      {
        onSuccess: (response) => {
          if (response.success) {
            toast.success(
              response.message || t('queries.messages.replySuccess')
            )
            setExpandedId(null)
          } else {
            toast.error(response.message || t('queries.messages.replyError'))
          }
        },
        onError: (err) => {
          toast.error(getErrorMessage(err, t('queries.messages.replyError')))
        },
      }
    )
  }

  function filterByStatus(status: QueryInboxStatus | 'all') {
    setStatusFilter(status)
    setPage(1)
    setExpandedId(null)
  }

  const { pendingCount = 0, answeredCount = 0, resolvedCount = 0, items = [] } = inbox.data ?? {}
  const totalCount = pendingCount + answeredCount + resolvedCount

  return (
    <div className="mx-auto max-w-7xl font-sans text-stone-800 dark:text-stone-100 p-4 sm:p-6 lg:p-8">
      {/* KPI Cards */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E2D9C8] bg-white p-4 shadow-sm dark:border-[#28352D] dark:bg-[#1A231E]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">{t('queries.kpi.total')}</p>
            <Inbox className="h-4 w-4 text-stone-400" />
          </div>
          <p className="mt-1 font-serif text-2xl font-bold text-[#1E3F2F] dark:text-[#FAF7F2]">{totalCount}</p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{t('queries.kpi.totalDesc')}</p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm dark:border-amber-900/40 dark:bg-amber-950/20">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-amber-800 dark:text-amber-400">{t('queries.kpi.pending')}</p>
            <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-1 font-serif text-2xl font-bold text-amber-800 dark:text-amber-300">{pendingCount}</p>
          <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">{t('queries.kpi.pendingDesc')}</p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm dark:border-emerald-900/40 dark:bg-emerald-950/20">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-emerald-800 dark:text-emerald-400">{t('queries.kpi.resolved')}</p>
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-1 font-serif text-2xl font-bold text-emerald-800 dark:text-emerald-300">{resolvedCount}</p>
          <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">{t('queries.kpi.resolvedDesc')}</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="mt-6 flex flex-col gap-3 rounded-xl border border-[#E2D9C8] bg-white p-3.5 shadow-sm dark:border-[#28352D] dark:bg-[#1A231E] sm:flex-row sm:items-center sm:justify-between">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            setSearch(searchInput.trim())
            setPage(1)
            setExpandedId(null)
          }}
          className="relative w-full sm:w-80"
          role="search"
        >
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <Input
            aria-label={t('queries.searchPlaceholder')}
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t('queries.searchPlaceholder')}
            className="h-9 rounded-lg border-[#E2D9C8] bg-[#FAF7F2]/60 pl-9 text-xs focus:border-[#1E3F2F] focus:ring-1 focus:ring-[#1E3F2F] dark:border-[#28352D] dark:bg-[#151D18]"
          />
        </form>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => filterByStatus('all')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-[#1E3F2F] text-white shadow-xs'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300'
            }`}
          >
            {t('queries.filters.all')} ({totalCount})
          </button>
          <button
            type="button"
            onClick={() => filterByStatus('pending')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              statusFilter === 'pending'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300'
            }`}
          >
            {t('queries.filters.pending')} ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => filterByStatus('answered')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              statusFilter === 'answered'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300'
            }`}
          >
            {t('queries.filters.answered')} ({answeredCount})
          </button>
          <button
            type="button"
            onClick={() => filterByStatus('resolved')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              statusFilter === 'resolved'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300'
            }`}
          >
            {t('queries.filters.resolved')} ({resolvedCount})
          </button>
        </div>
      </div>

      {/* Query List */}
      <div className="mt-6 space-y-3">
        {inbox.isLoading ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#E2D9C8] bg-white py-20 text-stone-500 dark:border-[#28352D] dark:bg-[#1A231E]">
            <Loader2 className="h-6 w-6 animate-spin text-[#1E3F2F] dark:text-[#C5A059]" />
            <p className="text-sm font-medium">{t('queries.loading')}</p>
          </div>
        ) : inbox.isError ? (
          <div className="rounded-2xl border border-[#E2D9C8] bg-white p-6 dark:border-[#28352D] dark:bg-[#1A231E]">
            <ErrorState message={t('queries.messages.loadError')} onRetry={() => void inbox.refetch()} />
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-[#E2D9C8] bg-white p-12 text-center dark:border-[#28352D] dark:bg-[#1A231E]">
            <EmptyState
              icon={HelpCircle}
              title={t('queries.empty.title')}
              description={
                search || statusFilter !== 'all'
                  ? t('queries.empty.filterDesc')
                  : t('queries.empty.emptyDesc')
              }
            />
          </div>
        ) : (
          items.map((q) => {
            const badge = statusBadge(q.status, t)
            const isExpanded = expandedId === q.id
            return (
              <div
                key={q.id}
                className="overflow-hidden rounded-xl border border-[#E2D9C8] bg-white shadow-sm transition hover:border-[#1E3F2F]/40 dark:border-[#28352D] dark:bg-[#1A231E]"
              >
                {/* Summary Row */}
                <button
                  type="button"
                  onClick={() => handleToggleExpand(q)}
                  aria-expanded={isExpanded}
                  className="flex w-full items-start justify-between gap-4 p-4 text-left transition hover:bg-[#FAF7F2]/60 dark:hover:bg-[#151D18]/50 cursor-pointer"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1E3F2F] font-serif text-sm font-bold text-white">
                      {q.fullName ? q.fullName.charAt(0).toUpperCase() : 'U'}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-stone-900 dark:text-stone-100">{q.subject}</p>
                        <Badge className={`border text-[10px] font-semibold uppercase tracking-wider ${badge.className}`}>
                          {badge.label}
                        </Badge>
                        {q.replies.length > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-600 dark:border-stone-800 dark:bg-stone-800 dark:text-stone-300">
                            <MessageSquare className="h-3 w-3 text-[#C5A059]" />
                            {t('queries.repliesCount', { count: q.replies.length })}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                        <strong className="text-stone-700 dark:text-stone-300">{q.fullName}</strong> · {q.email}
                        {q.phone ? ` · ${q.phone}` : ''} · {formatDate(q.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 pt-1 text-stone-400">
                    <span className="text-xs hidden sm:inline">{isExpanded ? t('queries.actions.collapse') : t('queries.actions.expand')}</span>
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4 text-[#1E3F2F] dark:text-[#C5A059]" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </div>
                </button>

                {/* Expanded Details & Reply form */}
                {isExpanded && (
                  <div className="border-t border-[#E2D9C8] bg-[#FAF7F2]/40 p-5 dark:border-[#28352D] dark:bg-[#151D18]">
                    <div className="rounded-xl border border-[#E2D9C8] bg-white p-4 text-sm text-stone-800 dark:border-[#28352D] dark:bg-[#1A231E] dark:text-stone-100 shadow-xs">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1E3F2F] dark:text-[#C5A059] mb-1.5">
                        <Mail className="h-3.5 w-3.5" />
                        <span>{t('queries.actions.originalMessage')}</span>
                      </div>
                      <p className="whitespace-pre-line leading-relaxed text-stone-700 dark:text-stone-200">{q.message}</p>
                      {normalizeStatus(q.status) === 'resolved' && q.resolvedAt && (
                        <div className="mt-3 pt-2.5 border-t border-[#E2D9C8]/70 dark:border-[#28352D] flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-700 dark:text-emerald-400">
                          <span>Đã giải quyết lúc: {formatDate(q.resolvedAt)}</span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={reopenMutation.isPending}
                            onClick={() => handleReopen(q)}
                            className="h-7 rounded-lg border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300 cursor-pointer"
                          >
                            Mở lại câu hỏi (Reopen)
                          </Button>
                        </div>
                      )}
                    </div>

                    {/* Previous Replies History */}
                    {q.replies.length > 0 && (
                      <div className="mt-4 space-y-2.5">
                        <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                          {t('queries.actions.responseHistory', { count: q.replies.length })}
                        </p>
                        {q.replies.map((reply) => (
                          <div
                            key={reply.id}
                            className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 text-xs text-stone-800 dark:border-emerald-900/50 dark:bg-emerald-950/20 dark:text-stone-200"
                          >
                            <div className="flex items-center justify-between text-emerald-800 dark:text-emerald-400 font-semibold mb-1">
                              <span>{t('queries.actions.hqResponse')}</span>
                              <span className="text-[11px] font-normal text-stone-400">{formatDate(reply.createdAt)}</span>
                            </div>
                            <p className="whitespace-pre-line leading-relaxed">{reply.replyMessage}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Reply form */}
                    <div className="mt-5 rounded-xl border border-[#E2D9C8] bg-white p-4 dark:border-[#28352D] dark:bg-[#1A231E]">
                      <label
                        htmlFor={`reply-${q.id}`}
                        className="block text-xs font-semibold uppercase tracking-wider text-[#1E3F2F] dark:text-[#FAF7F2] mb-1.5"
                      >
                        {t('queries.actions.composeTitle')}
                      </label>
                      <textarea
                        id={`reply-${q.id}`}
                        value={replyMessage}
                        onChange={(e) => setReplyMessage(e.target.value)}
                        rows={3}
                        placeholder={t('queries.actions.composePlaceholder')}
                        className="w-full rounded-lg border border-[#E2D9C8] bg-[#FAF7F2]/30 px-3 py-2 text-sm text-stone-800 placeholder:text-stone-400 focus:border-[#1E3F2F] focus:outline-none dark:border-[#28352D] dark:bg-[#151D18] dark:text-stone-100 shadow-xs"
                      />

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-3 dark:border-stone-800">
                        <label className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-stone-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={markAsResolved}
                            onChange={(e) => setMarkAsResolved(e.target.checked)}
                            className="h-3.5 w-3.5 rounded border-stone-300 text-[#1E3F2F] focus:ring-[#1E3F2F]"
                          />
                          <span>{t('queries.actions.markResolved')}</span>
                        </label>

                        <Button
                          type="button"
                          size="sm"
                          onClick={() => void handleReply(q)}
                          disabled={isReplying}
                          className="rounded-lg bg-[#1E3F2F] px-4 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#27533E] cursor-pointer"
                        >
                          {isReplying ? (
                            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Send className="mr-1.5 h-3.5 w-3.5 text-[#C5A059]" />
                          )}
                          {t('queries.actions.sendReply')}
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
      {inbox.data && !inbox.isError && (
        <AdminPagination page={inbox.data.page} totalPages={inbox.data.totalPages} totalCount={inbox.data.totalCount}
          onPageChange={(nextPage) => { setPage(nextPage); setExpandedId(null) }} />
      )}
    </div>
  )
}
