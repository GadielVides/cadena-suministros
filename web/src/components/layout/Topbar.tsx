import { Link, useNavigate } from 'react-router-dom'
import { Bell, Sun, Moon, Settings, LogOut, CreditCard } from 'lucide-react'
import { useAuthStore } from '../../store/auth.store'
import { useUIStore } from '../../store/ui.store'

const ROLES_CON_POS = [1, 2]

export function Topbar() {
  const { usuario, clearAuth } = useAuthStore()
  const { theme, toggleTheme } = useUIStore()
  const navigate = useNavigate()

  const handleLogout = () => {
    clearAuth()
    navigate('/login')
  }

  return (
    <header className="h-16 flex items-center justify-end gap-2 px-6
                       border-b border-white/10 bg-white/[0.03] backdrop-blur-sm flex-shrink-0">

      {/* POS button — solo roles 1 y 2 */}
      {usuario && ROLES_CON_POS.includes(usuario.id_rol) && (
        <Link
          to="/pos"
          id="btn-pos"
          className="btn-primary btn-primary-gradient flex items-center gap-1.5 px-4 py-2 text-sm rounded-2xl"
          style={{
            background: 'linear-gradient(135deg, #00B894 0%, #00CEC9 100%)',
            boxShadow: theme === 'dark' ? '0 4px 15px rgba(0, 184, 148, 0.40)' : undefined,
          }}
        >
          <CreditCard size={15} strokeWidth={1.5} />
          POS
        </Link>
      )}

      {/* Notificaciones */}
      <button id="btn-notifications" className="glass-btn p-2 relative" title="Notificaciones">
        <Bell size={18} strokeWidth={1.5} />
        <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#2575FC]" />
      </button>

      {/* Dark / Light toggle */}
      <button
        id="btn-theme-toggle"
        onClick={toggleTheme}
        className="glass-btn p-2"
        title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
      >
        {theme === 'dark'
          ? <Sun size={18} strokeWidth={1.5} />
          : <Moon size={18} strokeWidth={1.5} />}
      </button>

      {/* Configuración */}
      <Link to="/configuracion" id="btn-settings" className="glass-btn p-2" title="Configuración">
        <Settings size={18} strokeWidth={1.5} />
      </Link>

      {/* Cerrar sesión */}
      <button
        id="btn-logout"
        onClick={handleLogout}
        className="glass-btn p-2 text-red-400 border-red-500/20 hover:bg-red-500/10"
        title="Cerrar sesión"
      >
        <LogOut size={18} strokeWidth={1.5} />
      </button>
    </header>
  )
}
