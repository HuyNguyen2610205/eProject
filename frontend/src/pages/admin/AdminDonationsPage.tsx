import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight, Copy, Check, Eye, X, FileSpreadsheet } from 'lucide-react'
import { useAdminStatsQuery, useAdminDonationsQuery } from '@/hooks/queries'
import { DonorDirectory } from '@/components/admin/DonorDirectory'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/common/ErrorState'
import { LoadingState } from '@/components/common/LoadingState'
import { DonationResponse } from '@/types/donation'
import { downloadAdminCsv } from '@/utils/adminCsv'
import { formatCurrency, formatDate } from '@/utils/format'
import { getLocalizedStatus } from '@/utils/statusTranslation'
import { toast } from 'sonner'

const DONATION_STATUS_STYLES: Record<string, string> = {
  Successful: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
  Pending: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  Failed: 'border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300',
}

const PAGE_SIZE = 15

export function AdminDonationsPage() {
  const { t } = useTranslation('admin')
  const [activeTab, setActiveTab] = useState<'directory' | 'ledger'>('directory')

  return (
    <div className="space-y-6 p-2 text-ink sm:p-4 lg:p-6 dark:text-cream">
      <div className="flex gap-6 border-b border-ink/10 dark:border-white/10">
        {(['directory', 'ledger'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            aria-pressed={activeTab === tab}
            onClick={() => setActiveTab(tab)}
            className={`border-b-2 px-1 pb-3 text-sm font-semibold ${activeTab === tab
              ? 'border-forest text-forest dark:border-leaf dark:text-leaf'
              : 'border-transparent text-ink/75 dark:text-cream/75'}`}
          >
            {t(`donations.${tab}.label`)}
          </button>
        ))}
      </div>
      <div hidden={activeTab !== 'directory'}><DonorDirectory /></div>
      <div hidden={activeTab !== 'ledger'}><DonationLedger /></div>
    </div>
  )
}

function DonationLedger() {
  const { t } = useTranslation(['admin', 'common', 'pages'])
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('')
  const [copiedCode, setCopiedCode] = useState('')
  const [selectedDonation, setSelectedDonation] = useState<DonationResponse | null>(null)
  const statsQuery = useAdminStatsQuery()
  const donationsQuery = useAdminDonationsQuery({ status: statusFilter || undefined, page, pageSize: PAGE_SIZE })
  const summary = statsQuery.data
  const donations = donationsQuery.data ?? []
  const loadError = statsQuery.isError || donationsQuery.isError ? t('donations.ledger.loadError') : null
  const isLoading = statsQuery.isLoading || donationsQuery.isLoading

  function handleCopyCode(code: string) {
    void navigator.clipboard.writeText(code).then(() => setCopiedCode(code), () => toast.error(t('donations.ledger.copyError')))
  }

  function handleExportCsv() {
    const headers = [t('donations.ledger.code'), ...(['donor', 'campaign', 'amount', 'status', 'date'] as const).map((key) => t(`donations.table.${key}`))]
    downloadAdminCsv(`transactions-page-${page}.csv`, [
      headers,
      ...donations.map((donation) => [
        donation.transactionCode, donation.donorName, donation.causeName, donation.amount,
        getLocalizedStatus(donation.status, t), donation.createdAt,
      ]),
    ])
  }

  return (
    <div className="space-y-4">
      {/* Stats Bar */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-[#1A231E] p-4 rounded-2xl border border-ink/10 dark:border-white/10">
            <p className="text-[10px] uppercase font-bold text-ink/40 dark:text-cream/40 tracking-wider">{t('donations.metrics.totalRaised')}</p>
            <p className="serif text-2xl font-bold text-forest mt-1">{formatCurrency(summary.totalAmountRaised)}</p>
          </div>
          <div className="bg-white dark:bg-[#1A231E] p-4 rounded-2xl border border-ink/10 dark:border-white/10">
            <p className="text-[10px] uppercase font-bold text-ink/40 dark:text-cream/40 tracking-wider">{t('dashboard.totalDonations')}</p>
            <p className="serif text-2xl font-bold text-ink dark:text-cream mt-1">{summary.totalDonationsCount}</p>
          </div>
          <div className="bg-white dark:bg-[#1A231E] p-4 rounded-2xl border border-ink/10 dark:border-white/10">
            <p className="text-[10px] uppercase font-bold text-ink/40 dark:text-cream/40 tracking-wider">{t('status.completed')}</p>
            <p className="serif text-2xl font-bold text-forest mt-1">{summary.successfulDonationsCount}</p>
          </div>
          <div className="bg-white dark:bg-[#1A231E] p-4 rounded-2xl border border-ink/10 dark:border-white/10">
            <p className="text-[10px] uppercase font-bold text-ink/40 dark:text-cream/40 tracking-wider">{t('status.pending')}</p>
            <p className="serif text-2xl font-bold text-amber-600 mt-1">
              {summary.pendingDonationsCount}
            </p>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white dark:bg-[#1A231E] p-4 rounded-2xl border border-ink/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label={t('donations.table.status')}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setPage(1)
            }}
            className="bg-cream/50 dark:bg-black/20 border border-ink/10 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-ink dark:text-cream focus:outline-none focus:border-forest cursor-pointer"
          >
            <option value="">{t('status.all', { defaultValue: 'All Status' })}</option>
            <option value="Successful">{t('status.completed')}</option>
            <option value="Pending">{t('status.pending')}</option>
            <option value="Failed">{t('status.rejected')}</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setStatusFilter('')
              setPage(1)
            }}
            className="px-3 py-2 rounded-xl border border-ink/10 hover:bg-cream dark:hover:bg-white/5 text-xs font-semibold text-ink/60 dark:text-cream/60 transition cursor-pointer"
          >
            {t('common:actions.reset')}
          </button>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={!donations.length}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest text-white text-xs font-semibold shadow-xs hover:bg-ink transition cursor-pointer"
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>{t('donations.ledger.exportPage')}</span>
        </button>
      </div>

      {/* Transactions Table */}
      {loadError ? (
        <ErrorState message={loadError} onRetry={() => { void statsQuery.refetch(); void donationsQuery.refetch() }} />
      ) : isLoading ? (
        <LoadingState />
      ) : (
        <div className="bg-white dark:bg-[#1A231E] rounded-2xl border border-ink/10 dark:border-white/10 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-ink/10 bg-cream/40 dark:bg-white/5 text-[10px] uppercase font-bold text-ink/50 dark:text-cream/50 tracking-wider">
                  <th className="py-3.5 px-4">{t('transparency.table.tranche', { ns: 'pages', defaultValue: 'Transaction Code' })}</th>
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
                        <Badge className={DONATION_STATUS_STYLES[d.status]}>
                          {getLocalizedStatus(d.status, t)}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 text-ink/50 dark:text-cream/50 text-[11px]">{formatDate(d.createdAt)}</td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                        aria-label={t('donations.ledger.receipt')}
                        onClick={() => setSelectedDonation(d)}
                          className="p-1.5 rounded-lg border border-ink/10 hover:border-forest text-forest transition cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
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
                disabled={donations.length < PAGE_SIZE}
                onClick={() => setPage((p) => p + 1)}
                className="p-1.5 rounded-lg border border-ink/10 dark:border-white/10 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Receipt Detail */}
      {selectedDonation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#1A231E] p-6 shadow-xl border border-ink/10 space-y-4">
            <div className="flex items-center justify-between border-b border-ink/10 pb-3">
              <h3 className="serif text-lg font-bold text-ink dark:text-cream">{t('donations.ledger.receipt')}</h3>
              <button
                type="button"
                aria-label={t('common:actions.close')}
                onClick={() => setSelectedDonation(null)}
                className="p-1 rounded-md text-ink/40 hover:text-ink cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-1 border-b border-ink/5">
                <span className="text-ink/50">{t('transparency.table.tranche', { ns: 'pages', defaultValue: 'Transaction Code' })}:</span>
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
            </div>
            <div className="pt-2 flex justify-end">
              <Button type="button" variant="outline" size="sm" onClick={() => setSelectedDonation(null)}>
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
