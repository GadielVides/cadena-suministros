import { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuthStore } from '../../store/auth.store'

interface ProtectedRouteProps {
  children: ReactNode
  roles?: number[]
}

export function ProtectedRoute({ children, roles }: ProtectedRouteProps) {
  const { token, usuario } = useAuthStore()

  if (!token) return <Navigate to="/login" replace />
  if (roles && usuario && !roles.includes(usuario.id_rol))
    return <Navigate to="/dashboard" replace />

  return <>{children}</>
}
