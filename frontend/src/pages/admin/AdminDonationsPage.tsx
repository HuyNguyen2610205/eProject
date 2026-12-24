import { useModalDismiss } from '@/hooks/useModalDismiss'
import { useSearchParams } from 'react-router-dom'
import { useAdminLedgerQuery, useAdminReceiptQuery, useAdminStatsQuery } from '@/pages/admin/useDonationReports'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight, Copy, Check, Eye, X, FileSpreadsheet, HandCoins, Heart, Clock3, BadgeCheck } from 'lucide-react'
import type { DonationSummary } from '@/services/donationService'
import { DonorDirectory } from '@/components/admin/DonorDirectory'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/common/ErrorState'
import { LoadingState } from '@/components/common/LoadingState'
import { DonationResponse } from '@/types/donation'
import { downloadAdminCsv } from '@/components/admin/adminCsv'
import { formatCurrency, formatDate } from '@/utils/format'
import { donationStatusLabel } from '@/i18n/statusTranslation'
import { hasReceipt } from '@/donations/donationReceipt'
import { isAxiosError } from 'axios'
import { toast } from 'sonner'

const DONATION_STATUS_STYLES: Record<string, string> = {
  Successful: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
  Pending: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  Failed: 'border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300',
}

const PAGE_SIZE = 15

export function AdminDonationsPage() {
  const { t } = useTranslation('admin')
  const [params, setParams] = useSearchParams()
  const receiptId = params.get('receipt')
  const [tab, setActiveTab] = useState<'directory' | 'ledger'>('directory')
  const activeTab = receiptId ? 'ledger' : tab
  const statsQuery = useAdminStatsQuery()

  return (
    <div className="mx-auto max-w-[1560px] space-y-7 p-4 text-ink sm:p-6 lg:p-8 dark:text-cream">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.22em] text-earth"><span className="h-px w-5 bg-earth" />{t('donations.overview.eyebrow')}</p>
          <h2 className="serif text-3xl font-semibold tracking-tight sm:text-4xl">{t('donations.overview.title')}</h2>
          <p className="mt-2 max-w-2xl text-sm text-ink/55 dark:text-cream/55">{t('donations.overview.subtitle')}</p>
        </div>
        <div className="hidden items-center gap-2 pb-1 text-xs text-ink/45 md:flex dark:text-cream/45"><span className="h-2 w-2 rounded-full bg-leaf" />{t('donations.overview.live')}</div>
      </section>

      <DonationMetrics summary={statsQuery.data} isLoading={statsQuery.isLoading} isError={statsQuery.isError} onRetry={() => void statsQuery.refetch()} />

      <section className="overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-sm dark:border-white/10 dark:bg-[#1A231E]">
        <div className="flex flex-wrap items-end justify-between gap-4 px-5 pt-5 sm:px-7 sm:pt-6">
          <div><h3 className="serif text-xl font-semibold">{t('donations.overview.directoryTitle')}</h3><p className="mt-1 text-xs text-ink/45 dark:text-cream/45">{t('donations.overview.directorySubtitle')}</p></div>
        </div>
        <div className="mt-5 flex gap-6 overflow-x-auto border-b border-ink/10 px-5 dark:border-white/10 sm:px-7">
        {(['directory', 'ledger'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            aria-pressed={activeTab === tab}
            onClick={() => { setActiveTab(tab); if (receiptId) setParams({}) }}
            className={`shrink-0 border-b-2 px-1 pb-3 text-xs font-semibold transition ${activeTab === tab
              ? 'border-forest text-forest dark:border-leaf dark:text-leaf'
              : 'border-transparent text-ink/55 hover:text-ink dark:text-cream/55 dark:hover:text-cream'}`}
          >
            {t(`donations.${tab}.label`)}
          </button>
        ))}
        </div>
        <div className="p-4 sm:p-6"><div hidden={activeTab !== 'directory'}><DonorDirectory /></div>
          <div hidden={activeTab !== 'ledger'}><DonationLedger statsLoading={statsQuery.isLoading} statsError={statsQuery.isError} onRetryStats={() => void statsQuery.refetch()} /></div>
        </div>
      </section>
    </div>
  )
}

function DonationMetrics({ summary, isLoading, isError, onRetry }: {
  summary?: DonationSummary
  isLoading: boolean
  isError: boolean
  onRetry: () => void
}) {
  const { t } = useTranslation('admin')
  if (isError) return <ErrorState message={t('donations.overview.statsError')} onRetry={onRetry} className="rounded-2xl border border-ink/10 bg-white dark:border-white/10 dark:bg-[#1A231E]" />

  const cards = [
    { label: t('donations.overview.totalRaised'), value: summary ? formatCurrency(summary.totalAmountRaised) : null, note: t('donations.overview.totalRaisedHint'), Icon: HandCoins, tone: 'bg-sage text-forest' },
    { label: t('donations.overview.totalGifts'), value: summary ? summary.totalDonationsCount.toLocaleString() : null, note: t('donations.overview.totalGiftsHint'), Icon: Heart, tone: 'bg-earth/15 text-earth' },
    { label: t('donations.overview.successful'), value: summary ? summary.successfulDonationsCount.toLocaleString() : null, note: t('donations.overview.successfulHint'), Icon: BadgeCheck, tone: 'bg-sage text-forest' },
    { label: t('donations.overview.pending'), value: summary ? summary.pendingDonationsCount.toLocaleString() : null, note: t('donations.overview.pendingHint'), Icon: Clock3, tone: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300' },
  ]

  return <section aria-label={t('donations.overview.metricsLabel')} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(({ label, value, note, Icon, tone }) => (
    <article key={label} className="rounded-2xl border border-ink/10 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#1A231E]">
      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-[.14em] text-ink/45 dark:text-cream/45">{label}</p>{isLoading ? <div role="status" className="mt-3 h-8 w-24 animate-pulse rounded-md bg-cream dark:bg-white/10" /> : <p className="serif mt-3 text-2xl font-semibold tracking-tight tabular-nums sm:text-[30px]">{value}</p>}</div><span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tone}`}><Icon aria-hidden="true" className="size-5" /></span></div>
      <p className="mt-3 text-[11px] text-ink/45 dark:text-cream/45">{note}</p>
    </article>
  ))}</section>
}

function DonationLedger({ statsLoading, statsError, onRetryStats }: {
  statsLoading: boolean
  statsError: boolean
  onRetryStats: () => void
}) {
  const { t } = useTranslation(['admin', 'common', 'pages'])
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('')
  const [copiedCode, setCopiedCode] = useState('')
  const [params, setParams] = useSearchParams()
  const receiptId = params.get('receipt')
  const receipt = useAdminReceiptQuery(receiptId)
  const [manualDonation, setSelectedDonation] = useState<DonationResponse | null>(null)
  const candidate = receiptId ? receipt.data : manualDonation
  const selectedDonation = candidate && hasReceipt(candidate) ? candidate : null
  const receiptUnavailable = (candidate && !selectedDonation) ||
    (isAxiosError(receipt.error) && receipt.error.response?.status === 404)
  const closeReceipt = () => { setSelectedDonation(null); if (receiptId) setParams({}) }
  useModalDismiss(Boolean(selectedDonation), closeReceipt)
  const donationsQuery = useAdminLedgerQuery({ status: statusFilter || undefined, page, pageSize: PAGE_SIZE })
  const donations = donationsQuery.data?.items ?? []
  const loadError = statsError || donationsQuery.isError ? t('donations.ledger.loadError') : null
  const isLoading = statsLoading || donationsQuery.isLoading

  function handleCopyCode(code: string) {
    void navigator.clipboard.writeText(code).then(() => setCopiedCode(code), () => toast.error(t('donations.ledger.copyError')))
  }

  function handleExportCsv() {
    const headers = [t('donations.ledger.code'), ...(['donor', 'campaign', 'amount', 'status', 'date'] as const).map((key) => t(`donations.table.${key}`))]
    downloadAdminCsv(`transactions-page-${page}.csv`, [
      headers,
      ...donations.map((donation) => [
        donation.transactionCode, donation.donorName, donation.causeName, donation.amount,
        donationStatusLabel(donation.status, t), donation.createdAt,
      ]),
    ])
  }

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-ink/10 bg-cream/40 p-4 dark:border-white/10 dark:bg-white/5">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label={t('donations.table.status')}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setPage(1)
            }}
            className="rounded-xl border border-ink/10 bg-white px-3 py-2.5 text-xs text-ink focus:border-forest focus:outline-none dark:border-white/10 dark:bg-[#1A231E] dark:text-cream"
          >
            <option value="">{t('common:donationStatus.all')}</option>
            <option value="Successful">{t('common:donationStatus.Completed')}</option>
            <option value="Pending">{t('common:donationStatus.Pending')}</option>
            <option value="Failed">{t('common:donationStatus.Failed')}</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setStatusFilter('')
              setPage(1)
            }}
            className="rounded-xl border border-ink/10 px-3 py-2.5 text-xs font-semibold text-ink/60 transition hover:bg-white dark:border-white/10 dark:text-cream/60 dark:hover:bg-white/5"
          >
            {t('common:actions.reset')}
          </button>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={!donations.length}
          className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-ink"
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>{t('donations.ledger.exportPage')}</span>
        </button>
      </div>

      {/* Transactions Table */}
      {loadError ? (
        <ErrorState message={loadError} onRetry={() => { onRetryStats(); void donationsQuery.refetch() }} />
      ) : isLoading ? (
        <LoadingState />
      ) : (
        <div className="bg-white dark:bg-[#1A231E] rounded-2xl border border-ink/10 dark:border-white/10 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-ink/10 bg-cream/40 dark:bg-white/5 text-[10px] uppercase font-bold text-ink/50 dark:text-cream/50 tracking-wider">
                  <th className="py-3.5 px-4">{t('donations.ledger.code')}</th>
                  <th className="py-3.5 px-4">{t('donations.table.donor')}</th>
                  <th className="py-3.5 px-4">{t('donations.table.campaign')}</th>
                  <th className="py-3.5 px-4">{t('donations.table.amount')}</th>
                  <th className="py-3.5 px-4">{t('donations.table.status')}</th>
                  <th className="py-3.5 px-4">{t('donations.table.date')}</th>
                  <th className="py-3.5 px-4 text-right">{t('common:actions.view')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/5 dark:divide-white/5">
                {donations.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-ink/40 dark:text-cream/40">
                      {t('donations.empty')}
                    </td>
                  </tr>
                ) : (
                  donations.map((d) => (
                    <tr key={d.id} className="hover:bg-cream/30 dark:hover:bg-white/5 transition">
                      <td className="py-3.5 px-4 font-mono font-bold text-forest">
                        <button
                          type="button"
                          onClick={() => handleCopyCode(d.transactionCode)}
                          className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                          title={t('donations.ledger.copy')}
                        >
                          <span>{d.transactionCode}</span>
                          {copiedCode === d.transactionCode ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3 text-ink/30 dark:text-cream/30" />
                          )}
                        </button>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-ink dark:text-cream">{d.donorName || t('common:anonymous', { defaultValue: 'Anonymous' })}</p>
                        <p className="text-[10px] text-ink/40 dark:text-cream/40">{d.donorEmail}</p>
                      </td>
                      <td className="py-3.5 px-4 text-ink/80 dark:text-cream/80">{d.causeName}</td>
                      <td className="py-3.5 px-4 font-bold text-forest">{formatCurrency(d.amount)}</td>
                      <td className="py-3.5 px-4">
                        <Badge className={DONATION_STATUS_STYLES[hasReceipt(d) ? 'Successful' : d.status]}>
                          {donationStatusLabel(d.status, t)}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 text-ink/50 dark:text-cream/50 text-[11px]">{formatDate(d.createdAt)}</td>
                      <td className="py-3.5 px-4 text-right">
                        {hasReceipt(d) ? (
                          <button
                            type="button"
                            aria-label={t('donations.ledger.receipt')}
                            onClick={() => setSelectedDonation(d)}
                            className="p-1.5 rounded-lg border border-ink/10 hover:border-forest text-forest transition cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        ) : <span aria-label={t('common:donationStatus.noReceipt')}>—</span>}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="p-4 border-t border-ink/10 dark:border-white/10 flex items-center justify-between text-xs text-ink/60 dark:text-cream/60">
            <span>{t('common:pagination.page', { defaultValue: 'Page' })} {page} ({donations.length} {t('common:pagination.results', { defaultValue: 'results' })})</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={t('pagination.previous')}
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-ink/10 dark:border-white/10 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label={t('pagination.next')}
                disabled={!donationsQuery.data?.hasNextPage}
                onClick={() => setPage((p) => p + 1)}
                className="p-1.5 rounded-lg border border-ink/10 dark:border-white/10 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {receiptId && receipt.isLoading && <LoadingState />}
      {receiptId && receiptUnavailable && <p role="alert">{t('common:donationStatus.noReceipt')}</p>}
      {receiptId && !receiptUnavailable && receipt.isError && <ErrorState message={t('donations.ledger.loadError')} onRetry={() => void receipt.refetch()} />}
      {/* Modal Receipt Detail */}
      {selectedDonation && (
        <div role="dialog" aria-modal="true" aria-label={t("donations.ledger.receipt")} className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#1A231E] p-6 shadow-xl border border-ink/10 space-y-4">
            <div className="flex items-center justify-between border-b border-ink/10 pb-3">
              <h3 className="serif text-lg font-bold text-ink dark:text-cream">{t('donations.ledger.receipt')}</h3>
              <button
                type="button"
                aria-label={t('common:actions.close')}
                onClick={closeReceipt}
                className="p-1 rounded-md text-ink/40 hover:text-ink cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-1 border-b border-ink/5">
                <span className="text-ink/50">{t('donations.ledger.code')}:</span>
                <span className="font-mono font-bold text-forest">{selectedDonation.transactionCode}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-ink/5">
                <span className="text-ink/50">{t('donations.table.amount')}:</span>
                <span className="font-bold text-base text-forest">{formatCurrency(selectedDonation.amount)}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-ink/5">
                <span className="text-ink/50">{t('donations.table.campaign')}:</span>
                <span className="font-medium text-ink dark:text-cream">{selectedDonation.causeName}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-ink/5">
                <span className="text-ink/50">{t('donations.table.donor')}:</span>
                <span className="font-medium text-ink dark:text-cream">{selectedDonation.donorName}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-ink/5">
                <span className="text-ink/50">Email:</span>
                <span className="text-ink/80">{selectedDonation.donorEmail || '—'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-ink/5">
                <span className="text-ink/50">{t('donations.table.date')}:</span>
                <span className="text-ink/80">{formatDate(selectedDonation.createdAt)}</span>
              </div>
              <div className="flex justify-between py-1">
                <span>{t('donations.table.status')}:</span>
                <span>{donationStatusLabel(selectedDonation.status, t)}</span>
              </div>
            </div>
            <div className="pt-2 flex justify-end">
              <Button type="button" variant="outline" size="sm" onClick={closeReceipt}>
                {t('common:actions.close')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default AdminDonationsPage
