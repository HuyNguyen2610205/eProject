import { Link, Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ArrowLeft,
  Leaf,
  ShieldCheck,
  Star,
  Sparkles,
  Lock,
  CheckCircle2,
  HeartHandshake,
  HelpCircle,
} from 'lucide-react'
import { ROUTES } from '@/routes/route-paths'
import { cn } from '@/utils/cn'

export function AuthLayout() {
  const { t: tAuth, i18n } = useTranslation('auth')
  const { t: tCommon } = useTranslation('common')
  const isVi = !i18n.language?.startsWith('en')

  const setLanguage = (lang: 'vi' | 'en') => {
    void i18n.changeLanguage(lang)
    document.documentElement.lang = lang
  }

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row font-sans bg-[#F5F3F0] text-[#18352A] dark:bg-[#121713] dark:text-[#ECF2EA] transition-colors duration-300">
      
      {/* ======================================================== */}
      {/* LEFT COLUMN: Mission Storytelling & Impact Proof (42%)    */}
      {/* ======================================================== */}
      <div className="relative w-full lg:w-[42%] bg-[#18352A] text-white p-8 sm:p-12 lg:p-14 flex flex-col justify-between overflow-hidden shadow-2xl">
        {/* Ambient Botanical Glows */}
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-[#2D7B56]/30 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-80 h-80 bg-[#D4A574]/20 rounded-full blur-3xl pointer-events-none" />
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(rgba(212, 165, 116, 0.2) 1px, transparent 1px), radial-gradient(rgba(74, 155, 111, 0.2) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
            backgroundPosition: '0 0, 14px 14px',
          }}
        />

        {/* Brand Header & Return to Homepage */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-y-4">
          <Link to="/" className="group inline-flex items-center gap-3">
            <span className="w-11 h-11 rounded-2xl bg-[#D4A574] text-white grid place-items-center shadow-md group-hover:scale-105 transition-transform duration-300">
              <Leaf className="w-6 h-6 text-white" />
            </span>
            <div>
              <span className="font-serif text-2xl font-bold tracking-tight text-white block leading-none">
                Rooted<span className="text-[#E2BD96]">Together</span>
              </span>
              <span className="text-[11px] font-medium tracking-widest uppercase text-[#E3EEE7]/80 block mt-1">
                {tCommon('brand.subtitle') || 'Nuôi dưỡng mầm xanh yêu thương'}
              </span>
            </div>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E3EEE7]/80 hover:text-white bg-white/10 hover:bg-white/15 px-3 py-1.5 rounded-full backdrop-blur-sm transition-all duration-200"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{tCommon('nav.home') || 'Trang chủ'}</span>
          </Link>
        </div>

        {/* Center Hero Copy & Live Impact Counters */}
        <div className="relative z-10 my-10 lg:my-auto max-w-lg">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#2D7B56]/40 border border-[#4A9B6F]/40 text-[#E3EEE7] text-xs font-semibold uppercase tracking-wider mb-6">
            <Sparkles className="w-3.5 h-3.5 text-[#D4A574]" />
            <span>{tAuth('portal.badge')}</span>
          </div>

          <h1 className="font-serif text-3xl sm:text-4xl xl:text-5xl font-bold text-white leading-tight">
            {tAuth('portal.headline')}
          </h1>

          <p className="mt-5 text-sm sm:text-base text-[#E3EEE7]/85 leading-relaxed font-normal">
            {tAuth('portal.description')}
          </p>

          {/* 3 Live Impact KPI Cards */}
          <div className="grid grid-cols-3 gap-3.5 sm:gap-4 mt-8 pt-6 border-t border-white/15">
            <div className="bg-white/5 rounded-2xl p-3 sm:p-3.5 border border-white/10 backdrop-blur-sm">
              <div className="font-serif text-2xl sm:text-3xl font-bold text-[#E2BD96]">
                {tAuth('portal.metrics.livesCount')}
              </div>
              <div className="text-[11px] sm:text-xs text-[#E3EEE7]/70 mt-1 font-medium leading-tight">
                {tAuth('portal.metrics.livesLabel')}
              </div>
            </div>

            <div className="bg-white/5 rounded-2xl p-3 sm:p-3.5 border border-white/10 backdrop-blur-sm">
              <div className="font-serif text-2xl sm:text-3xl font-bold text-[#4A9B6F]">
                {tAuth('portal.metrics.transparencyCount')}
              </div>
              <div className="text-[11px] sm:text-xs text-[#E3EEE7]/70 mt-1 font-medium leading-tight">
                {tAuth('portal.metrics.transparencyLabel')}
              </div>
            </div>

            <div className="bg-white/5 rounded-2xl p-3 sm:p-3.5 border border-white/10 backdrop-blur-sm">
              <div className="font-serif text-2xl sm:text-3xl font-bold text-white">
                {tAuth('portal.metrics.projectsCount')}
              </div>
              <div className="text-[11px] sm:text-xs text-[#E3EEE7]/70 mt-1 font-medium leading-tight">
                {tAuth('portal.metrics.projectsLabel')}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Frosted Glass Testimonial Card */}
        <div className="relative z-10 bg-white/10 border border-white/15 rounded-3xl p-5 backdrop-blur-md shadow-lg">
          <div className="flex items-center gap-1 text-[#D4A574] text-sm mb-2">
            {[...Array(5)].map((_, i) => (
              <Star key={i} className="w-3.5 h-3.5 fill-current text-[#D4A574]" />
            ))}
          </div>
          <p className="font-serif italic text-xs sm:text-sm text-[#F0F6F2] leading-relaxed">
            &ldquo;{tAuth('portal.testimonial.quote')}&rdquo;
          </p>
          <div className="flex items-center justify-between mt-4 pt-3 border-t border-white/10">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#2D7B56] text-white font-bold text-xs grid place-items-center border border-white/20">
                {isVi ? 'HM' : 'SJ'}
              </div>
              <div>
                <p className="text-xs font-semibold text-white">{tAuth('portal.testimonial.author')}</p>
                <p className="text-[10px] text-[#E3EEE7]/65">{tAuth('portal.testimonial.role')}</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4A9B6F] bg-[#4A9B6F]/20 px-2.5 py-1 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{tAuth('portal.testimonial.verified')}</span>
            </span>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* RIGHT COLUMN: Interactive Form Portal (58%)              */}
      {/* ======================================================== */}
      <div className="w-full lg:w-[58%] flex flex-col justify-between p-6 sm:p-10 lg:p-14 max-lg:has-[[data-demo-login]]:order-first">
        
        {/* Top Action Bar: Language Pill Switcher & Support */}
        <div className="flex items-center justify-between max-w-xl mx-auto w-full pb-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#18352A]/60 dark:text-[#A1B0A4] uppercase tracking-wider">
              {tAuth('portal.languageLabel')}
            </span>
            <div className="inline-flex items-center p-1 bg-[#E3EEE7] dark:bg-[#1E2620] rounded-full text-xs font-semibold border border-[#E3EEE7] dark:border-[#2C3830]">
              <button
                type="button"
                onClick={() => setLanguage('vi')}
                className={cn(
                  'px-3 py-1 rounded-full transition-all duration-200 cursor-pointer',
                  isVi
                    ? 'bg-white dark:bg-[#2D7B56] text-[#2D7B56] dark:text-white shadow-xs font-bold'
                    : 'text-[#18352A]/70 dark:text-[#A1B0A4] hover:text-[#18352A] dark:hover:text-white'
                )}
              >
                🇻🇳 Tiếng Việt
              </button>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={cn(
                  'px-3 py-1 rounded-full transition-all duration-200 cursor-pointer',
                  !isVi
                    ? 'bg-white dark:bg-[#2D7B56] text-[#2D7B56] dark:text-white shadow-xs font-bold'
                    : 'text-[#18352A]/70 dark:text-[#A1B0A4] hover:text-[#18352A] dark:hover:text-white'
                )}
              >
                🇬🇧 English
              </button>
            </div>
          </div>

          <Link
            to={ROUTES.CONTACT}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2D7B56] dark:text-[#4A9B6F] hover:text-[#18352A] dark:hover:text-[#E3EEE7] transition-colors"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>{tAuth('portal.needHelp')}</span>
          </Link>
        </div>

        {/* Center Outlet Area: LoginPage / RegisterPage / ForgotPassword */}
        <div className="max-w-xl mx-auto w-full my-auto py-4">
          <Outlet />
        </div>

        {/* Bottom Trust Badges & Data Security Assurance Footer */}
        <div className="max-w-xl mx-auto w-full pt-4">
          <div className="flex flex-col sm:flex-row items-center justify-between text-xs text-[#18352A]/65 dark:text-[#A1B0A4] gap-3 px-2 border-t border-[#E3EEE7] dark:border-[#2C3830] pt-4">
            <div className="flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#2D7B56] dark:text-[#4A9B6F]" />
              <span>{tAuth('portal.trust.ssl')}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#2D7B56] dark:text-[#4A9B6F]" />
              <span>{tAuth('portal.trust.privacy')}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <HeartHandshake className="w-3.5 h-3.5 text-[#D4A574]" />
              <span>{tAuth('portal.trust.support')}</span>
            </div>
          </div>

          <div className="text-center text-[11px] text-[#18352A]/50 dark:text-[#6E7F73] mt-3">
            {tAuth('portal.copyright')}
          </div>
        </div>

      </div>

    </div>
  )
}
