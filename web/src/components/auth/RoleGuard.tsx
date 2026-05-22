import { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuthStore } from '../../store/auth.store'

interface RoleGuardProps {
  children: ReactNode
  roles: number[]
}

export function RoleGuard({ children, roles }: RoleGuardProps) {
  const { usuario } = useAuthStore()

  if (!usuario || !roles.includes(usuario.id_rol))
    return <Navigate to="/dashboard" replace />

  return <>{children}</>
}
