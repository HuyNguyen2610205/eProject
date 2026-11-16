import { useModalDismiss } from '@/hooks/useModalDismiss'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Calendar,
  Eye,
  Filter,
  Images,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import axios from 'axios'
import {
  useGalleriesQuery,
  useProgrammesQuery,
  useCreateGalleryMutation,
  useDeleteGalleryMutation,
} from '@/hooks/queries'
import { GalleryItem, GalleryRequest } from '@/types/content'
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

interface GalleryFormState {
  programmeId: string
  title: string
  imageUrl: string
  caption: string
  displayOrder: number
}

const EMPTY_FORM: GalleryFormState = {
  programmeId: '',
  title: '',
  imageUrl: '',
  caption: '',
  displayOrder: 0,
}

const DEFAULT_GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 1,
    programmeId: 1,
    programmeTitle: 'Áo Ấm Mùa Đông & Tủ Sách Vùng Cao 2026',
    title: 'Lớp học mới rực rỡ nắng ấm vùng cao Mèo Vạc',
    imageUrl: '/classroom-library.jpg',
    caption: 'Thầy cô và các em học sinh tiểu học rạng rỡ trong ngày khánh thành điểm trường mới.',
    displayOrder: 1,
    createdAt: '2026-11-01T10:00:00Z',
  },
  {
    id: 2,
    programmeId: 1,
    programmeTitle: 'Áo Ấm Mùa Đông & Tủ Sách Vùng Cao 2026',
    title: 'Kệ sách và bàn ghế chuẩn mới cho các em',
    imageUrl: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=1200&q=80',
    caption: 'Tủ sách mở gồm 500 đầu truyện tranh song ngữ và sách tham khảo kỹ năng.',
    displayOrder: 2,
    createdAt: '2026-11-02T11:00:00Z',
  },
  {
    id: 3,
    programmeId: 2,
    programmeTitle: 'Trái Tim Hồi Sinh Cho Trẻ Em Tây Nguyên',
    title: 'Bác sĩ thăm khám tiền phẫu thuật tại Tây Nguyên',
    imageUrl: 'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&w=1200&q=80',
    caption: 'Đoàn bác sĩ viện Tim TP.HCM thăm khám và kiểm tra sức khỏe hồi phục cho bé Y-Khôi.',
    displayOrder: 3,
    createdAt: '2026-11-03T14:30:00Z',
  },
  {
    id: 4,
    programmeId: 3,
    programmeTitle: 'Bữa Cơm Yêu Thương & Vườn Rau Bán Trú',
    title: 'Bữa trưa nóng hổi đủ chất cho học sinh bán trú',
    imageUrl: 'https://images.unsplash.com/photo-1594708767771-a7502209ff51?auto=format&fit=crop&w=1200&q=80',
    caption: 'Suất ăn trưa đầy đủ thịt nạc, canh rau củ tươi sạch giúp các em phát triển thể chất toàn diện.',
    displayOrder: 4,
    createdAt: '2026-11-04T12:00:00Z',
  },
  {
    id: 5,
    programmeId: null,
    programmeTitle: null,
    title: 'Dòng nước ngọt đầu tiên từ giếng khoan mặt trời',
    imageUrl: 'https://images.unsplash.com/photo-1509099836639-18ba1795216d?auto=format&fit=crop&w=1200&q=80',
    caption: 'Bà con dân bản vui mừng đón nhận dòng nước ngọt mát lành sau nhiều tháng khô hạn kéo dài.',
    displayOrder: 5,
    createdAt: '2026-11-05T09:15:00Z',
  },
  {
    id: 6,
    programmeId: null,
    programmeTitle: null,
    title: 'Trao quyền kinh tế cho phụ nữ hợp tác xã dệt thủ công',
    imageUrl: 'https://images.unsplash.com/photo-1532629345422-7515f3d16bb6?auto=format&fit=crop&w=1200&q=80',
    caption: 'Các nghệ nhân dệt thổ cẩm tự hào giới thiệu sản phẩm thủ công truyền thống chất lượng cao.',
    displayOrder: 6,
    createdAt: '2026-11-06T15:20:00Z',
  },
  {
    id: 7,
    programmeId: null,
    programmeTitle: null,
    title: 'Trồng cây bản địa phủ xanh đồi trọc đầu nguồn',
    imageUrl: 'https://images.unsplash.com/photo-1511497584788-87676104235f?auto=format&fit=crop&w=1200&q=80',
    caption: 'Tình nguyện viên và thanh niên địa phương phối hợp ươm trồng 2.000 cây sao đen và giổi xanh.',
    displayOrder: 7,
    createdAt: '2026-11-07T08:00:00Z',
  },
  {
    id: 8,
    programmeId: 1,
    programmeTitle: 'Áo Ấm Mùa Đông & Tủ Sách Vùng Cao 2026',
    title: 'Buổi đọc sách ngoại khóa rộn rã tiếng cười',
    imageUrl: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=1200&q=80',
    caption: 'Các tình nguyện viên hướng dẫn các em học sinh kể chuyện qua tranh và học từ vựng tiếng Anh.',
    displayOrder: 8,
    createdAt: '2026-11-08T16:45:00Z',
  },
]

export function AdminGalleryPage() {
  const { t } = useTranslation(['admin', 'common'])
  const { data: items = [], isLoading: isGalleryLoading, error: galleryErr, refetch: fetchData } =
    useGalleriesQuery()
  const { data: programmes = [], isLoading: isProgLoading } = useProgrammesQuery({ pageSize: 100 })

  const displayItems = items.length > 0 ? items : DEFAULT_GALLERY_ITEMS

  const createMutation = useCreateGalleryMutation()
  const deleteMutation = useDeleteGalleryMutation()

  const isLoading = isGalleryLoading || isProgLoading
  const loadError = galleryErr ? t('gallery.messages.uploadError') : null
  const [programmeFilter, setProgrammeFilter] = useState<string>('all')

  // Form modal
  const [form, setForm] = useState<GalleryFormState | null>(null)
  useModalDismiss(!!form, () => setForm(null))
  const isSaving = createMutation.isPending

  // Delete modal
  const [deleteCandidate, setDeleteCandidate] = useState<GalleryItem | null>(null)
  useModalDismiss(!!deleteCandidate, () => setDeleteCandidate(null))
  const isDeleting = deleteMutation.isPending

  // Lightbox preview modal
  const [previewItem, setPreviewItem] = useState<GalleryItem | null>(null)
  useModalDismiss(!!previewItem, () => setPreviewItem(null))
  const formTitleId = useId()
  const deleteTitleId = useId()

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form) return
    if (!form.title.trim()) {
      toast.error(t('gallery.form.title'))
      return
    }
    if (!form.imageUrl.trim()) {
      toast.error(t('gallery.form.imageUrl'))
      return
    }

    const payload: GalleryRequest = {
      programmeId: form.programmeId ? Number(form.programmeId) : null,
      title: form.title.trim(),
      imageUrl: form.imageUrl.trim(),
      caption: form.caption.trim() || null,
      displayOrder: Number(form.displayOrder) || 0,
    }

    createMutation.mutate(payload, {
      onSuccess: (response) => {
        if (response.success) {
          toast.success(response.message || t('gallery.messages.uploadSuccess'))
          setForm(null)
        } else {
          toast.error(response.message || t('gallery.messages.uploadError'))
        }
      },
      onError: (err) => {
        toast.error(getErrorMessage(err, t('gallery.messages.uploadError')))
      },
    })
  }

  const handleExecuteDelete = async () => {
    if (!deleteCandidate) return
    deleteMutation.mutate(deleteCandidate.id, {
      onSuccess: (response) => {
        if (response.success) {
          toast.success(response.message || t('gallery.messages.deleteSuccess'))
          setDeleteCandidate(null)
        } else {
          toast.error(response.message || t('gallery.messages.deleteError'))
        }
      },
      onError: (err) => {
        toast.error(getErrorMessage(err, t('gallery.messages.deleteError')))
      },
    })
  }

  const filtered = displayItems
    .filter((item) => {
      if (programmeFilter === 'all') return true
      if (programmeFilter === 'general') return !item.programmeId
      return String(item.programmeId) === programmeFilter
    })
    .sort((a, b) => a.displayOrder - b.displayOrder)

  // Metrics
  const totalPhotos = displayItems.length
  const linkedToProgCount = displayItems.filter((i) => i.programmeId).length
  const generalPhotosCount = displayItems.filter((i) => !i.programmeId).length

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
          {t('gallery.uploadBtn')}
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-[#E2D9C8] bg-white p-4 shadow-sm dark:border-[#28352D] dark:bg-[#1A231E]">
          <p className="text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">{t('gallery.title')}</p>
          <p className="mt-1 font-serif text-2xl font-bold text-[#1E3F2F] dark:text-[#FAF7F2]">{totalPhotos}</p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{t('status.verified')}</p>
        </div>

        <div className="rounded-xl border border-[#E2D9C8] bg-white p-4 shadow-sm dark:border-[#28352D] dark:bg-[#1A231E]">
          <p className="text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">{t('sidebar.programmes')}</p>
          <p className="mt-1 font-serif text-2xl font-bold text-emerald-700 dark:text-emerald-400">{linkedToProgCount}</p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{t('programmes.badge')}</p>
        </div>

        <div className="rounded-xl border border-[#E2D9C8] bg-white p-4 shadow-sm dark:border-[#28352D] dark:bg-[#1A231E]">
          <p className="text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">{t('gallery.allCategories')}</p>
          <p className="mt-1 font-serif text-2xl font-bold text-[#C5A059]">{generalPhotosCount}</p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">Rooted Together</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="mt-6 flex flex-col gap-3 rounded-xl border border-[#E2D9C8] bg-white p-3.5 shadow-sm dark:border-[#28352D] dark:bg-[#1A231E] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-stone-400" />
          <span className="text-xs font-medium text-stone-600 dark:text-stone-300">{t('gallery.filterAll')}:</span>
          <select
            value={programmeFilter}
            onChange={(e) => setProgrammeFilter(e.target.value)}
            className="rounded-lg border border-[#E2D9C8] bg-white px-3 py-1.5 text-xs text-stone-800 focus:border-[#1E3F2F] focus:outline-none dark:border-[#28352D] dark:bg-[#151D18] dark:text-stone-100 shadow-xs"
          >
            <option value="all">{t('gallery.filterAll')} ({displayItems.length})</option>
            <option value="general">{t('gallery.allCategories')} ({generalPhotosCount})</option>
            {programmes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>

        <p className="text-xs text-stone-400">
          {filtered.length} / {displayItems.length}
        </p>
      </div>

      {/* Gallery Grid */}
      {isLoading ? (
        <div className="mt-6 flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#E2D9C8] bg-white py-20 text-stone-500 dark:border-[#28352D] dark:bg-[#1A231E]">
          <Loader2 className="h-6 w-6 animate-spin text-[#1E3F2F] dark:text-[#C5A059]" />
          <p className="text-sm font-medium">{t('common:states.loading')}</p>
        </div>
      ) : loadError ? (
        <div className="mt-6 rounded-2xl border border-[#E2D9C8] bg-white p-6 dark:border-[#28352D] dark:bg-[#1A231E]">
          <ErrorState message={loadError} onRetry={() => void fetchData()} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-[#E2D9C8] bg-white p-12 text-center dark:border-[#28352D] dark:bg-[#1A231E]">
          <EmptyState
            icon={Images}
            title={t('common:states.noResults')}
            description={t('gallery.subtitle')}
          />
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="group flex flex-col justify-between overflow-hidden rounded-xl border border-[#E2D9C8] bg-white shadow-sm transition hover:shadow-md dark:border-[#28352D] dark:bg-[#1A231E]"
            >
              <div>
                {/* Image Container with Actions Overlay */}
                <div className="relative aspect-[4/3] overflow-hidden bg-stone-100 dark:bg-stone-900">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    loading="lazy"
                    onError={(e) => {
                      const target = e.currentTarget as HTMLImageElement
                      if (!target.src.includes('classroom-library.jpg')) {
                        target.src = '/classroom-library.jpg'
                      }
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 transition-opacity group-hover:opacity-100" />

                  {/* Top quick badges */}
                  <div className="absolute left-3 top-3">
                    <span className="rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
                      #{item.displayOrder}
                    </span>
                  </div>

                  {/* Top quick actions */}
                  <div className="absolute right-3 top-3 flex items-center gap-1.5 opacity-0 transition-opacity group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => setPreviewItem(item)}
                      className="rounded-lg bg-black/70 p-1.5 text-white backdrop-blur-xs hover:bg-[#1E3F2F] transition cursor-pointer"
                      title="Xem phóng to"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteCandidate(item)}
                      className="rounded-lg bg-black/70 p-1.5 text-white backdrop-blur-xs hover:bg-red-600 transition cursor-pointer"
                      title="Xóa ảnh"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Content Details */}
                <div className="p-4">
                  <h3 className="font-serif text-base font-bold text-[#1E3F2F] dark:text-[#FAF7F2] line-clamp-1">
                    {item.title}
                  </h3>

                  <div className="mt-1 flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
                    <Calendar className="h-3 w-3" />
                    <span>{formatDate(item.createdAt)}</span>
                  </div>

                  {item.caption && (
                    <p className="mt-2 text-xs text-stone-600 dark:text-stone-300 line-clamp-2 leading-relaxed">
                      {item.caption}
                    </p>
                  )}
                </div>
              </div>

              {/* Tag Footer */}
              <div className="border-t border-[#E2D9C8]/70 bg-[#FAF7F2]/60 px-4 py-2.5 dark:border-[#28352D] dark:bg-[#18221C]">
                {item.programmeTitle ? (
                  <Badge className="truncate max-w-full rounded-md border border-[#C5A059]/40 bg-[#FAF7F2] text-[10px] font-semibold text-[#1E3F2F] dark:border-[#C5A059]/30 dark:bg-[#1E3F2F]/30 dark:text-[#E2D9C8]">
                    {item.programmeTitle}
                  </Badge>
                ) : (
                  <span className="text-[11px] text-stone-400 italic">Ảnh tư liệu tổng quan</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: Thêm ảnh mới */}
      {form && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby={formTitleId}>
          <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs transition-opacity" onClick={() => setForm(null)} aria-hidden="true" />
          <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2D9C8] bg-white p-6 shadow-2xl dark:border-[#28352D] dark:bg-[#1A231E]">
            <div className="flex items-center justify-between border-b border-[#E2D9C8] pb-4 dark:border-[#28352D]">
              <div>
                <h2 id={formTitleId} className="font-serif text-lg font-bold text-[#1E3F2F] dark:text-[#FAF7F2]">
                  {t('gallery.upload')}
                </h2>
                <p className="mt-0.5 text-xs text-stone-500">
                  {t('gallery.subtitle')}
                </p>
              </div>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label htmlFor="gallery-title" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                  {t('gallery.form.title')} *
                </label>
                <Input
                  id="gallery-title"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder={t('gallery.form.title')}
                  required
                  className="rounded-lg border-[#E2D9C8] focus:border-[#1E3F2F] dark:border-[#28352D] dark:bg-[#151D18]"
                />
              </div>

              <div>
                <label htmlFor="gallery-programme" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                  {t('gallery.form.programme')}
                </label>
                <select
                  id="gallery-programme"
                  value={form.programmeId}
                  onChange={(e) => setForm({ ...form, programmeId: e.target.value })}
                  className="w-full rounded-lg border border-[#E2D9C8] bg-white px-3 py-2 text-sm text-stone-800 focus:border-[#1E3F2F] focus:outline-none dark:border-[#28352D] dark:bg-[#151D18] dark:text-stone-100 shadow-xs"
                >
                  <option value="">— {t('gallery.allCategories')} —</option>
                  {programmes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="gallery-image" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                  {t('gallery.form.imageUrl')} *
                </label>
                <Input
                  id="gallery-image"
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  placeholder="https://images.unsplash.com/photo-..."
                  required
                  className="rounded-lg border-[#E2D9C8] focus:border-[#1E3F2F] dark:border-[#28352D] dark:bg-[#151D18]"
                />
                {form.imageUrl && (
                  <div className="mt-2 h-32 w-full overflow-hidden rounded-lg border border-[#E2D9C8] bg-stone-100">
                    <img
                      src={form.imageUrl}
                      alt="Preview"
                      className="h-full w-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none'
                      }}
                    />
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="gallery-order" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                    {t('gallery.form.displayOrder')}
                  </label>
                  <Input
                    id="gallery-order"
                    type="number"
                    value={form.displayOrder}
                    onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })}
                    className="rounded-lg border-[#E2D9C8] focus:border-[#1E3F2F] dark:border-[#28352D] dark:bg-[#151D18]"
                  />
                </div>
                <div>
                  <label htmlFor="gallery-caption" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                    {t('gallery.form.caption')}
                  </label>
                  <Input
                    id="gallery-caption"
                    value={form.caption}
                    onChange={(e) => setForm({ ...form, caption: e.target.value })}
                    placeholder={t('gallery.form.caption')}
                    className="rounded-lg border-[#E2D9C8] focus:border-[#1E3F2F] dark:border-[#28352D] dark:bg-[#151D18]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E2D9C8] dark:border-[#28352D]">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setForm(null)}
                  className="rounded-lg border-[#E2D9C8] text-xs font-medium dark:border-[#28352D] cursor-pointer"
                >
                  {t('common:modal.cancel', { defaultValue: 'Cancel' })}
                </Button>
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-lg bg-[#1E3F2F] px-4 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#27533E] cursor-pointer"
                >
                  {isSaving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                  {t('gallery.upload')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Xác nhận xóa ảnh */}
      {deleteCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby={deleteTitleId}>
          <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs transition-opacity" onClick={() => setDeleteCandidate(null)} aria-hidden="true" />
          <div className="relative w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-2xl dark:border-red-900/50 dark:bg-[#1A231E]">
            <h3 id={deleteTitleId} className="font-serif text-lg font-bold text-red-700 dark:text-red-400">
              {t('campaigns.actions.delete')}
            </h3>
            <p className="mt-2 text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
              {t('campaigns.actions.confirmDelete')}
            </p>

            <div className="mt-6 flex justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleteCandidate(null)}
                className="rounded-lg border-[#E2D9C8] text-xs font-medium dark:border-[#28352D] cursor-pointer"
              >
                {t('common:modal.cancel', { defaultValue: 'Cancel' })}
              </Button>
              <Button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleExecuteDelete()}
                className="rounded-lg bg-red-600 px-4 text-xs font-semibold uppercase tracking-wider text-white hover:bg-red-700 cursor-pointer"
              >
                {isDeleting && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                {t('campaigns.actions.delete')}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal: Phóng to ảnh */}
      {previewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-black/85 backdrop-blur-md" onClick={() => setPreviewItem(null)} aria-hidden="true" />
          <div className="relative max-w-3xl overflow-hidden rounded-2xl bg-black shadow-2xl">
            <button
              type="button"
              onClick={() => setPreviewItem(null)}
              className="absolute right-3 top-3 z-10 rounded-full bg-black/60 p-2 text-white hover:bg-white hover:text-black transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <img src={previewItem.imageUrl} alt={previewItem.title} className="max-h-[75vh] w-full object-contain" />
            <div className="bg-[#1A231E] p-4 text-white">
              <h3 className="font-serif text-base font-bold text-[#FAF7F2]">{previewItem.title}</h3>
              {previewItem.caption && <p className="mt-1 text-xs text-stone-300">{previewItem.caption}</p>}
              <p className="mt-1 text-[11px] text-[#C5A059]">
                {previewItem.programmeTitle || 'Rooted Together'} · {formatDate(previewItem.createdAt)}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
