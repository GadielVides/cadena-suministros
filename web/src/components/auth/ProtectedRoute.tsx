import { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../../store/auth.store';
import { GlassModal } from '../../components/ui/GlassModal';

interface ProtectedRouteProps {
  children: ReactNode;
  roles?: number[];
}

export function ProtectedRoute({ children, roles }: ProtectedRouteProps) {
  const { token, usuario } = useAuthStore();

  if (!token) return <Navigate to="/login" replace />;

  // Repartidor (role 4) – show modal but keep current view
  if (usuario?.id_rol === 4) {
    return (
      <>
        {children}
        <GlassModal open={true} onClose={() => {}} title="Acceso restringido">
          <p className="text-white">
            No tienes acceso a la versión web. Por favor, usa la aplicación móvil.
          </p>
        </GlassModal>
      </>
    );
  }

  if (roles && usuario && !roles.includes(usuario.id_rol))
    return <Navigate to="/" replace />;

  return <>{children}</>;
}
