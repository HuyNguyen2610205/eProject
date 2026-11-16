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
