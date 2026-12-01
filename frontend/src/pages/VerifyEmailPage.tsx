import React, { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { CheckCircle2, Loader2, MailWarning, Send } from 'lucide-react'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ROUTES } from '@/routes/route-paths'
import { authService } from '@/services/authService'
import { useNoReferrerMeta } from '@/hooks/useNoReferrerMeta'
import { getRateLimitErrorMessage } from '@/utils/rateLimit'
import { toast } from 'sonner'

type VerifyStatus = 'verifying' | 'success' | 'error'

export function VerifyEmailPage() {
  const { t, i18n } = useTranslation('auth')
  const isVi = i18n?.language?.startsWith('vi') ?? true
  const [searchParams] = useSearchParams()

  const [initialParams] = useState(() => ({
    userId: searchParams.get('userId')?.trim() || '',
    token: searchParams.get('token')?.trim() || '',
  }))

  const hasParams = Boolean(initialParams.userId && initialParams.token)

  const [status, setStatus] = useState<VerifyStatus>(hasParams ? 'verifying' : 'error')
  const [message, setMessage] = useState<string>(hasParams ? '' : t('verifyEmail.missingParams'))
  const [resendEmail, setResendEmail] = useState('')
  const [isResending, setIsResending] = useState(false)
  const [resendMessage, setResendMessage] = useState<string | null>(null)
  const [resendError, setResendError] = useState<string | null>(null)

  const verifiedPromiseRef = useRef<{
    key: string
    promise: ReturnType<typeof authService.verifyEmail>
  } | null>(null)

  useNoReferrerMeta()

  useEffect(() => {
    // Xóa token khỏi thanh địa chỉ ngay sau khi đọc để tránh lộ qua history/screenshot
    if (window.location.search) {
      window.history.replaceState({}, document.title, window.location.pathname)
    }

    if (!initialParams.userId || !initialParams.token) {
      return
    }

    const dedupeKey = `${initialParams.userId}:${initialParams.token}`
    if (!verifiedPromiseRef.current || verifiedPromiseRef.current.key !== dedupeKey) {
      verifiedPromiseRef.current = {
        key: dedupeKey,
        promise: authService.verifyEmail({
          userId: initialParams.userId,
          token: initialParams.token,
        }),
      }
    }

    let isMounted = true

    verifiedPromiseRef.current.promise
      .then((res) => {
        if (!isMounted) return
        if (res.success) {
          setStatus('success')
          setMessage(res.message || t('verifyEmail.successDesc'))
        } else {
          setStatus('error')
          setMessage(res.message || t('verifyEmail.errorDesc'))
        }
      })
      .catch((err: unknown) => {
        if (!isMounted) return
        setStatus('error')
        if (axios.isAxiosError(err) && err.response?.data?.message) {
          setMessage(String(err.response.data.message))
        } else {
          setMessage(t('verifyEmail.errorDesc'))
        }
      })

    return () => {
      isMounted = false
    }
  }, [initialParams.userId, initialParams.token, t])

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault()
    setResendError(null)
    setResendMessage(null)

    const cleanEmail = resendEmail.trim()
    if (!cleanEmail) {
      setResendError(t('register.validation.emailRequired'))
      return
    }

    setIsResending(true)
    try {
      const res = await authService.resendVerificationEmail({ email: cleanEmail })
      const msg = res.data?.message || res.message || t('login.resendVerificationSuccess')
      setResendMessage(msg)
      toast.success(msg)
    } catch (err: unknown) {
      const rateLimitMessage = getRateLimitErrorMessage(err, isVi)
      if (rateLimitMessage) {
        setResendError(rateLimitMessage)
      } else if (axios.isAxiosError(err) && err.response?.data?.message) {
        setResendError(String(err.response.data.message))
      } else {
        setResendError(t('login.serverError'))
      }
    } finally {
      setIsResending(false)
    }
  }

  return (
    <Card className="w-full rounded-3xl border border-[#E3EEE7] dark:border-[#2C3830] bg-white dark:bg-[#1A221C] shadow-xl p-4 sm:p-6 font-sans">
      <CardHeader className="text-center pb-4">
        <div className="flex justify-center mb-2">
          {status === 'verifying' && (
            <span className="w-10 h-10 rounded-full bg-[#E3EEE7] dark:bg-[#202A24] text-[#2D7B56] dark:text-[#4A9B6F] grid place-items-center">
              <Loader2 className="w-5 h-5 animate-spin" />
            </span>
          )}
          {status === 'success' && (
            <span className="w-10 h-10 rounded-full bg-[#E3EEE7] dark:bg-[#202A24] text-[#2D7B56] dark:text-[#4A9B6F] grid place-items-center">
              <CheckCircle2 className="w-5 h-5 text-[#2D7B56] dark:text-[#4A9B6F]" />
            </span>
          )}
          {status === 'error' && (
            <span className="w-10 h-10 rounded-full bg-rose-100 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 grid place-items-center">
              <MailWarning className="w-5 h-5" />
            </span>
          )}
        </div>
        <CardTitle className="font-serif text-2xl font-bold text-[#18352A] dark:text-[#ECF2EA]">
          {t('verifyEmail.title')}
        </CardTitle>
        <CardDescription className="text-sm text-[#18352A]/65 dark:text-[#A1B0A4] mt-1">
          {status === 'verifying' ? t('verifyEmail.verifying') : null}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {status === 'verifying' && (
          <div className="flex items-center justify-center py-6 text-sm text-[#18352A]/70 dark:text-[#A1B0A4]">
            <span>{t('verifyEmail.verifying')}</span>
          </div>
        )}

        {status === 'success' && (
          <Alert variant="default" className="rounded-2xl border-[#E3EEE7] dark:border-[#2C3830] bg-[#F0F6F2] dark:bg-[#151D16]">
            <AlertTitle className="font-bold text-[#2D7B56] dark:text-[#4A9B6F]">
              {t('verifyEmail.successTitle')}
            </AlertTitle>
            <AlertDescription className="text-xs text-[#18352A]/80 dark:text-[#ECF2EA]/80 mt-1">
              {message || t('verifyEmail.successDesc')}
            </AlertDescription>
          </Alert>
        )}

        {status === 'error' && (
          <>
            <Alert variant="destructive" className="rounded-2xl">
              <AlertTitle className="font-bold">{t('verifyEmail.errorTitle')}</AlertTitle>
              <AlertDescription className="text-xs mt-1">
                {message || t('verifyEmail.errorDesc')}
              </AlertDescription>
            </Alert>

            <form onSubmit={handleResend} className="space-y-3 pt-2 border-t border-[#E3EEE7] dark:border-[#2C3830]">
              <p className="text-xs font-semibold text-[#18352A] dark:text-[#ECF2EA]">
                {t('verifyEmail.resendTitle')}
              </p>
              {resendMessage && (
                <Alert variant="success" className="rounded-xl">
                  <AlertDescription className="text-xs">{resendMessage}</AlertDescription>
                </Alert>
              )}
              {resendError && (
                <Alert variant="destructive" className="rounded-xl">
                  <AlertDescription className="text-xs">{resendError}</AlertDescription>
                </Alert>
              )}
              <div className="flex gap-2">
                <Input
                  type="email"
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  placeholder={t('verifyEmail.resendEmailPlaceholder')}
                  disabled={isResending}
                  className="rounded-xl border-[#E3EEE7] dark:border-[#2C3830] bg-[#FAF8F5] dark:bg-[#121713] text-sm"
                />
                <Button
                  type="submit"
                  disabled={isResending}
                  className="shrink-0 bg-[#2D7B56] hover:bg-[#18352A] text-white rounded-xl cursor-pointer"
                >
                  {isResending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5 mr-1.5" />
                      {t('verifyEmail.resendSubmit')}
                    </>
                  )}
                </Button>
              </div>
            </form>
          </>
        )}
      </CardContent>

      <CardFooter className="pt-2">
        <Button asChild className="w-full py-3.5 bg-[#2D7B56] hover:bg-[#18352A] text-white font-semibold text-sm rounded-xl shadow-lg shadow-[#2D7B56]/20 transition-all cursor-pointer">
          <Link to={ROUTES.LOGIN}>{t('verifyEmail.goToLogin')}</Link>
        </Button>
      </CardFooter>
    </Card>
  )
}
