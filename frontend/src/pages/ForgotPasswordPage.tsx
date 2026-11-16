import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { authService } from '@/services/authService'
import { ROUTES } from '@/routes/route-paths'
import { toast } from 'sonner'
import axios from 'axios'
import { Loader2, ArrowLeft, KeyRound, Copy, Check, ArrowRight } from 'lucide-react'

// Regex chuẩn kiểm tra định dạng email
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/

export function ForgotPasswordPage() {
  const { t } = useTranslation('auth')
  const [email, setEmail] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successData, setSuccessData] = useState<{
    message: string
    email?: string
    resetToken?: string
  } | null>(null)
  const [copied, setCopied] = useState(false)

  const navigate = useNavigate()

  const handleCopyToken = () => {
    if (successData?.resetToken) {
      navigator.clipboard.writeText(successData.resetToken)
      setCopied(true)
      toast.success(t('forgotPassword.copiedToken'))
      setTimeout(() => setCopied(false), 2500)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    const trimmedEmail = email.trim()

    if (!trimmedEmail) {
      setErrorMessage(t('login.emailLabel'))
      return
    }

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setErrorMessage(t('login.emailLabel'))
      return
    }

    setIsSubmitting(true)

    try {
      const response = await authService.forgotPassword({ email: trimmedEmail })

      const data = response.data
      setSuccessData({
        message: data?.message || response.message || t('forgotPassword.successTitle'),
        email: data?.email || trimmedEmail,
        resetToken: data?.resetToken,
      })

      toast.success(t('forgotPassword.successTitle'))
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        if (err.code === 'ERR_NETWORK') {
          setErrorMessage('Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại kết nối mạng hoặc thử lại sau.')
        } else if (err.response?.status && err.response.status >= 500) {
          setErrorMessage('Máy chủ hệ thống đang gặp sự cố. Vui lòng thử lại sau.')
        } else if (err.response?.data?.message) {
          setErrorMessage(err.response.data.message)
        } else {
          setErrorMessage('Không thể gửi yêu cầu đặt lại mật khẩu. Vui lòng thử lại sau.')
        }
      } else {
        setErrorMessage('Đã xảy ra lỗi không xác định. Vui lòng thử lại sau.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleGoToReset = () => {
    if (successData) {
      const targetUrl = `${ROUTES.RESET_PASSWORD}?email=${encodeURIComponent(
        successData.email || email.trim()
      )}${successData.resetToken ? `&token=${encodeURIComponent(successData.resetToken)}` : ''}`
      navigate(targetUrl)
    }
  }

  return (
    <Card className="w-full rounded-3xl border border-[#E3EEE7] dark:border-[#2C3830] bg-white dark:bg-[#1A221C] shadow-xl p-4 sm:p-6 font-sans">
      <CardHeader className="text-center pb-4">
        <div className="flex justify-center mb-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E3EEE7] dark:bg-[#202A24] text-[#2D7B56] dark:text-[#E3EEE7] text-xs font-bold font-sans">
            <KeyRound className="w-3.5 h-3.5 text-[#2D7B56] dark:text-[#4A9B6F]" />
            Khôi Phục Quyền Truy Cập
          </span>
        </div>
        <CardTitle className="font-serif text-2xl font-bold text-[#18352A] dark:text-[#ECF2EA]">
          {t('forgotPassword.title')}
        </CardTitle>
        <CardDescription className="text-sm text-[#18352A]/65 dark:text-[#A1B0A4] mt-1">
          {t('forgotPassword.description')}
        </CardDescription>
      </CardHeader>

      {successData ? (
        <CardContent className="space-y-4 font-inter">
          <Alert variant="success">
            <AlertTitle className="font-inter font-bold text-emerald-800 dark:text-emerald-300">
              {t('forgotPassword.successTitle')}
            </AlertTitle>
            <AlertDescription className="text-emerald-700 dark:text-emerald-400 mt-1">
              {successData.message}
            </AlertDescription>
          </Alert>

          {/* Hỗ trợ Dev Mode: Hiển thị token trực tiếp khi chưa tích hợp dịch vụ gửi Mail SMTP */}
          {successData.resetToken && (
            <div className="rounded-2xl border border-[#DEC0B7] bg-[#EFF5ED] p-4 text-xs text-[#171D18] dark:border-[#3A453C] dark:bg-[#151D16] dark:text-[#ECF2EA] space-y-3">
              <div className="flex items-center gap-1.5 font-bold text-[#3A674F] dark:text-[#BCEECF]">
                <KeyRound className="h-4 w-4" />
                <span>{t('forgotPassword.devTokenLabel')}</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={successData.resetToken}
                  className="w-full rounded-xl border border-[#DEC0B7] bg-white px-3 py-2 font-mono text-[11px] text-[#171D18] select-all dark:border-[#3A453C] dark:bg-[#1A221C] dark:text-[#ECF2EA]"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyToken}
                  className="h-9 shrink-0 px-3 text-xs rounded-xl border-[#DEC0B7] dark:border-[#3A453C]"
                >
                  {copied ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4 text-[#3A674F]" />
                  )}
                </Button>
              </div>

              <Button
                type="button"
                onClick={handleGoToReset}
                className="w-full mt-2 bg-[#3A674F] hover:bg-[#224F39] text-white font-bold rounded-xl shadow-xs py-2.5 transition-colors cursor-pointer"
              >
                <span>{t('forgotPassword.proceedToReset')}</span>
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            </div>
          )}

          <div className="pt-2 flex flex-col space-y-2">
            {!successData.resetToken && (
              <Button
                type="button"
                onClick={handleGoToReset}
                className="w-full py-3 bg-[#3A674F] hover:bg-[#224F39] text-white font-bold rounded-xl shadow-xs transition-colors"
              >
                {t('forgotPassword.proceedToReset')}
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setSuccessData(null)
                setEmail('')
              }}
              className="w-full text-xs rounded-xl border-[#DEC0B7] dark:border-[#3A453C]"
            >
              {t('forgotPassword.submit')}
            </Button>
          </div>

          <div className="text-center pt-2">
            <Link
              to={ROUTES.LOGIN}
              className="inline-flex items-center text-xs font-semibold text-[#3A674F] hover:text-[#9F3C16] dark:text-[#BCEECF] hover:underline transition-colors"
            >
              <ArrowLeft className="mr-1 h-3.5 w-3.5" />
              {t('forgotPassword.backToLogin')}
            </Link>
          </div>
        </CardContent>
      ) : (
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4 font-inter">
            {errorMessage && (
              <Alert variant="destructive">
                <AlertDescription className="text-sm font-inter">{errorMessage}</AlertDescription>
              </Alert>
            )}

            <FormField id="email" label={t('forgotPassword.emailLabel')} required>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t('forgotPassword.emailPlaceholder')}
                disabled={isSubmitting}
                autoFocus
                autoComplete="email"
                className="rounded-xl border-[#E3EEE7] dark:border-[#2C3830] bg-[#FAF8F5] dark:bg-[#121713] focus:border-[#2D7B56] text-[#18352A] dark:text-[#ECF2EA] placeholder:text-[#18352A]/40"
              />
            </FormField>
          </CardContent>

          <CardFooter className="flex flex-col space-y-3 pt-2">
            <Button
              type="submit"
              className="w-full py-3.5 bg-[#2D7B56] hover:bg-[#18352A] text-white font-semibold text-sm rounded-xl shadow-lg shadow-[#2D7B56]/20 transition-all cursor-pointer"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin text-white" />
                  {t('forgotPassword.submitting')}
                </>
              ) : (
                t('forgotPassword.submit')
              )}
            </Button>

            <div className="flex flex-col space-y-2 pt-1 text-center text-xs">
              <Link
                to={ROUTES.RESET_PASSWORD}
                className="text-[#2D7B56] dark:text-[#4A9B6F] hover:underline font-semibold"
              >
                {t('resetPassword.title')}
              </Link>

              <Link
                to={ROUTES.LOGIN}
                className="inline-flex items-center justify-center text-xs text-[#18352A]/65 dark:text-[#A1B0A4] hover:text-[#2D7B56] font-semibold transition-colors"
              >
                <ArrowLeft className="mr-1 h-3.5 w-3.5" />
                {t('forgotPassword.backToLogin')}
              </Link>
            </div>
          </CardFooter>
        </form>
      )}
    </Card>
  )
}
