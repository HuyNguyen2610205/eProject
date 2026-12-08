# Shared Layout Components

This document contains the complete source code for application shell and layout wrappers.

---

## PublicLayout
- **Path**: `frontend/src/layouts/PublicLayout.tsx`
- **Description**: Outer shell for all public routes (Home, Campaigns, About, Donate, Transparency, etc.) with sticky/transparent Rooted Together AppHeader and outlet.

```tsx
import { Outlet } from 'react-router-dom'
import { AppHeader } from '@/components/common/AppHeader'

export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-cream text-ink dark:bg-[#121713] dark:text-[#ECF2EA] transition-colors duration-300 font-sans selection:bg-sage selection:text-ink">
      {/* Rooted Together Top Navigation Header */}
      <AppHeader />

      {/* Main Content Area */}
      <main className="flex-1 w-full flex flex-col">
        <Outlet />
      </main>
    </div>
  )
}
```

---

## AdminLayout
- **Path**: `frontend/src/layouts/AdminLayout.tsx`
- **Description**: Admin management portal layout with dark ink sidebar (`#18352A`), grouped management and CMS links, breadcrumb header, notification badge, and profile summary.

```tsx
import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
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
  PlusCircle,
  Send,
  Bell,
  ArrowLeft,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { ROUTES } from '@/routes/route-paths'
import { cn } from '@/utils/cn'

interface NavItem {
  title: string
  href: string
  icon: typeof LayoutDashboard
}

interface NavGroup {
  label: string
  items: NavItem[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Management',
    items: [
      { title: 'Dashboard', href: ROUTES.ADMIN_DASHBOARD, icon: LayoutDashboard },
      { title: 'Campaigns', href: ROUTES.ADMIN_CAMPAIGNS, icon: Target },
      { title: 'Donations', href: ROUTES.ADMIN_DONATIONS, icon: HeartHandshake },
      { title: 'Volunteers', href: ROUTES.ADMIN_USERS, icon: Users },
      { title: 'Programmes', href: ROUTES.ADMIN_PROGRAMMES, icon: CalendarDays },
      { title: 'NGO Partners', href: ROUTES.ADMIN_NGOS, icon: Building2 },
    ],
  },
  {
    label: 'Support & CMS',
    items: [
      { title: 'About CMS', href: ROUTES.ADMIN_ABOUT, icon: FileText },
      { title: 'Gallery', href: ROUTES.ADMIN_GALLERY, icon: Images },
      { title: 'Partners', href: ROUTES.ADMIN_PARTNERS, icon: Handshake },
      { title: 'Help Desk', href: ROUTES.ADMIN_QUERIES, icon: LifeBuoy },
    ],
  },
]

export function AdminLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const handleLogout = async () => {
    await logout()
    navigate(ROUTES.LOGIN, { replace: true })
  }

  const sidebarContent = (
    <div className="flex h-full flex-col font-sans select-none">
      <div className="p-8 pb-8 flex items-center justify-between border-b border-white/5">
        <Link to={ROUTES.HOME} className="flex items-center gap-3 group">
          <span className="w-10 h-10 rounded-full bg-earth text-white grid place-items-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
            <Leaf className="w-5 h-5 text-white" />
          </span>
          <span className="font-bold tracking-tight text-lg text-white">
            Rooted<span className="text-leaf">Together</span>
          </span>
        </Link>
      </div>

      <nav className="flex-1 px-4 py-6 space-y-6 custom-scrollbar overflow-y-auto">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-1.5">
            <p className="text-[10px] uppercase tracking-[0.2em] text-white/40 px-4 mb-2.5 font-bold">
              {group.label}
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
                    'flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 text-sm font-medium',
                    isActive
                      ? 'bg-forest text-white shadow-xs font-semibold'
                      : 'text-white/60 hover:text-white hover:bg-white/5'
                  )}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.title}</span>
                </NavLink>
              )
            })}
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-white/5 space-y-1">
        <Link
          to={ROUTES.HOME}
          className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs text-white/60 hover:text-white hover:bg-white/5 transition-all"
        >
          <ArrowLeft className="w-4 h-4 text-leaf" />
          <span>Về trang chủ</span>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold text-red-400 hover:bg-red-400/10 transition-all cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-cream dark:bg-[#121713] text-ink dark:text-cream flex overflow-hidden font-sans">
      <aside className="w-[280px] bg-ink text-white shrink-0 hidden lg:flex flex-col z-40 border-r border-white/5">
        {sidebarContent}
      </aside>
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <header className="h-20 bg-white dark:bg-[#1A231E] border-b border-ink/5 dark:border-white/10 flex items-center justify-between px-6 lg:px-10 shrink-0 z-20">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 text-ink/70 hover:text-ink dark:text-cream/70 dark:hover:text-cream"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="serif text-xl sm:text-2xl font-bold text-ink dark:text-cream leading-tight">
                Admin Console
              </h1>
            </div>
          </div>
        </header>
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
export default AdminLayout
```

---

## AppHeader
- **Path**: `frontend/src/components/common/AppHeader.tsx`
- **Description**: Main navigation bar with logo, nav links, Donate CTA, auth controls, and language toggle.

```tsx
import { useState, useRef, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Leaf, ArrowUpRight, Menu, X, ChevronDown, User, Gift, HeartHandshake, ShieldCheck, LogOut } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { cn } from '@/utils/cn'
import { ROUTES } from '@/routes/route-paths'
import { LanguageSwitcher } from './LanguageSwitcher'

export function AppHeader() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, isAuthenticated, logout } = useAuth()
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const isHome = location.pathname === ROUTES.HOME || location.pathname === '/'

  return (
    <header className={cn(
      'font-sans transition-all duration-300',
      isHome
        ? 'absolute top-0 left-0 right-0 z-30 bg-gradient-to-b from-[#dfeae1]/60 via-[#dfeae1]/30 to-transparent backdrop-blur-[1px]'
        : 'sticky top-0 z-50 border-b border-sage/70 bg-cream/95 backdrop-blur dark:border-[#2C362F] dark:bg-[#18352A]/95'
    )}>
      <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-12 flex h-20 items-center justify-between">
        <Link to={ROUTES.HOME} className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-full bg-earth text-white grid place-items-center">
            <Leaf className="w-5 h-5" />
          </span>
          <span className="font-bold tracking-tight text-lg text-ink dark:text-cream">
            Rooted<span className="text-forest">Together</span>
          </span>
        </Link>
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
          <Link to={ROUTES.HOME}>Home</Link>
          <Link to={ROUTES.CAMPAIGNS} className="text-forest font-semibold">Campaigns</Link>
          <Link to={ROUTES.ABOUT}>About</Link>
          <Link to={ROUTES.PROGRAMMES}>Programmes</Link>
          <Link to={ROUTES.TRANSPARENCY}>Transparency</Link>
          <Link to={ROUTES.PARTNERS}>Partners</Link>
          <Link to={ROUTES.CONTACT}>Contact</Link>
        </nav>
        <div className="flex items-center gap-3">
          <Link
            to={ROUTES.DONATE}
            className="rounded-full bg-forest text-white px-5 py-2.5 text-sm font-semibold hover:bg-ink transition shadow-sm inline-flex items-center gap-1.5"
          >
            <span>Donate now</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </header>
  )
}
```

---

## FooterSection
- **Path**: `frontend/src/components/home/FooterSection.tsx`
- **Description**: Global 4-column footer in dark ink (`#18352A`) with newsletter subscription, quick links, and contact information.

```tsx
import React from 'react'
import { Link } from 'react-router-dom'
import { Leaf } from 'lucide-react'
import { ROUTES } from '@/routes/route-paths'

export function FooterSection() {
  return (
    <footer className="bg-ink text-white mt-24 font-sans">
      <div className="max-w-7xl mx-auto px-6 lg:px-10 py-16 grid md:grid-cols-4 gap-12">
        <div className="md:col-span-1">
          <Link to={ROUTES.HOME} className="flex items-center gap-3 font-bold text-lg">
            <span className="w-9 h-9 rounded-full bg-earth text-white grid place-items-center shrink-0">
              <Leaf className="w-4 h-4" />
            </span>
            <span>RootedTogether</span>
          </Link>
          <p className="text-white/60 text-sm leading-6 mt-5">
            Growing a kinder, more equitable world—one community at a time.
          </p>
        </div>
        <div>
          <h3 className="font-semibold text-sm tracking-wide text-white">Explore</h3>
          <div className="mt-5 space-y-3 text-sm text-white/60">
            <Link to={ROUTES.ABOUT} className="block hover:text-white transition">About us</Link>
            <Link to={ROUTES.CAMPAIGNS} className="block hover:text-white transition">Campaigns</Link>
            <Link to={ROUTES.PROGRAMMES} className="block hover:text-white transition">Volunteer</Link>
            <Link to={ROUTES.TRANSPARENCY} className="block hover:text-white transition">Transparency</Link>
          </div>
        </div>
        <div>
          <h3 className="font-semibold text-sm tracking-wide text-white">Reach us</h3>
          <div className="mt-5 space-y-3 text-sm text-white/60">
            <p>hello@roottogether.org</p>
            <p>+1 (415) 555-0198</p>
          </div>
        </div>
      </div>
    </footer>
  )
}
```
