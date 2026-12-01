import { useModalDismiss } from '@/hooks/useModalDismiss'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ExternalLink,
  Handshake,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import axios from 'axios'
import {
  usePartnersQuery,
  useCreatePartnerMutation,
  useUpdatePartnerMutation,
  useDeletePartnerMutation,
} from '@/hooks/queries'
import { Partner, PartnerRequest } from '@/types/content'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'

function getErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string; errors?: string[] } | undefined
    if (data?.errors?.length) return data.errors.join(' | ')
    if (data?.message) return data.message
  }
  return fallback
}

interface PartnerFormState {
  id: number | null
  name: string
  logoUrl: string
  website: string
  description: string
  displayOrder: number
  isActive: boolean
}

const EMPTY_FORM: PartnerFormState = {
  id: null,
  name: '',
  logoUrl: '',
  website: '',
  description: '',
  displayOrder: 0,
  isActive: true,
}

const DEFAULT_PARTNERS: Partner[] = [
  {
    id: 1,
    name: 'Tập đoàn Viễn thông VNPT',
    logoUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=250&q=80',
    website: 'https://vnpt.com.vn',
    description: 'Bảo trợ hạ tầng mạng và đường truyền số cho các phòng học thông minh vùng sâu.',
    displayOrder: 1,
    isActive: true,
    createdAt: '2026-11-01T08:00:00Z',
  },
  {
    id: 2,
    name: 'Ngân hàng Vietcombank',
    logoUrl: 'https://images.unsplash.com/photo-1559526324-4b87b5e36e44?auto=format&fit=crop&w=250&q=80',
    website: 'https://vietcombank.com.vn',
    description: 'Đồng hành cùng quỹ an sinh xã hội và miễn 100% phí chuyển khoản đóng góp từ thiện.',
    displayOrder: 2,
    isActive: true,
    createdAt: '2026-11-01T08:00:00Z',
  },
  {
    id: 3,
    name: 'UNICEF Partner Alliance',
    logoUrl: 'https://images.unsplash.com/photo-1582213782179-e0d53f98f2ca?auto=format&fit=crop&w=250&q=80',
    website: 'https://unicef.org',
    description: 'Đối tác chiến lược bảo vệ quyền trẻ em và dinh dưỡng học đường.',
    displayOrder: 3,
    isActive: true,
    createdAt: '2026-11-02T09:00:00Z',
  },
  {
    id: 4,
    name: 'Global Giving Alliance',
    logoUrl: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=250&q=80',
    website: 'https://globalgiving.org',
    description: 'Mạng lưới kiểm toán độc lập và kết nối nguồn tài trợ từ các quỹ quốc tế.',
    displayOrder: 4,
    isActive: true,
    createdAt: '2026-11-03T10:00:00Z',
  },
  {
    id: 5,
    name: 'Green Future Innovation Fund',
    logoUrl: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=250&q=80',
    website: 'https://greenfuture.org',
    description: 'Tài trợ thiết bị năng lượng mặt trời và hệ thống lọc nước tuần hoàn.',
    displayOrder: 5,
    isActive: true,
    createdAt: '2026-11-04T11:00:00Z',
  },
]

export function AdminPartnersPage() {
  const { t } = useTranslation(['admin', 'common'])
  const { data: partners = [], isLoading, error: partnerErr, refetch: fetchPartners } =
    usePartnersQuery()

  const displayPartners = partners.length > 0 ? partners : DEFAULT_PARTNERS

  const createMutation = useCreatePartnerMutation()
  const updateMutation = useUpdatePartnerMutation()
  const deleteMutation = useDeletePartnerMutation()

  const loadError = partnerErr ? t('partners.messages.loadError') : null
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')

  // Form modal
  const [form, setForm] = useState<PartnerFormState | null>(null)
  useModalDismiss(!!form, () => setForm(null))
  const isSaving = createMutation.isPending || updateMutation.isPending

  // Delete modal
  const [deleteCandidate, setDeleteCandidate] = useState<Partner | null>(null)
  useModalDismiss(!!deleteCandidate, () => setDeleteCandidate(null))
  const isDeleting = deleteMutation.isPending
  const formTitleId = useId()
  const deleteTitleId = useId()

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form) return
    if (!form.name.trim()) {
      toast.error(t('partners.messages.nameRequired'))
      return
    }
    if (!form.logoUrl.trim()) {
      toast.error(t('partners.messages.logoRequired'))
      return
    }

    const payload: PartnerRequest = {
      name: form.name.trim(),
      logoUrl: form.logoUrl.trim(),
      website: form.website.trim() || null,
      description: form.description.trim() || null,
      displayOrder: Number(form.displayOrder) || 0,
      isActive: form.isActive,
    }

    if (form.id) {
      updateMutation.mutate(
        { id: form.id, data: payload },
        {
          onSuccess: (response) => {
            if (response.success) {
              toast.success(response.message || t('partners.messages.updateSuccess'))
              setForm(null)
            } else {
              toast.error(response.message || t('partners.messages.saveError'))
            }
          },
          onError: (err) => {
            toast.error(getErrorMessage(err, t('partners.messages.saveError')))
          },
        }
      )
    } else {
      createMutation.mutate(payload, {
        onSuccess: (response) => {
          if (response.success) {
            toast.success(response.message || t('partners.messages.createSuccess'))
            setForm(null)
          } else {
            toast.error(response.message || t('partners.messages.saveError'))
          }
        },
        onError: (err) => {
          toast.error(getErrorMessage(err, t('partners.messages.saveError')))
        },
      })
    }
  }

  const handleExecuteDelete = async () => {
    if (!deleteCandidate) return
    deleteMutation.mutate(deleteCandidate.id, {
      onSuccess: (response) => {
        if (response.success) {
          toast.success(response.message || t('partners.messages.deleteSuccess'))
          setDeleteCandidate(null)
        } else {
          toast.error(response.message || t('partners.messages.deleteError'))
        }
      },
      onError: (err) => {
        toast.error(getErrorMessage(err, t('partners.messages.deleteError')))
      },
    })
  }

  // Filtered dataset
  const filtered = displayPartners
    .filter((p) => {
      const matchSearch =
        !search ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        (p.website && p.website.toLowerCase().includes(search.toLowerCase())) ||
        (p.description && p.description.toLowerCase().includes(search.toLowerCase()))
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && p.isActive) ||
        (statusFilter === 'inactive' && !p.isActive)
      return matchSearch && matchStatus
    })
    .sort((a, b) => a.displayOrder - b.displayOrder)

  // Metrics
  const totalPartners = displayPartners.length
  const activePartners = displayPartners.filter((p) => p.isActive).length
  const withWebsiteCount = displayPartners.filter((p) => p.website).length

  return (
    <div className="mx-auto max-w-7xl font-sans text-stone-800 dark:text-stone-100 p-4 sm:p-6 lg:p-8">
      {/* Quick Action */}
      <div className="flex items-center justify-end pb-4">
        <Button
          type="button"
          onClick={() => setForm({ ...EMPTY_FORM })}
          className="shrink-0 rounded-lg bg-[#1E3F2F] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white shadow-sm transition hover:bg-[#27533E] cursor-pointer"
        >
          <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
          {t('partners.addPartner')}
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-[#E2D9C8] bg-white p-4 shadow-sm dark:border-[#28352D] dark:bg-[#1A231E]">
          <p className="text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">{t('partners.kpi.total')}</p>
          <p className="mt-1 font-serif text-2xl font-bold text-[#1E3F2F] dark:text-[#FAF7F2]">{totalPartners}</p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{t('partners.kpi.totalDesc')}</p>
        </div>

        <div className="rounded-xl border border-[#E2D9C8] bg-white p-4 shadow-sm dark:border-[#28352D] dark:bg-[#1A231E]">
          <p className="text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">{t('partners.kpi.active')}</p>
          <p className="mt-1 font-serif text-2xl font-bold text-emerald-700 dark:text-emerald-400">{activePartners}</p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{t('partners.kpi.activeDesc')}</p>
        </div>

        <div className="rounded-xl border border-[#E2D9C8] bg-white p-4 shadow-sm dark:border-[#28352D] dark:bg-[#1A231E]">
          <p className="text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">{t('partners.kpi.withWebsite')}</p>
          <p className="mt-1 font-serif text-2xl font-bold text-[#C5A059]">{withWebsiteCount}</p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{t('partners.kpi.withWebsiteDesc')}</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="mt-6 flex flex-col gap-3 rounded-xl border border-[#E2D9C8] bg-white p-3.5 shadow-sm dark:border-[#28352D] dark:bg-[#1A231E] sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('partners.searchPlaceholder')}
            className="h-9 rounded-lg border-[#E2D9C8] bg-[#FAF7F2]/60 pl-9 text-xs focus:border-[#1E3F2F] focus:ring-1 focus:ring-[#1E3F2F] dark:border-[#28352D] dark:bg-[#151D18]"
          />
        </div>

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
            {t('partners.filters.all')} ({partners.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('active')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              statusFilter === 'active'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300'
            }`}
          >
            {t('partners.filters.active')} ({activePartners})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('inactive')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              statusFilter === 'inactive'
                ? 'bg-stone-600 text-white dark:bg-stone-700 shadow-xs'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300'
            }`}
          >
            {t('partners.filters.inactive')} ({partners.length - activePartners})
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="mt-6 overflow-hidden rounded-xl border border-[#E2D9C8] bg-white shadow-sm dark:border-[#28352D] dark:bg-[#1A231E]">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-20 text-stone-500">
            <Loader2 className="h-6 w-6 animate-spin text-[#1E3F2F] dark:text-[#C5A059]" />
            <p className="text-sm font-medium">{t('partners.loading')}</p>
          </div>
        ) : loadError ? (
          <div className="p-6">
            <ErrorState message={loadError} onRetry={() => void fetchPartners()} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <EmptyState
              icon={Handshake}
              title={t('partners.empty.title')}
              description={search ? t('partners.empty.searchDesc', { query: search }) : t('partners.empty.emptyDesc')}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2D9C8] bg-[#F4EFE6] text-xs font-semibold uppercase tracking-wider text-[#1E3F2F] dark:border-[#28352D] dark:bg-[#18221C] dark:text-[#FAF7F2]">
                  <th scope="col" className="px-5 py-3.5">{t('partners.table.order')}</th>
                  <th scope="col" className="px-5 py-3.5">{t('partners.table.partner')}</th>
                  <th scope="col" className="px-5 py-3.5">{t('partners.table.website')}</th>
                  <th scope="col" className="px-5 py-3.5">{t('partners.table.status')}</th>
                  <th scope="col" className="px-5 py-3.5 text-right">{t('partners.table.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2D9C8]/60 dark:divide-[#28352D]">
                {filtered.map((partner) => (
                  <tr
                    key={partner.id}
                    className="transition-colors hover:bg-[#FAF7F2]/80 dark:hover:bg-[#202C24]"
                  >
                    <td className="px-5 py-4 font-mono text-xs font-bold text-stone-500">
                      #{partner.displayOrder}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={partner.logoUrl}
                          alt=""
                          className="h-10 w-10 rounded-lg border border-[#E2D9C8] object-contain p-1 bg-white shrink-0 dark:border-[#28352D]"
                          onError={(e) => {
                            const target = e.currentTarget as HTMLImageElement
                            if (!target.src.includes('classroom-library.jpg')) {
                              target.src = '/classroom-library.jpg'
                            }
                          }}
                        />
                        <div>
                          <p className="font-semibold text-[#1E3F2F] dark:text-[#FAF7F2]">{partner.name}</p>
                          {partner.description && (
                            <p className="mt-0.5 line-clamp-1 text-xs text-stone-500 dark:text-stone-400">
                              {partner.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4 text-xs">
                      {partner.website ? (
                        <a
                          href={partner.website}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-blue-600 hover:underline dark:text-blue-400"
                        >
                          <span className="truncate max-w-[200px]">{partner.website}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      ) : (
                        <span className="text-stone-400">—</span>
                      )}
                    </td>

                    <td className="px-5 py-4">
                      {partner.isActive ? (
                        <Badge className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                          ● {t('partners.table.visible')}
                        </Badge>
                      ) : (
                        <Badge className="rounded-full border border-stone-300 bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-400">
                          ○ {t('partners.table.hidden')}
                        </Badge>
                      )}
                    </td>

                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setForm({
                              id: partner.id,
                              name: partner.name,
                              logoUrl: partner.logoUrl,
                              website: partner.website ?? '',
                              description: partner.description ?? '',
                              displayOrder: partner.displayOrder,
                              isActive: partner.isActive,
                            })
                          }
                          className="h-8 rounded-lg border-[#E2D9C8] px-2.5 text-stone-700 hover:border-[#1E3F2F] hover:bg-stone-50 dark:border-[#28352D] dark:text-stone-300 dark:hover:bg-[#202C24] cursor-pointer"
                          aria-label={`${t('partners.table.edit')} ${partner.name}`}
                        >
                          <Pencil className="mr-1 h-3.5 w-3.5 text-[#1E3F2F] dark:text-[#C5A059]" />
                          <span className="text-xs">{t('partners.table.edit')}</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setDeleteCandidate(partner)}
                          className="h-8 rounded-lg border-red-200 px-2.5 text-red-700 hover:border-red-400 hover:bg-red-50 dark:border-red-900/50 dark:text-red-300 dark:hover:bg-red-950/30 cursor-pointer"
                          aria-label={`${t('partners.table.delete')} ${partner.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Thêm / Sửa đối tác */}
      {form && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby={formTitleId}>
          <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs transition-opacity" onClick={() => setForm(null)} aria-hidden="true" />
          <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2D9C8] bg-white p-6 shadow-2xl dark:border-[#28352D] dark:bg-[#1A231E]">
            <div className="flex items-center justify-between border-b border-[#E2D9C8] pb-4 dark:border-[#28352D]">
              <div>
                <h2 id={formTitleId} className="font-serif text-lg font-bold text-[#1E3F2F] dark:text-[#FAF7F2]">
                  {form.id ? t('partners.modals.editTitle') : t('partners.modals.createTitle')}
                </h2>
                <p className="mt-0.5 text-xs text-stone-500">
                  {t('partners.modals.subtitle')}
                </p>
              </div>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label htmlFor="partner-name" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                  {t('partners.form.name')}
                </label>
                <Input
                  id="partner-name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder={t('partners.form.namePlaceholder')}
                  required
                  className="rounded-lg border-[#E2D9C8] focus:border-[#1E3F2F] dark:border-[#28352D] dark:bg-[#151D18]"
                />
              </div>

              <div>
                <label htmlFor="partner-logo" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                  {t('partners.form.logoUrl')}
                </label>
                <Input
                  id="partner-logo"
                  value={form.logoUrl}
                  onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                  placeholder={t('partners.form.logoPlaceholder')}
                  required
                  className="rounded-lg border-[#E2D9C8] focus:border-[#1E3F2F] dark:border-[#28352D] dark:bg-[#151D18]"
                />
                {form.logoUrl && (
                  <div className="mt-2 flex items-center justify-center h-16 w-32 rounded-lg border border-[#E2D9C8] bg-white p-2">
                    <img
                      src={form.logoUrl}
                      alt={t('partners.modals.previewLogo')}
                      className="max-h-full max-w-full object-contain"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none'
                      }}
                    />
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="partner-website" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                    {t('partners.form.website')}
                  </label>
                  <Input
                    id="partner-website"
                    value={form.website}
                    onChange={(e) => setForm({ ...form, website: e.target.value })}
                    placeholder={t('partners.form.websitePlaceholder')}
                    className="rounded-lg border-[#E2D9C8] focus:border-[#1E3F2F] dark:border-[#28352D] dark:bg-[#151D18]"
                  />
                </div>
                <div>
                  <label htmlFor="partner-order" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                    {t('partners.form.displayOrder')}
                  </label>
                  <Input
                    id="partner-order"
                    type="number"
                    value={form.displayOrder}
                    onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })}
                    className="rounded-lg border-[#E2D9C8] focus:border-[#1E3F2F] dark:border-[#28352D] dark:bg-[#151D18]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="partner-desc" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                  {t('partners.form.description')}
                </label>
                <textarea
                  id="partner-desc"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={2}
                  placeholder={t('partners.form.descPlaceholder')}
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
                  <span>{t('partners.modals.showPublic')}</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E2D9C8] dark:border-[#28352D]">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setForm(null)}
                  className="rounded-lg border-[#E2D9C8] text-xs font-medium dark:border-[#28352D] cursor-pointer"
                >
                  {t('partners.modals.cancel')}
                </Button>
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-lg bg-[#1E3F2F] px-4 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#27533E] cursor-pointer"
                >
                  {isSaving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                  {form.id ? t('partners.modals.save') : t('partners.modals.create')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Xác nhận xóa */}
      {deleteCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby={deleteTitleId}>
          <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs transition-opacity" onClick={() => setDeleteCandidate(null)} aria-hidden="true" />
          <div className="relative w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-2xl dark:border-red-900/50 dark:bg-[#1A231E]">
            <h3 id={deleteTitleId} className="font-serif text-lg font-bold text-red-700 dark:text-red-400">
              {t('partners.modals.deleteTitle')}
            </h3>
            <p className="mt-2 text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
              {t('partners.modals.deleteDesc', { name: deleteCandidate.name })}
            </p>

            <div className="mt-6 flex justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleteCandidate(null)}
                className="rounded-lg border-[#E2D9C8] text-xs font-medium dark:border-[#28352D] cursor-pointer"
              >
                {t('partners.modals.cancel')}
              </Button>
              <Button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleExecuteDelete()}
                className="rounded-lg bg-red-600 px-4 text-xs font-semibold uppercase tracking-wider text-white hover:bg-red-700 cursor-pointer"
              >
                {isDeleting && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                {t('partners.modals.confirmDelete')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
