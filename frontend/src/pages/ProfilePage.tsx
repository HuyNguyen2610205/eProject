import React, { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/useAuth'
import { HISTORY_PAGE_SIZE, useMyDonationHistoryQuery } from '@/donations/useDonationsQuery'
import { useMyRegistrationsQuery } from '@/pages/programmes/useProgrammesQuery'
import { hasReceipt } from '@/donations/donationReceipt'
import { donationStatusLabel, registrationStatusLabel } from '@/i18n/statusTranslation'
import { DonationReceipt } from '@/components/donation/DonationReceipt'
import { ErrorState } from '@/components/common/ErrorState'
import { authService } from '@/services/authService'
import { ROUTES } from '@/routes/route-paths'
import { toast } from 'sonner'
import axios from 'axios'
import { formatCurrency, formatDate } from '@/utils/format'
import { cn } from '@/utils/cn'
import { validatePasswordPolicy } from '@/pages/auth/passwordPolicy'
import {
  RefreshCw,
  LogOut,
  User,
  KeyRound,
  Loader2,
  CheckCircle2,
  BadgeCheck,
  Briefcase,
  Phone,
  CalendarCheck,
  Wallet,
  Sparkles,
  Shield,
  Calendar,
  LifeBuoy,
  Receipt,
  FileText,
  HeartHandshake,
  CalendarDays,
  Compass,
  MapPin,
  Clock,
  ArrowRight,
  Check,
  Download,
} from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { PasswordInput } from '@/components/ui/password-input'

/** Lấy chữ cái đầu của tối đa 2 từ đầu tiên để hiển thị avatar định danh */
function getInitials(fullName?: string | null): string {
  if (!fullName) return 'RT'
  const parts = fullName.trim().split(/\s+/).slice(0, 2)
  return parts.map((p) => p.charAt(0).toUpperCase()).join('') || 'RT'
}

/** Màu sắc badge trạng thái giao dịch quyên góp */
const REGISTRATION_STATUS_STYLES: Record<string, string> = {
  Approved: 'bg-[#4A9B6F]/15 text-[#2D7B56] dark:text-[#4A9B6F] border border-[#4A9B6F]/30',
  Pending: 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30',
  Rejected: 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30',
}

const DONATION_STATUS_STYLES: Record<string, string> = {
  Successful: 'border-[#4A9B6F]/40 bg-[#4A9B6F]/15 text-[#2D7B56] dark:text-[#4A9B6F]',
  Pending: 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-400',
  Failed: 'border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-400',
}

export function ProfilePage() {
  const { t, i18n } = useTranslation(['profile', 'common'])

  function getApiErrorMessage(err: unknown, fallback: string) {
    if (!axios.isAxiosError(err)) return fallback
    if (!err.response || err.response.status >= 500) return t('serviceUnavailable')
    // The API currently returns profile validation messages in Vietnamese.
    if (!i18n.language.startsWith('vi')) return fallback
    const { message, errors } = err.response.data ?? {}
    return (Array.isArray(errors) && errors.join(' | ')) || message || fallback
  }

  const { user, refreshProfile, updateUser, logout } = useAuth()
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const navigate = useNavigate()

  // Queries cho lịch sử quyên góp & sự kiện
  const [page, setPage] = useState(1)
  const [receiptId, setReceiptId] = useState<string | null>(null)
  const history = useMyDonationHistoryQuery(user?.userId, page)
  const { isLoading: isLoadingDonations, error: donationsError } = history
  const donations = history.isSuccess ? history.data.items : []
  const stats = history.isSuccess ? history.data.summary : undefined
  const pages = stats ? Math.ceil(stats.totalCount / HISTORY_PAGE_SIZE) : 0
  const receipt = donations.find(d => d.id === receiptId && hasReceipt(d))
  const events = useMyRegistrationsQuery(user?.userId)
  const { data: registrations = [], isLoading: isLoadingRegistrations, error: registrationsError } = events

  // Tab hiện hành: 'account' | 'donations' | 'events'
  const [activeTab, setActiveTab] = useState<'account' | 'donations' | 'events'>('account')

  // Form State: Thông tin cá nhân
  const [fullName, setFullName] = useState(user?.fullName ?? '')
  const [occupation, setOccupation] = useState(user?.occupation ?? '')
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber ?? '')
  const [isSubmittingProfile, setIsSubmittingProfile] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)
  const profileSuccessToastShown = React.useRef(false)

  // Form State: Đổi mật khẩu
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [isSubmittingPassword, setIsSubmittingPassword] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null)

  // Đồng bộ dữ liệu form khi hồ sơ được làm mới
  useEffect(() => {
    setFullName(user?.fullName ?? '')
    setOccupation(user?.occupation ?? '')
    setPhoneNumber(user?.phoneNumber ?? '')
  }, [user?.fullName, user?.occupation, user?.phoneNumber])

  const joinedAt = user?.createdAt ? new Date(user.createdAt) : null
  const memberSince = joinedAt && Number.isFinite(joinedAt.getTime())
    ? t('memberSinceFormat', {
        month: String(joinedAt.getMonth() + 1).padStart(2, '0'),
        year: joinedAt.getFullYear(),
      })
    : t('notUpdated')

  const handleRefresh = async () => {
    setIsRefreshing(true)
    try {
      await Promise.all([
        refreshProfile(),
        history.refetch({ throwOnError: true }),
        events.refetch({ throwOnError: true }),
      ])
      toast.success(t('refreshed'))
    } catch {
      toast.error(t('refreshError'))
    } finally {
      setIsRefreshing(false)
    }
  }

  const handleLogout = async () => {
    setIsLoggingOut(true)
    try {
      await logout()
      navigate(ROUTES.LOGIN, { replace: true })
    } finally {
      setIsLoggingOut(false)
    }
  }

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setProfileError(null)
    profileSuccessToastShown.current = false

    if (!fullName.trim()) {
      setProfileError(t('personalInfo.nameRequired', { defaultValue: 'Vui lòng nhập họ và tên.' }))
      return
    }
    const phone = phoneNumber.trim()
    if (phone && (!/^\+?[0-9][0-9\s-]*$/.test(phone) || !/^[0-9]{8,15}$/.test(phone.replace(/\D/g, '')) || phone.length > 20)) {
      setProfileError(t('personalInfo.invalidPhone', { defaultValue: 'Số điện thoại không hợp lệ (8–15 chữ số).' }))
      return
    }

    setIsSubmittingProfile(true)
    try {
      const response = await authService.updateProfile({
        fullName: fullName.trim(),
        occupation: occupation.trim() || undefined,
        phoneNumber: phone || undefined,
      })

      if (response.success) {
        if (response.data) {
          updateUser({
            fullName: response.data.fullName,
            phoneNumber: response.data.phoneNumber ?? null,
            occupation: response.data.occupation ?? null,
            avatarUrl: response.data.avatarUrl ?? null,
          })
        }
        void refreshProfile().catch(() => toast.error(t('refreshError')))
        if (!profileSuccessToastShown.current) {
          profileSuccessToastShown.current = true
          toast.success(t('personalInfo.success'))
        }
      } else {
        setProfileError(t('personalInfo.failed'))
      }
    } catch (err: unknown) {
      setProfileError(getApiErrorMessage(err, t('personalInfo.failed')))
    } finally {
      setIsSubmittingProfile(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPasswordError(null)
    setPasswordSuccess(null)

    if (!currentPassword) {
      setPasswordError(t('changePassword.currentRequired', { defaultValue: 'Vui lòng nhập mật khẩu hiện tại.' }))
      return
    }
    const passwordCheck = validatePasswordPolicy(newPassword)
    if (!passwordCheck.valid) {
      const profileErrorMap = {
        required: t('changePassword.newRequired', { defaultValue: 'Vui lòng nhập mật khẩu mới.' }),
        tooShort: t('changePassword.tooShort', { defaultValue: 'Mật khẩu mới phải có ít nhất 8 ký tự.' }),
        needLower: t('changePassword.needLower', { defaultValue: 'Mật khẩu mới phải chứa ít nhất một chữ cái thường (a-z).' }),
        needUpper: t('changePassword.needUpper', { defaultValue: 'Mật khẩu mới phải chứa ít nhất một chữ cái hoa (A-Z).' }),
        needNumber: t('changePassword.needNumber', { defaultValue: 'Mật khẩu mới phải chứa ít nhất một chữ số (0-9).' }),
        needSpecial: t('changePassword.needSpecial', { defaultValue: 'Mật khẩu mới phải chứa ít nhất một ký tự đặc biệt.' }),
        tooCommon: t('changePassword.tooCommon', { defaultValue: 'Mật khẩu mới quá phổ biến. Vui lòng chọn mật khẩu mạnh hơn.' }),
      } as const
      if (passwordCheck.errorKey) {
        setPasswordError(profileErrorMap[passwordCheck.errorKey])
      }
      return
    }
    if (newPassword === currentPassword) {
      setPasswordError(t('changePassword.sameAsCurrent', { defaultValue: 'Mật khẩu mới không được trùng với mật khẩu hiện tại.' }))
      return
    }
    if (!confirmNewPassword) {
      setPasswordError(t('changePassword.confirmRequired', { defaultValue: 'Vui lòng xác nhận mật khẩu mới.' }))
      return
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError(t('changePassword.notMatch', { defaultValue: 'Mật khẩu xác nhận không khớp với mật khẩu mới.' }))
      return
    }

    setIsSubmittingPassword(true)

    try {
      const response = await authService.changePassword({
        currentPassword,
        newPassword,
        confirmNewPassword,
      })

      if (response.success) {
        const msg = t('changePassword.successMessage')
        setPasswordSuccess(msg)
        setCurrentPassword('')
        setNewPassword('')
        setConfirmNewPassword('')

        // BIZ-21: Xóa Access Token trong memory và điều hướng về Login yêu cầu đăng nhập lại
        await logout()
        toast.success(msg)
        navigate(ROUTES.LOGIN, { replace: true })
      } else {
        setPasswordError(t('changePassword.failed'))
      }
    } catch (err: unknown) {
      setPasswordError(getApiErrorMessage(err, t('changePassword.failed')))
    } finally {
      setIsSubmittingPassword(false)
    }
  }

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto py-16 text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#2D7B56] mb-3" />
        <p className="text-sm text-[#18352A]/60 dark:text-[#A1B0A4]">{t('loading')}</p>
      </div>
    )
  }

  const isUserAdmin = (user.roles ?? []).some((r) => r.toLowerCase() === 'admin')
  const isUserPhilanthropist = (user.roles ?? []).some((r) => r.toLowerCase() === 'philanthropist')

  return (
    <div className="max-w-7xl mx-auto font-sans pb-12">
      
      {/* Top Header Bar & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E3EEE7] dark:border-[#2C3830]">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#18352A]/50 dark:text-[#A1B0A4] mb-1">
            <Link to={ROUTES.HOME} className="hover:text-[#2D7B56] transition-colors">{t('nav.home', { ns: 'common', defaultValue: 'Trang chủ' })}</Link>
            <span>/</span>
            <span className="text-[#2D7B56] dark:text-[#4A9B6F] font-bold">{t('title')}</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#18352A] dark:text-[#ECF2EA]">
            {t('title')}
          </h1>
          <p className="text-sm text-[#18352A]/65 dark:text-[#A1B0A4] mt-0.5">
            {t('subtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleRefresh}
            aria-label={t('actions.refresh', { ns: 'common' })}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E3EEE7] dark:border-[#2C3830] hover:border-[#2D7B56]/50 bg-white dark:bg-[#1A221C] text-xs font-semibold text-[#18352A] dark:text-[#ECF2EA] transition-all shadow-xs cursor-pointer"
          >
            <RefreshCw className={cn('w-3.5 h-3.5 text-[#2D7B56]', isRefreshing && 'animate-spin')} />
            <span className="hidden sm:inline">{t('actions.refresh', { ns: 'common' })}</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/50 text-xs font-semibold transition-all shadow-xs cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t('nav.logout', { ns: 'common' })}</span>
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* WELCOME HERO BANNER (Top Banner with Gradient & Glows)   */}
      {/* ======================================================== */}
      <div className="relative rounded-3xl bg-gradient-to-r from-[#18352A] via-[#254A3C] to-[#2D7B56] text-white p-6 sm:p-10 my-8 overflow-hidden shadow-warm">
        {/* Ambient Botanical Glows */}
        <div className="absolute -top-24 -right-24 w-80 h-80 bg-[#D4A574]/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-64 h-64 bg-[#3D8E67]/20 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="min-w-0 space-y-2 [overflow-wrap:anywhere]">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm border border-white/15 text-[#E2BD96] text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-[#D4A574]" />
              <span>{t('hero.badge')}</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-4xl font-bold tracking-tight text-white">
              {t('hero.greeting', { name: user.fullName || t('cardFallbackName') })}
            </h2>
            <p className="text-sm sm:text-base text-[#F0F6F2]/85 max-w-xl font-normal leading-relaxed">
              {t('hero.subtitle')}
            </p>
          </div>

          {/* Quick Stat Group */}
          <div className="grid grid-cols-2 gap-3 text-center [overflow-wrap:anywhere] sm:grid-cols-3 lg:w-[45%] lg:shrink-0">
            <div className="col-span-2 rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur-md sm:col-span-1">
              <span className="text-xs text-[#E3EEE7]/75 block font-medium">{t('hero.totalDonated')}</span>
              <span className="font-serif text-2xl font-bold text-[#E2BD96] block mt-0.5">
                {stats ? formatCurrency(stats.totalAmount) : '—'}
              </span>
            </div>

            <div className="rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur-md">
              <span className="text-xs text-[#E3EEE7]/75 block font-medium">{t('hero.campaignsCount')}</span>
              <span className="font-serif text-2xl font-bold text-white block mt-0.5">
                {stats?.campaignCount ?? '—'}
              </span>
            </div>

            <div className="rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur-md">
              <span className="text-xs text-[#E3EEE7]/75 block font-medium">{t('hero.badgesCount')}</span>
              <span className="font-serif text-2xl font-bold text-emerald-200 block mt-0.5">
                {stats ? (stats.totalAmount > 500 ? 3 : stats.totalAmount > 0 ? 2 : 1) : '—'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* MAIN 12-COLUMN LAYOUT GRID                               */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* ======================================================== */}
        {/* LEFT COLUMN: Identity & Giving Milestone (4 of 12)       */}
        {/* ======================================================== */}
        <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
          
          {/* Main Identity Summary Card */}
          <div className="bg-white dark:bg-[#1A221C] rounded-3xl p-6 sm:p-8 shadow-warm border border-[#E3EEE7] dark:border-[#2C3830] text-center relative overflow-hidden">
            {/* Top Decorative Color Stripe */}
            <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-[#2D7B56] via-[#4A9B6F] to-[#D4A574]" />

            {/* Avatar with Verified Status */}
            <div className="relative inline-block mx-auto mt-2">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.fullName || 'User'}
                  className="w-28 h-28 rounded-full object-cover mx-auto ring-8 ring-[#E3EEE7] dark:ring-[#202A24] border-4 border-white dark:border-[#1A221C] shadow-md"
                />
              ) : (
                <div
                  className="w-28 h-28 rounded-full mx-auto flex items-center justify-center font-serif text-3xl font-bold text-white bg-[#2D7B56] ring-8 ring-[#E3EEE7] dark:ring-[#202A24] border-4 border-white dark:border-[#1A221C] shadow-md"
                >
                  {getInitials(user.fullName)}
                </div>
              )}
              {user.emailConfirmed && (
                <span
                  className="absolute bottom-1 right-1 w-7 h-7 rounded-full bg-[#4A9B6F] text-white grid place-items-center ring-2 ring-white dark:ring-[#1A221C] shadow-sm"
                  title={t('verifiedEmail')}
                >
                  <Check className="w-4 h-4 font-bold" />
                </span>
              )}
            </div>

            {/* Full Name & Confirmed Email */}
            <h2 className="font-serif text-2xl font-bold text-[#18352A] dark:text-[#ECF2EA] mt-4 break-words">
              {user.fullName || t('cardFallbackName')}
            </h2>

            <div className="flex items-center justify-center gap-1.5 mt-1 text-xs text-[#18352A]/70 dark:text-[#A1B0A4]">
              <span>{user.email}</span>
              {user.emailConfirmed && (
                <BadgeCheck className="w-4 h-4 text-[#2D7B56] dark:text-[#4A9B6F]" />
              )}
            </div>

            {/* Role Badge */}
            <div className="flex flex-col items-center justify-center gap-2 mt-3.5">
              {isUserAdmin ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E3EEE7] dark:bg-[#202A24] text-[#2D7B56] dark:text-[#E3EEE7] text-xs font-bold uppercase tracking-wider">
                  <Shield className="w-3.5 h-3.5 text-[#2D7B56]" />
                  <span>{t('identity.admin')}</span>
                </span>
              ) : isUserPhilanthropist ? (
                <div className="flex flex-col items-center gap-1.5">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-r from-amber-100 to-amber-200 dark:from-amber-950/60 dark:to-amber-900/60 text-amber-900 dark:text-amber-200 text-xs font-bold uppercase tracking-wider border border-amber-300 dark:border-amber-700 shadow-xs">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>{t('identity.philanthropist')}</span>
                  </span>
                  <Link
                    to={ROUTES.PHILANTHROPIST_HUB}
                    className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 hover:underline flex items-center gap-1"
                  >
                    <span>{t('identity.openHub')}</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1.5">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E3EEE7] dark:bg-[#202A24] text-[#2D7B56] dark:text-[#E3EEE7] text-xs font-bold uppercase tracking-wider">
                    <Shield className="w-3.5 h-3.5" />
                    <span>{t('identity.officialMember')}</span>
                  </span>
                  <Link
                    to={ROUTES.PHILANTHROPIST_REGISTER}
                    className="text-[11px] font-semibold text-[#D4A574] hover:text-[#2D7B56] dark:hover:text-[#4A9B6F] hover:underline flex items-center gap-1 transition-colors"
                  >
                    <span>{t('identity.apply')}</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              )}
            </div>

            {/* Profile Attributes List */}
            <dl className="mt-6 pt-6 border-t border-[#E3EEE7] dark:border-[#2C3830] space-y-3.5 text-xs text-left">
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-2 text-[#18352A]/60 dark:text-[#A1B0A4]">
                  <Briefcase className="w-4 h-4 text-[#D4A574]" />
                  <span>{t('occupation')}:</span>
                </dt>
                <dd className="font-semibold text-[#18352A] dark:text-[#ECF2EA]">
                  {user.occupation || t('notUpdated')}
                </dd>
              </div>

              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-2 text-[#18352A]/60 dark:text-[#A1B0A4]">
                  <Phone className="w-4 h-4 text-[#D4A574]" />
                  <span>{t('phoneNumber')}:</span>
                </dt>
                <dd className="font-semibold text-[#18352A] dark:text-[#ECF2EA]">
                  {user.phoneNumber || t('notUpdated')}
                </dd>
              </div>

              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-2 text-[#18352A]/60 dark:text-[#A1B0A4]">
                  <Calendar className="w-4 h-4 text-[#D4A574]" />
                  <span>{t('identity.joinDate')}:</span>
                </dt>
                <dd className="font-semibold text-[#18352A] dark:text-[#ECF2EA]">
                  {memberSince}
                </dd>
              </div>
            </dl>

            {/* Quick Action: Edit Profile */}
            <button
              type="button"
              onClick={() => setActiveTab('account')}
              className="mt-6 w-full py-2.5 px-4 rounded-xl border border-[#E3EEE7] dark:border-[#2C3830] hover:border-[#2D7B56] text-xs font-bold text-[#2D7B56] dark:text-[#4A9B6F] hover:bg-[#2D7B56] hover:text-white transition-all duration-200 cursor-pointer flex items-center justify-center gap-2"
            >
              <User className="w-4 h-4" />
              <span>{t('identity.editProfile')}</span>
            </button>
          </div>

          {/* Need Assistance Card */}
          <div className="bg-[#2D7B56]/5 dark:bg-[#2D7B56]/10 rounded-3xl p-5 border border-[#2D7B56]/20 flex items-start gap-3.5">
            <span className="w-9 h-9 rounded-xl bg-[#2D7B56] text-white grid place-items-center shrink-0">
              <LifeBuoy className="w-5 h-5 text-white" />
            </span>
            <div>
              <h3 className="text-xs font-bold text-[#18352A] dark:text-[#ECF2EA] uppercase tracking-wider">
                {t('identity.supportTitle')}
              </h3>
              <p className="text-xs text-[#18352A]/70 dark:text-[#A1B0A4] mt-1 leading-relaxed">
                {t('identity.supportDesc')}
              </p>
              <Link
                to={ROUTES.CONTACT}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#2D7B56] dark:text-[#4A9B6F] hover:underline mt-2"
              >
                <span>{t('identity.contactSupport')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

        </aside>

        {/* ======================================================== */}
        {/* RIGHT COLUMN: Segmented Tabs & Content Hub (8 of 12)    */}
        {/* ======================================================== */}
        <div className="lg:col-span-8 space-y-6">
          
          {/* Segmented Tab Navigation Bar */}
          <div className="flex items-center p-1.5 bg-white dark:bg-[#1A221C] rounded-2xl border border-[#E3EEE7] dark:border-[#2C3830] shadow-xs overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('account')}
              className={cn(
                'flex-1 min-w-[130px] py-3 px-4 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer',
                activeTab === 'account'
                  ? 'bg-[#2D7B56] text-white shadow-md shadow-[#2D7B56]/20'
                  : 'text-[#18352A]/70 dark:text-[#A1B0A4] hover:bg-[#E3EEE7] dark:hover:bg-[#202A24]'
              )}
            >
              <User className="w-4 h-4" />
              <span>{t('tabs.account')}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('donations')}
              className={cn(
                'flex-1 min-w-[130px] py-3 px-4 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer',
                activeTab === 'donations'
                  ? 'bg-[#2D7B56] text-white shadow-md shadow-[#2D7B56]/20'
                  : 'text-[#18352A]/70 dark:text-[#A1B0A4] hover:bg-[#E3EEE7] dark:hover:bg-[#202A24]'
              )}
            >
              <Wallet className="w-4 h-4" />
              <span>{t('tabs.donations')}</span>
              {stats && stats.totalCount > 0 && (
                <span className="ml-1 px-1.5 py-0.2 rounded-full bg-white/20 text-[10px]">
                  {stats.totalCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('events')}
              className={cn(
                'flex-1 min-w-[130px] py-3 px-4 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer',
                activeTab === 'events'
                  ? 'bg-[#2D7B56] text-white shadow-md shadow-[#2D7B56]/20'
                  : 'text-[#18352A]/70 dark:text-[#A1B0A4] hover:bg-[#E3EEE7] dark:hover:bg-[#202A24]'
              )}
            >
              <CalendarCheck className="w-4 h-4" />
              <span>{t('tabs.events')}</span>
              {registrations.length > 0 && (
                <span className="ml-1 px-1.5 py-0.2 rounded-full bg-white/20 text-[10px]">
                  {registrations.length}
                </span>
              )}
            </button>
          </div>

          {/* ======================================================== */}
          {/* TAB 1: ACCOUNT & SECURITY                                */}
          {/* ======================================================== */}
          {activeTab === 'account' && (
            <div className="space-y-6">
              
              {/* 1.1 Personal Information Card */}
              <div className="bg-white dark:bg-[#1A221C] rounded-3xl p-6 sm:p-8 shadow-warm border border-[#E3EEE7] dark:border-[#2C3830]">
                <div className="flex items-center justify-between pb-4 border-b border-[#E3EEE7] dark:border-[#2C3830] mb-6">
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-2xl bg-[#2D7B56]/10 text-[#2D7B56] grid place-items-center">
                      <User className="w-5 h-5" />
                    </span>
                    <div>
                      <h3 className="font-serif text-xl font-bold text-[#18352A] dark:text-[#ECF2EA]">
                        {t('personalInfo.title')}
                      </h3>
                      <p className="text-xs text-[#18352A]/65 dark:text-[#A1B0A4] mt-0.5">
                        {t('personalInfo.description')}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs text-[#2D7B56] bg-[#2D7B56]/10 px-3 py-1 rounded-full font-bold">
                    {t('personalInfo.badge')}
                  </span>
                </div>

                <form onSubmit={handleUpdateProfile} className="space-y-4">
                  {profileError && (
                    <Alert variant="destructive" className="rounded-xl">
                      <AlertDescription className="text-xs font-medium">{profileError}</AlertDescription>
                    </Alert>
                  )}

                  {/* Full Name */}
                  <div>
                    <label htmlFor="prof-fullname" className="block text-xs font-bold text-[#18352A] dark:text-[#ECF2EA] mb-1.5 uppercase tracking-wider">
                      {t('personalInfo.fullNameLabel')} <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-[#18352A]/40 dark:text-[#A1B0A4]/60">
                        <User className="w-4 h-4" />
                      </span>
                      <input
                        id="prof-fullname"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={t('personalInfo.fullNamePlaceholder')}
                        disabled={isSubmittingProfile}
                        required
                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#E3EEE7] dark:border-[#2C3830] bg-[#FAF8F5] dark:bg-[#121713] text-[#18352A] dark:text-[#ECF2EA] placeholder:text-[#18352A]/40 dark:placeholder:text-[#A1B0A4]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#2D7B56]/30 focus:border-[#2D7B56] transition-all"
                      />
                    </div>
                  </div>

                  {/* 2-column: Occupation & Phone */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="prof-occupation" className="block text-xs font-bold text-[#18352A] dark:text-[#ECF2EA] mb-1.5 uppercase tracking-wider">
                        {t('personalInfo.occupationLabel')}
                      </label>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-[#18352A]/40 dark:text-[#A1B0A4]/60">
                          <Briefcase className="w-4 h-4" />
                        </span>
                        <input
                          id="prof-occupation"
                          type="text"
                          value={occupation}
                          onChange={(e) => setOccupation(e.target.value)}
                          placeholder={t('personalInfo.occupationPlaceholder')}
                          disabled={isSubmittingProfile}
                          className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#E3EEE7] dark:border-[#2C3830] bg-[#FAF8F5] dark:bg-[#121713] text-[#18352A] dark:text-[#ECF2EA] placeholder:text-[#18352A]/40 dark:placeholder:text-[#A1B0A4]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#2D7B56]/30 focus:border-[#2D7B56] transition-all"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="prof-phone" className="block text-xs font-bold text-[#18352A] dark:text-[#ECF2EA] mb-1.5 uppercase tracking-wider">
                        {t('personalInfo.phoneLabel')}
                      </label>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-[#18352A]/40 dark:text-[#A1B0A4]/60">
                          <Phone className="w-4 h-4" />
                        </span>
                        <input
                          id="prof-phone"
                          type="tel"
                          value={phoneNumber}
                          onChange={(e) => setPhoneNumber(e.target.value)}
                          placeholder={t('personalInfo.phonePlaceholder')}
                          disabled={isSubmittingProfile}
                          className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#E3EEE7] dark:border-[#2C3830] bg-[#FAF8F5] dark:bg-[#121713] text-[#18352A] dark:text-[#ECF2EA] placeholder:text-[#18352A]/40 dark:placeholder:text-[#A1B0A4]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#2D7B56]/30 focus:border-[#2D7B56] transition-all"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Readonly Email */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="prof-email" className="block text-xs font-bold text-[#18352A] dark:text-[#ECF2EA] uppercase tracking-wider">
                        {t('personalInfo.emailLabel')}
                      </label>
                      <span className="text-[11px] font-semibold text-[#2D7B56] dark:text-[#4A9B6F] flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{t('verifiedEmail')}</span>
                      </span>
                    </div>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-[#18352A]/40 dark:text-[#A1B0A4]/60">
                        <Receipt className="w-4 h-4" />
                      </span>
                      <input
                        id="prof-email"
                        type="email"
                        value={user.email}
                        readOnly
                        disabled
                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#E3EEE7] dark:border-[#2C3830] bg-[#FAF8F5]/80 dark:bg-[#121713]/80 text-[#18352A]/65 dark:text-[#ECF2EA]/65 text-sm cursor-not-allowed select-all"
                      />
                    </div>
                    <p className="text-[11px] text-[#18352A]/50 dark:text-[#A1B0A4]/60 mt-1">
                      {t('personalInfo.emailHelper')}
                    </p>
                  </div>

                  {/* Save Profile Button */}
                  <div className="flex justify-end pt-3">
                    <button
                      type="submit"
                      disabled={isSubmittingProfile}
                      className={cn(
                        'py-3 px-6 rounded-xl bg-[#2D7B56] hover:bg-[#18352A] text-white font-semibold text-xs uppercase tracking-widest shadow-md shadow-[#2D7B56]/20 flex items-center gap-2 transition-all cursor-pointer',
                        isSubmittingProfile && 'opacity-70 cursor-not-allowed'
                      )}
                    >
                      {isSubmittingProfile ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>{t('personalInfo.saving')}</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-4 h-4" />
                          <span>{t('personalInfo.save')}</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>

              {/* 1.2 Change Password Card */}
              <div className="bg-white dark:bg-[#1A221C] rounded-3xl p-6 sm:p-8 shadow-warm border border-[#E3EEE7] dark:border-[#2C3830]">
                <div className="flex items-center justify-between pb-4 border-b border-[#E3EEE7] dark:border-[#2C3830] mb-6">
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-2xl bg-[#D4A574]/15 text-[#D4A574] grid place-items-center">
                      <KeyRound className="w-5 h-5" />
                    </span>
                    <div>
                      <h3 className="font-serif text-xl font-bold text-[#18352A] dark:text-[#ECF2EA]">
                        {t('changePassword.title')}
                      </h3>
                      <p className="text-xs text-[#18352A]/65 dark:text-[#A1B0A4] mt-0.5">
                        {t('changePassword.description')}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs text-[#D4A574] bg-[#D4A574]/10 px-3 py-1 rounded-full font-bold">
                    {t('changePassword.badge')}
                  </span>
                </div>

                <form onSubmit={handleChangePassword} className="space-y-4">
                  {passwordSuccess && (
                    <Alert variant="success" className="rounded-xl border-[#4A9B6F]/40 bg-[#4A9B6F]/10 text-[#2D7B56] dark:text-[#ECF2EA]">
                      <CheckCircle2 className="w-4 h-4 text-[#4A9B6F]" />
                      <AlertTitle className="text-xs font-bold">{t('changePassword.successTitle')}</AlertTitle>
                      <AlertDescription className="text-xs font-medium mt-0.5">{passwordSuccess}</AlertDescription>
                    </Alert>
                  )}

                  {passwordError && (
                    <Alert variant="destructive" className="rounded-xl">
                      <AlertDescription className="text-xs font-medium">{passwordError}</AlertDescription>
                    </Alert>
                  )}

                  {/* Current Password */}
                  <div>
                    <label htmlFor="currentPassword" className="block text-xs font-bold text-[#18352A] dark:text-[#ECF2EA] mb-1.5 uppercase tracking-wider">
                      {t('changePassword.currentPasswordLabel')} <span className="text-rose-500">*</span>
                    </label>
                    <PasswordInput
                      id="currentPassword"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder={t('changePassword.currentPasswordPlaceholder')}
                      disabled={isSubmittingPassword}
                      autoComplete="current-password"
                      className="rounded-xl border-[#E3EEE7] dark:border-[#2C3830] bg-[#FAF8F5] dark:bg-[#121713] text-[#18352A] dark:text-[#ECF2EA] text-sm focus:border-[#2D7B56]"
                    />
                  </div>

                  {/* 2-column: New Password & Confirm Password */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="newPassword" className="block text-xs font-bold text-[#18352A] dark:text-[#ECF2EA] mb-1.5 uppercase tracking-wider">
                        {t('changePassword.newPasswordLabel')} <span className="text-rose-500">*</span>
                      </label>
                      <PasswordInput
                        id="newPassword"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder={t('changePassword.newPasswordPlaceholder')}
                        disabled={isSubmittingPassword}
                        autoComplete="new-password"
                        className="rounded-xl border-[#E3EEE7] dark:border-[#2C3830] bg-[#FAF8F5] dark:bg-[#121713] text-[#18352A] dark:text-[#ECF2EA] text-sm focus:border-[#2D7B56]"
                      />
                    </div>

                    <div>
                      <label htmlFor="confirmNewPassword" className="block text-xs font-bold text-[#18352A] dark:text-[#ECF2EA] mb-1.5 uppercase tracking-wider">
                        {t('changePassword.confirmNewPasswordLabel')} <span className="text-rose-500">*</span>
                      </label>
                      <PasswordInput
                        id="confirmNewPassword"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder={t('changePassword.confirmNewPasswordPlaceholder')}
                        disabled={isSubmittingPassword}
                        autoComplete="new-password"
                        className="rounded-xl border-[#E3EEE7] dark:border-[#2C3830] bg-[#FAF8F5] dark:bg-[#121713] text-[#18352A] dark:text-[#ECF2EA] text-sm focus:border-[#2D7B56]"
                      />
                    </div>
                  </div>

                  {/* Submit Password Button */}
                  <div className="flex justify-end pt-3">
                    <button
                      type="submit"
                      disabled={isSubmittingPassword}
                      className={cn(
                        'py-3 px-6 rounded-xl bg-[#2D7B56] hover:bg-[#18352A] text-white font-semibold text-xs uppercase tracking-widest shadow-md shadow-[#2D7B56]/20 flex items-center gap-2 transition-all cursor-pointer',
                        isSubmittingPassword && 'opacity-70 cursor-not-allowed'
                      )}
                    >
                      {isSubmittingPassword ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>{t('changePassword.submitting')}</span>
                        </>
                      ) : (
                        <>
                          <KeyRound className="w-4 h-4" />
                          <span>{t('changePassword.submit')}</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>

            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 2: DONATION HISTORY                                  */}
          {/* ======================================================== */}
          {activeTab === 'donations' && (
            <div className="space-y-6">
              
              {/* Top 3 Financial KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white dark:bg-[#1A221C] rounded-2xl p-5 border border-[#E3EEE7] dark:border-[#2C3830] shadow-xs">
                  <span className="text-xs font-semibold text-[#18352A]/60 dark:text-[#A1B0A4] uppercase tracking-wider block">
                    {t('donations.totalAmount')}
                  </span>
                  <span className="font-serif text-3xl font-bold text-[#2D7B56] dark:text-[#4A9B6F] block mt-1">
                    {stats ? formatCurrency(stats.totalAmount) : '—'}
                  </span>
                  <span className="text-[11px] text-[#4A9B6F] font-medium mt-1 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {t('donations.transparencyNote')}
                  </span>
                </div>

                <div className="bg-white dark:bg-[#1A221C] rounded-2xl p-5 border border-[#E3EEE7] dark:border-[#2C3830] shadow-xs">
                  <span className="text-xs font-semibold text-[#18352A]/60 dark:text-[#A1B0A4] uppercase tracking-wider block">
                    {t('donations.count')}
                  </span>
                  <span className="font-serif text-3xl font-bold text-[#18352A] dark:text-[#ECF2EA] block mt-1">
                    {stats?.totalCount ?? '—'}
                  </span>
                  <span className="text-[11px] text-[#18352A]/60 dark:text-[#A1B0A4] mt-1 block">
                    {t('donations.countSubtitle')}
                  </span>
                </div>

                <div className="bg-white dark:bg-[#1A221C] rounded-2xl p-5 border border-[#E3EEE7] dark:border-[#2C3830] shadow-xs">
                  <span className="text-xs font-semibold text-[#18352A]/60 dark:text-[#A1B0A4] uppercase tracking-wider block">
                    {t('donations.receipts')}
                  </span>
                  <span className="font-serif text-3xl font-bold text-[#D4A574] block mt-1">
                    {stats?.receiptCount ?? '—'}
                  </span>
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    title={t('donations.downloadStatementComingSoon', {
                      defaultValue: 'Sao kê PDF (Sắp ra mắt)',
                    })}
                    className="text-[11px] text-[#18352A]/45 dark:text-[#A1B0A4]/60 font-semibold mt-1 inline-flex items-center gap-1 cursor-not-allowed"
                  >
                    <span>
                      {t('donations.downloadStatementComingSoon', {
                        defaultValue: 'Sao kê PDF (Sắp ra mắt)',
                      })}
                    </span>
                    <Download className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Transactions Table or Loading/Empty state */}
              {isLoadingDonations ? (
                <div className="py-16 text-center text-sm text-[#18352A]/60 dark:text-[#A1B0A4]">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#2D7B56] mb-2" />
                  <span>{t('donations.loading')}</span>
                </div>
              ) : donationsError ? (
                <ErrorState message={t('donations.loadError')} onRetry={() => void history.refetch()} />
              ) : donations.length === 0 ? (
                <div className="bg-white dark:bg-[#1A221C] rounded-3xl p-10 text-center border border-[#E3EEE7] dark:border-[#2C3830] shadow-warm">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-[#2D7B56]/10 text-[#2D7B56] flex items-center justify-center mb-4">
                    <Wallet className="w-7 h-7" />
                  </div>
                  <h3 className="font-serif text-xl font-bold text-[#18352A] dark:text-[#ECF2EA]">
                    {t('donations.emptyTitle')}
                  </h3>
                  <p className="text-sm text-[#18352A]/65 dark:text-[#A1B0A4] max-w-md mx-auto mt-1.5 leading-relaxed">
                    {t('donations.emptyDesc')}
                  </p>
                  <Link
                    to={ROUTES.DONATE}
                    className="mt-5 inline-flex items-center gap-2 py-3 px-6 rounded-xl bg-[#2D7B56] hover:bg-[#18352A] text-white font-semibold text-xs uppercase tracking-wider shadow-md transition-all"
                  >
                    <HeartHandshake className="w-4 h-4" />
                    <span>{t('donations.donateNow')}</span>
                  </Link>
                </div>
              ) : (
                <div className="bg-white dark:bg-[#1A221C] rounded-3xl p-6 shadow-warm border border-[#E3EEE7] dark:border-[#2C3830] overflow-hidden">
                  <div className="flex items-center justify-between pb-4 border-b border-[#E3EEE7] dark:border-[#2C3830] mb-4">
                    <h3 className="font-serif text-lg font-bold text-[#18352A] dark:text-[#ECF2EA] flex items-center gap-2">
                      <Receipt className="w-5 h-5 text-[#2D7B56]" />
                      <span>{t('donations.logTitle')}</span>
                    </h3>
                    <span className="text-xs text-[#18352A]/50 dark:text-[#A1B0A4]">
                      {t('donations.logSubtitle')}
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#E3EEE7] dark:border-[#2C3830] bg-[#FAF8F5] dark:bg-[#151D17] font-bold uppercase tracking-wider text-[#18352A]/65 dark:text-[#A1B0A4]">
                          <th className="px-4 py-3.5 rounded-l-xl">{t('donations.txCode')}</th>
                          <th className="px-4 py-3.5">{t('donations.cause')}</th>
                          <th className="px-4 py-3.5">{t('donations.amount')}</th>
                          <th className="px-4 py-3.5">{t('donations.status')}</th>
                          <th className="px-4 py-3.5">{t('donations.time')}</th>
                          <th className="px-4 py-3.5 text-right rounded-r-xl">{t('donations.receipt')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E3EEE7]/50 dark:divide-[#2C3830]/50">
                        {donations.map((d) => (
                          <tr key={d.id} className="hover:bg-[#FAF8F5]/60 dark:hover:bg-[#151D17]/60 transition-colors">
                            <td className="px-4 py-4 font-mono font-bold text-[#2D7B56] dark:text-[#4A9B6F]">
                              {d.transactionCode}
                            </td>
                            <td className="px-4 py-4 font-medium text-[#18352A] dark:text-[#ECF2EA]">
                              <span className="font-bold block text-sm">{d.causeName}</span>
                              {d.frequency === 'MonthlyPledge' && (
                                <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                                  {t('donations.pledge')}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-4 font-serif font-bold text-sm text-[#2D7B56] dark:text-[#4A9B6F]">
                              <span>{formatCurrency(d.totalCharged ?? d.amount)}</span>
                              {d.processingFee != null && d.processingFee > 0 && (
                                <span className="block text-[10px] font-sans font-normal text-[#18352A]/60 dark:text-[#A1B0A4]">
                                  ({formatCurrency(d.amount)} + {formatCurrency(d.processingFee)} {t('donations.fee')})
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-4">
                              <span className={cn('inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border', DONATION_STATUS_STYLES[d.status] || 'bg-slate-100 text-slate-700')}>
                                <CheckCircle2 className="w-3 h-3" />
                                <span>{donationStatusLabel(d.status, t)}</span>
                              </span>
                            </td>
                            <td className="px-4 py-4 text-[#18352A]/65 dark:text-[#A1B0A4]">
                              {formatDate(d.completedAt ?? d.createdAt)}
                            </td>
                            <td className="px-4 py-4 text-right">
                              {hasReceipt(d) ? (
                                <button
                                  type="button"
                                  onClick={() => setReceiptId(d.id)}
                                  aria-label={t('donations.viewReceipt')}
                                  className="p-2 rounded-lg bg-[#E3EEE7] dark:bg-[#202A24] hover:bg-[#2D7B56] hover:text-white text-[#2D7B56] dark:text-[#4A9B6F] transition-colors inline-block cursor-pointer"
                                  title={t('donations.viewReceipt')}
                                >
                                  <FileText className="w-4 h-4" />
                                </button>
                              ) : <span aria-label={t('donations.noReceipt')}>—</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {pages > 1 && (
                    <nav aria-label={t('donations.pagination')} className="mt-5 flex flex-wrap items-center justify-center gap-4 text-sm">
                      <button type="button" className="rounded-xl border px-3 py-2 disabled:opacity-40"
                        onClick={() => setPage(page - 1)} disabled={page <= 1}>
                        {t('donations.previous')}
                      </button>
                      <span aria-live="polite">{t('donations.page', { page, pages })}</span>
                      <button type="button" className="rounded-xl border px-3 py-2 disabled:opacity-40"
                        onClick={() => setPage(page + 1)} disabled={page >= pages}>
                        {t('donations.next')}
                      </button>
                    </nav>
                  )}

                  {/* Bottom Action */}
                  <div className="mt-6 pt-4 border-t border-[#E3EEE7] dark:border-[#2C3830] flex items-center justify-between text-xs">
                    <span className="text-[#18352A]/60 dark:text-[#A1B0A4]">
                      {t('donations.totalRecords', { count: stats?.totalCount })}
                    </span>
                    <Link
                      to={ROUTES.DONATE}
                      className="py-2.5 px-4 rounded-xl bg-[#2D7B56] hover:bg-[#18352A] text-white font-semibold flex items-center gap-1.5 transition-all shadow-sm"
                    >
                      <HeartHandshake className="w-4 h-4" />
                      <span>{t('donations.makeNewDonation')}</span>
                    </Link>
                  </div>
                </div>
              )}

            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 3: REGISTERED EVENTS & VOLUNTEERING                  */}
          {/* ======================================================== */}
          {activeTab === 'events' && (
            <div className="space-y-4">
              
              {isLoadingRegistrations ? (
                <div className="py-16 text-center text-sm text-[#18352A]/60 dark:text-[#A1B0A4]">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#2D7B56] mb-2" />
                  <span>{t('events.loading')}</span>
                </div>
              ) : registrationsError ? (
                <ErrorState message={t('events.loadError')} onRetry={() => void events.refetch()} />
              ) : registrations.length === 0 ? (
                <div className="bg-white dark:bg-[#1A221C] rounded-3xl p-10 text-center border border-[#E3EEE7] dark:border-[#2C3830] shadow-warm">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-[#2D7B56]/10 text-[#2D7B56] flex items-center justify-center mb-4">
                    <CalendarCheck className="w-7 h-7" />
                  </div>
                  <h3 className="font-serif text-xl font-bold text-[#18352A] dark:text-[#ECF2EA]">
                    {t('events.emptyTitle')}
                  </h3>
                  <p className="text-sm text-[#18352A]/65 dark:text-[#A1B0A4] max-w-md mx-auto mt-1.5 leading-relaxed">
                    {t('events.emptyDesc')}
                  </p>
                  <Link
                    to={ROUTES.PROGRAMMES}
                    className="mt-5 inline-flex items-center gap-2 py-3 px-6 rounded-xl bg-[#2D7B56] hover:bg-[#18352A] text-white font-semibold text-xs uppercase tracking-wider shadow-md transition-all"
                  >
                    <Compass className="w-4 h-4" />
                    <span>{t('events.viewProgrammes')}</span>
                  </Link>
                </div>
              ) : (
                <>
                  {registrations.map((r) => (
                    <div
                      key={r.id}
                      className="bg-white dark:bg-[#1A221C] rounded-3xl p-6 shadow-warm border border-[#E3EEE7] dark:border-[#2C3830] transition-all hover:border-[#2D7B56]/40"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="flex items-start gap-4">
                          <span className="w-12 h-12 rounded-2xl bg-[#2D7B56]/10 text-[#2D7B56] grid place-items-center shrink-0">
                            <CalendarDays className="w-6 h-6" />
                          </span>
                          <div>
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold mb-1.5 ${
                                REGISTRATION_STATUS_STYLES[r.status] ||
                                REGISTRATION_STATUS_STYLES.Pending
                              }`}
                            >
                              {registrationStatusLabel(r.status, t)}
                            </span>
                            <h3 className="font-serif text-lg font-bold text-[#18352A] dark:text-[#ECF2EA]">
                              {r.programmeTitle}
                            </h3>
                            <p className="text-xs text-[#18352A]/60 dark:text-[#A1B0A4] mt-1 flex flex-wrap items-center gap-3">
                              <span className="flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-[#2D7B56]" />
                                <span>{t('events.registeredAt')}: {formatDate(r.registeredAt)}</span>
                              </span>
                              <span>·</span>
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5 text-[#2D7B56]" />
                                <span>{r.email}</span>
                              </span>
                            </p>
                          </div>
                        </div>

                        <Link
                          to={ROUTES.PROGRAMMES + '?programmeId=' + r.programmeId}
                          className="py-2 px-4 rounded-xl border border-[#E3EEE7] dark:border-[#2C3830] hover:border-[#2D7B56] text-xs font-bold text-[#2D7B56] dark:text-[#4A9B6F] hover:bg-[#2D7B56] hover:text-white transition-all text-center shrink-0"
                        >
                          {t('events.viewDetails')}
                        </Link>
                      </div>

                      {r.status === 'Rejected' && r.rejectionReason && (
                        <div className="mt-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
                          <span className="font-bold uppercase tracking-wider text-[10px] block mb-0.5">
                            {t('events.reason')}
                          </span>
                          <p>{r.rejectionReason}</p>
                        </div>
                      )}

                      {r.motivation && (
                        <div className="mt-4 pt-3.5 border-t border-[#E3EEE7] dark:border-[#2C3830] bg-[#FAF8F5] dark:bg-[#151D17] rounded-2xl p-4">
                          <span className="text-[11px] font-bold text-[#2D7B56] dark:text-[#4A9B6F] uppercase tracking-wider block mb-1">
                            {t('events.motivationLabel')}
                          </span>
                          <p className="font-serif italic text-xs text-[#18352A]/80 dark:text-[#ECF2EA]/80 leading-relaxed">
                            &ldquo;{r.motivation}&rdquo;
                          </p>
                        </div>
                      )}
                    </div>
                  ))}

                  <div className="text-center pt-4">
                    <Link
                      to={ROUTES.PROGRAMMES}
                      className="inline-flex items-center gap-2 py-3 px-6 rounded-xl bg-[#2D7B56] hover:bg-[#18352A] text-white font-semibold text-xs uppercase tracking-wider shadow-md shadow-[#2D7B56]/20 transition-all"
                    >
                      <Compass className="w-4 h-4" />
                      <span>{t('events.exploreMore')}</span>
                    </Link>
                  </div>
                </>
              )}

            </div>
          )}

        </div>

      </div>
      {receipt && <DonationReceipt donation={receipt} onClose={() => setReceiptId(null)} />}
    </div>
  )
}
