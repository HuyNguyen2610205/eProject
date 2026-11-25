import React, { useState, useRef } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/hooks/useAuth'
import { ROUTES } from '@/routes/route-paths'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { toast } from 'sonner'
import {
  LogIn,
  UserPlus,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  HeartHandshake,
  Sparkles,
  Loader2,
} from 'lucide-react'
import axios from 'axios'
import { cn } from '@/utils/cn'

// Regex kiểm tra định dạng email
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/

interface FieldErrors {
  fullName?: string
  email?: string
  password?: string
  confirmPassword?: string
  terms?: string
  general?: string
}

type FormStatus = 'idle' | 'invalid' | 'loading' | 'success' | 'error'

export function RegisterPage() {
  const { t: tAuth, i18n } = useTranslation('auth')
  const isVi = i18n.language.startsWith('vi')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [agreedToTerms, setAgreedToTerms] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formStatus, setFormStatus] = useState<FormStatus>('idle')

  // Refs phục vụ tự động focus vào trường lỗi đầu tiên
  const fullNameInputRef = useRef<HTMLInputElement>(null)
  const emailInputRef = useRef<HTMLInputElement>(null)
  const passwordInputRef = useRef<HTMLInputElement>(null)
  const confirmPasswordInputRef = useRef<HTMLInputElement>(null)

  const { register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  // Kiểm tra nếu người dùng đến từ luồng quyên góp
  const fromState = (location.state as { from?: { pathname: string; search?: string; hash?: string } } | null)?.from
  const isFromDonation = fromState?.pathname === ROUTES.DONATE || fromState?.pathname?.includes('/donate')

  // Tính toán độ mạnh mật khẩu (0 -> 3)
  const calculatePasswordStrength = (pass: string) => {
    if (!pass) return 0
    let score = 0
    if (pass.length >= 6) score += 1
    if (/\d/.test(pass) && /[a-z]/.test(pass)) score += 1
    if (pass.length >= 10 || /[^a-zA-Z0-9]/.test(pass)) score += 1
    return score // 1: weak, 2: medium, 3: strong
  }

  const passwordStrength = calculatePasswordStrength(password)

  // Hàm kiểm tra tính hợp lệ của toàn bộ form
  const validateForm = (
    currentFullName: string,
    currentEmail: string,
    currentPass: string,
    currentConfirmPass: string,
    isAgreed: boolean
  ): { isValid: boolean; errors: FieldErrors } => {
    const errors: FieldErrors = {}
    const trimmedName = currentFullName.trim()
    const trimmedEmail = currentEmail.trim()

    // 1. Kiểm tra Họ và tên
    if (!trimmedName) {
      errors.fullName = tAuth('register.validation.fullNameRequired')
    } else if (trimmedName.length < 2) {
      errors.fullName = tAuth('register.validation.fullNameTooShort')
    } else if (trimmedName.length > 100) {
      errors.fullName = tAuth('register.validation.fullNameTooLong')
    }

    // 2. Kiểm tra Email
    if (!trimmedEmail) {
      errors.email = tAuth('register.validation.emailRequired')
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = tAuth('register.validation.emailInvalid')
    }

    // 3. Kiểm tra Mật khẩu
    if (!currentPass) {
      errors.password = tAuth('register.validation.passwordRequired')
    } else if (currentPass.length < 6) {
      errors.password = tAuth('register.validation.passwordTooShort')
    } else if (!/\d/.test(currentPass)) {
      errors.password = tAuth('register.validation.passwordNeedNumber')
    } else if (!/[a-z]/.test(currentPass)) {
      errors.password = tAuth('register.validation.passwordNeedLetter')
    }

    // 4. Kiểm tra Mật khẩu xác nhận
    if (!currentConfirmPass) {
      errors.confirmPassword = tAuth('register.validation.confirmPasswordRequired')
    } else if (currentPass && currentPass !== currentConfirmPass) {
      errors.confirmPassword = tAuth('register.validation.passwordsDoNotMatch')
    }

    // 5. Kiểm tra điều khoản
    if (!isAgreed) {
      errors.terms = tAuth('register.validation.termsRequired')
    }

    return {
      isValid: Object.keys(errors).length === 0,
      errors,
    }
  }

  // Focus vào trường lỗi đầu tiên
  const focusFirstError = (errors: FieldErrors) => {
    if (errors.fullName) {
      fullNameInputRef.current?.focus()
    } else if (errors.email) {
      emailInputRef.current?.focus()
    } else if (errors.password) {
      passwordInputRef.current?.focus()
    } else if (errors.confirmPassword) {
      confirmPasswordInputRef.current?.focus()
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Xóa trạng thái lỗi cũ khi bắt đầu submit lần mới
    setFieldErrors({})

    const trimmedFullName = fullName.trim()
    const trimmedEmail = email.trim()

    const { isValid, errors } = validateForm(
      trimmedFullName,
      trimmedEmail,
      password,
      confirmPassword,
      agreedToTerms
    )

    if (!isValid) {
      setFormStatus('invalid')
      setFieldErrors(errors)
      focusFirstError(errors)
      return
    }

    setFormStatus('loading')

    try {
      await register({
        fullName: trimmedFullName,
        email: trimmedEmail,
        password,
        confirmPassword,
      })

      setFormStatus('success')

      const successMsg =
        tAuth('register.successMessage') ||
        (tAuth('portal.headline')
          ? 'Đăng ký tài khoản thành công! Bạn có thể đăng nhập ngay.'
          : 'Registration successful! You may sign in now.')
      toast.success(successMsg, { duration: 5000 })

      // Điều hướng về trang Đăng nhập và truyền thông điệp thành công cùng email đã đăng ký và fromState
      navigate(ROUTES.LOGIN, {
        state: {
          successMessage: successMsg,
          email: trimmedEmail,
          from: fromState,
        },
        replace: true,
      })
    } catch (err: unknown) {
      setFormStatus('error')
      const newErrors: FieldErrors = {}

      if (axios.isAxiosError(err)) {
        if (err.code === 'ERR_NETWORK') {
          newErrors.general = tAuth('login.networkError')
        } else if (err.response?.status && err.response.status >= 500) {
          newErrors.general = tAuth('login.serverError')
        } else if (err.response?.data) {
          const resData = err.response.data as { message?: string; errors?: string[] }
          const errorList = resData.errors || []

          if (errorList.length > 0) {
            // Ánh xạ lỗi từ Backend vào từng ô tương ứng
            errorList.forEach((errorText) => {
              const lower = errorText.toLowerCase()
              if (lower.includes('email')) {
                newErrors.email = errorText
              } else if (lower.includes('mật khẩu xác nhận') || lower.includes('confirmpassword')) {
                newErrors.confirmPassword = errorText
              } else if (lower.includes('mật khẩu') || lower.includes('password')) {
                newErrors.password = errorText
              } else if (lower.includes('họ và tên') || lower.includes('fullname')) {
                newErrors.fullName = errorText
              } else {
                newErrors.general = errorText
              }
            })
          } else if (resData.message) {
            newErrors.general = resData.message
          } else {
            newErrors.general = tAuth('register.errorTitle')
          }
        } else {
          newErrors.general = tAuth('register.errorTitle')
        }
      } else if (err instanceof Error) {
        newErrors.general = err.message
      } else {
        newErrors.general = tAuth('register.errorTitle')
      }

      setFieldErrors(newErrors)
      focusFirstError(newErrors)
    }
  }

  const isLoading = formStatus === 'loading'

  return (
    <div className="relative bg-white dark:bg-[#1A221C] rounded-[32px] p-8 sm:p-11 shadow-2xl border border-[#E3EEE7]/90 dark:border-[#2C3830] transition-colors overflow-hidden">
      {/* Botanical ambient gradient blur */}
      <div className="absolute -top-20 -right-20 w-48 h-48 bg-[#2D7B56]/10 dark:bg-[#4A9B6F]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-20 -left-20 w-48 h-48 bg-[#D4A574]/10 rounded-full blur-3xl pointer-events-none" />

      {/* Tab Segmented Control */}
      <div className="relative z-10 flex items-center p-1.5 bg-[#F0F6F2] dark:bg-[#121713] rounded-2xl mb-8 border border-[#E3EEE7] dark:border-[#2C3830]">
        <Link
          to={ROUTES.LOGIN}
          state={{ from: fromState }}
          className="flex-1 py-3 px-4 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-300 flex items-center justify-center gap-2 text-[#18352A]/60 dark:text-[#A1B0A4] hover:text-[#18352A] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5"
        >
          <LogIn className="w-4 h-4 text-current" />
          <span>{tAuth('portal.tabs.login')}</span>
        </Link>
        <Link
          to={ROUTES.REGISTER}
          state={{ from: fromState }}
          className="flex-1 py-3 px-4 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-300 flex items-center justify-center gap-2 bg-[#2D7B56] text-white shadow-md shadow-[#2D7B56]/20"
        >
          <UserPlus className="w-4 h-4 text-white" />
          <span>{tAuth('portal.tabs.register')}</span>
        </Link>
      </div>

      {/* Header Info */}
      <div className="relative z-10 mb-8">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2D7B56]/10 dark:bg-[#4A9B6F]/15 text-[#2D7B56] dark:text-[#4A9B6F] text-[11px] font-bold uppercase tracking-wider mb-3">
          <Sparkles className="w-3.5 h-3.5 text-[#D4A574]" />
          <span>Gia nhập cộng đồng</span>
        </div>
        <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#18352A] dark:text-[#ECF2EA] tracking-tight leading-tight">
          {tAuth('register.title')}
        </h2>
        <p className="text-sm text-[#18352A]/70 dark:text-[#A1B0A4] mt-2 font-normal leading-relaxed">
          {tAuth('register.description')}
        </p>
      </div>

      {/* Form Area */}
      <form onSubmit={handleSubmit} className="relative z-10 space-y-4">
        {/* Donation Prompt Alert */}
        {isFromDonation && (
          <Alert className="rounded-2xl border-forest/30 bg-forest/10 text-ink dark:text-cream">
            <HeartHandshake className="w-4 h-4 text-forest dark:text-leaf" />
            <AlertDescription className="text-xs font-semibold text-forest dark:text-leaf">
              {isVi
                ? 'Vui lòng đăng ký tài khoản (hoặc đăng nhập nếu đã có) để hoàn tất quyên góp cho chiến dịch.'
                : 'Please register an account (or sign in if you already have one) to complete your donation.'}
            </AlertDescription>
          </Alert>
        )}

        {/* General Error Alert */}
        {fieldErrors.general && (
          <Alert variant="destructive" role="alert" className="rounded-2xl">
            <AlertDescription className="text-xs font-medium">{fieldErrors.general}</AlertDescription>
          </Alert>
        )}

        {/* Full Name Input */}
        <div>
          <label htmlFor="fullName" className="block text-xs font-bold text-[#18352A] dark:text-[#ECF2EA] mb-2 uppercase tracking-wider">
            {tAuth('register.fullNameLabel')} <span className="text-rose-500">*</span>
          </label>
          <div className="relative group">
            <span className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none text-[#18352A]/40 dark:text-[#A1B0A4]/60 group-focus-within:text-[#2D7B56] dark:group-focus-within:text-[#4A9B6F] transition-colors">
              <User className="w-4 h-4" />
            </span>
            <input
              ref={fullNameInputRef}
              id="fullName"
              type="text"
              autoComplete="name"
              required
              disabled={isLoading}
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value)
                if (fieldErrors.fullName) setFieldErrors((prev) => ({ ...prev, fullName: undefined }))
              }}
              placeholder={tAuth('register.fullNamePlaceholder')}
              className={cn(
                'w-full pl-11 pr-4 py-3.5 rounded-2xl border bg-[#FAF8F5]/80 dark:bg-[#121713] text-[#18352A] dark:text-[#ECF2EA] placeholder:text-[#18352A]/35 dark:placeholder:text-[#A1B0A4]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#2D7B56]/20 transition-all duration-200 shadow-xs',
                fieldErrors.fullName
                  ? 'border-rose-500 focus:border-rose-500'
                  : 'border-[#E3EEE7] dark:border-[#2C3830] focus:border-[#2D7B56]'
              )}
            />
          </div>
          {fieldErrors.fullName && (
            <p className="text-xs text-rose-500 mt-1.5 font-medium">{fieldErrors.fullName}</p>
          )}
        </div>

        {/* Email Address */}
        <div>
          <label htmlFor="reg-email" className="block text-xs font-bold text-[#18352A] dark:text-[#ECF2EA] mb-2 uppercase tracking-wider">
            {tAuth('register.emailLabel')} <span className="text-rose-500">*</span>
          </label>
          <div className="relative group">
            <span className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none text-[#18352A]/40 dark:text-[#A1B0A4]/60 group-focus-within:text-[#2D7B56] dark:group-focus-within:text-[#4A9B6F] transition-colors">
              <Mail className="w-4 h-4" />
            </span>
            <input
              ref={emailInputRef}
              id="reg-email"
              type="email"
              autoComplete="email"
              required
              disabled={isLoading}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }))
              }}
              placeholder={tAuth('register.emailPlaceholder')}
              className={cn(
                'w-full pl-11 pr-4 py-3.5 rounded-2xl border bg-[#FAF8F5]/80 dark:bg-[#121713] text-[#18352A] dark:text-[#ECF2EA] placeholder:text-[#18352A]/35 dark:placeholder:text-[#A1B0A4]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#2D7B56]/20 transition-all duration-200 shadow-xs',
                fieldErrors.email
                  ? 'border-rose-500 focus:border-rose-500'
                  : 'border-[#E3EEE7] dark:border-[#2C3830] focus:border-[#2D7B56]'
              )}
            />
          </div>
          {fieldErrors.email && (
            <p className="text-xs text-rose-500 mt-1.5 font-medium">{fieldErrors.email}</p>
          )}
        </div>

        {/* Password */}
        <div>
          <label htmlFor="reg-password" className="block text-xs font-bold text-[#18352A] dark:text-[#ECF2EA] mb-2 uppercase tracking-wider">
            {tAuth('register.passwordLabel')} <span className="text-rose-500">*</span>
          </label>
          <div className="relative group">
            <span className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none text-[#18352A]/40 dark:text-[#A1B0A4]/60 group-focus-within:text-[#2D7B56] dark:group-focus-within:text-[#4A9B6F] transition-colors">
              <Lock className="w-4 h-4" />
            </span>
            <input
              ref={passwordInputRef}
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              disabled={isLoading}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }))
              }}
              placeholder={tAuth('register.passwordPlaceholder')}
              className={cn(
                'w-full pl-11 pr-12 py-3.5 rounded-2xl border bg-[#FAF8F5]/80 dark:bg-[#121713] text-[#18352A] dark:text-[#ECF2EA] placeholder:text-[#18352A]/35 dark:placeholder:text-[#A1B0A4]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#2D7B56]/20 transition-all duration-200 shadow-xs',
                fieldErrors.password
                  ? 'border-rose-500 focus:border-rose-500'
                  : 'border-[#E3EEE7] dark:border-[#2C3830] focus:border-[#2D7B56]'
              )}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? tAuth('login.hidePassword') : tAuth('login.showPassword')}
              className="absolute inset-y-0 right-0 flex items-center pr-4 text-[#18352A]/40 dark:text-[#A1B0A4]/60 hover:text-[#2D7B56] dark:hover:text-[#4A9B6F] transition-colors cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {/* Password Strength Indicator (Superdesign Style) */}
          {password && (
            <div className="flex items-center justify-between gap-3 mt-2.5 px-0.5">
              <div className="flex-1 flex gap-1.5 h-1.5">
                <div
                  className={cn(
                    'flex-1 rounded-full transition-all duration-300',
                    passwordStrength >= 1
                      ? passwordStrength === 1
                        ? 'bg-rose-500'
                        : passwordStrength === 2
                        ? 'bg-amber-500'
                        : 'bg-[#2D7B56]'
                      : 'bg-black/10 dark:bg-white/10'
                  )}
                />
                <div
                  className={cn(
                    'flex-1 rounded-full transition-all duration-300',
                    passwordStrength >= 2
                      ? passwordStrength === 2
                        ? 'bg-amber-500'
                        : 'bg-[#2D7B56]'
                      : 'bg-black/10 dark:bg-white/10'
                  )}
                />
                <div
                  className={cn(
                    'flex-1 rounded-full transition-all duration-300',
                    passwordStrength >= 3 ? 'bg-[#2D7B56]' : 'bg-black/10 dark:bg-white/10'
                  )}
                />
              </div>
              <span
                className={cn(
                  'text-[10px] font-bold uppercase tracking-wider shrink-0',
                  passwordStrength === 1 && 'text-rose-500',
                  passwordStrength === 2 && 'text-amber-600 dark:text-amber-400',
                  passwordStrength >= 3 && 'text-[#2D7B56] dark:text-[#4A9B6F]'
                )}
              >
                {passwordStrength === 1
                  ? tAuth('portal.strength.weak', { defaultValue: 'Yếu' })
                  : passwordStrength === 2
                  ? tAuth('portal.strength.medium', { defaultValue: 'Trung bình' })
                  : tAuth('portal.strength.strong', { defaultValue: 'Mạnh' })}
              </span>
            </div>
          )}

          {fieldErrors.password && (
            <p className="text-xs text-rose-500 mt-1.5 font-medium">{fieldErrors.password}</p>
          )}
        </div>

        {/* Confirm Password */}
        <div>
          <label htmlFor="reg-confirm-password" className="block text-xs font-bold text-[#18352A] dark:text-[#ECF2EA] mb-2 uppercase tracking-wider">
            {tAuth('register.confirmPasswordLabel')} <span className="text-rose-500">*</span>
          </label>
          <div className="relative group">
            <span className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none text-[#18352A]/40 dark:text-[#A1B0A4]/60 group-focus-within:text-[#2D7B56] dark:group-focus-within:text-[#4A9B6F] transition-colors">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <input
              ref={confirmPasswordInputRef}
              id="reg-confirm-password"
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              disabled={isLoading}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value)
                if (fieldErrors.confirmPassword) setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }))
              }}
              placeholder={tAuth('register.confirmPasswordPlaceholder')}
              className={cn(
                'w-full pl-11 pr-12 py-3.5 rounded-2xl border bg-[#FAF8F5]/80 dark:bg-[#121713] text-[#18352A] dark:text-[#ECF2EA] placeholder:text-[#18352A]/35 dark:placeholder:text-[#A1B0A4]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#2D7B56]/20 transition-all duration-200 shadow-xs',
                fieldErrors.confirmPassword
                  ? 'border-rose-500 focus:border-rose-500'
                  : 'border-[#E3EEE7] dark:border-[#2C3830] focus:border-[#2D7B56]'
              )}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              aria-label={showConfirmPassword ? tAuth('login.hidePassword') : tAuth('login.showPassword')}
              className="absolute inset-y-0 right-0 flex items-center pr-4 text-[#18352A]/40 dark:text-[#A1B0A4]/60 hover:text-[#2D7B56] dark:hover:text-[#4A9B6F] transition-colors cursor-pointer"
            >
              {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {fieldErrors.confirmPassword && (
            <p className="text-xs text-rose-500 mt-1.5 font-medium">{fieldErrors.confirmPassword}</p>
          )}
        </div>

        {/* Terms of Service & Privacy Policy Checkbox */}
        <div className="pt-2">
          <label className="flex items-start gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              id="agree-terms"
              checked={agreedToTerms}
              onChange={(e) => {
                setAgreedToTerms(e.target.checked)
                if (fieldErrors.terms) setFieldErrors((prev) => ({ ...prev, terms: undefined }))
              }}
              className="w-4 h-4 mt-0.5 rounded-md text-[#2D7B56] focus:ring-[#2D7B56]/30 border-[#E3EEE7] dark:border-[#2C3830] bg-[#FAF8F5] dark:bg-[#121713] cursor-pointer"
            />
            <span className="text-xs text-[#18352A]/70 dark:text-[#A1B0A4] leading-relaxed">
              {tAuth('portal.terms.agreeText')}{' '}
              <Link to="/about" target="_blank" className="font-semibold text-[#2D7B56] dark:text-[#4A9B6F] hover:underline underline-offset-2">
                {tAuth('portal.terms.termsOfService')}
              </Link>{' '}
              {tAuth('portal.terms.and')}{' '}
              <Link to="/about" target="_blank" className="font-semibold text-[#2D7B56] dark:text-[#4A9B6F] hover:underline underline-offset-2">
                {tAuth('portal.terms.privacyPolicy')}
              </Link>{' '}
              {tAuth('portal.terms.suffix')}
            </span>
          </label>
          {fieldErrors.terms && (
            <p className="text-xs text-rose-500 mt-1.5 pl-7 font-medium">{fieldErrors.terms}</p>
          )}
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isLoading}
          className={cn(
            'w-full mt-3 py-4 px-6 rounded-2xl bg-[#2D7B56] hover:bg-[#18352A] text-white font-bold text-sm tracking-wide shadow-lg shadow-[#2D7B56]/25 flex items-center justify-center gap-2.5 transition-all duration-300 hover:shadow-xl active:scale-[0.99] cursor-pointer',
            isLoading && 'opacity-70 cursor-not-allowed'
          )}
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-white" />
              <span>{tAuth('register.submitting')}</span>
            </>
          ) : (
            <>
              <span>{tAuth('register.submit')}</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      {/* Switch to Login footer */}
      <div className="relative z-10 pt-6 mt-6 border-t border-[#E3EEE7] dark:border-[#2C3830] text-center">
        <p className="text-xs text-[#18352A]/65 dark:text-[#A1B0A4]">
          {tAuth('register.hasAccount')}{' '}
          <Link
            to={ROUTES.LOGIN}
            state={{ from: fromState }}
            className="font-bold text-[#2D7B56] dark:text-[#4A9B6F] hover:text-[#18352A] dark:hover:text-white hover:underline transition-colors ml-1"
          >
            {tAuth('register.loginNow')}
          </Link>
        </p>

        {/* Subtle Trust Proof Footer */}
        <div className="mt-6 pt-5 border-t border-[#E3EEE7]/60 dark:border-[#2C3830]/60 flex items-center justify-center gap-6 text-[10px] uppercase font-bold tracking-wider text-[#18352A]/45 dark:text-[#A1B0A4]/50">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#2D7B56] dark:text-[#4A9B6F]" />
            256-bit SSL
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#2D7B56] dark:text-[#4A9B6F]" />
            Bảo mật 100%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <HeartHandshake className="w-3.5 h-3.5 text-[#D4A574]" />
            Hỗ trợ 24/7
          </span>
        </div>
      </div>
    </div>
  )
}
