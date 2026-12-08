import React, { useEffect, useState, useCallback } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { Search, ShieldCheck, CheckCircle2, AlertCircle, Loader2, ArrowLeft } from 'lucide-react'
import { donationService } from '@/services/donationService'
import { PublicDonationTrackResponse } from '@/types/donation'
import { ROUTES } from '@/routes/route-paths'
import { useNoReferrerMeta } from '@/hooks/useNoReferrerMeta'
import { formatCurrency, formatDate } from '@/utils/format'
import { getRateLimitErrorMessage } from '@/utils/rateLimit'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'

export function DonationTrackPage() {
  const { i18n } = useTranslation('common')
  const isVi = i18n.language?.startsWith('vi')
  const [searchParams] = useSearchParams()

  const [initialParams] = useState(() => ({
    code: searchParams.get('code')?.trim() || '',
    token: searchParams.get('token')?.trim() || '',
  }))

  const [code, setCode] = useState(initialParams.code)
  const [token, setToken] = useState(initialParams.token)
  const [isLoading, setIsLoading] = useState(Boolean(initialParams.code))
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [result, setResult] = useState<PublicDonationTrackResponse | null>(null)

  useNoReferrerMeta()

  const applyLookupResponse = useCallback(
    (response: Awaited<ReturnType<typeof donationService.trackDonation>>) => {
      if (response.success && response.data) {
        setResult(response.data)
      } else {
        setResult(null)
        setErrorMessage(
          response.message ||
            (isVi
              ? 'Không tìm thấy giao dịch hoặc liên kết tra cứu không hợp lệ.'
              : 'Transaction not found or tracking token is invalid.')
        )
      }
    },
    [isVi]
  )

  const applyLookupError = useCallback(
    (err: unknown) => {
      setResult(null)
      const rateLimitMessage = getRateLimitErrorMessage(err, isVi)
      if (rateLimitMessage) {
        setErrorMessage(rateLimitMessage)
        return
      }
      if (axios.isAxiosError(err)) {
        const data = err.response?.data as { message?: string } | undefined
        setErrorMessage(
          data?.message ||
            (isVi
              ? 'Không thể tra cứu giao dịch hoặc mã bảo mật không đúng.'
              : 'Unable to verify tracking token or transaction code.')
        )
      } else {
        setErrorMessage(isVi ? 'Đã xảy ra lỗi khi tra cứu.' : 'An error occurred while tracking.')
      }
    },
    [isVi]
  )

  const executeLookup = useCallback(
    async (lookupCode: string, lookupToken: string) => {
      const cleanCode = lookupCode.trim()
      const cleanToken = lookupToken.trim()

      if (!cleanCode) {
        setErrorMessage(isVi ? 'Vui lòng nhập mã giao dịch.' : 'Please enter a transaction code.')
        setResult(null)
        return
      }

      setIsLoading(true)
      setErrorMessage(null)

      try {
        const response = await donationService.trackDonation(cleanCode, cleanToken || undefined)
        applyLookupResponse(response)
      } catch (err) {
        applyLookupError(err)
      } finally {
        setIsLoading(false)
      }
    },
    [isVi, applyLookupResponse, applyLookupError]
  )

  useEffect(() => {
    if (window.location.search) {
      window.history.replaceState({}, document.title, window.location.pathname)
    }

    if (!initialParams.code) {
      return
    }

    let isMounted = true
    donationService
      .trackDonation(initialParams.code, initialParams.token || undefined)
      .then((res) => {
        if (isMounted) applyLookupResponse(res)
      })
      .catch((err: unknown) => {
        if (isMounted) applyLookupError(err)
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [initialParams.code, initialParams.token, applyLookupResponse, applyLookupError])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    void executeLookup(code, token)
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
                onChange={(e) => setCode(e.target.value)}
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
                onChange={(e) => setToken(e.target.value)}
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
                  <dd className="font-bold text-sm text-[#2D7B56] dark:text-[#4A9B6F] mt-0.5">{result.status}</dd>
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
