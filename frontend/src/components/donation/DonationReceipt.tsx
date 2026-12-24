import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Leaf, Printer, X } from 'lucide-react'
import { hasReceipt } from '@/donations/donationReceipt'
import { useModalDismiss } from '@/hooks/useModalDismiss'
import type { DonationResponse } from '@/types/donation'
import { formatCurrency, formatDate } from '@/utils/format'
import '@/styles/donation-receipt.css'

interface ReceiptProps {
  donation: DonationResponse
  /** Checkout already has a confirmation screen. Only mount the print copy there. */
  onClose?: () => void
}

export function DonationReceipt({ donation, onClose }: ReceiptProps) {
  const { t } = useTranslation('profile')
  const available = hasReceipt(donation)
  useModalDismiss(available && !!onClose, () => onClose?.())
  if (!available) return null

  const rows = [
    [t('donations.txCode'), donation.transactionCode],
    [t('donations.cause'), donation.causeName],
    [t('donations.time'), formatDate(donation.completedAt ?? donation.createdAt)],
    [t('receipt.method'), donation.paymentMethod === 'MockCard' ? t('receipt.mock') : donation.paymentMethod],
  ]
  if (donation.frequency === 'MonthlyPledge') rows.push([t('receipt.frequency'), t('donations.pledge')])
  if (donation.processingFee) rows.push([t('donations.fee'), formatCurrency(donation.processingFee)])

  return createPortal(
    <div className={onClose
      ? 'donation-receipt fixed inset-0 z-50 flex overflow-y-auto bg-black/60 p-4'
      : 'donation-receipt hidden'}>
      <div
        role={onClose ? 'dialog' : undefined}
        aria-modal={onClose ? true : undefined}
        aria-labelledby="receipt-title"
        className="relative m-auto w-full max-w-xl rounded-2xl border border-[#bacfbd] bg-white p-6 text-[#18352a] shadow-xl sm:p-10"
      >
        <div className="flex items-center gap-2 font-bold">
          <Leaf className="size-5 text-[#2d7b56]" aria-hidden="true" /> Rooted Together
        </div>
        {onClose && (
          <button type="button" autoFocus aria-label={t('common:actions.close')} onClick={onClose}
            className="absolute right-4 top-4 rounded-full p-2 hover:bg-[#e3eee7] print:hidden">
            <X className="size-5" />
          </button>
        )}
        <h2 id="receipt-title" className="mt-8 font-serif text-2xl font-bold">{t('receipt.title')}</h2>
        <p className="mb-6 mt-2 font-serif text-4xl font-bold text-[#2d7b56]">
          {formatCurrency(donation.totalCharged ?? donation.amount)}
        </p>
        <dl className="divide-y divide-[#dbe5de] border-y border-[#dbe5de] text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="grid gap-1 py-3 sm:grid-cols-[2fr_3fr] sm:gap-4">
              <dt className="text-[#526559]">{label}</dt>
              <dd className="font-semibold [overflow-wrap:anywhere] sm:text-right">{value}</dd>
            </div>
          ))}
        </dl>
        {onClose && (
          <button type="button" onClick={() => window.print()}
            className="mt-6 flex items-center gap-2 rounded-full bg-[#2d7b56] px-5 py-3 text-sm font-bold text-white hover:bg-[#18352a] print:hidden">
            <Printer className="size-4" /> {t('receipt.print')}
          </button>
        )}
      </div>
    </div>,
    document.body
  )
}
