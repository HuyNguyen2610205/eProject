import { useState, useRef } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/useAuth'
import { authService } from '@/services/authService'
import { ROUTES } from '@/routes/route-paths'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { toast } from 'sonner'
import {
  LogIn,
  UserPlus,
  UserRound,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  HeartHandshake,
  Leaf,
  Loader2,
} from 'lucide-react'
import axios from 'axios'
import { cn } from '@/utils/cn'
import { getRateLimitErrorMessage } from '@/utils/rateLimit'
import type { LoginCredentials } from '@/types/auth'

const demoAccounts = [
  { role: 'user', vi: 'Thành viên', en: 'Member', icon: UserRound },
  { role: 'philanthropist', vi: 'Nhà từ thiện', en: 'Philanthropist', icon: HeartHandshake },
  { role: 'admin', vi: 'Quản trị viên', en: 'Admin', icon: ShieldCheck },
] as const

function locationIsLocal() {
  return ['http://localhost:5173', 'http://localhost:15173'].includes(window.location.origin)
}

export function LoginPage() {
  const { t: tAuth, i18n } = useTranslation('auth')
  const isVi = i18n.language.startsWith('vi')

  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  // Lấy successMessage, email và nguồn redirect (nếu đến từ đăng ký hoặc luồng donate)
  const navState = location.state as {
    successMessage?: string
    email?: string
    requiresVerification?: boolean
    from?: { pathname: string; search?: string; hash?: string }
  } | null
  const successMessage = navState?.successMessage
  const fromState = navState?.from
  const isFromDonation = fromState?.pathname === ROUTES.DONATE || fromState?.pathname?.includes('/donate')

  const [email, setEmail] = useState(() => navState?.email || '')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const passwordInputRef = useRef<HTMLInputElement>(null)

  const [showResendPrompt, setShowResendPrompt] = useState<boolean>(Boolean(navState?.requiresVerification))
  const [isResendingVerification, setIsResendingVerification] = useState(false)

  const handleResendVerification = async () => {
    const cleanEmail = email.trim()
    if (!cleanEmail) {
      setErrorMessage(tAuth('register.validation.emailRequired'))
      return
    }
    setIsResendingVerification(true)
    try {
      await authService.resendVerificationEmail({ email: cleanEmail })
      toast.success(tAuth('login.resendVerificationSuccess'))
    } catch (err: unknown) {
      toast.error(getRateLimitErrorMessage(err, isVi) || tAuth('login.serverError'))
    } finally {
      setIsResendingVerification(false)
    }
  }

  const signIn = async (credentials: LoginCredentials) => {
    if (isSubmitting) return
    setErrorMessage(null)

    if (!('demoRole' in credentials) && (!credentials.email || !credentials.password)) {
      setErrorMessage(tAuth('login.requiredError'))
      return
    }

    setIsSubmitting(true)

    try {
      const result = await login(credentials)
      if (result === false) return

      // Quay lại trang yêu cầu đăng nhập hoặc về trang chủ khi đăng nhập trực tiếp.
      const targetUrl = fromState
        ? `${fromState.pathname}${fromState.search || ''}${fromState.hash || ''}`
        : ROUTES.HOME
      navigate(targetUrl, { replace: true })
    } catch (err: unknown) {
      const rateLimitMessage = getRateLimitErrorMessage(err, isVi)
      if (rateLimitMessage) {
        setErrorMessage(rateLimitMessage)
      } else if (axios.isAxiosError(err)) {
        const errorCodes = (err.response?.data as { errors?: string[] } | undefined)?.errors || []
        if (errorCodes.includes('EMAIL_NOT_CONFIRMED')) {
          setShowResendPrompt(true)
        }
        if (err.code === 'ERR_NETWORK') {
          setErrorMessage(tAuth('login.networkError'))
        } else if (err.response?.status && err.response.status >= 500) {
          setErrorMessage(tAuth('login.serverError'))
        } else if (errorCodes.includes('EMAIL_NOT_CONFIRMED')) {
          setErrorMessage(tAuth('login.emailNotConfirmed'))
        } else if (isVi && err.response?.data?.message) {
          setErrorMessage(err.response.data.message)
        } else {
          setErrorMessage(tAuth('login.invalidCredentials'))
        }
      } else if (isVi && err instanceof Error) {
        setErrorMessage(err.message)
      } else {
        setErrorMessage(tAuth('login.invalidCredentials'))
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="relative bg-white dark:bg-[#1A221C] rounded-[32px] p-8 sm:p-11 shadow-2xl border border-[#E3EEE7]/90 dark:border-[#2C3830] transition-colors overflow-hidden">
      {/* Botanical ambient gradient blur */}
      <div className="absolute -top-20 -right-20 w-48 h-48 bg-[#2D7B56]/10 dark:bg-[#4A9B6F]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-20 -left-20 w-48 h-48 bg-[#D4A574]/10 rounded-full blur-3xl pointer-events-none" />

      {/* Tab Segmented Control */}
      <div className="relative z-10 flex items-center p-1.5 bg-[#F0F6F2] dark:bg-[#121713] rounded-2xl mb-8 border border-[#E3EEE7] dark:border-[#2C3830]">
        <Link
          to={ROUTES.LOGIN}
          className="flex-1 py-3 px-4 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-300 flex items-center justify-center gap-2 bg-[#2D7B56] text-white shadow-md shadow-[#2D7B56]/20"
        >
          <LogIn className="w-4 h-4 text-white" />
          <span>{tAuth('portal.tabs.login')}</span>
        </Link>
        <Link
          to={ROUTES.REGISTER}
          state={{ from: fromState }}
          className="flex-1 py-3 px-4 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-300 flex items-center justify-center gap-2 text-[#18352A]/60 dark:text-[#A1B0A4] hover:text-[#18352A] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5"
        >
          <UserPlus className="w-4 h-4 text-current" />
          <span>{tAuth('portal.tabs.register')}</span>
        </Link>
      </div>

      {/* Header Info */}
      <div className="relative z-10 mb-8">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2D7B56]/10 dark:bg-[#4A9B6F]/15 text-[#2D7B56] dark:text-[#4A9B6F] text-[11px] font-bold uppercase tracking-wider mb-3">
          <Leaf className="w-3.5 h-3.5" />
          <span>Rooted Together</span>
        </div>
        <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#18352A] dark:text-[#ECF2EA] tracking-tight leading-tight">
          {tAuth('login.title')}
        </h2>
        <p className="text-sm text-[#18352A]/70 dark:text-[#A1B0A4] mt-2 font-normal leading-relaxed">
          {tAuth('login.description')}
        </p>
      </div>

      {import.meta.env.DEV && import.meta.env.VITE_LOCAL_DEMO === 'true' && locationIsLocal() && (
        <fieldset data-demo-login disabled={isSubmitting} className="relative z-10 mb-6 border-b border-[#E3EEE7] pb-5 dark:border-[#354539]">
          <legend className="mb-3 text-sm font-semibold text-[#18352A] dark:text-[#ECF2EA]">
            {isVi ? 'Đăng nhập nhanh · Bản demo' : 'Quick sign-in · Local demo'}
          </legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {demoAccounts.map(({ role, vi, en, icon: Icon }) => (
              <button
                key={role}
                type="button"
                onClick={() => signIn({ demoRole: role })}
                className="flex min-w-0 sm:flex-col items-center justify-center gap-2 rounded-xl border border-[#CDE3D5] bg-[#F0F6F2] px-1 py-3 text-xs font-semibold text-[#205A40] transition-colors hover:border-[#2D7B56] hover:bg-[#E0F1E6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D7B56] disabled:opacity-60 dark:border-[#395843] dark:bg-[#21382B] dark:text-[#D3EDDA] dark:hover:bg-[#30543D] [overflow-wrap:anywhere]"
              >
                <Icon aria-hidden="true" className="size-5" />
                {isVi ? vi : en}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <form onSubmit={event => {
        event.preventDefault()
        void signIn({ email: email.trim(), password, rememberMe })
      }} className="relative z-10 space-y-5">
        {/* Donation Prompt Alert */}
        {isFromDonation && !errorMessage && !successMessage && (
          <Alert className="rounded-2xl border-forest/30 bg-forest/10 text-ink dark:text-cream">
            <HeartHandshake className="w-4 h-4 text-forest dark:text-leaf" />
            <AlertDescription className="text-xs font-semibold text-forest dark:text-leaf">
              {isVi
                ? 'Vui lòng đăng nhập hoặc tạo tài khoản để hoàn tất quyên góp cho chiến dịch.'
                : 'Please sign in or create an account to complete your donation.'}
            </AlertDescription>
          </Alert>
        )}

        {/* Success Alert */}
        {successMessage && !errorMessage && (
          <Alert variant="success" role="status" className="rounded-2xl border-[#4A9B6F]/40 bg-[#4A9B6F]/10 text-[#18352A] dark:text-[#ECF2EA]">
            <ShieldCheck className="w-4 h-4 text-[#4A9B6F]" />
            <AlertDescription className="text-xs font-medium">{successMessage}</AlertDescription>
          </Alert>
        )}

        {/* Error Alert */}
        {errorMessage && (
          <Alert variant="destructive" role="alert" className="rounded-2xl">
            <AlertDescription className="text-xs font-medium">{errorMessage}</AlertDescription>
          </Alert>
        )}

        {showResendPrompt && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E3EEE7] dark:border-[#2C3830] bg-[#F0F6F2] dark:bg-[#121713] px-4 py-2.5 text-xs">
            <span className="text-[#18352A]/80 dark:text-[#A1B0A4]">
              {tAuth('login.emailNotConfirmed')}
            </span>
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={isResendingVerification}
              className="shrink-0 font-bold text-[#2D7B56] dark:text-[#4A9B6F] hover:underline cursor-pointer disabled:opacity-50"
            >
              {isResendingVerification
                ? tAuth('login.resendVerificationSending')
                : tAuth('login.resendVerificationAction')}
            </button>
          </div>
        )}

        {/* Email Address */}
        <div>
          <label htmlFor="email" className="block text-xs font-bold text-[#18352A] dark:text-[#ECF2EA] mb-2 uppercase tracking-wider">
            {tAuth('login.emailLabel')} <span className="text-rose-500">*</span>
          </label>
          <div className="relative group">
            <span className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none text-[#18352A]/40 dark:text-[#A1B0A4]/60 group-focus-within:text-[#2D7B56] dark:group-focus-within:text-[#4A9B6F] transition-colors">
              <Mail className="w-4 h-4" />
            </span>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              disabled={isSubmitting}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                if (errorMessage) setErrorMessage(null)
              }}
              placeholder={tAuth('login.emailPlaceholder')}
              className="w-full pl-11 pr-4 py-3.5 rounded-2xl border border-[#E3EEE7] dark:border-[#2C3830] bg-[#FAF8F5]/80 dark:bg-[#121713] text-[#18352A] dark:text-[#ECF2EA] placeholder:text-[#18352A]/35 dark:placeholder:text-[#A1B0A4]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#2D7B56]/20 focus:border-[#2D7B56] transition-all duration-200 shadow-xs"
            />
          </div>
        </div>

        {/* Password */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="password" className="block text-xs font-bold text-[#18352A] dark:text-[#ECF2EA] uppercase tracking-wider">
              {tAuth('login.passwordLabel')} <span className="text-rose-500">*</span>
            </label>
            <Link
              to={ROUTES.FORGOT_PASSWORD}
              className="text-xs font-bold text-[#2D7B56] dark:text-[#4A9B6F] hover:text-[#18352A] dark:hover:text-white hover:underline transition-colors"
            >
              {tAuth('login.forgotPassword')}
            </Link>
          </div>
          <div className="relative group">
            <span className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none text-[#18352A]/40 dark:text-[#A1B0A4]/60 group-focus-within:text-[#2D7B56] dark:group-focus-within:text-[#4A9B6F] transition-colors">
              <Lock className="w-4 h-4" />
            </span>
            <input
              ref={passwordInputRef}
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              disabled={isSubmitting}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                if (errorMessage) setErrorMessage(null)
              }}
              placeholder={tAuth('login.passwordPlaceholder')}
              className="w-full pl-11 pr-12 py-3.5 rounded-2xl border border-[#E3EEE7] dark:border-[#2C3830] bg-[#FAF8F5]/80 dark:bg-[#121713] text-[#18352A] dark:text-[#ECF2EA] placeholder:text-[#18352A]/35 dark:placeholder:text-[#A1B0A4]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#2D7B56]/20 focus:border-[#2D7B56] transition-all duration-200 shadow-xs"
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
        </div>

        {/* Remember Me Checkbox */}
        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded-md text-[#2D7B56] focus:ring-[#2D7B56]/30 border-[#E3EEE7] dark:border-[#2C3830] bg-[#FAF8F5] dark:bg-[#121713] cursor-pointer"
            />
            <span className="text-xs font-medium text-[#18352A]/75 dark:text-[#A1B0A4]">
              {tAuth('portal.rememberMe')}
            </span>
          </label>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isSubmitting}
          className={cn(
            'w-full mt-3 py-4 px-6 rounded-2xl bg-[#2D7B56] hover:bg-[#18352A] text-white font-bold text-sm tracking-wide shadow-lg shadow-[#2D7B56]/25 flex items-center justify-center gap-2.5 transition-all duration-300 hover:shadow-xl active:scale-[0.99] cursor-pointer',
            isSubmitting && 'opacity-70 cursor-not-allowed'
          )}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-white" />
              <span>{tAuth('login.submitting')}</span>
            </>
          ) : (
            <>
              <span>{tAuth('login.submit')}</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      {/* Switch to Register footer */}
      <div className="relative z-10 pt-6 mt-6 border-t border-[#E3EEE7] dark:border-[#2C3830] text-center">
        <p className="text-xs text-[#18352A]/65 dark:text-[#A1B0A4]">
          {tAuth('login.noAccount')}{' '}
          <Link
            to={ROUTES.REGISTER}
            state={{ from: fromState }}
            className="font-bold text-[#2D7B56] dark:text-[#4A9B6F] hover:text-[#18352A] dark:hover:text-white hover:underline transition-colors ml-1"
          >
            {tAuth('login.registerNow')}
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
