import { useState, useRef, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  HeartHandshake,
  LogOut,
  User,
  ChevronDown,
  Menu,
  X,
  ShieldCheck,
  Gift,
  Leaf,
  ArrowUpRight,
  Sparkles,
  Mail,
  ExternalLink,
} from 'lucide-react'
import { useAuth } from '@/context/useAuth'
import { cn } from '@/utils/cn'
import { ROUTES } from '@/routes/route-paths'
import { getMailpitUrl } from '@/constants/externalUrls'
import { LanguageSwitcher } from './LanguageSwitcher'

function getInitials(name?: string): string {
  if (!name) return 'U'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function AppHeader() {
  const { t } = useTranslation('common')
  const location = useLocation()
  const navigate = useNavigate()
  const { user, isAuthenticated, logout } = useAuth()

  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const accountButtonRef = useRef<HTMLButtonElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)

  const navItems = [
    { title: t('nav.home', { defaultValue: 'Home' }), href: ROUTES.HOME },
    { title: t('nav.campaigns', { defaultValue: 'Campaigns' }), href: ROUTES.CAMPAIGNS },
    { title: t('nav.aboutUs', { defaultValue: 'About' }), href: ROUTES.ABOUT },
    { title: t('nav.programmes', { defaultValue: 'Get Involved' }), href: ROUTES.PROGRAMMES },
    { title: t('nav.transparency', { defaultValue: 'Transparency' }), href: ROUTES.TRANSPARENCY },
    { title: t('nav.ourPartners', { defaultValue: 'Partners' }), href: ROUTES.PARTNERS },
    { title: t('nav.helpCentre', { defaultValue: 'Contact' }), href: ROUTES.CONTACT },
  ]

  // Đóng dropdown khi click ra ngoài
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    if (!dropdownOpen && !mobileMenuOpen) return

    function dismissNavigation(event: Event) {
      if (event.defaultPrevented) return
      event.preventDefault()
      setDropdownOpen(false)
      setMobileMenuOpen(false)
      const trigger = dropdownOpen ? accountButtonRef : menuButtonRef
      trigger.current?.focus({ preventScroll: true })
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') dismissNavigation(event)
    }

    window.addEventListener('giveaid:android-back', dismissNavigation)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('giveaid:android-back', dismissNavigation)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [dropdownOpen, mobileMenuOpen])

  const handleLogout = async () => {
    setDropdownOpen(false)
    await logout()
    navigate(ROUTES.LOGIN, { replace: true })
  }

  const initials = getInitials(user?.fullName)
  const isHome = location.pathname === ROUTES.HOME || location.pathname === '/'
  const isAdmin = Boolean(user?.roles?.some((r) => r.toLowerCase() === 'admin'))
  const mailpitUrl = isAdmin ? getMailpitUrl() : null

  return (
    <header
      className={cn(
        'font-sans transition-all duration-300',
        isHome
          ? 'absolute top-0 left-0 right-0 z-30 bg-gradient-to-b from-[#dfeae1]/60 via-[#dfeae1]/30 to-transparent backdrop-blur-[1px] border-b border-transparent'
          : 'sticky top-0 z-50 border-b border-sage/70 bg-cream/95 backdrop-blur dark:border-[#2C362F] dark:bg-[#18352A]/95'
      )}
    >
      <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-12 flex h-20 items-center justify-between">
        
        {/* 1. Bên trái: Logo Rooted Together & Tên trang web */}
        <div className="flex min-w-0 flex-1 items-center justify-start">
          <Link to={ROUTES.HOME} onClick={() => setMobileMenuOpen(false)} className="group flex min-w-0 items-center gap-2 sm:gap-3">
            <span className="size-8 shrink-0 rounded-full bg-earth text-white grid place-items-center shadow-sm group-hover:scale-105 transition-transform sm:size-10">
              <Leaf className="w-5 h-5" />
            </span>
            <span className="truncate font-bold tracking-tight text-base text-ink dark:text-cream sm:text-lg">
              Rooted<span className="text-forest">Together</span>
            </span>
          </Link>
        </div>

        {/* 2. Ở giữa: Các nút chức năng điều hướng */}
        <nav className="hidden lg:flex items-center justify-center shrink-0 gap-4 xl:gap-7 text-xs xl:text-sm font-medium text-ink/75 dark:text-cream/80 px-2">
          {navItems.map((item) => {
            const isExactActive = location.pathname === item.href
            return (
              <Link
                key={item.href}
                to={item.href}
                className={cn(
                  'transition-colors py-1 whitespace-nowrap',
                  isExactActive
                    ? 'text-forest dark:text-leaf font-semibold border-b-2 border-forest'
                    : 'hover:text-forest dark:hover:text-leaf'
                )}
              >
                {item.title}
              </Link>
            )
          })}
        </nav>

        {/* 3. Bên phải: Nút user & Quyên góp & Bộ chuyển đổi ngôn ngữ */}
        <div className="flex shrink-0 items-center justify-end gap-1 sm:gap-3 lg:flex-1">
          
          {/* Nút Donate now nổi bật */}
          <Link
            to={ROUTES.DONATE}
            onClick={() => setMobileMenuOpen(false)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-forest px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-ink sm:px-5 sm:py-3 sm:text-sm"
          >
            <span>{t('nav.donateNow', { defaultValue: 'Donate now' })}</span>
            <ArrowUpRight className="hidden size-4 shrink-0 sm:block" />
          </Link>

          {/* User profile hoặc Login button */}
          {isAuthenticated && user ? (
            <div className="relative" ref={dropdownRef}>
              <button
                ref={accountButtonRef}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false)
                  setDropdownOpen((prev) => !prev)
                }}
                className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-sage/80 bg-white p-1.5 text-xs text-ink hover:border-forest dark:border-[#2C362F] dark:bg-[#1A231E] dark:text-cream sm:pr-3"
                aria-label={user.fullName || user.email}
                aria-expanded={dropdownOpen}
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-sage text-forest font-bold text-xs">
                  {initials}
                </div>
                <span className="hidden sm:inline text-xs font-semibold max-w-[120px] truncate">
                  {user.fullName || user.email}
                </span>
                <ChevronDown className="hidden size-3.5 text-ink/40 dark:text-cream/50 sm:block" aria-hidden="true" />
              </button>

              {/* User Dropdown */}
              {dropdownOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-sage bg-white dark:bg-[#1A231E] py-2 shadow-xl z-50 animate-in fade-in zoom-in-95 duration-100">
                  <div className="px-4 py-2.5 border-b border-sage/60 dark:border-[#2C362F] flex items-center justify-between">
                    <div className="min-w-0 pr-2">
                      <p className="font-bold text-xs text-ink dark:text-cream truncate">
                        {user.fullName || t('nav.accountFallback', { defaultValue: 'Account' })}
                      </p>
                      <p className="text-[11px] text-ink/60 dark:text-cream/60 truncate">{user.email}</p>
                    </div>
                    {user.roles?.some((r) => r.toLowerCase() === 'admin') ? (
                      <span className="shrink-0 px-2 py-0.5 text-[9px] font-bold rounded-full bg-forest/15 text-forest dark:text-leaf border border-forest/30">
                        ADMIN
                      </span>
                    ) : user.roles?.some((r) => r.toLowerCase() === 'philanthropist') ? (
                      <span className="shrink-0 px-2 py-0.5 text-[9px] font-bold rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 border border-amber-300">
                        {t('nav.philanthropistBadge')}
                      </span>
                    ) : null}
                  </div>

                  <Link
                    to={ROUTES.PROFILE}
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 text-xs text-ink dark:text-cream hover:bg-sage/40 dark:hover:bg-white/5 transition-colors"
                  >
                    <User className="h-3.5 w-3.5 text-forest" />
                    <span>{t('nav.profileAndPassword', { defaultValue: 'Profile & Security' })}</span>
                  </Link>

                  {user.roles?.some((r) => r.toLowerCase() === 'philanthropist' || r.toLowerCase() === 'admin') && (
                    <Link
                      to={ROUTES.PHILANTHROPIST_HUB}
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300 font-bold hover:bg-amber-50 dark:hover:bg-amber-950/20 transition-colors"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                      <span>{t('nav.philanthropistHub')}</span>
                    </Link>
                  )}

                  {!user.roles?.some((r) => r.toLowerCase() === 'philanthropist' || r.toLowerCase() === 'admin') && (
                    <Link
                      to={ROUTES.PHILANTHROPIST_REGISTER}
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-xs text-earth dark:text-[#D4A574] font-medium hover:bg-sage/40 dark:hover:bg-white/5 transition-colors"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-earth" />
                      <span>{t('nav.philanthropistRegister')}</span>
                    </Link>
                  )}

                  <Link
                    to={ROUTES.DONATE}
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 text-xs text-ink dark:text-cream hover:bg-sage/40 dark:hover:bg-white/5 transition-colors"
                  >
                    <Gift className="h-3.5 w-3.5 text-forest" />
                    <span>{t('nav.donateNow', { defaultValue: 'Donate' })}</span>
                  </Link>

                  <Link
                    to={ROUTES.CAUSES}
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 text-xs text-ink dark:text-cream hover:bg-sage/40 dark:hover:bg-white/5 transition-colors"
                  >
                    <HeartHandshake className="h-3.5 w-3.5 text-forest" />
                    <span>{t('nav.donationGoals', { defaultValue: 'Campaigns' })}</span>
                  </Link>

                  {isAdmin && (
                    <>
                      <Link
                        to={ROUTES.ADMIN_DASHBOARD}
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-xs text-forest dark:text-leaf font-bold hover:bg-sage/40 dark:hover:bg-white/5 border-t border-sage/60 dark:border-[#2C362F] transition-colors"
                      >
                        <ShieldCheck className="h-3.5 w-3.5 text-forest" />
                        <span>{t('nav.adminConsole', { defaultValue: 'Admin Workspace' })}</span>
                      </Link>
                      {mailpitUrl && (
                        <a
                          href={mailpitUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setDropdownOpen(false)}
                          className="flex items-center justify-between gap-2.5 px-4 py-2.5 text-xs text-forest dark:text-leaf font-semibold hover:bg-sage/40 dark:hover:bg-white/5 transition-colors"
                        >
                          <span className="flex items-center gap-2.5">
                            <Mail className="h-3.5 w-3.5 text-forest" />
                            <span>{t('nav.mailpit', { defaultValue: 'Mailpit' })}</span>
                          </span>
                          <ExternalLink className="h-3 w-3 opacity-60" aria-hidden="true" />
                        </a>
                      )}
                    </>
                  )}

                  <div className="border-t border-sage/60 dark:border-[#2C362F] mt-1 pt-1">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 px-4 py-2 text-xs text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/20 transition-colors"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>{t('nav.logout', { defaultValue: 'Logout' })}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-3">
              <Link
                to={ROUTES.LOGIN}
                className="text-xs font-semibold text-ink/75 hover:text-forest dark:text-cream/80 dark:hover:text-leaf transition-colors"
              >
                {t('nav.login', { defaultValue: 'Login' })}
              </Link>
              <Link
                to={ROUTES.REGISTER}
                className="rounded-full border border-forest px-4 py-2 text-xs font-semibold text-forest hover:bg-forest hover:text-white transition shadow-2xs"
              >
                {t('nav.register', { defaultValue: 'Register' })}
              </Link>
            </div>
          )}

          {/* Bộ chuyển đổi ngôn ngữ Desktop */}
          <div className="hidden sm:block">
            <LanguageSwitcher />
          </div>

          {/* Hamburger Menu Toggle (Mobile) */}
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => {
              setDropdownOpen(false)
              setMobileMenuOpen((prev) => !prev)
            }}
            className="grid size-11 place-items-center rounded-lg text-ink/70 hover:text-ink dark:text-cream/70 dark:hover:text-cream lg:hidden"
            aria-label="Toggle menu"
            aria-controls="mobile-site-menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div id="mobile-site-menu" className="max-h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain lg:hidden border-b border-sage/80 bg-cream px-5 py-4 dark:border-[#2C362F] dark:bg-[#18352A] animate-in slide-in-from-top-2 duration-150 shadow-xl">
          <div className="pb-3 mb-3 border-b border-sage/60 dark:border-[#2C362F] flex items-center justify-between">
            <span className="text-xs uppercase tracking-wider text-ink/60 dark:text-cream/60 font-bold">
              {t('language.switchTitle', { defaultValue: 'Ngôn ngữ' })}
            </span>
            <LanguageSwitcher />
          </div>

          <nav className="flex flex-col space-y-1">
            {navItems.map((item) => {
              const isActive = location.pathname === item.href
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-3 px-3.5 py-2.5 text-xs font-semibold rounded-xl transition-colors',
                    isActive
                      ? 'bg-forest text-white font-bold'
                      : 'text-ink/80 hover:bg-sage/50 dark:text-cream/80'
                  )}
                >
                  <span>{item.title}</span>
                </Link>
              )
            })}

            {isAuthenticated && user?.roles?.some((r) => r.toLowerCase() === 'philanthropist' || r.toLowerCase() === 'admin') && (
              <Link
                to={ROUTES.PHILANTHROPIST_HUB}
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 px-3.5 py-2.5 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/20 rounded-xl border border-amber-300/60 mt-2"
              >
                <Sparkles className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                <span>{t('nav.philanthropistHub')}</span>
              </Link>
            )}

            {isAuthenticated && isAdmin && (
              <>
                <Link
                  to={ROUTES.ADMIN_DASHBOARD}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-3.5 py-2.5 text-xs font-bold text-forest dark:text-leaf hover:bg-sage/50 rounded-xl border border-forest/30 mt-2"
                >
                  <ShieldCheck className="h-4 w-4 text-forest" />
                  <span>{t('nav.adminConsole', { defaultValue: 'Admin Workspace' })}</span>
                </Link>
                {mailpitUrl && (
                  <a
                    href={mailpitUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs font-bold text-forest dark:text-leaf hover:bg-sage/50 rounded-xl border border-forest/30 mt-1"
                  >
                    <span className="flex items-center gap-3">
                      <Mail className="h-4 w-4 text-forest" />
                      <span>{t('nav.mailpit', { defaultValue: 'Mailpit' })}</span>
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
                  </a>
                )}
              </>
            )}

            {!isAuthenticated && (
              <div className="pt-3 border-t border-sage/60 dark:border-[#2C362F] flex flex-col gap-2">
                <Link
                  to={ROUTES.LOGIN}
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-center py-2.5 text-xs font-semibold rounded-full bg-white dark:bg-[#1A231E] text-ink dark:text-cream border border-sage"
                >
                  {t('nav.login', { defaultValue: 'Login' })}
                </Link>
                <Link
                  to={ROUTES.REGISTER}
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-center py-2.5 text-xs font-semibold rounded-full bg-forest text-white"
                >
                  {t('nav.register', { defaultValue: 'Register' })}
                </Link>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  )
}
