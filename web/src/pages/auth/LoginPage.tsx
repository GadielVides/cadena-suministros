import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Mail, Lock, LogIn, Eye, EyeOff } from 'lucide-react'
import { AuroraBg } from '../../components/ui/AuroraBg'
import { GlassCard } from '../../components/ui/GlassCard'
import { GlassButton } from '../../components/ui/GlassButton'
import { useAuth } from '../../hooks/useAuth'
import { GlassModal } from '../../components/ui/GlassModal'
import logoLight from '../../assets/logo-light.png';
import logoDark from '../../assets/logo-dark.png';
import { useUIStore } from '../../store/ui.store'

export function LoginPage() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const { theme } = useUIStore()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const user = await login(email, password)
      if (user?.id_rol === 4) {
        // Repartidor: show modal and clear credentials
        setModalOpen(true)
        setEmail('')
        setPassword('')
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { mensaje?: string } } })
        ?.response?.data?.mensaje ?? 'Credenciales incorrectas'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="aurora-bg min-h-screen flex items-center justify-center p-4">
      <AuroraBg />

      <GlassCard className="w-full max-w-md" animate delay={0.1}>
        {/* Logo */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.2, duration: 0.4 }}
          className="flex flex-col items-center mb-8"
        >
          <img
             src={theme === 'dark' ? logoDark : logoLight}
            alt="Logo Orbital Express"
            className="w-[82px] h-[82px] mb-3 object-contain"
          />
          <h1 className="text-2xl font-semibold text-white">Orbital Express | SCMS</h1>
          <p className="text-white/50 text-sm mt-1">Bienvenido</p>
        </motion.div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Email */}
          <div className="space-y-1.5">
            <label className="text-white/70 text-sm font-medium">Correo electrónico</label>
            <div className="relative">
              <Mail size={16} strokeWidth={1.5}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
              <input
                id="input-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="usuario@empresa.com"
                required
                className="w-full input-neumorphic pl-9 pr-4"
              />
            </div>
          </div>

          {/* Password */}
          <div className="space-y-1.5">
            <label className="text-white/70 text-sm font-medium">Contraseña</label>
            <div className="relative">
              <Lock size={16} strokeWidth={1.5}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
              <input
                id="input-password"
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full input-neumorphic pl-9 pr-10"
              />
              <button type="button" onClick={() => setShowPass(!showPass)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70">
                {showPass ? <EyeOff size={15} strokeWidth={1.5} /> : <Eye size={15} strokeWidth={1.5} />}
              </button>
            </div>
          </div>

          {/* Error */}
          {error && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">
              {error}
            </motion.p>
          )}

          {/* Submit */}
          <GlassButton
            id="btn-login"
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            className="w-full mt-2"
          >
            <LogIn size={16} strokeWidth={1.5} />
            Iniciar sesión
          </GlassButton>
        </form>

        <p className="text-center text-white/40 text-sm mt-6">
          ¿No tienes cuenta?{' '}
          <Link to="/register" className="text-[#A29BFE] hover:text-white transition-colors">
            Regístrate
          </Link>
        </p>
      </GlassCard>
      <GlassModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Acceso restringido"
      >
        <p className="text-white">No tienes acceso a la versión web. Por favor, usa la aplicación móvil.</p>
      </GlassModal>
    </div>
  )
}
