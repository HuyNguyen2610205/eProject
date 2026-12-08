import React, { useState } from 'react'
import { Link } from 'react-router-dom'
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
import { Loader2, ArrowLeft, KeyRound } from 'lucide-react'
import { getRateLimitErrorMessage } from '@/utils/rateLimit'

// Regex chuẩn kiểm tra định dạng email
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/

export function ForgotPasswordPage() {
  const { t, i18n } = useTranslation('auth')
  const isVi = i18n?.language?.startsWith('vi') ?? true
  const [email, setEmail] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    const trimmedEmail = email.trim()

    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      setErrorMessage(t('register.validation.emailInvalid'))
      return
    }

    setIsSubmitting(true)

    try {
      const response = await authService.forgotPassword({ email: trimmedEmail })
      const msg = response.data?.message || response.message || t('forgotPassword.successTitle')
      setSuccessMessage(msg)
      toast.success(t('forgotPassword.successTitle'))
    } catch (err: unknown) {
      const rateLimitMessage = getRateLimitErrorMessage(err, isVi)
      if (rateLimitMessage) {
        setErrorMessage(rateLimitMessage)
        return
      }
      if (axios.isAxiosError(err)) {
        if (err.code === 'ERR_NETWORK') {
          setErrorMessage(t('login.networkError'))
        } else if (err.response?.status && err.response.status >= 500) {
          setErrorMessage(t('login.serverError'))
        } else if (err.response?.data?.message) {
          setErrorMessage(String(err.response.data.message))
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

      {successMessage ? (
        <CardContent className="space-y-4 font-inter">
          <Alert variant="success">
            <AlertTitle className="font-inter font-bold text-emerald-800 dark:text-emerald-300">
              {t('forgotPassword.successTitle')}
            </AlertTitle>
            <AlertDescription className="text-emerald-700 dark:text-emerald-400 mt-1">
              {successMessage}
            </AlertDescription>
          </Alert>

          <div className="pt-2 flex flex-col space-y-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setSuccessMessage(null)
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
