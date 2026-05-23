import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { PageTitle } from '../../components/ui/PageTitle'
import { GlassCard } from '../../components/ui/GlassCard'
import { GlassButton } from '../../components/ui/GlassButton'
import { useAuthStore } from '../../store/auth.store'
import api from '../../api/axios'

interface PerfilUsuario {
  id_usuario: number
  nombre: string
  email: string
  id_rol: number
}

const rolNombre = (idRol: number) => {
  if (idRol === 1) return 'Admin'
  if (idRol === 2) return 'Vendedor'
  if (idRol === 3) return 'Bodeguero'
  if (idRol === 4) return 'Repartidor'
  return `Rol ${idRol}`
}

export function ConfiguracionPage() {
  const { usuario } = useAuthStore()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  const { data: perfil } = useQuery<PerfilUsuario | null>({
    queryKey: ['mi-perfil', usuario?.id_usuario],
    enabled: !!usuario?.id_usuario,
    queryFn: async () => {
      if (!usuario?.id_usuario) return null
      const { data } = await api.get(`/usuarios/${usuario.id_usuario}`)
      return data.data ?? null
    },
  })

  const cambioPassword = useMutation({
    mutationFn: async () => {
      if (!usuario?.id_usuario) throw new Error('Usuario no disponible')
      return api.put(`/usuarios/${usuario.id_usuario}/password`, { password: newPassword })
    },
    onSuccess: () => {
      setOk('Contraseña actualizada correctamente')
      setError('')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    },
    onError: (e: unknown) => {
      setOk('')
      setError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'No se pudo actualizar la contraseña')
    },
  })

  const handleCambioPassword = () => {
    setOk('')
    setError('')
    if (!currentPassword || !newPassword || !confirmPassword) {
      setError('Completa todos los campos')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('La confirmación no coincide')
      return
    }
    if (newPassword.length < 6) {
      setError('La nueva contraseña debe tener al menos 6 caracteres')
      return
    }
    cambioPassword.mutate()
  }

  return (
    <div>
      <PageTitle title="Configuracion" subtitle="Ajustes del sistema" />

      <div className="space-y-4">
        <GlassCard animate={false}>
          <h3 className="text-white font-semibold mb-4">Perfil</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-white/50 mb-1">Nombre</p>
              <p className="text-white">{perfil?.nombre ?? usuario?.nombre ?? '—'}</p>
            </div>
            <div>
              <p className="text-white/50 mb-1">Apellido</p>
              <p className="text-white">—</p>
            </div>
            <div>
              <p className="text-white/50 mb-1">Email</p>
              <p className="text-white">{perfil?.email ?? '—'}</p>
            </div>
            <div>
              <p className="text-white/50 mb-1">Rol</p>
              <p className="text-white">{rolNombre(perfil?.id_rol ?? usuario?.id_rol ?? 0)}</p>
            </div>
          </div>
        </GlassCard>

        <GlassCard animate={false}>
          <h3 className="text-white font-semibold mb-4">Cambiar contraseña</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="current_password"
              className="glass-btn px-3 py-2.5 text-sm text-white placeholder:text-white/30 outline-none"
            />
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="new_password"
              className="glass-btn px-3 py-2.5 text-sm text-white placeholder:text-white/30 outline-none"
            />
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="confirm_password"
              className="glass-btn px-3 py-2.5 text-sm text-white placeholder:text-white/30 outline-none"
            />
          </div>
          {error && <p className="mt-3 text-red-400 text-sm">{error}</p>}
          {ok && <p className="mt-3 text-green-400 text-sm">{ok}</p>}
          <div className="mt-4">
            <GlassButton variant="primary" onClick={handleCambioPassword} loading={cambioPassword.isPending}>
              Actualizar contraseña
            </GlassButton>
          </div>
        </GlassCard>

        <GlassCard animate={false}>
          <h3 className="text-white font-semibold mb-4">Sistema</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-white/50 mb-1">Version</p>
              <p className="text-white">1.0.0</p>
            </div>
            <div>
              <p className="text-white/50 mb-1">VITE_API_URL</p>
              <p className="text-white break-all">{import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1'}</p>
            </div>
          </div>
        </GlassCard>
      </div>
    </div>
  )
}
