import { useEffect, useState, useMemo } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  LayoutDashboard,
  Target,
  HeartHandshake,
  Users,
  CalendarDays,
  Building2,
  FileText,
  Images,
  Handshake,
  LifeBuoy,
  LogOut,
  Menu,
  X,
  Leaf,
  Bell,
  ArrowLeft,
  Sparkles,
  Mail,
  ExternalLink,
} from 'lucide-react'
import { useAdminQueriesQuery } from '@/pages/admin/useAdminQuery'
import { useAuth } from '@/context/useAuth'
import { useModalDismiss } from '@/hooks/useModalDismiss'
import { useModalFocus } from '@/hooks/useModalFocus'
import { ROUTES } from '@/routes/route-paths'
import { getMailpitUrl } from '@/constants/externalUrls'
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher'
import { cn } from '@/utils/cn'

interface NavItem {
  titleKey: string
  href: string
  icon: typeof LayoutDashboard
}

interface NavGroup {
  labelKey: string
  items: NavItem[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    labelKey: 'sidebar.managementGroup',
    items: [
      { titleKey: 'sidebar.dashboard', href: ROUTES.ADMIN_DASHBOARD, icon: LayoutDashboard },
      { titleKey: 'sidebar.campaigns', href: ROUTES.ADMIN_CAMPAIGNS, icon: Target },
      { titleKey: 'sidebar.donations', href: ROUTES.ADMIN_DONATIONS, icon: HeartHandshake },
      { titleKey: 'sidebar.philanthropistRequests', href: ROUTES.ADMIN_PHILANTHROPIST_REQUESTS, icon: Sparkles },
      { titleKey: 'sidebar.members', href: ROUTES.ADMIN_USERS, icon: Users },
      { titleKey: 'sidebar.programmes', href: ROUTES.ADMIN_PROGRAMMES, icon: CalendarDays },
      { titleKey: 'sidebar.ngos', href: ROUTES.ADMIN_NGOS, icon: Building2 },
    ],
  },
  {
    labelKey: 'sidebar.supportGroup',
    items: [
      { titleKey: 'sidebar.aboutCms', href: ROUTES.ADMIN_ABOUT, icon: FileText },
      { titleKey: 'sidebar.gallery', href: ROUTES.ADMIN_GALLERY, icon: Images },
      { titleKey: 'sidebar.partners', href: ROUTES.ADMIN_PARTNERS, icon: Handshake },
      { titleKey: 'sidebar.helpDesk', href: ROUTES.ADMIN_QUERIES, icon: LifeBuoy },
    ],
  },
]

export function AdminLayout() {
  const { t } = useTranslation('admin')
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const inbox = useAdminQueriesQuery({ page: 1 })
  const [sidebarOpen, setSidebarOpen] = useState(false)
  useModalDismiss(sidebarOpen, () => setSidebarOpen(false))
  const drawerRef = useModalFocus(sidebarOpen)
  useEffect(() => {
    if (!sidebarOpen) return
    const desktop = window.matchMedia('(min-width: 64rem)')
    const closeOnDesktop = () => {
      if (desktop.matches) setSidebarOpen(false)
    }
    desktop.addEventListener('change', closeOnDesktop)
    return () => desktop.removeEventListener('change', closeOnDesktop)
  }, [sidebarOpen])
  const isAdmin = Boolean(user?.roles?.some((r) => r.toLowerCase() === 'admin'))
  const mailpitUrl = isAdmin ? getMailpitUrl() : null

  const handleLogout = async () => {
    await logout()
    navigate(ROUTES.LOGIN, { replace: true })
  }

  const breadcrumbsMap: Record<string, { group: string; title: string }> = useMemo(() => ({
    [ROUTES.ADMIN_DASHBOARD]: { group: t('sidebar.managementGroup'), title: t('sidebar.dashboard') },
    [ROUTES.ADMIN_CAMPAIGNS]: { group: t('sidebar.managementGroup'), title: t('sidebar.campaigns') },
    [ROUTES.ADMIN_CAMPAIGN_CREATE]: { group: t('sidebar.campaigns'), title: t('editor.newTitle') },
    [ROUTES.ADMIN_DONATIONS]: { group: t('sidebar.managementGroup'), title: t('sidebar.donations') },
    [ROUTES.ADMIN_PHILANTHROPIST_REQUESTS]: { group: t('sidebar.managementGroup'), title: t('sidebar.philanthropistRequests') },
    [ROUTES.ADMIN_USERS]: { group: t('sidebar.managementGroup'), title: t('sidebar.members') },
    [ROUTES.ADMIN_VOLUNTEERS]: { group: t('sidebar.managementGroup'), title: t('sidebar.members') },
    [ROUTES.ADMIN_PROGRAMMES]: { group: t('sidebar.managementGroup'), title: t('sidebar.programmes') },
    [ROUTES.ADMIN_NGOS]: { group: t('sidebar.managementGroup'), title: t('sidebar.ngos') },
    [ROUTES.ADMIN_ABOUT]: { group: t('sidebar.supportGroup'), title: t('sidebar.aboutCms') },
    [ROUTES.ADMIN_GALLERY]: { group: t('sidebar.supportGroup'), title: t('sidebar.gallery') },
    [ROUTES.ADMIN_PARTNERS]: { group: t('sidebar.supportGroup'), title: t('sidebar.partners') },
    [ROUTES.ADMIN_QUERIES]: { group: t('sidebar.supportGroup'), title: t('sidebar.helpDesk') },
  }), [t])

  const currentBreadcrumb = breadcrumbsMap[location.pathname] || (/^\/admin\/campaigns\/[^/]+$/.test(location.pathname) ? {
    group: t('sidebar.campaigns'), title: t('editor.editTitle'),
  } : {
    group: t('sidebar.managementGroup'),
    title: t('sidebar.dashboard'),
  })

  const sidebarContent = (
    <div className="flex h-full max-h-full flex-col font-sans select-none overflow-hidden">
      {/* 1. Header Thương hiệu Rooted Together */}
      <div className="p-6 pb-6 flex items-center justify-between border-b border-white/5 shrink-0">
        <Link to={ROUTES.HOME} className="flex items-center gap-3 group">
          <span className="w-10 h-10 rounded-full bg-earth text-white grid place-items-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
            <Leaf className="w-5 h-5 text-white" />
          </span>
          <span className="font-bold tracking-tight text-lg text-white">
            Rooted<span className="text-leaf">Together</span>
          </span>
        </Link>
      </div>

      {/* 2. Điều hướng Sidebar */}
      <nav className="flex-1 min-h-0 px-4 py-4 space-y-4 custom-scrollbar overflow-y-auto">
        {NAV_GROUPS.map((group) => (
          <div key={group.labelKey} className="space-y-1">
            <p className="text-[10px] uppercase tracking-[0.2em] text-white/40 px-4 mb-2 font-bold">
              {t(group.labelKey)}
            </p>
            {group.items.map((item) => {
              const Icon = item.icon
              const isActive =
                location.pathname === item.href ||
                (item.href === ROUTES.ADMIN_DASHBOARD && location.pathname === '/admin')

              return (
                <NavLink
                  key={item.href}
                  to={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={cn(
                    'flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-200 text-sm font-medium',
                    isActive
                      ? 'bg-forest text-white shadow-xs font-semibold'
                      : 'text-white/60 hover:text-white hover:bg-white/5'
                  )}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{t(item.titleKey)}</span>
                </NavLink>
              )
            })}
          </div>
        ))}
      </nav>

      {/* 3. Footer Sidebar: Cố định chuyển ngôn ngữ, Nút Về Trang Chủ & Đăng xuất */}
      <div className="p-4 border-t border-white/5 space-y-2 shrink-0 bg-ink">
        <div className="px-4 py-2 flex items-center justify-between bg-white/5 rounded-xl">
          <span className="text-xs text-white/60 font-medium">{t('topbar.language')}:</span>
          <LanguageSwitcher variant="compact" />
        </div>

        {isAdmin && mailpitUrl && (
          <a
            href={mailpitUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl text-xs text-white/80 hover:text-white hover:bg-white/5 transition-all"
          >
            <span className="flex items-center gap-3">
              <Mail className="w-4 h-4 text-leaf" />
              <span>Mailpit</span>
            </span>
            <ExternalLink className="w-3.5 h-3.5 opacity-60" aria-hidden="true" />
          </a>
        )}

        <Link
          to={ROUTES.HOME}
          className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs text-white/60 hover:text-white hover:bg-white/5 transition-all"
        >
          <ArrowLeft className="w-4 h-4 text-leaf" />
          <span>{t('sidebar.publicPortal')}</span>
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold text-red-400 hover:bg-red-400/10 transition-all cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>{t('sidebar.logout')}</span>
        </button>
      </div>
    </div>
  )

  return (
    <div className="h-dvh bg-cream dark:bg-[#121713] text-ink dark:text-cream flex overflow-hidden font-sans">
      
      {/* Sidebar Desktop cố định */}
      <aside className="w-[280px] h-full sticky top-0 bg-ink text-white shrink-0 hidden lg:flex flex-col z-40 border-r border-white/5 overflow-hidden">
        {sidebarContent}
      </aside>

      {/* Sidebar Mobile Drawer */}
      {sidebarOpen && (
        <div ref={drawerRef} className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-[280px] max-w-full bg-ink text-white shadow-2xl flex flex-col overflow-hidden">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="absolute right-3 top-5 rounded-xl p-1.5 text-white/80 hover:text-white hover:bg-white/10 z-10"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Vùng Main Body */}
      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        
        {/* Top Header cố định */}
        <header className="h-20 bg-white dark:bg-[#1A231E] border-b border-ink/5 dark:border-white/10 flex items-center justify-between gap-2 px-3 sm:px-6 lg:px-10 shrink-0 z-20">
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden shrink-0 p-2 text-ink/70 hover:text-ink dark:text-cream/70 dark:hover:text-cream"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <h1 className="serif truncate text-xl sm:text-2xl sm:whitespace-normal font-bold text-ink dark:text-cream leading-tight">
                {currentBreadcrumb.title}
              </h1>
              <nav className="hidden sm:flex items-center gap-2 text-xs text-ink/40 dark:text-cream/40 mt-0.5">
                <Link to={ROUTES.HOME} className="hover:text-forest transition">Rooted Together</Link>
                <span>/</span>
                <span className="text-ink/70 dark:text-cream/70 font-medium">
                  {currentBreadcrumb.group}
                </span>
              </nav>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-6">
            {/* Language Switcher in Admin Topbar */}
            <div className="flex items-center">
              <LanguageSwitcher variant="compact" />
            </div>

            {/* Notification bell & Profile */}
            <div className="flex items-center gap-3 sm:gap-4 sm:border-l sm:border-ink/5 sm:dark:border-white/10 sm:pl-5">
              <Link
                to={ROUTES.ADMIN_QUERIES}
                className="relative p-2 text-ink/60 dark:text-cream/60 hover:text-forest dark:hover:text-leaf transition"
                title={t('topbar.notifications')}
              >
                <Bell className="w-5 h-5" />
                {!!inbox.data?.pendingCount && <span className="absolute top-1 right-1 min-w-4 h-4 rounded-full bg-earth text-white text-[9px] font-bold grid place-items-center border-2 border-white dark:border-[#1A231E]">
                  {inbox.data.pendingCount}
                </span>}
              </Link>

              <Link
                to={ROUTES.PROFILE}
                className="flex items-center gap-3 px-2 py-1 rounded-full hover:bg-cream/60 dark:hover:bg-white/5 transition"
              >
                <div className="w-9 h-9 rounded-full bg-forest/10 dark:bg-leaf/20 text-forest dark:text-leaf grid place-items-center font-bold text-xs shrink-0">
                  {user?.fullName ? user.fullName.charAt(0).toUpperCase() : 'A'}
                </div>
                <div className="hidden md:block text-left pr-2">
                  <p className="text-xs font-bold text-ink dark:text-cream leading-none">
                    {user?.fullName || 'Sarah Jenkins'}
                  </p>
                  <p className="text-[10px] text-ink/40 dark:text-cream/40 mt-1 uppercase tracking-wider font-semibold">
                    {user?.roles?.includes('Admin') ? t('sidebar.roleAdmin') : 'Administrator'}
                  </p>
                </div>
              </Link>
            </div>
          </div>
        </header>

        {/* Vùng Content chính cuộn độc lập */}
        <main className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default AdminLayout
