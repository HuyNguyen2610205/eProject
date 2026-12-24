import { useState } from 'react'
import { Download, Search, UserRound, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { AdminPagination } from './AdminPagination'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ErrorState } from '@/components/common/ErrorState'
import { LoadingState } from '@/components/common/LoadingState'
import { useDonorDirectoryQuery, useDonorGiftsQuery } from '@/components/admin/useDonorDirectory'
import { donationService } from '@/services/donationService'
import { DonorSummary } from '@/types/donation'
import { downloadAdminCsv } from '@/components/admin/adminCsv'
import { formatCurrency, formatDate } from '@/utils/format'

const columns = ['name', 'email', 'total', 'gifts', 'average', 'frequency', 'tier', 'lastGiftAt', 'lastGiftAmount'] as const
const tiers = ['Gold', 'Silver', 'Bronze', 'Supporter'] as const
const PAGE_SIZE = 15
const selectStyle = 'h-10 min-w-[155px] rounded-xl border border-ink/10 bg-white px-3 text-xs text-ink outline-none transition focus:border-forest dark:border-white/10 dark:bg-[#1A231E] dark:text-cream'
const tierStyles: Record<DonorSummary['tier'], string> = {
  Gold: 'border-earth/40 bg-earth/10 text-[#94683d] dark:text-[#e3bb8d]',
  Silver: 'border-forest/20 bg-sage text-forest dark:bg-forest/20 dark:text-leaf',
  Bronze: 'border-ink/10 bg-cream text-ink/70 dark:border-white/10 dark:bg-white/5 dark:text-cream/70',
  Supporter: 'border-ink/10 bg-cream text-ink/70 dark:border-white/10 dark:bg-white/5 dark:text-cream/70',
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return ''
  return parts.length === 1
    ? parts[0].slice(0, 2).toLocaleUpperCase()
    : `${parts[0][0]}${parts[parts.length - 1][0]}`.toLocaleUpperCase()
}

export function DonorDirectory() {
  const { t } = useTranslation('admin', { keyPrefix: 'donations.directory' })
  const [keyword, setKeyword] = useState('')
  const [search, setSearch] = useState('')
  const [tier, setTier] = useState('')
  const [days, setDays] = useState('')
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState('')
  const [historyPage, setHistoryPage] = useState(1)
  const [exporting, setExporting] = useState(false)
  const filters = { search: search || undefined, tier: tier || undefined, days: days ? Number(days) : undefined }
  const directory = useDonorDirectoryQuery({ ...filters, page, pageSize: PAGE_SIZE })
  const donors = directory.data?.items ?? []
  const selected = donors.find((donor) => donor.id === selectedId)
  const history = useDonorGiftsQuery(selected?.id ?? '', historyPage)

  const donorName = (donor: DonorSummary) => donor.isAnonymous ? t('anonymous') : donor.name || donor.email || '—'
  const tierLabel = (value: DonorSummary['tier']) => t(`tiers.${value}`)
  const resetPage = () => {
    setPage(1)
    setSelectedId('')
  }

  async function exportDonors() {
    setExporting(true)
    try {
      const rows: (string | number)[][] = [columns.map((column) => t(`columns.${column}`))]
      let nextPage = 1
      let totalPages: number
      do {
        const result = await donationService.getDonors({ ...filters, page: nextPage++, pageSize: 100 })
        totalPages = result.totalPages
        for (const donor of result.items) {
          rows.push([
            donorName(donor), donor.email, donor.totalDonated, donor.giftCount, donor.averageGift,
            t(`frequencies.${donor.frequency}`), tierLabel(donor.tier), donor.lastGiftAt, donor.lastGiftAmount,
          ])
        }
      } while (nextPage <= totalPages)
      downloadAdminCsv('donors.csv', rows)
    } catch {
      toast.error(t('exportError'))
    } finally {
      setExporting(false)
    }
  }

  const totalCount = directory.data?.totalCount ?? 0
  const rangeStart = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const rangeEnd = Math.min(page * PAGE_SIZE, totalCount)

  return (
    <section className="space-y-5" aria-label={t('label')}>
      <div className="flex flex-wrap items-end gap-3 rounded-2xl bg-cream/50 p-4 dark:bg-white/5 sm:p-5">
        <form className="flex min-w-0 flex-[1_1_22rem] flex-wrap items-end gap-2" onSubmit={(event) => {
          event.preventDefault()
          setSearch(keyword.trim())
          resetPage()
        }}>
          <label className="grid min-w-0 flex-[1_1_13rem] grid-cols-1 gap-1.5 text-[11px] font-semibold text-ink/70 dark:text-cream/70" htmlFor="donor-search">
            {t('search')}
            <span className="flex h-10 items-center gap-2 rounded-xl border border-ink/10 bg-white px-3 focus-within:border-forest dark:border-white/10 dark:bg-[#1A231E]">
              <Search aria-hidden="true" className="size-4 shrink-0 text-ink/35 dark:text-cream/35" />
              <Input id="donor-search" value={keyword} maxLength={256} placeholder={t('searchPlaceholder')} onChange={(event) => setKeyword(event.target.value)} className="h-auto border-0 bg-transparent p-0 text-xs shadow-none focus-visible:ring-0 dark:bg-transparent" />
            </span>
          </label>
          <Button type="submit" className="h-10 w-full rounded-xl px-4 sm:w-auto"><Search aria-hidden="true" className="size-4" />{t('find')}</Button>
        </form>
        <label className="grid gap-1.5 text-[11px] font-semibold text-ink/70 dark:text-cream/70" htmlFor="donor-tier">
          {t('tierFilter')}
          <select id="donor-tier" className={selectStyle} value={tier} onChange={(event) => { setTier(event.target.value); resetPage() }}>
            <option value="">{t('allTiers')}</option>
            {tiers.map((value) => <option key={value} value={value}>{tierLabel(value)}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5 text-[11px] font-semibold text-ink/70 dark:text-cream/70" htmlFor="donor-days">
          {t('dateFilter')}
          <select id="donor-days" className={selectStyle} value={days} onChange={(event) => { setDays(event.target.value); resetPage() }}>
            <option value="">{t('allDates')}</option>
            <option value="30">{t('days', { count: 30 })}</option>
            <option value="90">{t('days', { count: 90 })}</option>
          </select>
        </label>
        <Button className="h-10 sm:ml-auto" variant="outline" disabled={exporting || directory.isFetching || !directory.data?.totalCount} onClick={() => void exportDonors()}>
          <Download aria-hidden="true" className="size-4" />{exporting ? t('exporting') : t('export')}
        </Button>
      </div>

      {directory.isError ? (
        <ErrorState message={t('loadError')} onRetry={() => void directory.refetch()} />
      ) : directory.isPending ? (
        <LoadingState />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-ink/10 bg-white dark:border-white/10 dark:bg-[#1A231E]">
          {donors.length ? (
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t('tableLabel')}>
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="bg-cream/50 text-[9px] font-bold uppercase tracking-[.12em] text-ink/50 dark:bg-white/5 dark:text-cream/50">
                  <tr>
                    <th scope="col" className="whitespace-nowrap px-4 py-3.5 sm:px-6">{t('columns.name')}</th>
                    <th scope="col" className="whitespace-nowrap px-4 py-3.5">{t('columns.total')}</th>
                    <th scope="col" className="whitespace-nowrap px-4 py-3.5">{t('columns.gifts')}</th>
                    <th scope="col" className="whitespace-nowrap px-4 py-3.5">{t('columns.frequency')}</th>
                    <th scope="col" className="whitespace-nowrap px-4 py-3.5">{t('columns.tier')}</th>
                    <th scope="col" className="whitespace-nowrap px-4 py-3.5">{t('columns.lastGiftAt')}</th>
                    <th scope="col" className="relative w-8 px-3 py-3.5"><span className="sr-only">{t('openHistory')}</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/[.07] dark:divide-white/10">
                  {donors.map((donor) => {
                    const name = donorName(donor)
                    const isSelected = selectedId === donor.id
                    return (
                      <tr key={donor.id} className={`transition hover:bg-cream/40 dark:hover:bg-white/5 ${isSelected ? 'bg-cream/50 dark:bg-white/5' : ''}`}>
                        <td className="px-4 py-3.5 sm:px-6">
                          <div className="flex items-center gap-3">
                            <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-sage text-[10px] font-bold text-forest dark:bg-forest/25 dark:text-leaf">
                              {donor.isAnonymous ? <UserRound className="size-4" /> : initials(name)}
                            </span>
                            <span className="min-w-0">
                              <button type="button" aria-expanded={isSelected} aria-controls={`donor-history-${donor.id}`} className="max-w-full truncate text-left text-xs font-semibold text-ink hover:text-forest hover:underline dark:text-cream dark:hover:text-leaf" onClick={() => {
                                setHistoryPage(1)
                                setSelectedId(isSelected ? '' : donor.id)
                              }}>{name}</button>
                              <span className="mt-1 block max-w-[220px] break-all text-[10px] text-ink/45 dark:text-cream/45">{donor.email || '—'}</span>
                            </span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-semibold tabular-nums">{formatCurrency(donor.totalDonated)}</td>
                        <td className="px-4 py-3.5 tabular-nums">{donor.giftCount}</td>
                        <td className="px-4 py-3.5 text-ink/70 dark:text-cream/70">{t(`frequencies.${donor.frequency}`)}</td>
                        <td className="px-4 py-3.5"><span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-semibold ${tierStyles[donor.tier]}`}>{tierLabel(donor.tier)}</span></td>
                        <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-ink/70 dark:text-cream/70">{formatDate(donor.lastGiftAt)}</td>
                        <td className="px-3 py-3.5 text-right"><ChevronRight aria-hidden="true" className={`size-4 text-ink/30 transition dark:text-cream/30 ${isSelected ? 'rotate-90' : ''}`} /></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : <p className="p-8 text-center text-sm text-ink/55 dark:text-cream/55">{t('empty')}</p>}
          <AdminPagination
            page={page}
            totalPages={directory.data.totalPages}
            totalCount={totalCount}
            onPageChange={(nextPage) => { setSelectedId(''); setPage(nextPage) }}
            showPageNumbers
            summary={t('rangeSummary', { start: rangeStart, end: rangeEnd, resultCount: totalCount })}
          />
        </div>
      )}

      {selected && (
        <section id={`donor-history-${selected.id}`} aria-label={t('history')} className="overflow-hidden rounded-2xl border border-ink/10 bg-white dark:border-white/10 dark:bg-[#1A231E]">
          <div className="space-y-3 px-5 py-4 sm:px-6">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-[10px] font-bold uppercase tracking-[.14em] text-ink/45 dark:text-cream/45">{t('history')}</p><h2 className="serif mt-1 text-lg font-semibold">{donorName(selected)}</h2></div><span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${tierStyles[selected.tier]}`}>{tierLabel(selected.tier)}</span></div>
            <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <div><dt className="text-ink/45 dark:text-cream/45">{t('columns.total')}</dt><dd className="mt-1 font-semibold">{formatCurrency(selected.totalDonated)}</dd></div>
              <div><dt className="text-ink/45 dark:text-cream/45">{t('columns.gifts')}</dt><dd className="mt-1 font-semibold">{selected.giftCount}</dd></div>
              <div><dt className="text-ink/45 dark:text-cream/45">{t('columns.average')}</dt><dd className="mt-1 font-semibold">{formatCurrency(selected.averageGift)}</dd></div>
              <div><dt className="text-ink/45 dark:text-cream/45">{t('columns.lastGiftAmount')}</dt><dd className="mt-1 font-semibold">{formatCurrency(selected.lastGiftAmount)}</dd></div>
            </dl>
          </div>
          {history.isError ? (
            <ErrorState message={t('historyError')} onRetry={() => void history.refetch()} />
          ) : history.isPending ? <LoadingState /> : (
            <>
              <ul className="divide-y divide-ink/10 border-t border-ink/10 dark:divide-white/10 dark:border-white/10">
                {history.data.items.map((gift) => (
                  <li key={gift.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 py-3 text-xs sm:px-6">
                    <div className="min-w-0"><p className="break-words font-semibold">{gift.causeName}</p><p className="mt-1 font-mono text-[10px] text-ink/45 dark:text-cream/45">{gift.transactionCode}</p></div>
                    <p className="flex flex-wrap gap-x-3 gap-y-1 tabular-nums text-ink/60 dark:text-cream/60"><span>{formatDate(gift.createdAt)}</span><span>{t(`frequencies.${gift.frequency}`)}</span><strong className="text-ink dark:text-cream">{formatCurrency(gift.amount)}</strong></p>
                  </li>
                ))}
              </ul>
              <AdminPagination page={historyPage} totalPages={history.data.totalPages} totalCount={history.data.totalCount} onPageChange={setHistoryPage} />
            </>
          )}
        </section>
      )}
    </section>
  )
}
