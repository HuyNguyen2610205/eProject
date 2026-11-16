import React, { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { authService } from '@/services/authService'
import { ROUTES } from '@/routes/route-paths'
import { toast } from 'sonner'
import axios from 'axios'
import { Loader2, ArrowLeft, CheckCircle2, KeyRound } from 'lucide-react'

// Regex chuẩn kiểm tra định dạng email
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/

export function ResetPasswordPage() {
  const { t } = useTranslation('auth')
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [token, setToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isSuccess, setIsSuccess] = useState(false)

  // Khởi tạo giá trị email và token từ query parameters (nếu được truyền từ link hoặc trang ForgotPassword)
  useEffect(() => {
    const queryEmail = searchParams.get('email')
    const queryToken = searchParams.get('token')

    if (queryEmail) {
      setEmail(queryEmail)
    }
    if (queryToken) {
      setToken(queryToken)
    }
  }, [searchParams])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    const trimmedEmail = email.trim()
    const trimmedToken = token.trim()

    // 1. Kiểm tra Email
    if (!trimmedEmail) {
      setErrorMessage(t('login.emailLabel'))
      return
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setErrorMessage(t('login.emailLabel'))
      return
    }

    // 2. Kiểm tra Token
    if (!trimmedToken) {
      setErrorMessage(t('resetPassword.tokenLabel'))
      return
    }

    // 3. Kiểm tra Mật khẩu mới
    if (!newPassword) {
      setErrorMessage(t('resetPassword.newPasswordLabel'))
      return
    }
    if (newPassword.length < 6) {
      setErrorMessage(t('register.passwordTooShort'))
      return
    }
    if (!/[a-z]/.test(newPassword)) {
      setErrorMessage('Mật khẩu phải chứa ít nhất 1 chữ cái viết thường (a-z).')
      return
    }
    if (!/[0-9]/.test(newPassword)) {
      setErrorMessage('Mật khẩu phải chứa ít nhất 1 chữ số (0-9).')
      return
    }

    // 4. Kiểm tra Xác nhận mật khẩu
    if (!confirmNewPassword) {
      setErrorMessage(t('resetPassword.confirmNewPasswordLabel'))
      return
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMessage(t('register.passwordsDoNotMatch'))
      return
    }

    setIsSubmitting(true)

    try {
      const response = await authService.resetPassword({
        email: trimmedEmail,
        token: trimmedToken,
        newPassword,
        confirmNewPassword,
      })

      if (response.success) {
        setIsSuccess(true)
        toast.success(t('resetPassword.successTitle'))
      } else {
        setErrorMessage(response.message || 'Không thể đặt lại mật khẩu.')
      }
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        if (err.code === 'ERR_NETWORK') {
          setErrorMessage('Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại kết nối mạng hoặc thử lại sau.')
        } else if (err.response?.status && err.response.status >= 500) {
          setErrorMessage('Máy chủ hệ thống đang gặp sự cố. Vui lòng thử lại sau.')
        } else if (err.response?.data?.errors) {
          const apiErrors = err.response.data.errors
          const errorList = Object.values(apiErrors).flat()
          setErrorMessage(errorList.join(' | '))
        } else if (err.response?.data?.message) {
          setErrorMessage(err.response.data.message)
        } else {
          setErrorMessage('Không thể đặt lại mật khẩu. Mã xác thực có thể không hợp lệ hoặc đã hết hạn.')
        }
      } else {
        setErrorMessage('Đã xảy ra lỗi không xác định. Vui lòng thử lại sau.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleNavigateToLogin = () => {
    navigate(ROUTES.LOGIN, {
      state: {
        email: email.trim(),
        message: t('resetPassword.successDesc'),
      },
      replace: true,
    })
  }

  return (
    <Card className="w-full rounded-3xl border border-[#E3EEE7] dark:border-[#2C3830] bg-white dark:bg-[#1A221C] shadow-xl p-4 sm:p-6 font-sans">
      <CardHeader className="text-center pb-4">
        <div className="flex justify-center mb-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E3EEE7] dark:bg-[#202A24] text-[#2D7B56] dark:text-[#E3EEE7] text-xs font-bold font-sans">
            <KeyRound className="w-3.5 h-3.5 text-[#2D7B56] dark:text-[#4A9B6F]" />
            Cập Nhật Mật Khẩu Mới
          </span>
        </div>
        <CardTitle className="font-serif text-2xl font-bold text-[#18352A] dark:text-[#ECF2EA]">
          {t('resetPassword.title')}
        </CardTitle>
        <CardDescription className="text-sm text-[#18352A]/65 dark:text-[#A1B0A4] mt-1">
          {t('resetPassword.description')}
        </CardDescription>
      </CardHeader>

      {isSuccess ? (
        <CardContent className="space-y-4 pt-2 font-inter">
          <Alert variant="success">
            <CheckCircle2 className="h-4 w-4" />
            <AlertTitle className="font-inter font-bold text-emerald-800 dark:text-emerald-300">
              {t('resetPassword.successTitle')}
            </AlertTitle>
            <AlertDescription className="text-emerald-700 dark:text-emerald-400 mt-1">
              {t('resetPassword.successDesc')}
            </AlertDescription>
          </Alert>

          <Button
            type="button"
            onClick={handleNavigateToLogin}
            className="w-full mt-4 py-3 bg-[#3A674F] hover:bg-[#224F39] text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            {t('resetPassword.loginNow')}
          </Button>

          <div className="text-center pt-2">
            <Link
              to={ROUTES.LOGIN}
              className="inline-flex items-center text-xs font-semibold text-[#3A674F] hover:text-[#9F3C16] dark:text-[#BCEECF] hover:underline transition-colors"
            >
              <ArrowLeft className="mr-1 h-3.5 w-3.5" />
              {t('resetPassword.backToLogin')}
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

            <FormField id="email" label={t('resetPassword.emailLabel')} required>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t('login.emailPlaceholder')}
                disabled={isSubmitting}
                autoComplete="email"
                className="rounded-xl border-[#DEC0B7] dark:border-[#3A453C] bg-[#F5FBF3]/40 dark:bg-[#121713] focus:border-[#9F3C16] text-[#171D18] dark:text-[#ECF2EA] placeholder:text-[#57423B]/50"
              />
            </FormField>

            <FormField id="token" label={t('resetPassword.tokenLabel')} required>
              <Input
                id="token"
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder={t('resetPassword.tokenPlaceholder')}
                disabled={isSubmitting}
                autoComplete="off"
                className="rounded-xl border-[#DEC0B7] dark:border-[#3A453C] bg-[#F5FBF3]/40 dark:bg-[#121713] focus:border-[#9F3C16] text-[#171D18] dark:text-[#ECF2EA] placeholder:text-[#57423B]/50 font-mono text-xs"
              />
            </FormField>

            <FormField id="newPassword" label={t('resetPassword.newPasswordLabel')} required>
              <PasswordInput
                id="newPassword"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t('resetPassword.newPasswordPlaceholder')}
                disabled={isSubmitting}
                autoComplete="new-password"
                className="rounded-xl border-[#DEC0B7] dark:border-[#3A453C] bg-[#F5FBF3]/40 dark:bg-[#121713] focus:border-[#9F3C16] text-[#171D18] dark:text-[#ECF2EA] placeholder:text-[#57423B]/50"
              />
            </FormField>

            <FormField id="confirmNewPassword" label={t('resetPassword.confirmNewPasswordLabel')} required>
              <PasswordInput
                id="confirmNewPassword"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder={t('resetPassword.confirmNewPasswordPlaceholder')}
                disabled={isSubmitting}
                autoComplete="new-password"
                className="rounded-xl border-[#DEC0B7] dark:border-[#3A453C] bg-[#F5FBF3]/40 dark:bg-[#121713] focus:border-[#9F3C16] text-[#171D18] dark:text-[#ECF2EA] placeholder:text-[#57423B]/50"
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
                  {t('resetPassword.submitting')}
                </>
              ) : (
                t('resetPassword.submit')
              )}
            </Button>

            <div className="flex flex-col space-y-2 pt-1 text-center text-xs">
              <Link
                to={ROUTES.FORGOT_PASSWORD}
                className="text-[#2D7B56] dark:text-[#4A9B6F] hover:underline font-semibold"
              >
                {t('forgotPassword.title')}
              </Link>

              <Link
                to={ROUTES.LOGIN}
                className="inline-flex items-center justify-center text-xs text-[#18352A]/65 dark:text-[#A1B0A4] hover:text-[#2D7B56] font-semibold transition-colors"
              >
                <ArrowLeft className="mr-1 h-3.5 w-3.5" />
                {t('resetPassword.backToLogin')}
              </Link>
            </div>
          </CardFooter>
        </form>
      )}
    </Card>
  )
}
