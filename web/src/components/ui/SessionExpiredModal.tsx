import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { AlertCircle } from 'lucide-react'
import { useAuthStore } from '../../store/auth.store'
import { useUIStore } from '../../store/ui.store'

export function SessionExpiredModal() {
  const navigate = useNavigate()
  const clearAuth = useAuthStore((s) => s.clearAuth)
  const setSessionExpired = useUIStore((s) => s.setSessionExpired)

  const handleAccept = () => {
    clearAuth()
    setSessionExpired(false)
    navigate('/login')
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      handleAccept()
    }, 8000)

    return () => window.clearTimeout(timer)
  }, [])

  return (
    <motion.div
      initial={{ y: -100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: -100, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 25 }}
      className="fixed top-6 left-1/2 -translate-x-1/2 z-[9999] w-[calc(100%-2rem)] max-w-[380px]"
    >
      <div
        className="glass-card-3d p-5 border-l-[3px]"
        style={{
          background: 'rgba(239,68,68,0.15)',
          borderLeftColor: 'rgba(239,68,68,0.60)',
        }}
      >
        <div className="flex items-start gap-3">
          <AlertCircle size={22} color="#EF4444" className="mt-0.5 flex-shrink-0" />
          <div className="flex-1">
            <h3 className="text-base font-semibold text-white">Sesion expirada</h3>
            <p className="text-sm text-white/90 mt-1">Tu sesion ha vencido. Inicia sesion nuevamente.</p>
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button type="button" className="btn-primary-gradient px-4 py-2 text-sm" onClick={handleAccept}>
            Aceptar
          </button>
        </div>
      </div>
    </motion.div>
  )
}
