import { useModalDismiss } from '@/hooks/useModalDismiss'
import { useId, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ROUTES } from '@/routes/route-paths'
import {
  Apple,
  BookOpen,
  Check,
  Droplets,
  Eye,
  HeartHandshake,
  LayoutGrid,
  List,
  Loader2,
  Pencil,
  Plus,
  Power,
  Search,
  Stethoscope,
  Trees,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import axios from 'axios'
import {
  useCausesQuery,
  useCreateCauseMutation,
  useUpdateCauseMutation,
  useToggleCauseStatusMutation,
  useApproveCampaignMutation,
  useRejectCampaignMutation,
} from '@/hooks/queries'
import { CauseRequest } from '@/services/donationService'
import { Cause } from '@/types/donation'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'
import { formatCurrency } from '@/utils/format'

function getErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string; errors?: string[] } | undefined
    if (data?.errors?.length) return data.errors.join(' | ')
    if (data?.message) return data.message
  }
  return fallback
}

interface CauseFormState {
  id: number | null
  name: string
  slug: string
  description: string
  imageUrl: string
  displayOrder: number
  isActive: boolean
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
  const { t } = useTranslation(['admin', 'common'])
  const {
    data: causes = [],
    isLoading,
    error: loadErrorQuery,
    refetch: fetchCauses,
  } = useCausesQuery(true)

  const createMutation = useCreateCauseMutation()
  const updateMutation = useUpdateCauseMutation()
  const toggleMutation = useToggleCauseStatusMutation()
  const approveMutation = useApproveCampaignMutation()
  const rejectMutation = useRejectCampaignMutation()

  const loadError = loadErrorQuery ? 'Không tải được danh sách danh mục.' : null
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table')

  // Form modal
  const [form, setForm] = useState<CauseFormState | null>(null)
  useModalDismiss(!!form, () => setForm(null))
  const isSaving = createMutation.isPending || updateMutation.isPending

  // Status toggle confirmation modal
  const [confirmToggleCause, setConfirmToggleCause] = useState<Cause | null>(null)
  useModalDismiss(!!confirmToggleCause, () => setConfirmToggleCause(null))
  const isToggling = toggleMutation.isPending
  const formTitleId = useId()
  const toggleTitleId = useId()

  const navigate = useNavigate()
  const handleOpenCreate = () => navigate(ROUTES.ADMIN_CAMPAIGN_CREATE)
  const handleOpenEdit = (cause: Cause) => navigate(`/admin/campaigns/${cause.id}`)

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form) return
    if (!form.name.trim()) {
      toast.error('Vui lòng nhập tên danh mục.')
      return
    }

    const payload: CauseRequest = {
      name: form.name.trim(),
      slug: form.slug.trim() || null,
      description: form.description.trim() || null,
      imageUrl: form.imageUrl.trim() || null,
      isActive: form.isActive,
      displayOrder: Number(form.displayOrder) || 0,
    }

    if (form.id) {
      updateMutation.mutate(
        { id: form.id, data: payload },
        {
          onSuccess: (response) => {
            if (response.success) {
              toast.success(response.message || 'Đã cập nhật danh mục thành công.')
              setForm(null)
            } else {
              toast.error(response.message || 'Lưu danh mục thất bại.')
            }
          },
          onError: (err) => {
            toast.error(getErrorMessage(err, 'Lưu danh mục thất bại.'))
          },
        }
      )
    } else {
      createMutation.mutate(payload, {
        onSuccess: (response) => {
          if (response.success) {
            toast.success(response.message || 'Đã tạo danh mục mới thành công.')
            setForm(null)
          } else {
            toast.error(response.message || 'Lưu danh mục thất bại.')
          }
        },
        onError: (err) => {
          toast.error(getErrorMessage(err, 'Lưu danh mục thất bại.'))
        },
      })
    }
  }

  const handleExecuteToggle = async () => {
    if (!confirmToggleCause) return
    toggleMutation.mutate(confirmToggleCause.id, {
      onSuccess: (response) => {
        if (response.success) {
          toast.success(response.message || 'Đã cập nhật trạng thái danh mục.')
          setConfirmToggleCause(null)
        } else {
          toast.error(response.message || 'Thao tác thất bại.')
        }
      },
      onError: (err) => {
        toast.error(getErrorMessage(err, 'Thao tác thất bại.'))
      },
    })
  }

  const handleApprove = (cause: Cause) => {
    approveMutation.mutate(cause.id, {
      onSuccess: (res) => {
        if (res.success) toast.success(res.message || 'Đã phê duyệt chiến dịch.')
        else toast.error(res.message || 'Phê duyệt thất bại.')
      },
      onError: (err) => toast.error(getErrorMessage(err, 'Phê duyệt thất bại.')),
    })
  }

  const handleReject = (cause: Cause) => {
    rejectMutation.mutate(cause.id, {
      onSuccess: (res) => {
        if (res.success) toast.success(res.message || 'Đã từ chối chiến dịch.')
        else toast.error(res.message || 'Từ chối thất bại.')
      },
      onError: (err) => toast.error(getErrorMessage(err, 'Từ chối thất bại.')),
    })
  }

  // Filtered dataset
  const filtered = causes.filter((c) => {
    const matchSearch =
      !search ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.slug.toLowerCase().includes(search.toLowerCase())
    const matchStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && c.isActive) ||
      (statusFilter === 'inactive' && !c.isActive)
    return matchSearch && matchStatus
  })

  // Summary Metrics
  const totalCauses = causes.length
  const activeCauses = causes.filter((c) => c.isActive).length
  const totalRaised = causes.reduce((sum, c) => sum + (c.totalRaised || 0), 0)
  const totalDonations = causes.reduce((sum, c) => sum + (c.totalDonationsCount || 0), 0)

  return (
    <div className="mx-auto max-w-7xl font-sans text-stone-800 dark:text-stone-100 p-4 sm:p-6 lg:p-8">
      {/* Quick Action */}
      <div className="flex items-center justify-end pb-4">
        <Button
          type="button"
          onClick={handleOpenCreate}
          className="shrink-0 rounded-lg bg-[#1E3F2F] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white shadow-sm transition hover:bg-[#27533E] cursor-pointer"
        >
          <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
          {t('campaigns.createNew')}
        </Button>
      </div>

      {/* KPI Summary Cards */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E2D9C8] bg-white p-4 shadow-sm dark:border-[#28352D] dark:bg-[#1A231E]">
          <p className="text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">{t('campaigns.tabs.all')}</p>
          <p className="mt-1 font-serif text-2xl font-bold text-[#1E3F2F] dark:text-[#FAF7F2]">{totalCauses}</p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{t('status.active')}</p>
        </div>

        <div className="rounded-xl border border-[#E2D9C8] bg-white p-4 shadow-sm dark:border-[#28352D] dark:bg-[#1A231E]">
          <p className="text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">{t('campaigns.tabs.active')}</p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-serif text-2xl font-bold text-emerald-700 dark:text-emerald-400">{activeCauses}</span>
            <span className="text-xs font-medium text-stone-400">/ {totalCauses}</span>
          </div>
          <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">{t('status.active')}</p>
        </div>

        <div className="rounded-xl border border-[#E2D9C8] bg-white p-4 shadow-sm dark:border-[#28352D] dark:bg-[#1A231E]">
          <p className="text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">{t('donations.metrics.totalRaised')}</p>
          <p className="mt-1 font-serif text-2xl font-bold text-[#1E3F2F] dark:text-[#FAF7F2]">
            {formatCurrency(totalRaised)}
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{t('status.completed')}</p>
        </div>

        <div className="rounded-xl border border-[#E2D9C8] bg-white p-4 shadow-sm dark:border-[#28352D] dark:bg-[#1A231E]">
          <p className="text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">{t('dashboard.totalDonations')}</p>
          <p className="mt-1 font-serif text-2xl font-bold text-[#C5A059]">
            {totalDonations}
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{t('status.verified')}</p>
        </div>
      </div>

      {/* Filter and Control Bar */}
      <div className="mt-6 flex flex-col gap-3 rounded-xl border border-[#E2D9C8] bg-white p-3.5 shadow-sm dark:border-[#28352D] dark:bg-[#1A231E] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('campaigns.searchPlaceholder')}
              className="h-9 rounded-lg border-[#E2D9C8] bg-[#FAF7F2]/60 pl-9 text-xs focus:border-[#1E3F2F] focus:ring-1 focus:ring-[#1E3F2F] dark:border-[#28352D] dark:bg-[#151D18]"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                statusFilter === 'all'
                  ? 'bg-[#1E3F2F] text-white'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300'
              }`}
            >
              {t('campaigns.tabs.all')} ({causes.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('active')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                statusFilter === 'active'
                  ? 'bg-emerald-700 text-white'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300'
              }`}
            >
              {t('campaigns.tabs.active')} ({activeCauses})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('inactive')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                statusFilter === 'inactive'
                  ? 'bg-stone-600 text-white dark:bg-stone-700'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300'
              }`}
            >
              {t('campaigns.tabs.draft')} ({causes.length - activeCauses})
            </button>
          </div>
        </div>

        {/* View Toggle */}
        <div className="flex items-center gap-1 border-t border-stone-200 pt-2 sm:border-t-0 sm:pt-0 dark:border-stone-800">
          <span className="mr-1 text-xs text-stone-500">Hiển thị:</span>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`rounded-md p-1.5 transition cursor-pointer ${
              viewMode === 'table'
                ? 'bg-[#1E3F2F] text-white'
                : 'text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
            title="Dạng bảng chi tiết"
          >
            <List className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`rounded-md p-1.5 transition cursor-pointer ${
              viewMode === 'grid'
                ? 'bg-[#1E3F2F] text-white'
                : 'text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
            title="Dạng thẻ trực quan"
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {isLoading ? (
        <div className="mt-6 flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#E2D9C8] bg-white py-20 dark:border-[#28352D] dark:bg-[#1A231E]">
          <Loader2 className="h-6 w-6 animate-spin text-[#1E3F2F] dark:text-[#C5A059]" />
          <p className="text-sm font-medium text-stone-500">Đang đồng bộ danh mục quyên góp từ cơ sở dữ liệu...</p>
        </div>
      ) : loadError ? (
        <div className="mt-6 rounded-2xl border border-red-200 bg-white p-6 dark:border-red-900/50 dark:bg-[#1A231E]">
          <ErrorState message={loadError} onRetry={() => void fetchCauses()} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-[#E2D9C8] bg-white p-12 text-center dark:border-[#28352D] dark:bg-[#1A231E]">
          <EmptyState
            icon={HeartHandshake}
            title={t('campaigns.empty')}
            description={t('campaigns.searchPlaceholder')}
          />
        </div>
      ) : viewMode === 'table' ? (
        /* Table View */
        <div className="mt-6 overflow-hidden rounded-xl border border-[#E2D9C8] bg-white shadow-sm dark:border-[#28352D] dark:bg-[#1A231E]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2D9C8] bg-[#F4EFE6] text-xs font-semibold uppercase tracking-wider text-[#1E3F2F] dark:border-[#28352D] dark:bg-[#18221C] dark:text-[#FAF7F2]">
                  <th scope="col" className="px-5 py-3.5">#</th>
                  <th scope="col" className="px-5 py-3.5">{t('campaigns.table.campaign')}</th>
                  <th scope="col" className="px-5 py-3.5">{t('donations.metrics.totalRaised')}</th>
                  <th scope="col" className="px-5 py-3.5">{t('campaigns.card.donors', { ns: 'campaigns', defaultValue: 'Donors' })}</th>
                  <th scope="col" className="px-5 py-3.5">{t('campaigns.table.status')}</th>
                  <th scope="col" className="px-5 py-3.5 text-right">{t('campaigns.table.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2D9C8]/60 dark:divide-[#28352D]">
                {filtered.map((cause) => {
                  const Icon = getCauseIcon(cause.name)
                  return (
                    <tr
                      key={cause.id}
                      className="transition-colors hover:bg-[#FAF7F2]/80 dark:hover:bg-[#202C24]"
                    >
                      <td className="px-5 py-4 font-mono text-xs font-bold text-stone-500">
                        #{cause.displayOrder}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#C5A059]/30 bg-[#FAF7F2] text-[#1E3F2F] dark:bg-[#18221C] dark:text-[#C5A059]">
                            <Icon className="h-5 w-5" />
                          </div>
                          <div>
                            <p className="font-semibold text-[#1E3F2F] dark:text-[#FAF7F2]">{cause.name}</p>
                            <div className="mt-0.5 flex items-center gap-2">
                              <span className="font-mono text-[11px] text-stone-500 dark:text-stone-400">
                                /{cause.slug}
                              </span>
                              {cause.imageUrl && (
                                <span className="inline-flex items-center text-[10px] text-emerald-600 dark:text-emerald-400">
                                  ✓ Có ảnh
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="font-serif font-bold text-[#1E3F2F] dark:text-[#C5A059]">
                          {formatCurrency(cause.totalRaised)}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-medium text-stone-600 dark:text-stone-300">
                        {cause.totalDonationsCount} lượt
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {cause.isActive ? (
                            <Badge className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                              ● Công bố
                            </Badge>
                          ) : (
                            <Badge className="rounded-full border border-stone-300 bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-400">
                              ○ Đã ẩn
                            </Badge>
                          )}
                          {cause.approvalStatus === 'PendingApproval' && (
                            <Badge className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                              Chờ duyệt
                            </Badge>
                          )}
                          {cause.approvalStatus === 'Rejected' && (
                            <Badge className="rounded-full border border-red-300 bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
                              Từ chối
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {cause.approvalStatus === 'PendingApproval' && (
                            <>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={approveMutation.isPending || rejectMutation.isPending}
                                onClick={() => handleApprove(cause)}
                                className="h-8 rounded-lg border-emerald-300 px-2.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 cursor-pointer"
                              >
                                <Check className="mr-1 h-3.5 w-3.5" />
                                Duyệt
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={approveMutation.isPending || rejectMutation.isPending}
                                onClick={() => handleReject(cause)}
                                className="h-8 rounded-lg border-red-300 px-2.5 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300 cursor-pointer"
                              >
                                <X className="mr-1 h-3.5 w-3.5" />
                                Từ chối
                              </Button>
                            </>
                          )}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenEdit(cause)}
                            className="h-8 rounded-lg border-[#E2D9C8] px-2.5 text-stone-700 hover:border-[#1E3F2F] hover:bg-stone-50 dark:border-[#28352D] dark:text-stone-300 dark:hover:bg-[#202C24] cursor-pointer"
                            aria-label={`Sửa danh mục ${cause.name}`}
                          >
                            <Pencil className="mr-1 h-3.5 w-3.5 text-[#1E3F2F] dark:text-[#C5A059]" />
                            <span className="text-xs">Sửa</span>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={!cause.isActive && Boolean(cause.approvalStatus) && cause.approvalStatus !== 'Approved'}
                            onClick={() => setConfirmToggleCause(cause)}
                            className={`h-8 rounded-lg px-2.5 text-xs font-medium transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                              cause.isActive
                                ? 'border-amber-200 text-amber-700 hover:border-amber-300 hover:bg-amber-50 dark:border-amber-900/50 dark:text-amber-400'
                                : 'border-emerald-200 text-emerald-700 hover:border-emerald-300 hover:bg-emerald-50 dark:border-emerald-900/50 dark:text-emerald-300'
                            }`}
                          >
                            <Power className="mr-1 h-3.5 w-3.5" />
                            {cause.isActive ? 'Ẩn' : 'Hiện'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Grid View */
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((cause) => {
            const Icon = getCauseIcon(cause.name)
            return (
              <div
                key={cause.id}
                className="group flex flex-col justify-between overflow-hidden rounded-xl border border-[#E2D9C8] bg-white shadow-sm transition hover:shadow-md dark:border-[#28352D] dark:bg-[#1A231E]"
              >
                <div>
                  {/* Image banner or fallback */}
                  <div className="relative h-40 w-full overflow-hidden bg-stone-100 dark:bg-stone-900">
                    {cause.imageUrl ? (
                      <img
                        src={cause.imageUrl}
                        alt={cause.name}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none'
                        }}
                      />
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
                      <div className="flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-[#1E3F2F] backdrop-blur-xs">
                        <Icon className="h-3.5 w-3.5 text-[#C5A059]" />
                        <span>#{cause.displayOrder}</span>
                      </div>
                      {cause.isActive ? (
                        <span className="rounded-full bg-emerald-600/90 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs">
                          Công bố
                        </span>
                      ) : (
                        <span className="rounded-full bg-stone-800/90 px-2.5 py-0.5 text-[11px] font-medium text-stone-300 shadow-xs">
                          Đã ẩn
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-4">
                    <h3 className="font-serif text-base font-bold text-[#1E3F2F] dark:text-[#FAF7F2] line-clamp-1">
                      {cause.name}
                    </h3>
                    <p className="mt-0.5 font-mono text-xs text-stone-500 dark:text-stone-400">/{cause.slug}</p>
                    <p className="mt-2 text-xs text-stone-600 dark:text-stone-300 line-clamp-2">
                      {cause.description || 'Chưa có mô tả chi tiết cho danh mục này.'}
                    </p>

                    <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3 dark:border-stone-800">
                      <div>
                        <p className="text-[11px] uppercase tracking-wider text-stone-400">Huy động</p>
                        <p className="font-serif text-lg font-bold text-[#1E3F2F] dark:text-[#C5A059]">
                          {formatCurrency(cause.totalRaised)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] uppercase tracking-wider text-stone-400">Lượt quyên góp</p>
                        <p className="text-sm font-semibold text-stone-700 dark:text-stone-200">
                          {cause.totalDonationsCount} lượt
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Action footer */}
                <div className="flex items-center justify-between border-t border-[#E2D9C8]/70 bg-[#FAF7F2]/60 px-4 py-2.5 dark:border-[#28352D] dark:bg-[#18221C]">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleOpenEdit(cause)}
                    className="h-8 rounded-lg border-[#E2D9C8] text-xs font-medium text-[#1E3F2F] hover:bg-white dark:border-[#28352D] dark:text-[#FAF7F2] cursor-pointer"
                  >
                    <Pencil className="mr-1 h-3.5 w-3.5" />
                    Chỉnh sửa
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={!cause.isActive && Boolean(cause.approvalStatus) && cause.approvalStatus !== 'Approved'}
                    onClick={() => setConfirmToggleCause(cause)}
                    className={`h-8 text-xs font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      cause.isActive ? 'text-amber-600 hover:text-amber-700' : 'text-emerald-600 hover:text-emerald-700'
                    }`}
                  >
                    <Power className="mr-1 h-3.5 w-3.5" />
                    {cause.isActive ? 'Tạm ẩn' : 'Kích hoạt'}
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modal: Thêm / Sửa Danh mục */}
      {form && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby={formTitleId}>
          <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs transition-opacity" onClick={() => setForm(null)} aria-hidden="true" />
          <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2D9C8] bg-white p-6 shadow-2xl dark:border-[#28352D] dark:bg-[#1A231E]">
            <div className="flex items-center justify-between border-b border-[#E2D9C8] pb-4 dark:border-[#28352D]">
              <div>
                <h2 id={formTitleId} className="font-serif text-lg font-bold text-[#1E3F2F] dark:text-[#FAF7F2]">
                  {form.id ? 'Cập nhật danh mục quyên góp' : 'Tạo danh mục quyên góp mới'}
                </h2>
                <p className="mt-0.5 text-xs text-stone-500">
                  Thông tin sẽ xuất hiện trực tiếp trên trang chủ và trang quyên góp.
                </p>
              </div>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label htmlFor="cause-name" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                  Tên danh mục *
                </label>
                <Input
                  id="cause-name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="VD: Nước sạch vùng cao Tây Bắc"
                  required
                  className="rounded-lg border-[#E2D9C8] focus:border-[#1E3F2F] dark:border-[#28352D] dark:bg-[#151D18]"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="cause-slug" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                    Slug đường dẫn (tùy chọn)
                  </label>
                  <Input
                    id="cause-slug"
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    placeholder="nuoc-sach-tay-bac"
                    className="rounded-lg border-[#E2D9C8] focus:border-[#1E3F2F] dark:border-[#28352D] dark:bg-[#151D18]"
                  />
                </div>
                <div>
                  <label htmlFor="cause-order" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                    Thứ tự ưu tiên
                  </label>
                  <Input
                    id="cause-order"
                    type="number"
                    value={form.displayOrder}
                    onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })}
                    className="rounded-lg border-[#E2D9C8] focus:border-[#1E3F2F] dark:border-[#28352D] dark:bg-[#151D18]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cause-image" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                  Đường dẫn ảnh bìa (Unsplash / CDN URL)
                </label>
                <Input
                  id="cause-image"
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  placeholder="https://images.unsplash.com/..."
                  className="rounded-lg border-[#E2D9C8] focus:border-[#1E3F2F] dark:border-[#28352D] dark:bg-[#151D18]"
                />
                {form.imageUrl && (
                  <div className="mt-2 h-24 w-full overflow-hidden rounded-lg border border-[#E2D9C8] bg-stone-100">
                    <img
                      src={form.imageUrl}
                      alt="Xem trước bìa"
                      className="h-full w-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none'
                      }}
                    />
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="cause-desc" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                  Mô tả mục tiêu
                </label>
                <textarea
                  id="cause-desc"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={3}
                  placeholder="Mô tả mục tiêu ý nghĩa của dự án..."
                  className="w-full rounded-lg border border-[#E2D9C8] bg-white px-3 py-2 text-sm text-stone-800 placeholder:text-stone-400 focus:border-[#1E3F2F] focus:outline-none dark:border-[#28352D] dark:bg-[#151D18] dark:text-stone-100 shadow-xs"
                />
              </div>

              <div className="rounded-lg border border-[#E2D9C8] bg-[#FAF7F2]/50 p-3 dark:border-[#28352D] dark:bg-[#18221C]">
                <label className="flex items-center gap-2.5 text-xs font-medium text-stone-700 dark:text-stone-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    className="h-4 w-4 rounded border-stone-300 text-[#1E3F2F] focus:ring-[#1E3F2F]"
                  />
                  <span>{t('admin:causes.publishPublic', { defaultValue: 'Công bố danh mục này lên cổng cộng đồng Rooted Together' })}</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E2D9C8] dark:border-[#28352D]">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setForm(null)}
                  className="rounded-lg border-[#E2D9C8] text-xs font-medium dark:border-[#28352D] cursor-pointer"
                >
                  {t('common:actions.cancel', { defaultValue: 'Hủy' })}
                </Button>
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-lg bg-[#1E3F2F] px-4 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#27533E] cursor-pointer"
                >
                  {isSaving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                  {form.id ? t('common:actions.save', { defaultValue: 'Lưu thay đổi' }) : t('campaigns.createNew', { defaultValue: 'Tạo danh mục' })}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Xác nhận Ẩn / Hiện Danh mục */}
      {confirmToggleCause && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby={toggleTitleId}>
          <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs transition-opacity" onClick={() => setConfirmToggleCause(null)} aria-hidden="true" />
          <div className="relative w-full max-w-md rounded-2xl border border-[#E2D9C8] bg-white p-6 shadow-2xl dark:border-[#28352D] dark:bg-[#1A231E]">
            <h3 id={toggleTitleId} className="font-serif text-lg font-bold text-[#1E3F2F] dark:text-[#FAF7F2]">
              {confirmToggleCause.isActive ? 'Tạm ẩn danh mục quyên góp?' : 'Công bố lại danh mục này?'}
            </h3>
            <p className="mt-2 text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
              Bạn đang thực hiện thao tác trên{' '}
              <strong className="text-[#1E3F2F] dark:text-[#C5A059]">{confirmToggleCause.name}</strong>.
              {confirmToggleCause.isActive
                ? ' Danh mục này sẽ bị ẩn khỏi trang quyên góp công khai nhưng lịch sử giao dịch vẫn được lưu giữ an toàn.'
                : ' Danh mục này sẽ ngay lập tức hiển thị công khai cho tất cả các nhà hảo tâm cùng tham gia ủng hộ.'}
            </p>

            <div className="mt-6 flex justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmToggleCause(null)}
                className="rounded-lg border-[#E2D9C8] text-xs font-medium dark:border-[#28352D] cursor-pointer"
              >
                Hủy bỏ
              </Button>
              <Button
                type="button"
                disabled={isToggling}
                onClick={() => void handleExecuteToggle()}
                className={`rounded-lg px-4 text-xs font-semibold uppercase tracking-wider text-white cursor-pointer ${
                  confirmToggleCause.isActive
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-emerald-700 hover:bg-emerald-800'
                }`}
              >
                {isToggling && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                {confirmToggleCause.isActive ? 'Xác nhận ẩn' : 'Xác nhận công bố'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
