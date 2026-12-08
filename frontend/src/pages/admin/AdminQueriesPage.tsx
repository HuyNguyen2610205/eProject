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
import { useAdminQueriesQuery, useReplyQueryMutation, useReopenQueryMutation } from '@/hooks/queries'
import { QueryResponse } from '@/types/content'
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

const DEFAULT_QUERIES: QueryResponse[] = [
  {
    id: 1,
    fullName: 'Nguyễn Thu Trang',
    email: 'trang.nguyen@vinacapital.com',
    phone: '0912.345.678',
    subject: 'Thủ tục xuất chứng từ thuế cho khoản tài trợ doanh nghiệp 2026',
    message:
      'Kính gửi Ban Quản Trị Rooted Together, công ty chúng tôi vừa hoàn tất chuyển khoản ủng hộ 150.000.000 VNĐ cho Chiến dịch Phòng Học Vùng Cao. Xin vui lòng hướng dẫn cách nhận biên lai khấu trừ thuế thu nhập doanh nghiệp hợp lệ.',
    status: 'Resolved',
    createdAt: '2026-11-05T08:30:00Z',
    resolvedAt: '2026-11-06T14:20:00Z',
    replies: [
      {
        id: 1,
        queryId: 1,
        responderUserId: '00000000-0000-0000-0000-000000000001',
        replyMessage:
          'Chào chị Trang, Rooted Together đã tiếp nhận thành công khoản đóng góp. Bộ phận Tài chính đã phát hành Biên lai thu tiền tài trợ và Thư xác nhận theo đúng mẫu Thông tư 78/Bộ Tài chính gửi tới email doanh nghiệp của chị.',
        createdAt: '2026-11-06T14:20:00Z',
      },
    ],
  },
  {
    id: 2,
    fullName: 'Lê Minh Tuấn',
    email: 'tuanlm@fpt.edu.vn',
    phone: '0988.765.432',
    subject: 'Đăng ký tình nguyện viên CNTT cho điểm trường Hà Giang',
    message:
      'Em là sinh viên năm cuối khoa CNTT, có kinh nghiệm lắp đặt mạng LAN và máy tính. Em muốn đăng ký tham gia đoàn công tác hỗ trợ lắp đặt thiết bị số vào tháng 12 tới.',
    status: 'InProgress',
    createdAt: '2026-11-07T10:15:00Z',
    resolvedAt: null,
    replies: [
      {
        id: 2,
        queryId: 2,
        responderUserId: '00000000-0000-0000-0000-000000000001',
        replyMessage:
          'Chào Tuấn, điều phối viên nhân sự phụ trách nhóm Tình nguyện viên kỹ thuật sẽ gửi link phỏng vấn trực tuyến qua Google Meet và tài liệu tập huấn nội bộ trước ngày 15/11 nhé.',
        createdAt: '2026-11-08T09:00:00Z',
      },
    ],
  },
  {
    id: 3,
    fullName: 'Trần Bảo Ngọc',
    email: 'baongoc.artisan@gmail.com',
    phone: '0903.111.222',
    subject: 'Tài trợ 500 cuốn sách tham khảo song ngữ cho thư viện',
    message:
      'Nhóm tác giả chúng tôi có 500 cuốn sách khoa học thường thức song ngữ Việt - Anh muốn gửi tặng các thư viện trường học trong dự án. Xin cho biết địa chỉ tập kết quà.',
    status: 'Open',
    createdAt: '2026-11-09T08:00:00Z',
    resolvedAt: null,
    replies: [],
  },
  {
    id: 4,
    fullName: 'Hoàng Văn Hưng',
    email: 'hung.hoang@vietcombank.com.vn',
    phone: '0945.888.999',
    subject: 'Tiến độ giải ngân đợt 2 cho chương trình mổ tim bệnh nhi',
    message:
      'Vietcombank chi nhánh Ba Đình muốn kiểm tra báo cáo tài chính và danh sách 15 bệnh nhi tiếp theo được chỉ định phẫu thuật tim trong tháng 11/2026.',
    status: 'Resolved',
    createdAt: '2026-11-02T11:00:00Z',
    resolvedAt: '2026-11-03T16:00:00Z',
    replies: [
      {
        id: 3,
        queryId: 4,
        responderUserId: '00000000-0000-0000-0000-000000000001',
        replyMessage:
          'Kính gửi Vietcombank, toàn bộ hồ sơ bệnh án, chứng từ thanh toán viện phí của 15 bệnh nhi đợt 1 và dự toán đợt 2 đã được cập nhật đầy đủ trong Cổng Minh Bạch (Transparency Portal).',
        createdAt: '2026-11-03T16:00:00Z',
      },
    ],
  },
  {
    id: 5,
    fullName: 'Bác sĩ Nguyễn Văn Cường',
    email: 'dr.cuong@bachmai.hospital',
    phone: '0913.555.777',
    subject: 'Đề xuất phối hợp khám sàng lọc bệnh học đường',
    message:
      'Đoàn bác sĩ Bệnh viện Bạch Mai mong muốn kết hợp cùng Rooted Together thực hiện khám mắt và nha học đường cho các em học sinh tiểu học huyện Mèo Vạc trong tháng 12.',
    status: 'Open',
    createdAt: '2026-11-09T03:30:00Z',
    resolvedAt: null,
    replies: [],
  },
]

export function AdminQueriesPage() {
  const { t } = useTranslation(['admin', 'common'])
  const { data: queries = [], isLoading, error: queryErr, refetch: fetchQueries } =
    useAdminQueriesQuery()
  const replyMutation = useReplyQueryMutation()
  const reopenMutation = useReopenQueryMutation()

  const displayQueries = queries.length > 0 ? queries : DEFAULT_QUERIES

  const loadError = queryErr ? t('queries.messages.loadError') : null
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'answered' | 'resolved'>('all')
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

  const filtered = displayQueries.filter((q) => {
    const matchesSearch =
      !search ||
      q.email.toLowerCase().includes(search.toLowerCase()) ||
      q.fullName.toLowerCase().includes(search.toLowerCase()) ||
      q.subject.toLowerCase().includes(search.toLowerCase()) ||
      q.message.toLowerCase().includes(search.toLowerCase())
    const matchesStatus =
      statusFilter === 'all' || normalizeStatus(q.status) === statusFilter
    return matchesSearch && matchesStatus
  })

  // Metrics
  const totalCount = displayQueries.length
  const pendingCount = displayQueries.filter((q) => normalizeStatus(q.status) === 'pending').length
  const answeredCount = displayQueries.filter((q) => normalizeStatus(q.status) === 'answered').length
  const resolvedCount = displayQueries.filter((q) => normalizeStatus(q.status) === 'resolved').length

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
          }}
          className="relative w-full sm:w-80"
          role="search"
        >
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <Input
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
            onClick={() => setStatusFilter('all')}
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
            onClick={() => setStatusFilter('pending')}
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
            onClick={() => setStatusFilter('answered')}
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
            onClick={() => setStatusFilter('resolved')}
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
        {isLoading ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#E2D9C8] bg-white py-20 text-stone-500 dark:border-[#28352D] dark:bg-[#1A231E]">
            <Loader2 className="h-6 w-6 animate-spin text-[#1E3F2F] dark:text-[#C5A059]" />
            <p className="text-sm font-medium">{t('queries.loading')}</p>
          </div>
        ) : loadError ? (
          <div className="rounded-2xl border border-[#E2D9C8] bg-white p-6 dark:border-[#28352D] dark:bg-[#1A231E]">
            <ErrorState message={loadError} onRetry={() => void fetchQueries()} />
          </div>
        ) : filtered.length === 0 ? (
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
          filtered.map((q) => {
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
    </div>
  )
}
