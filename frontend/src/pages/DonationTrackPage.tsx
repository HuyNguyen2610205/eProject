import React, { useEffect, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { donationStatusLabel } from '@/i18n/statusTranslation'
import axios from 'axios'
import { getRateLimitErrorMessage } from '@/utils/rateLimit'
import { Search, ShieldCheck, CheckCircle2, AlertCircle, Loader2, ArrowLeft } from 'lucide-react'
import { donationService } from '@/services/donationService'
import { PublicDonationTrackResponse } from '@/types/donation'
import { ROUTES } from '@/routes/route-paths'
import { useNoReferrerMeta } from '@/hooks/useNoReferrerMeta'
import { formatCurrency, formatDate } from '@/utils/format'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'

type Lookup =
  | { kind: 'idle' | 'pending' | 'missing' | 'invalid' | 'service' }
  | { kind: 'found'; data: PublicDonationTrackResponse }
  | { kind: 'limited'; vi: string; en: string }

async function lookupDonation(code: string, token: string, signal?: AbortSignal): Promise<Lookup> {
  try {
    const response = await donationService.trackDonation(code, token || undefined, signal)
    return response.success && response.data
      ? { kind: 'found', data: response.data }
      : { kind: 'invalid' }
  } catch (err: unknown) {
    const vi = getRateLimitErrorMessage(err, true)
    const en = getRateLimitErrorMessage(err, false)
    if (vi && en) return { kind: 'limited', vi, en }
    const status = axios.isAxiosError(err) ? err.response?.status : undefined
    return { kind: !status || status >= 500 ? 'service' : 'invalid' }
  }
}

export function DonationTrackPage() {
  const { i18n, t } = useTranslation('common')
  const isVi = i18n.language?.startsWith('vi')
  const [searchParams] = useSearchParams()

  const [initialParams] = useState(() => ({
    code: searchParams.get('code')?.trim() || '',
    token: searchParams.get('token')?.trim() || '',
  }))

  const [code, setCode] = useState(initialParams.code)
  const [token, setToken] = useState(initialParams.token)
  const [lookup, setLookup] = useState<Lookup>({ kind: initialParams.code ? 'pending' : 'idle' })
  const isLoading = lookup.kind === 'pending'
  const result = lookup.kind === 'found' ? lookup.data : null
  const errorMessage = {
    idle: null,
    pending: null,
    found: null,
    limited: lookup.kind === 'limited' ? lookup[isVi ? 'vi' : 'en'] : null,
    missing: isVi ? 'Vui lòng nhập mã giao dịch.' : 'Please enter a transaction code.',
    invalid: isVi ? 'Không tìm thấy giao dịch hoặc liên kết tra cứu không hợp lệ.' : 'Transaction not found or tracking token is invalid.',
    service: isVi ? 'Dịch vụ tra cứu tạm thời không khả dụng. Vui lòng thử lại.' : 'Tracking is temporarily unavailable. Please try again.',
  }[lookup.kind]

  useNoReferrerMeta()

  // Only the link supplied at mount starts an automatic lookup. Language changes
  // translate the current result instead of submitting the old token again.
  useEffect(() => {
    if (window.location.search) {
      window.history.replaceState(window.history.state, document.title, window.location.pathname)
    }
    if (!initialParams.code) return
    const controller = new AbortController()
    void lookupDonation(initialParams.code, initialParams.token, controller.signal).then(response => {
      if (!controller.signal.aborted) setLookup(response)
    })
    return () => controller.abort()
  }, [initialParams])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (isLoading) return
    if (!code.trim()) {
      setLookup({ kind: 'missing' })
      return
    }
    setLookup({ kind: 'pending' })
    void lookupDonation(code.trim(), token.trim()).then(setLookup)
  }

  return (
    <div className="min-h-screen bg-[#F5FBF3] dark:bg-[#111612] text-[#171D18] dark:text-[#ECF2EA] py-16 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to={ROUTES.TRANSPARENCY}
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2D7B56] dark:text-[#4A9B6F] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isVi ? 'Quay lại Trang Minh Bạch' : 'Back to Transparency'}</span>
          </Link>
        </div>

        <div className="rounded-3xl bg-white dark:bg-[#1A221C] border border-[#E3EEE7] dark:border-[#2C3830] p-6 sm:p-8 shadow-sm space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#2D7B56]/10 text-[#2D7B56] dark:text-[#4A9B6F] text-xs font-bold uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4" />
              <span>{isVi ? 'Tra cứu giao dịch bảo mật' : 'Secure Donation Tracking'}</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold">
              {isVi ? 'Kiểm tra trạng thái quyên góp' : 'Track Your Donation'}
            </h1>
            <p className="text-xs text-[#171D18]/70 dark:text-[#A1B0A4]">
              {isVi
                ? 'Nhập mã giao dịch kèm mã tra cứu (Tracking Token) từ email xác nhận. Thông tin cá nhân của người quyên góp luôn được ẩn để bảo vệ quyền riêng tư.'
                : 'Enter your transaction code and tracking token from your confirmation email. Donor personal information is omitted for privacy.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="track-code" className="block text-xs font-bold uppercase tracking-wider mb-1.5">
                {isVi ? 'Mã giao dịch' : 'Transaction Code'} *
              </label>
              <input
                id="track-code"
                type="text"
                value={code}
                disabled={isLoading}
                onChange={(e) => {
                  setCode(e.target.value)
                  setLookup({ kind: 'idle' })
                }}
                placeholder="GD-20261130-123456"
                className="w-full rounded-xl border border-[#E3EEE7] dark:border-[#2C3830] bg-[#F7FAF8] dark:bg-[#141A16] px-4 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#2D7B56]/40"
                required
              />
            </div>

            <div>
              <label htmlFor="track-token" className="block text-xs font-bold uppercase tracking-wider mb-1.5">
                {isVi ? 'Mã tra cứu (Tracking Token)' : 'Tracking Token'}
              </label>
              <input
                id="track-token"
                type="text"
                value={token}
                disabled={isLoading}
                onChange={(e) => {
                  setToken(e.target.value)
                  setLookup({ kind: 'idle' })
                }}
                placeholder={isVi ? 'Dán mã tra cứu trong email' : 'Paste tracking token from email'}
                className="w-full rounded-xl border border-[#E3EEE7] dark:border-[#2C3830] bg-[#F7FAF8] dark:bg-[#141A16] px-4 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#2D7B56]/40"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#2D7B56] hover:bg-[#236345] text-white px-6 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-60"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isVi ? 'Đang tra cứu...' : 'Checking...'}</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  <span>{isVi ? 'Tra cứu giao dịch' : 'Track Donation'}</span>
                </>
              )}
            </button>
          </form>

          {errorMessage && (
            <Alert variant="destructive" className="rounded-xl">
              <AlertCircle className="w-4 h-4" />
              <AlertTitle>{isVi ? 'Tra cứu không thành công' : 'Lookup Failed'}</AlertTitle>
              <AlertDescription className="text-xs font-medium">{errorMessage}</AlertDescription>
            </Alert>
          )}

          {result && (
            <div
              data-testid="public-track-result"
              className="rounded-2xl border border-[#2D7B56]/30 bg-[#2D7B56]/5 dark:bg-[#2D7B56]/10 p-5 space-y-3"
            >
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-bold text-sm">
                <CheckCircle2 className="w-5 h-5" />
                <span>{isVi ? 'Thông tin giao dịch công khai' : 'Verified Public Donation Record'}</span>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2">
                <div>
                  <dt className="text-[#171D18]/60 dark:text-[#A1B0A4]">
                    {isVi ? 'Mã giao dịch' : 'Transaction Code'}
                  </dt>
                  <dd className="font-mono font-bold text-sm mt-0.5">{result.transactionCode}</dd>
                </div>
                <div>
                  <dt className="text-[#171D18]/60 dark:text-[#A1B0A4]">
                    {isVi ? 'Trạng thái' : 'Status'}
                  </dt>
                  <dd className="font-bold text-sm mt-0.5">{donationStatusLabel(result.status, t)}</dd>
                </div>
                <div>
                  <dt className="text-[#171D18]/60 dark:text-[#A1B0A4]">
                    {isVi ? 'Người quyên góp' : 'Donor'}
                  </dt>
                  <dd className="font-semibold text-sm mt-0.5">
                    {result.donorDisplayName || (result.isAnonymous ? 'Anonymous Supporter' : '-')}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#171D18]/60 dark:text-[#A1B0A4]">
                    {isVi ? 'Chiến dịch' : 'Cause'}
                  </dt>
                  <dd className="font-semibold text-sm mt-0.5">{result.causeName}</dd>
                </div>
                <div>
                  <dt className="text-[#171D18]/60 dark:text-[#A1B0A4]">
                    {isVi ? 'Số tiền quyên góp' : 'Donation Amount'}
                  </dt>
                  <dd className="font-bold text-sm mt-0.5">{formatCurrency(result.amount)}</dd>
                </div>
                {(result.processingFee ?? 0) > 0 && (
                  <div>
                    <dt className="text-[#171D18]/60 dark:text-[#A1B0A4]">
                      {isVi ? 'Phí xử lý giả lập (3%)' : 'Mock Processing Fee (3%)'}
                    </dt>
                    <dd className="font-semibold text-sm mt-0.5">
                      {formatCurrency(result.processingFee ?? 0)} (Total: {formatCurrency(result.totalCharged ?? result.amount)})
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-[#171D18]/60 dark:text-[#A1B0A4]">
                    {isVi ? 'Hình thức' : 'Frequency'}
                  </dt>
                  <dd className="font-semibold text-sm mt-0.5">
                    {result.frequency === 'MonthlyPledge' ? 'Monthly Pledge' : (isVi ? 'Một lần (One-time)' : 'One-time')}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#171D18]/60 dark:text-[#A1B0A4]">
                    {isVi ? 'Thời gian tạo' : 'Created At'}
                  </dt>
                  <dd className="font-semibold mt-0.5">{formatDate(result.createdAt, i18n.language)}</dd>
                </div>
                {result.completedAt && (
                  <div>
                    <dt className="text-[#171D18]/60 dark:text-[#A1B0A4]">
                      {isVi ? 'Hoàn tất lúc' : 'Completed At'}
                    </dt>
                    <dd className="font-semibold mt-0.5">{formatDate(result.completedAt, i18n.language)}</dd>
                  </div>
                )}
                {result.failedAt && (
                  <div>
                    <dt className="text-[#171D18]/60 dark:text-[#A1B0A4]">
                      {isVi ? 'Thất bại lúc' : 'Failed At'}
                    </dt>
                    <dd className="font-semibold text-red-600 mt-0.5">{formatDate(result.failedAt, i18n.language)}</dd>
                  </div>
                )}
              </dl>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
