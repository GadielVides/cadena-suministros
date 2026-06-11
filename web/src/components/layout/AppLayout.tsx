import { Outlet } from 'react-router-dom'
import { useEffect } from 'react'
import { AnimatePresence } from 'framer-motion'
import { AuroraBg } from '../ui/AuroraBg'
import { SessionExpiredModal } from '../ui/SessionExpiredModal'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { useUIStore } from '../../store/ui.store'

export function AppLayout() {
  const sessionExpired = useUIStore((s) => s.sessionExpired)
  const setSidebarOpen = useUIStore((s) => s.setSidebarOpen)

  useEffect(() => {
    const closeOnMobile = () => {
      if (window.innerWidth < 768) {
        setSidebarOpen(false)
      }
    }

    closeOnMobile()
    window.addEventListener('resize', closeOnMobile)
    return () => window.removeEventListener('resize', closeOnMobile)
  }, [setSidebarOpen])

  return (
    <div className="aurora-bg flex h-screen overflow-hidden">
      <AuroraBg />
      <AnimatePresence>
        {sessionExpired && <SessionExpiredModal />}
      </AnimatePresence>

      {/* Sidebar */}
      <Sidebar />

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Topbar />

        <main className="flex-1 overflow-y-auto px-3 py-4 sm:px-5 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
