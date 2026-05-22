import { motion, AnimatePresence } from 'framer-motion'
import { AlertTriangle } from 'lucide-react'
import { GlassButton } from './GlassButton'

interface ConfirmModalProps {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  loading?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmModal({
  open, title, message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  danger = true,
  loading = false,
  onConfirm, onCancel,
}: ConfirmModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onCancel}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="relative w-full max-w-sm glass-card z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col items-center text-center gap-3 mb-6">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center
                ${danger ? 'bg-red-500/20 text-red-400' : 'bg-[#6A11CB]/20 text-[#A29BFE]'}`}>
                <AlertTriangle size={22} strokeWidth={1.5} />
              </div>
              <h3 className="text-white font-semibold text-base">{title}</h3>
              <p className="text-white/60 text-sm">{message}</p>
            </div>
            <div className="flex gap-3">
              <GlassButton variant="glass" className="flex-1" onClick={onCancel} disabled={loading}>
                {cancelLabel}
              </GlassButton>
              <button
                onClick={onConfirm}
                disabled={loading}
                className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm
                  font-semibold rounded-[14px] transition-opacity disabled:opacity-60
                  ${danger
                    ? 'bg-gradient-to-r from-red-600 to-red-500 text-white'
                    : 'btn-primary'
                  }`}
              >
                {loading && (
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                  </svg>
                )}
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
