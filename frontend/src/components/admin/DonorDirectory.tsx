import { useState } from 'react'
import { Download, Search } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { AdminPagination } from './AdminPagination'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ErrorState } from '@/components/common/ErrorState'
import { LoadingState } from '@/components/common/LoadingState'
import { useDonorDirectoryQuery, useDonorGiftsQuery } from '@/hooks/queries'
import { donationService } from '@/services/donationService'
import { DonorSummary } from '@/types/donation'
import { downloadAdminCsv } from '@/utils/adminCsv'
import { formatCurrency, formatDate } from '@/utils/format'

const columns = ['name', 'email', 'total', 'gifts', 'average', 'frequency', 'tier', 'lastGiftAt', 'lastGiftAmount'] as const
const tiers = ['Gold', 'Silver', 'Bronze', 'Supporter'] as const
const selectStyle = 'rounded-lg border border-ink/20 bg-white px-3 py-2 text-sm dark:border-white/20 dark:bg-[#1A231E]'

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
  const directory = useDonorDirectoryQuery({ ...filters, page })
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

  return (
    <section className="space-y-4" aria-label={t('label')}>
      <div className="flex flex-wrap items-end gap-3">
        <form className="flex min-w-0 flex-wrap items-end gap-2" onSubmit={(event) => {
          event.preventDefault()
          setSearch(keyword.trim())
          resetPage()
        }}>
          <label className="grid gap-1 text-sm" htmlFor="donor-search">
            {t('search')}
            <Input id="donor-search" value={keyword} maxLength={256} onChange={(event) => setKeyword(event.target.value)} />
          </label>
          <Button type="submit" variant="outline"><Search aria-hidden="true" className="size-4" /> {t('find')}</Button>
        </form>
        <label className="grid gap-1 text-sm" htmlFor="donor-tier">
          {t('columns.tier')}
          <select id="donor-tier" className={selectStyle} value={tier} onChange={(event) => { setTier(event.target.value); resetPage() }}>
            <option value="">{t('allTiers')}</option>
            {tiers.map((value) => <option key={value} value={value}>{tierLabel(value)}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm" htmlFor="donor-days">
          {t('columns.lastGiftAt')}
          <select id="donor-days" className={selectStyle} value={days} onChange={(event) => { setDays(event.target.value); resetPage() }}>
            <option value="">{t('allDates')}</option>
            <option value="30">{t('days', { count: 30 })}</option>
            <option value="90">{t('days', { count: 90 })}</option>
          </select>
        </label>
        <Button className="sm:ml-auto" variant="outline" disabled={exporting || directory.isFetching || !directory.data?.totalCount} onClick={() => void exportDonors()}>
          <Download aria-hidden="true" className="size-4" /> {exporting ? t('exporting') : t('export')}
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
              <table className="w-full min-w-[44rem] text-left text-sm">
                <thead className="bg-cream/50 dark:bg-white/5">
                  <tr>{(['name', 'total', 'gifts', 'frequency', 'tier', 'lastGiftAt'] as const).map((column) => (
                    <th key={column} scope="col" className="whitespace-nowrap px-4 py-3 font-semibold">{t(`columns.${column}`)}</th>
                  ))}</tr>
                </thead>
                <tbody className="divide-y divide-ink/10 dark:divide-white/10">
                  {donors.map((donor) => (
                    <tr key={donor.id} className={selectedId === donor.id ? 'bg-cream/50 dark:bg-white/5' : undefined}>
                      <td className="px-4 py-3">
                        <button type="button" aria-expanded={selectedId === donor.id} className="text-left font-semibold text-forest hover:underline dark:text-leaf" onClick={() => {
                          setHistoryPage(1)
                          setSelectedId(selectedId === donor.id ? '' : donor.id)
                        }}>{donorName(donor)}</button>
                        <div className="max-w-64 text-xs [overflow-wrap:anywhere]">{donor.email}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums">{formatCurrency(donor.totalDonated)}</td>
                      <td className="px-4 py-3 tabular-nums">{donor.giftCount}</td>
                      <td className="px-4 py-3">{t(`frequencies.${donor.frequency}`)}</td>
                      <td className="px-4 py-3">{tierLabel(donor.tier)}</td>
                      <td className="whitespace-nowrap px-4 py-3 tabular-nums">{formatDate(donor.lastGiftAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="p-8 text-center text-sm">{t('empty')}</p>}
          <AdminPagination page={page} totalPages={directory.data.totalPages} totalCount={directory.data.totalCount} onPageChange={(nextPage) => {
            setSelectedId('')
            setPage(nextPage)
          }} />
        </div>
      )}

      {selected && (
        <section aria-label={t('history')} className="overflow-hidden rounded-2xl border border-ink/10 bg-white dark:border-white/10 dark:bg-[#1A231E]">
          <div className="space-y-2 px-4 py-3">
            <h2 className="text-base font-semibold">{t('history')} · {donorName(selected)}</h2>
            <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <div><dt>{t('columns.total')}</dt><dd className="font-semibold">{formatCurrency(selected.totalDonated)}</dd></div>
              <div><dt>{t('columns.gifts')}</dt><dd className="font-semibold">{selected.giftCount}</dd></div>
              <div><dt>{t('columns.average')}</dt><dd className="font-semibold">{formatCurrency(selected.averageGift)}</dd></div>
              <div><dt>{t('columns.lastGiftAmount')}</dt><dd className="font-semibold">{formatCurrency(selected.lastGiftAmount)}</dd></div>
            </dl>
          </div>
          {history.isError ? (
            <ErrorState message={t('historyError')} onRetry={() => void history.refetch()} />
          ) : history.isPending ? <LoadingState /> : (
            <>
              <ul className="divide-y divide-ink/10 border-t border-ink/10 dark:divide-white/10 dark:border-white/10">
                {history.data.items.map((gift) => (
                  <li key={gift.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm">
                    <div className="min-w-0"><p className="break-words font-medium">{gift.causeName}</p><p>{gift.transactionCode}</p></div>
                    <p className="flex flex-wrap gap-x-3 gap-y-1 tabular-nums"><span>{formatDate(gift.createdAt)}</span><span>{t(`frequencies.${gift.frequency}`)}</span><strong>{formatCurrency(gift.amount)}</strong></p>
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
