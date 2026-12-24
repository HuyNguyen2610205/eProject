import { useModalDismiss } from '@/hooks/useModalDismiss'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Building2,
  Check,
  Globe,
  Loader2,
  Mail,
  Pencil,
  Phone,
  Plus,
  Power,
  Search,
} from 'lucide-react'
import { toast } from 'sonner'
import axios from 'axios'
import { useNgosQuery, useCreateNgoMutation, useUpdateNgoMutation, useToggleNgoStatusMutation } from '@/pages/content/useContentQuery'
import { useCausesQuery } from '@/campaigns/useCausesQuery'
import { Ngo, NgoRequest } from '@/types/content'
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

interface NgoFormState {
  id: number | null
  name: string
  description: string
  logoUrl: string
  website: string
  contactEmail: string
  phone: string
  address: string
  displayOrder: number
  isActive: boolean
  causeIds: number[]
}

const EMPTY_FORM: NgoFormState = {
  id: null,
  name: '',
  description: '',
  logoUrl: '',
  website: '',
  contactEmail: '',
  phone: '',
  address: '',
  displayOrder: 0,
  isActive: true,
  causeIds: [],
}

export function AdminNgosPage() {
  const { t } = useTranslation(['admin', 'common'])
  const { data: ngos = [], isLoading: isNgosLoading, error: ngosErr, refetch: fetchData } =
    useNgosQuery(true)
  const { data: causes = [], isLoading: isCausesLoading } = useCausesQuery(true)

  const createMutation = useCreateNgoMutation()
  const updateMutation = useUpdateNgoMutation()
  const toggleMutation = useToggleNgoStatusMutation()

  const isLoading = isNgosLoading || isCausesLoading
  const loadError = ngosErr ? t('ngos.messages.loadError') : null
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')

  // Form modal
  const [form, setForm] = useState<NgoFormState | null>(null)
  useModalDismiss(!!form, () => setForm(null))
  const isSaving = createMutation.isPending || updateMutation.isPending

  // Status toggle confirmation modal
  const [confirmToggleNgo, setConfirmToggleNgo] = useState<Ngo | null>(null)
  useModalDismiss(!!confirmToggleNgo, () => setConfirmToggleNgo(null))
  const isToggling = toggleMutation.isPending
  const formTitleId = useId()
  const toggleTitleId = useId()

  const handleOpenEdit = (ngo: Ngo) =>
    setForm({
      id: ngo.id,
      name: ngo.name,
      description: ngo.description ?? '',
      logoUrl: ngo.logoUrl ?? '',
      website: ngo.website ?? '',
      contactEmail: ngo.contactEmail ?? '',
      phone: ngo.phone ?? '',
      address: ngo.address ?? '',
      displayOrder: ngo.displayOrder,
      isActive: ngo.isActive,
      causeIds: (ngo.causes ?? []).map((c) => c.causeId),
    })

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form) return
    if (!form.name.trim()) {
      toast.error(t('ngos.form.name'))
      return
    }

    const payload: NgoRequest = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      logoUrl: form.logoUrl.trim() || null,
      website: form.website.trim() || null,
      contactEmail: form.contactEmail.trim() || null,
      phone: form.phone.trim() || null,
      address: form.address.trim() || null,
      isActive: form.isActive,
      displayOrder: Number(form.displayOrder) || 0,
      causeIds: form.causeIds,
    }

    if (form.id) {
      updateMutation.mutate(
        { id: form.id, data: payload },
        {
          onSuccess: (response) => {
            if (response.success) {
              toast.success(response.message || t('ngos.messages.saveSuccess'))
              setForm(null)
            } else {
              toast.error(response.message || t('ngos.messages.saveError'))
            }
          },
          onError: (err) => {
            toast.error(getErrorMessage(err, t('ngos.messages.saveError')))
          },
        }
      )
    } else {
      createMutation.mutate(payload, {
        onSuccess: (response) => {
          if (response.success) {
            toast.success(response.message || t('ngos.messages.saveSuccess'))
            setForm(null)
          } else {
            toast.error(response.message || t('ngos.messages.saveError'))
          }
        },
        onError: (err) => {
          toast.error(getErrorMessage(err, t('ngos.messages.saveError')))
        },
      })
    }
  }

  const handleExecuteToggle = async () => {
    if (!confirmToggleNgo) return
    toggleMutation.mutate(confirmToggleNgo.id, {
      onSuccess: (response) => {
        if (response.success) {
          toast.success(response.message || t('ngos.messages.toggleSuccess'))
          setConfirmToggleNgo(null)
        } else {
          toast.error(response.message || t('ngos.messages.toggleError'))
        }
      },
      onError: (err) => {
        toast.error(getErrorMessage(err, t('ngos.messages.toggleError')))
      },
    })
  }

  // Filtered dataset
  const searchTerm = search.trim().toLowerCase()
  const filtered = ngos.filter((n) => {
    const matchSearch =
      !searchTerm ||
      n.name.toLowerCase().includes(searchTerm) ||
      n.contactEmail?.toLowerCase().includes(searchTerm) ||
      n.address?.toLowerCase().includes(searchTerm)
    const matchStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && n.isActive) ||
      (statusFilter === 'inactive' && !n.isActive)
    return matchSearch && matchStatus
  })

  // Metrics
  const totalNgos = ngos.length
  const activeNgos = ngos.filter((n) => n.isActive).length
  const totalProgrammes = ngos.reduce((sum, n) => sum + (n.totalProgrammesCount || 0), 0)
  const linkedCausesCount = new Set(
    ngos.flatMap((n) => (n.causes ?? []).map((c) => c.causeId))
  ).size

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
          {t('ngos.addBtn')}
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E2D9C8] bg-white p-4 shadow-sm dark:border-[#28352D] dark:bg-[#1A231E]">
          <p className="text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">
            {t('ngos.kpi.total')}
          </p>
          <p className="mt-1 font-serif text-2xl font-bold text-[#1E3F2F] dark:text-[#FAF7F2]">{totalNgos}</p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{t('ngos.kpi.totalDesc')}</p>
        </div>

        <div className="rounded-xl border border-[#E2D9C8] bg-white p-4 shadow-sm dark:border-[#28352D] dark:bg-[#1A231E]">
          <p className="text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">
            {t('ngos.kpi.active')}
          </p>
          <p className="mt-1 font-serif text-2xl font-bold text-emerald-700 dark:text-emerald-400">{activeNgos}</p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{t('ngos.kpi.activeDesc')}</p>
        </div>

        <div className="rounded-xl border border-[#E2D9C8] bg-white p-4 shadow-sm dark:border-[#28352D] dark:bg-[#1A231E]">
          <p className="text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">
            {t('ngos.kpi.programmes')}
          </p>
          <p className="mt-1 font-serif text-2xl font-bold text-[#C5A059]">{totalProgrammes}</p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{t('ngos.kpi.programmesDesc')}</p>
        </div>

        <div className="rounded-xl border border-[#E2D9C8] bg-white p-4 shadow-sm dark:border-[#28352D] dark:bg-[#1A231E]">
          <p className="text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">
            {t('ngos.kpi.causes')}
          </p>
          <p className="mt-1 font-serif text-2xl font-bold text-[#1E3F2F] dark:text-[#FAF7F2]">{linkedCausesCount}</p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{t('ngos.kpi.causesDesc')}</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="mt-6 flex flex-col gap-3 rounded-xl border border-[#E2D9C8] bg-white p-3.5 shadow-sm dark:border-[#28352D] dark:bg-[#1A231E] sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <Input
            aria-label={t('ngos.searchPlaceholder')}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('ngos.searchPlaceholder')}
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
            {t('ngos.filters.all')} ({ngos.length})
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
            {t('ngos.filters.active')} ({activeNgos})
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
            {t('ngos.filters.inactive')} ({ngos.length - activeNgos})
          </button>
        </div>
      </div>

      {/* Main Table */}
      <div className="mt-6 overflow-hidden rounded-xl border border-[#E2D9C8] bg-white shadow-sm dark:border-[#28352D] dark:bg-[#1A231E]">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-20 text-stone-500">
            <Loader2 className="h-6 w-6 animate-spin text-[#1E3F2F] dark:text-[#C5A059]" />
            <p className="text-sm font-medium">{t('common:states.loading')}</p>
          </div>
        ) : loadError ? (
          <div className="p-6">
            <ErrorState message={loadError} onRetry={() => void fetchData()} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <EmptyState
              icon={Building2}
              title={t('common:states.noResults')}
              description={search ? t('common:states.noResults') : t('ngos.subtitle')}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2D9C8] bg-[#F4EFE6] text-xs font-semibold uppercase tracking-wider text-[#1E3F2F] dark:border-[#28352D] dark:bg-[#18221C] dark:text-[#FAF7F2]">
                  <th scope="col" className="px-5 py-3.5">{t('ngos.table.ngo')}</th>
                  <th scope="col" className="px-5 py-3.5">{t('ngos.table.contact')}</th>
                  <th scope="col" className="px-5 py-3.5">{t('ngos.kpi.causes')}</th>
                  <th scope="col" className="px-5 py-3.5">{t('ngos.table.status')}</th>
                  <th scope="col" className="px-5 py-3.5 text-right">{t('ngos.table.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2D9C8]/60 dark:divide-[#28352D]">
                {filtered.map((ngo) => (
                  <tr
                    key={ngo.id}
                    className="transition-colors hover:bg-[#FAF7F2]/80 dark:hover:bg-[#202C24]"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        {ngo.logoUrl ? (
                          <img
                            src={ngo.logoUrl}
                            alt=""
                            className="h-10 w-10 rounded-lg border border-[#E2D9C8] object-contain p-1 bg-white shrink-0 dark:border-[#28352D]"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none'
                            }}
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FAF7F2] border border-[#E2D9C8] text-[#1E3F2F] dark:bg-[#18221C] dark:border-[#28352D] dark:text-[#C5A059]">
                            <Building2 className="h-5 w-5" />
                          </div>
                        )}
                        <div>
                          <p className="font-semibold text-[#1E3F2F] dark:text-[#FAF7F2]">{ngo.name}</p>
                          <div className="mt-0.5 flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                            <span>{ngo.totalProgrammesCount} {t('sidebar.programmes').toLowerCase()}</span>
                            {ngo.website && (
                              <a
                                href={ngo.website}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-0.5 text-blue-600 hover:underline dark:text-blue-400"
                              >
                                <Globe className="h-3 w-3" />
                                <span>Website ↗</span>
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4 text-xs text-stone-600 dark:text-stone-300">
                      <div className="space-y-1">
                        {ngo.contactEmail && (
                          <div className="flex items-center gap-1.5">
                            <Mail className="h-3 w-3 text-stone-400" />
                            <span>{ngo.contactEmail}</span>
                          </div>
                        )}
                        {ngo.phone && (
                          <div className="flex items-center gap-1.5">
                            <Phone className="h-3 w-3 text-stone-400" />
                            <span>{ngo.phone}</span>
                          </div>
                        )}
                        {!ngo.contactEmail && !ngo.phone && <span className="text-stone-400">—</span>}
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex flex-wrap gap-1.5 max-w-xs">
                        {(ngo.causes ?? []).length > 0 ? (
                          ngo.causes!.map((c) => (
                            <Badge
                              key={c.causeId}
                              className="rounded-full border border-[#BCEECF] bg-[#BCEECF]/30 text-[10px] font-semibold text-[#224F39] dark:border-[#224F39] dark:bg-[#224F39]/40 dark:text-[#BCEECF]"
                            >
                              {c.name}
                            </Badge>
                          ))
                        ) : (
                          <span className="inline-flex items-center text-[10px] font-medium text-[#8A726A] border border-dashed border-[#DEC0B7] px-2.5 py-0.5 rounded-full dark:border-[#2C362F] dark:text-[#A1B0A4]">
                            {t('ngos.table.noCampaigns')}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      {ngo.isActive ? (
                        <Badge className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                          ● {t('ngos.filters.active')}
                        </Badge>
                      ) : (
                        <Badge className="rounded-full border border-stone-300 bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-400">
                          ○ {t('ngos.filters.inactive')}
                        </Badge>
                      )}
                    </td>

                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenEdit(ngo)}
                          className="h-8 rounded-lg border-[#E2D9C8] px-2.5 text-stone-700 hover:border-[#1E3F2F] hover:bg-stone-50 dark:border-[#28352D] dark:text-stone-300 dark:hover:bg-[#202C24] cursor-pointer"
                          aria-label={`${t('programmes.table.edit')} ${ngo.name}`}
                        >
                          <Pencil className="mr-1 h-3.5 w-3.5 text-[#1E3F2F] dark:text-[#C5A059]" />
                          <span className="text-xs">{t('programmes.table.edit')}</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setConfirmToggleNgo(ngo)}
                          className={`h-8 rounded-lg px-2.5 text-xs font-medium transition cursor-pointer ${
                            ngo.isActive
                              ? 'border-amber-200 text-amber-700 hover:border-amber-300 hover:bg-amber-50 dark:border-amber-900/50 dark:text-amber-400'
                              : 'border-emerald-200 text-emerald-700 hover:border-emerald-300 hover:bg-emerald-50 dark:border-emerald-900/50 dark:text-emerald-300'
                          }`}
                        >
                          <Power className="mr-1 h-3.5 w-3.5" />
                          {ngo.isActive ? t('ngos.modals.deactivate') : t('ngos.modals.activate')}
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

      {/* Modal: Thêm / Sửa NGO */}
      {form && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby={formTitleId}>
          <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs transition-opacity" onClick={() => setForm(null)} aria-hidden="true" />
          <div className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#E2D9C8] bg-white p-6 shadow-2xl dark:border-[#28352D] dark:bg-[#1A231E]">
            <div className="flex items-center justify-between border-b border-[#E2D9C8] pb-4 dark:border-[#28352D]">
              <div>
                <h2 id={formTitleId} className="font-serif text-lg font-bold text-[#1E3F2F] dark:text-[#FAF7F2]">
                  {form.id ? t('ngos.modals.editTitle') : t('ngos.modals.addTitle')}
                </h2>
                <p className="mt-0.5 text-xs text-stone-500">
                  {t('ngos.subtitle')}
                </p>
              </div>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label htmlFor="ngo-name" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                  {t('ngos.form.name')} *
                </label>
                <Input
                  id="ngo-name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder={t('ngos.form.name')}
                  required
                  className="rounded-lg border-[#E2D9C8] focus:border-[#1E3F2F] dark:border-[#28352D] dark:bg-[#151D18]"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ngo-email" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                    {t('ngos.form.email')}
                  </label>
                  <Input
                    id="ngo-email"
                    type="email"
                    value={form.contactEmail}
                    onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                    placeholder="contact@ngo.org"
                    className="rounded-lg border-[#E2D9C8] focus:border-[#1E3F2F] dark:border-[#28352D] dark:bg-[#151D18]"
                  />
                </div>
                <div>
                  <label htmlFor="ngo-phone" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                    {t('ngos.form.phone')}
                  </label>
                  <Input
                    id="ngo-phone"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="024 1234 5678"
                    className="rounded-lg border-[#E2D9C8] focus:border-[#1E3F2F] dark:border-[#28352D] dark:bg-[#151D18]"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ngo-logo" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#57423B] dark:text-[#A1B0A4]">
                    {t('ngos.form.logoUrl')}
                  </label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="ngo-logo"
                      value={form.logoUrl}
                      onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                      placeholder="https://.../logo.png"
                      className="rounded-xl border-[#DEC0B7] focus:border-[#224F39] dark:border-[#2C362F] dark:bg-[#151D18]"
                    />
                    {form.logoUrl && (
                      <div className="h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-[#DEC0B7] bg-[#EFF5ED] p-0.5 shadow-2xs">
                        <img
                          src={form.logoUrl}
                          alt="Logo preview"
                          className="h-full w-full object-cover rounded-lg"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none'
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>
                <div>
                  <label htmlFor="ngo-website" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#57423B] dark:text-[#A1B0A4]">
                    {t('ngos.form.website')}
                  </label>
                  <Input
                    id="ngo-website"
                    value={form.website}
                    onChange={(e) => setForm({ ...form, website: e.target.value })}
                    placeholder="https://ngo.org"
                    className="rounded-xl border-[#DEC0B7] focus:border-[#224F39] dark:border-[#2C362F] dark:bg-[#151D18]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ngo-address" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#57423B] dark:text-[#A1B0A4]">
                  {t('ngos.form.address')}
                </label>
                <Input
                  id="ngo-address"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder={t('ngos.form.address')}
                  className="rounded-xl border-[#DEC0B7] focus:border-[#224F39] dark:border-[#2C362F] dark:bg-[#151D18]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="ngo-desc" className="block text-xs font-semibold uppercase tracking-wider text-[#57423B] dark:text-[#A1B0A4]">
                    {t('ngos.form.description')}
                  </label>
                  <span className="text-[11px] text-[#8A726A]">
                    {t('ngos.form.characters', { count: form.description.length })}
                  </span>
                </div>
                <textarea
                  id="ngo-desc"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={3}
                  placeholder={t('ngos.form.description')}
                  className="w-full rounded-xl border border-[#DEC0B7] bg-white px-3 py-2 text-sm text-[#171D18] placeholder:text-[#8A726A] focus:border-[#224F39] focus:outline-none dark:border-[#2C362F] dark:bg-[#151D18] dark:text-[#ECF2EA] shadow-2xs leading-relaxed"
                />
              </div>

              {/* Linked Causes Pills */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#57423B] dark:text-[#A1B0A4]">
                    {t('ngos.form.causes')}
                  </p>
                  <span className="text-[11px] text-[#8A726A]">
                    {t('ngos.form.selectedCauses', { count: form.causeIds.length })}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {causes.map((cause) => {
                    const checked = form.causeIds.includes(cause.id)
                    return (
                      <label
                        key={cause.id}
                        className={`inline-flex items-center gap-1.5 cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                          checked
                            ? 'border-[#224F39] bg-[#224F39] text-white shadow-xs dark:border-[#BCEECF] dark:bg-[#224F39] dark:text-[#BCEECF]'
                            : 'border-[#DEC0B7] bg-[#EFF5ED]/60 text-[#57423B] hover:border-[#224F39] hover:text-[#224F39] dark:border-[#2C362F] dark:bg-[#151D18] dark:text-[#A1B0A4]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setForm({
                              ...form,
                              causeIds: checked
                                ? form.causeIds.filter((id) => id !== cause.id)
                                : [...form.causeIds, cause.id],
                            })
                          }
                          className="sr-only"
                        />
                        {checked && <Check className="w-3.5 h-3.5 shrink-0" />}
                        <span>{cause.name}</span>
                      </label>
                    )
                  })}
                </div>
              </div>

              <div className="rounded-lg border border-[#E2D9C8] bg-[#FAF7F2]/50 p-3 dark:border-[#28352D] dark:bg-[#18221C]">
                <label className="flex items-center gap-2.5 text-xs font-medium text-stone-700 dark:text-stone-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    className="h-4 w-4 rounded border-stone-300 text-[#1E3F2F] focus:ring-[#1E3F2F]"
                  />
                  <span>{t('ngos.form.isActive')}</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E2D9C8] dark:border-[#28352D]">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setForm(null)}
                  className="rounded-lg border-[#E2D9C8] text-xs font-medium dark:border-[#28352D] cursor-pointer"
                >
                  {t('ngos.modals.cancel')}
                </Button>
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-lg bg-[#1E3F2F] px-4 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#27533E] cursor-pointer"
                >
                  {isSaving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                  {t('ngos.modals.save')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Xác nhận Ẩn / Hiện NGO */}
      {confirmToggleNgo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby={toggleTitleId}>
          <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs transition-opacity" onClick={() => setConfirmToggleNgo(null)} aria-hidden="true" />
          <div className="relative w-full max-w-md rounded-2xl border border-[#E2D9C8] bg-white p-6 shadow-2xl dark:border-[#28352D] dark:bg-[#1A231E]">
            <h3 id={toggleTitleId} className="font-serif text-lg font-bold text-[#1E3F2F] dark:text-[#FAF7F2]">
              {t('ngos.modals.toggleTitle')}
            </h3>
            <p className="mt-2 text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
              {t('ngos.modals.toggleDesc', {
                action: confirmToggleNgo.isActive ? t('ngos.modals.deactivate') : t('ngos.modals.activate'),
                name: confirmToggleNgo.name,
              })}
            </p>

            <div className="mt-6 flex justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmToggleNgo(null)}
                className="rounded-lg border-[#E2D9C8] text-xs font-medium dark:border-[#28352D] cursor-pointer"
              >
                {t('ngos.modals.cancel')}
              </Button>
              <Button
                type="button"
                disabled={isToggling}
                onClick={() => void handleExecuteToggle()}
                className={`rounded-lg px-4 text-xs font-semibold uppercase tracking-wider text-white cursor-pointer ${
                  confirmToggleNgo.isActive
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-emerald-700 hover:bg-emerald-800'
                }`}
              >
                {isToggling && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                {t('ngos.modals.confirm')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
