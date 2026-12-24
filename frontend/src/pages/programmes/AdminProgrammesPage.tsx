import { useModalDismiss } from '@/hooks/useModalDismiss'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { downloadAdminCsv } from '@/components/admin/adminCsv'
import { isProgrammeRegistrationClosed } from '@/pages/programmes/programmeRegistration'
import { programmeStatusLabel, registrationStatusLabel } from '@/i18n/statusTranslation'
import {
  Activity,
  CalendarDays,
  Download,
  Filter,
  FolderOpen,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import axios from 'axios'
import { useProgrammesQuery, useProgrammeRegistrationsQuery, useCreateProgrammeMutation, useUpdateProgrammeMutation, useDeleteProgrammeMutation, useApproveRegistrationMutation, useRejectRegistrationMutation } from '@/pages/programmes/useProgrammesQuery'
import { useNgosQuery } from '@/pages/content/useContentQuery'
import { Programme, ProgrammeRequest } from '@/types/content'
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

interface ProgrammeFormState {
  id: number | null
  ngoId: string
  title: string
  description: string
  category: string
  location: string
  startDate: string
  endDate: string
  imageUrl: string
  status: string
  isFeatured: boolean
}

const EMPTY_FORM: ProgrammeFormState = {
  id: null,
  ngoId: '',
  title: '',
  description: '',
  category: '',
  location: '',
  startDate: '',
  endDate: '',
  imageUrl: '',
  status: 'Upcoming',
  isFeatured: false,
}

const STATUS_OPTIONS = ['Upcoming', 'Ongoing', 'Completed', 'Cancelled', 'Archived']

const FALLBACK_PROGRAMME_IMAGE =
  'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=400&q=80'

export function AdminProgrammesPage() {
  const { t } = useTranslation(['admin', 'common'])
  const {
    data: programmes = [],
    isLoading: isProgLoading,
    error: progErr,
    refetch: fetchData,
  } = useProgrammesQuery({ includeInactive: true })
  const {
    data: ngos = [],
    isLoading: isNgosLoading,
    isError: isNgosError,
    refetch: refetchNgos,
  } = useNgosQuery(true)

  const createMutation = useCreateProgrammeMutation()
  const updateMutation = useUpdateProgrammeMutation()
  const deleteMutation = useDeleteProgrammeMutation()
  const approveRegistrationMutation = useApproveRegistrationMutation()
  const rejectRegistrationMutation = useRejectRegistrationMutation()

  const isLoading = isProgLoading || isNgosLoading
  const loadError = progErr ? t('programmes.messages.loadError') : null
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  // Form modal
  const [form, setForm] = useState<ProgrammeFormState | null>(null)
  useModalDismiss(!!form, () => setForm(null))
  const isSaving = createMutation.isPending || updateMutation.isPending

  // Delete modal
  const [deleteCandidate, setDeleteCandidate] = useState<Programme | null>(null)
  useModalDismiss(!!deleteCandidate, () => setDeleteCandidate(null))
  const isDeleting = deleteMutation.isPending

  // Registrations modal
  const [registrationsFor, setRegistrationsFor] = useState<Programme | null>(null)
  const [rejectingRegId, setRejectingRegId] = useState<number | null>(null)
  const [rejectionReason, setRejectionReason] = useState('')
  useModalDismiss(!!registrationsFor, () => {
    setRegistrationsFor(null)
    setRejectingRegId(null)
    setRejectionReason('')
  })
  const { data: registrations = [], isLoading: isLoadingRegs } =
    useProgrammeRegistrationsQuery(registrationsFor?.id ?? null)

  const handleApproveRegistration = async (registrationId: number) => {
    if (!registrationsFor) return
    try {
      await approveRegistrationMutation.mutateAsync({
        registrationId,
        programmeId: registrationsFor.id,
      })
      toast.success('Đã duyệt đơn đăng ký tình nguyện viên.')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể duyệt đơn đăng ký.'))
    }
  }

  const handleConfirmRejectRegistration = async (registrationId: number) => {
    if (!registrationsFor) return
    try {
      await rejectRegistrationMutation.mutateAsync({
        registrationId,
        programmeId: registrationsFor.id,
        rejectionReason: rejectionReason.trim() || undefined,
      })
      toast.success('Đã từ chối đơn đăng ký tình nguyện viên.')
      setRejectingRegId(null)
      setRejectionReason('')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể từ chối đơn đăng ký.'))
    }
  }

  const formTitleId = useId()
  const deleteTitleId = useId()
  const regTitleId = useId()

  const handleOpenEdit = (programme: Programme) =>
    setForm({
      id: programme.id,
      ngoId: String(programme.ngoId),
      title: programme.title,
      description: programme.description ?? '',
      category: programme.category ?? '',
      location: programme.location ?? '',
      startDate: programme.startDate,
      endDate: programme.endDate ?? programme.startDate,
      imageUrl: programme.imageUrl ?? '',
      status: programme.status,
      isFeatured: programme.isFeatured,
    })

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form) return
    if (!form.title.trim()) {
      toast.error(t('programmes.messages.titleRequired'))
      return
    }
    if (!form.ngoId) {
      toast.error(t('programmes.messages.ngoRequired'))
      return
    }
    if (!form.startDate || !form.endDate) {
      toast.error(t('programmes.messages.datesRequired'))
      return
    }
    if (form.endDate < form.startDate) {
      toast.error(t('programmes.messages.invalidDates'))
      return
    }

    const payload: ProgrammeRequest = {
      ngoId: Number(form.ngoId),
      title: form.title.trim(),
      description: form.description.trim() || null,
      category: form.category.trim() || null,
      location: form.location.trim() || null,
      startDate: form.startDate,
      endDate: form.endDate,
      imageUrl: form.imageUrl.trim() || null,
      status: form.status,
      isFeatured: form.isFeatured,
    }

    if (form.id) {
      updateMutation.mutate(
        { id: form.id, data: payload },
        {
          onSuccess: (response) => {
            if (response.success) {
              toast.success(response.message || 'Đã cập nhật chương trình thành công.')
              setForm(null)
            } else {
              toast.error(response.message || t('programmes.messages.saveError'))
            }
          },
          onError: (err) => {
            toast.error(getErrorMessage(err, t('programmes.messages.saveError')))
          },
        }
      )
    } else {
      createMutation.mutate(payload, {
        onSuccess: (response) => {
          if (response.success) {
            toast.success(response.message || t('programmes.messages.saveSuccess'))
            setForm(null)
          } else {
            toast.error(response.message || t('programmes.messages.saveError'))
          }
        },
        onError: (err) => {
          toast.error(getErrorMessage(err, t('programmes.messages.saveError')))
        },
      })
    }
  }

  const handleExecuteDelete = async () => {
    if (!deleteCandidate) return
    deleteMutation.mutate(deleteCandidate.id, {
      onSuccess: (response) => {
        if (response.success) {
          toast.success(response.message || t('programmes.messages.deleteSuccess'))
          setDeleteCandidate(null)
        } else {
          toast.error(response.message || t('programmes.messages.deleteError'))
        }
      },
      onError: (err) => {
        toast.error(getErrorMessage(err, t('programmes.messages.deleteError')))
      },
    })
  }

  const handleViewRegistrations = (programme: Programme) => {
    setRegistrationsFor(programme)
  }

  const handleExportRegistrationsCsv = () => {
    if (!registrationsFor || registrations.length === 0) {
      toast.error(t('programmes.messages.noRegistrations'))
      return
    }

    const headers = ['ID', ...(['fullName', 'email', 'phone', 'registeredAt', 'status', 'motivation'] as const)
      .map(key => t(`programmes.csv.${key}`))]
    const rows = registrations.map(r => [
      r.id, r.fullName, r.email, r.phone ?? '', formatDate(r.registeredAt),
      registrationStatusLabel(r.status, t), r.motivation ?? '',
    ])
    downloadAdminCsv(`VOLUNTEER_${registrationsFor.id}_${Date.now()}.csv`, [headers, ...rows])
    toast.success(t('programmes.messages.exportSuccess'))
  }

  const handleExportProgrammesCsv = () => {
    if (filtered.length === 0) {
      toast.error(t('programmes.csv.empty'))
      return
    }

    const headers = ['ID', ...(['title', 'ngo', 'category', 'location', 'start', 'end', 'status', 'registrations', 'featured'] as const)
      .map(key => t(`programmes.csv.${key}`))]
    const rows = filtered.map(p => [
      p.id, p.title, p.ngoName ?? '', p.category ?? '', p.location ?? '',
      p.startDate, p.endDate ?? '', programmeStatusLabel(p.status, t),
      p.registrationsCount ?? 0, t(p.isFeatured ? 'programmes.csv.yes' : 'programmes.csv.no'),
    ])
    downloadAdminCsv(`PROGRAMMES_${Date.now()}.csv`, [headers, ...rows])
    toast.success(t('programmes.csv.exported'))
  }

  const searchTerm = search.trim().toLowerCase()
  const filtered = programmes.filter((p) => {
    const matchSearch = !searchTerm || [p.title, p.ngoName, p.location]
      .some(value => value?.toLowerCase().includes(searchTerm))
    const matchStatus = statusFilter === 'all' || p.status.toLowerCase() === statusFilter.toLowerCase()
    return matchSearch && matchStatus
  })

  // Metrics
  const totalCount = programmes.length
  const activeNgoIds = new Set(ngos.filter(ngo => ngo.isActive).map(ngo => ngo.id))
  const currentProgramme = programmes.find(p => p.id === registrationsFor?.id)
  const canApprove = currentProgramme && activeNgoIds.has(currentProgramme.ngoId)
    && !isProgrammeRegistrationClosed(currentProgramme)
  const activeCount = programmes.filter(
    (p) => activeNgoIds.has(p.ngoId)
      && (p.status === 'Ongoing' || p.status === 'Upcoming')
      && !isProgrammeRegistrationClosed(p)
  ).length
  const totalRegistrations = programmes.reduce((sum, p) => sum + (p.registrationsCount || 0), 0)
  const featuredCount = programmes.filter((p) => p.isFeatured).length

  return (
    <div className="mx-auto max-w-7xl font-sans text-ink p-4 sm:p-6 lg:p-8">
      {/* Action Header */}
      <div className="flex items-center justify-end pb-2">
        <button
          type="button"
          onClick={() => setForm({ ...EMPTY_FORM })}
          className="inline-flex items-center gap-2 rounded-full bg-forest px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-white shadow-md transition hover:bg-ink cursor-pointer shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t('programmes.createBtn')}
        </button>
      </div>

      {/* KPI Cards */}
      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Programmes */}
        <div className="rounded-2xl border border-sage/60 bg-white p-5 shadow-xs transition hover:shadow-sm">
          <div className="flex items-center gap-3 text-forest">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-sage shrink-0">
              <FolderOpen className="h-5 w-5 text-forest" />
            </div>
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-forest">
                {t('programmes.kpi.total')}
              </span>
              <p className="font-serif text-3xl font-bold text-ink">{totalCount}</p>
            </div>
          </div>
          <p className="mt-3 text-xs text-ink/60">{t('programmes.kpi.totalDesc')}</p>
        </div>

        {/* Active / Ongoing */}
        <div className="rounded-2xl border border-sage/60 bg-white p-5 shadow-xs transition hover:shadow-sm">
          <div className="flex items-center gap-3 text-leaf">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-sage shrink-0">
              <Activity className="h-5 w-5 text-leaf" />
            </div>
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-leaf">
                {t('programmes.kpi.active')}
              </span>
              <p className="font-serif text-3xl font-bold text-ink">
                {isLoading || isNgosError || progErr ? '—' : activeCount}
              </p>
            </div>
          </div>
          <p className="mt-3 text-xs text-ink/60">{t('programmes.kpi.activeDesc')}</p>
          {isNgosError && (
            <div className="mt-2 text-xs text-ink/70">
              <p role="status">{t('ngos.messages.loadError')}</p>
              <button type="button" className="mt-1 font-semibold underline" onClick={() => void refetchNgos()}>
                {t('common:actions.retry')}
              </button>
            </div>
          )}
        </div>

        {/* Volunteers Registered */}
        <div className="rounded-2xl border border-sage/60 bg-white p-5 shadow-xs transition hover:shadow-sm">
          <div className="flex items-center gap-3 text-earth">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-earth/15 shrink-0">
              <Users className="h-5 w-5 text-earth" />
            </div>
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-earth">
                {t('programmes.kpi.registrations')}
              </span>
              <p className="font-serif text-3xl font-bold text-ink">{totalRegistrations.toLocaleString()}</p>
            </div>
          </div>
          <p className="mt-3 text-xs text-ink/60">{t('programmes.kpi.registrationsDesc')}</p>
        </div>

        {/* Featured Flagships */}
        <div className="rounded-2xl border border-sage/60 bg-white p-5 shadow-xs transition hover:shadow-sm">
          <div className="flex items-center gap-3 text-ink">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-ink/5 shrink-0">
              <Star className="h-5 w-5 text-ink" />
            </div>
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-ink/80">
                {t('programmes.kpi.featured')}
              </span>
              <p className="font-serif text-3xl font-bold text-ink">{featuredCount}</p>
            </div>
          </div>
          <p className="mt-3 text-xs text-ink/60">{t('programmes.kpi.featuredDesc')}</p>
        </div>
      </div>

      {/* Filter and Search Toolbar */}
      <div className="mt-6 flex flex-col md:flex-row items-center justify-between gap-4 rounded-2xl border border-sage/60 bg-white p-4 shadow-xs">
        {/* Capsule Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
          <span className="flex items-center gap-1 text-xs font-medium text-ink/50 mr-1 shrink-0">
            <Filter className="h-3.5 w-3.5" />
          </span>
          {['all', 'ongoing', 'upcoming', 'completed', 'cancelled'].map((st) => {
            const label = st === 'all' ? t('programmes.filters.all') : t(`programmes.filters.${st}`, { defaultValue: st })
            const isActive = statusFilter === st
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-forest text-white shadow-xs font-semibold'
                    : 'bg-sage/50 text-ink/80 hover:bg-forest/10'
                }`}
              >
                {label}
              </button>
            )
          })}
        </div>

        {/* Search & CSV Export */}
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
            <input
              aria-label={t('programmes.searchPlaceholder')}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('programmes.searchPlaceholder')}
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-cream border border-sage/60 focus:ring-2 focus:ring-forest text-xs text-ink placeholder:text-ink/40 outline-none transition"
            />
          </div>
          <button
            type="button"
            onClick={handleExportProgrammesCsv}
            title={t('programmes.csv.download')}
            className="p-2.5 rounded-xl bg-cream border border-sage/60 text-ink/70 hover:bg-sage hover:text-ink transition flex items-center justify-center cursor-pointer shrink-0"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Table */}
      <div className="mt-6 overflow-hidden rounded-2xl border border-sage/60 bg-white shadow-xs">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-20 text-ink/60">
            <Loader2 className="h-7 w-7 animate-spin text-forest" />
            <p className="text-sm font-medium">{t('common:states.loading')}</p>
          </div>
        ) : loadError ? (
          <div className="p-6">
            <ErrorState message={loadError} onRetry={() => void fetchData()} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <EmptyState
              icon={CalendarDays}
              title={t('common:states.noResults')}
              description={searchTerm ? t('common:states.noResults') : t('programmes.subtitle')}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-sage/60 bg-sage/30 text-xs font-semibold uppercase tracking-wider text-ink/70">
                  <th scope="col" className="px-5 py-4">{t('programmes.table.name')}</th>
                  <th scope="col" className="px-5 py-4">{t('programmes.table.ngo')} / {t('programmes.table.location')}</th>
                  <th scope="col" className="px-5 py-4">{t('programmes.table.timeline')}</th>
                  <th scope="col" className="px-5 py-4">{t('programmes.table.status')}</th>
                  <th scope="col" className="px-5 py-4">{t('programmes.table.volunteers')}</th>
                  <th scope="col" className="px-5 py-4 text-right">{t('programmes.table.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sage/40 text-sm">
                {filtered.map((programme) => {
                  const displayImg = programme.imageUrl || FALLBACK_PROGRAMME_IMAGE
                  const isOngoing = programme.status === 'Ongoing'
                  const isUpcoming = programme.status === 'Upcoming'
                  const isCancelled = programme.status === 'Cancelled'

                  return (
                    <tr
                      key={programme.id}
                      className="group transition-colors hover:bg-cream/40"
                    >
                      {/* Programme Thumbnail & Details */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3.5">
                          <img
                            src={displayImg}
                            alt=""
                            className="h-12 w-12 rounded-xl object-cover border border-sage/60 shrink-0 bg-sage"
                            onError={(e) => {
                              e.currentTarget.src = FALLBACK_PROGRAMME_IMAGE
                            }}
                          />
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="font-semibold text-ink group-hover:text-forest transition">
                                {programme.title}
                              </p>
                              {programme.isFeatured && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-earth/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#9b662d]">
                                  <Star className="h-2.5 w-2.5 fill-current" />
                                  {t('programmes.kpi.featured')}
                                </span>
                              )}
                            </div>
                            <div className="mt-1 flex items-center gap-2 text-xs text-ink/60">
                              {programme.category && (
                                <span className="rounded bg-sage/60 px-2 py-0.5 text-[11px] font-medium text-ink/80">
                                  {programme.category}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* NGO & Location */}
                      <td className="px-5 py-4">
                        <p className="font-medium text-ink text-xs">{programme.ngoName || '—'}</p>
                        {programme.location && (
                          <p className="mt-0.5 flex items-center gap-1 text-xs text-ink/60">
                            <MapPin className="h-3 w-3 text-ink/40 shrink-0" />
                            {programme.location}
                          </p>
                        )}
                      </td>

                      {/* Timeline */}
                      <td className="px-5 py-4 text-xs text-ink/70">
                        <div className="font-medium">{programme.startDate}</div>
                        <div className="text-ink/50 text-[11px] mt-0.5">
                          → {programme.endDate || '—'}
                        </div>
                      </td>

                      {/* Status Badge with dot */}
                      <td className="px-5 py-4">
                        {isOngoing ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-leaf/10 border border-leaf/25 text-leaf text-xs font-semibold">
                            <span className="w-1.5 h-1.5 rounded-full bg-leaf animate-pulse"></span>
                            {programmeStatusLabel(programme.status, t)}
                          </span>
                        ) : isUpcoming ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-earth/15 border border-earth/30 text-[#b07b46] text-xs font-semibold">
                            <span className="w-1.5 h-1.5 rounded-full bg-earth"></span>
                            {programmeStatusLabel(programme.status, t)}
                          </span>
                        ) : isCancelled ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                            {programmeStatusLabel(programme.status, t)}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sage/60 border border-sage text-ink/75 text-xs font-semibold">
                            <span className="w-1.5 h-1.5 rounded-full bg-ink/40"></span>
                            {programmeStatusLabel(programme.status, t)}
                          </span>
                        )}
                      </td>

                      {/* Volunteer Registrations Count */}
                      <td className="px-5 py-4">
                        <button
                          type="button"
                          onClick={() => void handleViewRegistrations(programme)}
                          className="inline-flex items-center gap-2 rounded-xl bg-sage/30 px-3 py-1.5 hover:bg-sage transition text-xs font-medium text-ink cursor-pointer border border-sage/60"
                          title={t('programmes.table.viewRegistrations')}
                        >
                          <Users className="h-3.5 w-3.5 text-forest" />
                          <span className="font-serif text-sm font-bold text-ink">{programme.registrationsCount || 0}</span>
                          <span className="text-[11px] text-ink/60">{t('sidebar.volunteers')}</span>
                        </button>
                      </td>

                      {/* Action buttons */}
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleViewRegistrations(programme)}
                            className="p-1.5 text-ink/60 hover:text-forest hover:bg-sage rounded-lg transition cursor-pointer"
                            title={t('programmes.table.viewRegistrations')}
                          >
                            <Users className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(programme)}
                            className="p-1.5 text-ink/60 hover:text-forest hover:bg-sage rounded-lg transition cursor-pointer"
                            aria-label={`${t('programmes.table.edit')} ${programme.title}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteCandidate(programme)}
                            className="p-1.5 text-ink/60 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                            aria-label={`${t('programmes.table.delete')} ${programme.title}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Thêm / Sửa Chương Trình */}
      {form && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby={formTitleId}>
          <div className="fixed inset-0 bg-ink/50 backdrop-blur-xs transition-opacity" onClick={() => setForm(null)} aria-hidden="true" />
          <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-sage/60 bg-white p-6 shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-sage/60 pb-4">
              <div>
                <h2 id={formTitleId} className="font-serif text-xl font-bold text-ink">
                  {form.id ? t('programmes.modals.editTitle') : t('programmes.modals.createTitle')}
                </h2>
                <p className="mt-0.5 text-xs text-ink/60">
                  {t('programmes.subtitle')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setForm(null)}
                className="w-9 h-9 rounded-full bg-cream hover:bg-sage flex items-center justify-center text-ink/60 hover:text-ink transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div>
                <label htmlFor="prog-title" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink/80">
                  {t('programmes.form.title')} *
                </label>
                <input
                  id="prog-title"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder={t('programmes.form.title')}
                  required
                  className="w-full rounded-xl border border-sage/60 bg-cream/30 px-3.5 py-2.5 text-sm text-ink placeholder:text-ink/40 focus:border-forest focus:ring-2 focus:ring-forest/20 outline-none transition"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="prog-ngo" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink/80">
                    {t('programmes.form.ngo')} *
                  </label>
                  <select
                    id="prog-ngo"
                    value={form.ngoId}
                    onChange={(e) => setForm({ ...form, ngoId: e.target.value })}
                    required
                    className="w-full rounded-xl border border-sage/60 bg-white px-3.5 py-2.5 text-sm text-ink focus:border-forest focus:ring-2 focus:ring-forest/20 outline-none shadow-xs transition"
                  >
                    <option value="">{t('programmes.form.selectNgo')}</option>
                    {ngos.map((ngo) => (
                      <option key={ngo.id} value={ngo.id}>
                        {ngo.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="prog-status" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink/80">
                    {t('programmes.form.status')}
                  </label>
                  <select
                    id="prog-status"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full rounded-xl border border-sage/60 bg-white px-3.5 py-2.5 text-sm text-ink focus:border-forest focus:ring-2 focus:ring-forest/20 outline-none shadow-xs transition"
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {programmeStatusLabel(s, t)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="prog-start" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink/80">
                    {t('programmes.form.startDate')} *
                  </label>
                  <input
                    id="prog-start"
                    type="date"
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                    required
                    className="w-full rounded-xl border border-sage/60 bg-cream/30 px-3.5 py-2.5 text-sm text-ink focus:border-forest focus:ring-2 focus:ring-forest/20 outline-none transition"
                  />
                </div>
                <div>
                  <label htmlFor="prog-end" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink/80">
                    {t('programmes.form.endDate')} *
                  </label>
                  <input
                    id="prog-end"
                    type="date"
                    value={form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                    required
                    className="w-full rounded-xl border border-sage/60 bg-cream/30 px-3.5 py-2.5 text-sm text-ink focus:border-forest focus:ring-2 focus:ring-forest/20 outline-none transition"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="prog-category" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink/80">
                    {t('programmes.form.category')}
                  </label>
                  <input
                    id="prog-category"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    placeholder="Giáo dục, Môi trường, Y tế..."
                    className="w-full rounded-xl border border-sage/60 bg-cream/30 px-3.5 py-2.5 text-sm text-ink placeholder:text-ink/40 focus:border-forest focus:ring-2 focus:ring-forest/20 outline-none transition"
                  />
                </div>
                <div>
                  <label htmlFor="prog-location" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink/80">
                    {t('programmes.form.location')}
                  </label>
                  <input
                    id="prog-location"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="Hà Giang, Cần Thơ, Toàn quốc..."
                    className="w-full rounded-xl border border-sage/60 bg-cream/30 px-3.5 py-2.5 text-sm text-ink placeholder:text-ink/40 focus:border-forest focus:ring-2 focus:ring-forest/20 outline-none transition"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="prog-image" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink/80">
                  {t('programmes.form.imageUrl')}
                </label>
                <input
                  id="prog-image"
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  placeholder="https://images.unsplash.com/photo-..."
                  className="w-full rounded-xl border border-sage/60 bg-cream/30 px-3.5 py-2.5 text-sm text-ink placeholder:text-ink/40 focus:border-forest focus:ring-2 focus:ring-forest/20 outline-none transition"
                />
                {form.imageUrl && (
                  <div className="mt-2.5 h-28 w-full overflow-hidden rounded-xl border border-sage/60 bg-cream">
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

              <div>
                <label htmlFor="prog-desc" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink/80">
                  {t('programmes.form.description')}
                </label>
                <textarea
                  id="prog-desc"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={3}
                  placeholder={t('programmes.form.description')}
                  className="w-full rounded-xl border border-sage/60 bg-cream/30 px-3.5 py-2.5 text-sm text-ink placeholder:text-ink/40 focus:border-forest focus:ring-2 focus:ring-forest/20 outline-none shadow-xs transition"
                />
              </div>

              <div className="rounded-xl border border-sage/60 bg-cream/40 p-3.5">
                <label className="flex items-center gap-3 text-xs font-medium text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                    className="h-4 w-4 rounded border-sage text-forest focus:ring-forest"
                  />
                  <span className="font-semibold text-ink flex items-center gap-1.5">
                    <Star className="h-3.5 w-3.5 text-earth fill-earth" />
                    {t('programmes.form.isFeatured')}
                  </span>
                </label>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-sage/60">
                <button
                  type="button"
                  onClick={() => setForm(null)}
                  className="rounded-full border border-sage/80 px-5 py-2 text-xs font-semibold text-ink/80 hover:bg-cream transition cursor-pointer"
                >
                  {t('programmes.modals.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 rounded-full bg-forest hover:bg-ink px-6 py-2 text-xs font-semibold uppercase tracking-wider text-white shadow-md transition cursor-pointer"
                >
                  {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {t('programmes.modals.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Xác Nhận Xóa */}
      {deleteCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby={deleteTitleId}>
          <div className="fixed inset-0 bg-ink/50 backdrop-blur-xs transition-opacity" onClick={() => setDeleteCandidate(null)} aria-hidden="true" />
          <div className="relative w-full max-w-md rounded-3xl border border-red-200 bg-white p-6 shadow-2xl">
            <h3 id={deleteTitleId} className="font-serif text-lg font-bold text-red-700">
              {t('programmes.modals.deleteTitle')}
            </h3>
            <p className="mt-2 text-xs text-ink/70 leading-relaxed">
              {t('programmes.modals.deleteDesc')}
              <br />
              <strong className="text-ink mt-1 block font-semibold">{deleteCandidate.title}</strong>
            </p>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteCandidate(null)}
                className="rounded-full border border-sage/80 px-4 py-2 text-xs font-semibold text-ink/80 hover:bg-cream transition cursor-pointer"
              >
                {t('programmes.modals.cancel')}
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleExecuteDelete()}
                className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-5 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-red-700 shadow-sm transition cursor-pointer"
              >
                {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {t('programmes.modals.delete')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Danh Sách Tình Nguyện Viên Đăng Ký */}
      {registrationsFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby={regTitleId}>
          <div className="fixed inset-0 bg-ink/50 backdrop-blur-xs transition-opacity" onClick={() => setRegistrationsFor(null)} aria-hidden="true" />
          <div className="relative max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-sage/60 bg-white p-6 shadow-2xl">
            <div className="flex flex-col gap-2 border-b border-sage/60 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 id={regTitleId} className="font-serif text-lg font-bold text-ink">
                  {t('programmes.modals.registrationsTitle', { name: registrationsFor.title })}
                </h2>
                <p className="text-xs text-ink/60">
                  {registrations.length} {t('sidebar.volunteers')}
                </p>
                {!canApprove && registrations.some(r => r.status === 'Pending') && (
                  <p className="mt-2 text-sm text-ink">{t('programmes.modals.approvalClosed')}</p>
                )}
              </div>

              <div className="flex items-center gap-2">
                {registrations.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportRegistrationsCsv}
                    className="inline-flex items-center gap-1.5 rounded-full bg-forest hover:bg-ink px-4 py-1.5 text-xs font-semibold text-white shadow-xs transition cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {t('programmes.modals.exportCsv')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setRegistrationsFor(null)}
                  className="w-8 h-8 rounded-full bg-cream hover:bg-sage flex items-center justify-center text-ink/60 hover:text-ink transition cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {isLoadingRegs ? (
              <div className="flex flex-col items-center justify-center gap-2 py-16 text-xs text-ink/60">
                <Loader2 className="h-6 w-6 animate-spin text-forest" />
                {t('common:states.loading')}
              </div>
            ) : registrations.length === 0 ? (
              <div className="py-16 text-center">
                <Users className="mx-auto h-8 w-8 text-ink/20" />
                <p className="mt-2 text-sm font-medium text-ink/60">
                  {t('common:states.noResults')}
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {registrations.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl border border-sage/60 bg-cream/30 p-4 transition hover:bg-cream/60"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-forest font-serif text-sm font-bold text-white shrink-0">
                          {r.fullName ? r.fullName.charAt(0).toUpperCase() : 'U'}
                        </div>
                        <div>
                          <p className="font-semibold text-ink">{r.fullName}</p>
                          <p className="text-xs text-ink/60">
                            {r.email} {r.phone ? `· ${r.phone}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-ink/40">{formatDate(r.registeredAt)}</span>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider ${
                            r.status === 'Approved'
                              ? 'bg-leaf/10 border-leaf/20 text-leaf'
                              : r.status === 'Rejected'
                              ? 'bg-rose-500/10 border-rose-500/20 text-rose-600'
                              : 'bg-amber-500/10 border-amber-500/20 text-amber-700'
                          }`}
                        >
                          {registrationStatusLabel(r.status, t)}
                        </span>
                      </div>
                    </div>

                    {r.motivation && (
                      <div className="mt-2.5 rounded-xl border border-sage/50 bg-white p-3 text-xs text-ink/75">
                        <p className="italic">"{r.motivation}"</p>
                      </div>
                    )}

                    {r.status === 'Rejected' && r.rejectionReason && (
                      <div className="mt-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
                        <span className="font-semibold">Lý do từ chối:</span> {r.rejectionReason}
                      </div>
                    )}

                    {r.status === 'Pending' && (
                      <div className="mt-3 pt-2.5 border-t border-sage/40 flex flex-wrap items-center justify-end gap-2">
                        {rejectingRegId === r.id ? (
                          <div className="w-full space-y-2">
                            <input
                              aria-label={t('programmes.rejectionReason')}
                              type="text"
                              value={rejectionReason}
                              onChange={(e) => setRejectionReason(e.target.value)}
                              placeholder={t('programmes.rejectionReason') + '...'}
                              className="w-full rounded-xl border border-sage px-3 py-1.5 text-xs text-ink focus:border-forest focus:outline-none"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectingRegId(null)
                                  setRejectionReason('')
                                }}
                                className="rounded-full border border-sage px-3 py-1 text-[11px] font-semibold text-ink/70 hover:bg-cream cursor-pointer"
                              >
                                Hủy
                              </button>
                              <button
                                type="button"
                                disabled={rejectRegistrationMutation.isPending}
                                onClick={() => void handleConfirmRejectRegistration(r.id)}
                                className="rounded-full bg-rose-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                              >
                                Xác nhận từ chối
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={!canApprove || approveRegistrationMutation.isPending || rejectRegistrationMutation.isPending}
                              onClick={() => void handleApproveRegistration(r.id)}
                              className="rounded-full bg-forest px-3.5 py-1 text-[11px] font-semibold text-white hover:bg-ink disabled:opacity-50 cursor-pointer"
                            >
                              Duyệt
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectingRegId(r.id)
                                setRejectionReason('')
                              }}
                              className="rounded-full border border-rose-300 px-3.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              Từ chối
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 flex justify-end border-t border-sage/60 pt-3">
              <button
                type="button"
                onClick={() => setRegistrationsFor(null)}
                className="rounded-full border border-sage/80 px-5 py-2 text-xs font-semibold text-ink/80 hover:bg-cream transition cursor-pointer"
              >
                {t('programmes.modals.close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
