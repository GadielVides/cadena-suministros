import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { User, Mail, Lock, Eye, EyeOff, UserPlus } from 'lucide-react'
import { AuroraBg } from '../../components/ui/AuroraBg'
import { GlassCard } from '../../components/ui/GlassCard'
import { GlassButton } from '../../components/ui/GlassButton'
import api from '../../api/axios'

export function RegisterPage() {
  const navigate = useNavigate()
  const [form, setForm]         = useState({ nombre: '', apellido: '', email: '', password: '', confirm: '' })
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState('')

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (form.password !== form.confirm) { setError('Las contraseñas no coinciden'); return }
    setLoading(true)
    try {
      await api.post('/auth/register', {
        nombre: form.nombre,
        apellido: form.apellido,
        email: form.email,
        password: form.password,
        id_rol: 1 // Register as admin directly for full dev ease
      })
      navigate('/login')
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { mensaje?: string } } })
        ?.response?.data?.mensaje ?? 'Error al registrar usuario'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  const Field = ({ id, label, icon: Icon, type = 'text', placeholder, value, onChange }: {
    id: string; label: string; icon: React.ElementType
    type?: string; placeholder: string; value: string; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  }) => (
    <div className="space-y-1.5">
      <label className="text-white/70 text-sm font-medium">{label}</label>
      <div className="relative">
        <Icon size={16} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
        <input id={id} type={type} value={value} onChange={onChange} placeholder={placeholder} required
          className="w-full glass-btn text-white placeholder:text-white/30 pl-9 pr-4 py-2.5 text-sm
                     outline-none focus:border-[#6A11CB]/60 focus:bg-white/15 transition-all" />
      </div>
    </div>
  )

  return (
    <div className="aurora-bg min-h-screen flex items-center justify-center p-4">
      <AuroraBg />

      <GlassCard className="w-full max-w-md" animate delay={0.1}>
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.2, duration: 0.4 }} className="flex flex-col items-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#6A11CB] to-[#2575FC]
                          flex items-center justify-center text-white font-bold text-xl mb-3
                          shadow-lg shadow-[#6A11CB]/30">CS</div>
          <h1 className="text-2xl font-semibold text-white">Crear cuenta</h1>
          <p className="text-white/50 text-sm mt-1">Cadena de Suministros</p>
        </motion.div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field id="input-nombre" label="Nombre" icon={User}
              placeholder="Juan" value={form.nombre} onChange={set('nombre')} />
            <Field id="input-apellido" label="Apellido" icon={User}
              placeholder="Pérez" value={form.apellido} onChange={set('apellido')} />
          </div>
          <Field id="input-email" label="Correo electrónico" icon={Mail} type="email"
            placeholder="usuario@empresa.com" value={form.email} onChange={set('email')} />

          {/* Password */}
          <div className="space-y-1.5">
            <label className="text-white/70 text-sm font-medium">Contraseña</label>
            <div className="relative">
              <Lock size={16} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
              <input id="input-password" type={showPass ? 'text' : 'password'} value={form.password}
                onChange={set('password')} placeholder="••••••••" required
                className="w-full glass-btn text-white placeholder:text-white/30 pl-9 pr-10 py-2.5 text-sm
                           outline-none focus:border-[#6A11CB]/60 focus:bg-white/15 transition-all" />
              <button type="button" onClick={() => setShowPass(!showPass)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70">
                {showPass ? <EyeOff size={15} strokeWidth={1.5} /> : <Eye size={15} strokeWidth={1.5} />}
              </button>
            </div>
          </div>

          <Field id="input-confirm" label="Confirmar contraseña" icon={Lock}
            type={showPass ? 'text' : 'password'} placeholder="••••••••"
            value={form.confirm} onChange={set('confirm')} />

          {error && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">
              {error}
            </motion.p>
          )}

          <GlassButton id="btn-register" type="submit" variant="primary" size="lg" loading={loading} className="w-full mt-2">
            <UserPlus size={16} strokeWidth={1.5} />
            Registrarse
          </GlassButton>
        </form>

        <p className="text-center text-white/40 text-sm mt-6">
          ¿Ya tienes cuenta?{' '}
          <Link to="/login" className="text-[#A29BFE] hover:text-white transition-colors">Inicia sesión</Link>
        </p>
      </GlassCard>
    </div>
  )
}
