
import { NavLink, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard, Users, Shield, Building2, Truck,
  Package, Tag, Warehouse, ClipboardList, BookOpen,
  Factory, ShoppingCart, UserCheck, Receipt, PackageCheck,
  Route, MapPin, Activity, AlertCircle, Settings, PackageOpen,
  ChevronLeft, ChevronRight,
} from 'lucide-react'
import { useAuthStore } from '../../store/auth.store'
import { useUIStore } from '../../store/ui.store'
import { ROLE_LABELS } from '../../utils/roles'
import logoLight from '../../assets/logo-light.png';
import logoDark from '../../assets/logo-dark.png';

const ALL_MENU = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, path: '/dashboard' },
  { key: 'usuarios', label: 'Usuarios', icon: Users, path: '/usuarios' },
  { key: 'roles', label: 'Roles', icon: Shield, path: '/roles' },
  { key: 'sucursales', label: 'Sucursales', icon: Building2, path: '/sucursales' },
  { key: 'vehiculos', label: 'Vehiculos', icon: Truck, path: '/vehiculos' },
  { key: 'productos', label: 'Productos', icon: Package, path: '/productos' },
  { key: 'categorias', label: 'Categorias', icon: Tag, path: '/categorias' },
  { key: 'bodegas', label: 'Bodegas', icon: Warehouse, path: '/bodegas' },
  { key: 'inventario', label: 'Inventario', icon: ClipboardList, path: '/inventario' },
  { key: 'kardex', label: 'Kardex', icon: BookOpen, path: '/kardex' },
  { key: 'proveedores', label: 'Proveedores', icon: Factory, path: '/proveedores' },
  { key: 'compras', label: 'Compras', icon: ShoppingCart, path: '/compras' },
  { key: 'clientes', label: 'Clientes', icon: UserCheck, path: '/clientes' },
  { key: 'ventas', label: 'Ventas', icon: Receipt, path: '/ventas' },
  { key: 'pedidos', label: 'Pedidos', icon: PackageCheck, path: '/pedidos' },
  { key: 'logistica', label: 'Logistica', icon: Route, path: '/logistica' },
  { key: 'entregas', label: 'Entregas', icon: PackageOpen, path: '/entregas' },
  { key: 'mapa', label: 'Mapa GPS', icon: MapPin, path: '/mapa' },
  { key: 'tracking', label: 'Tracking', icon: Activity, path: '/tracking' },
  { key: 'reclamos', label: 'Reclamos', icon: AlertCircle, path: '/reclamos' },
  { key: 'configuracion', label: 'Configuracion', icon: Settings, path: '/configuracion' },
]

const MENU_POR_ROL: Record<number, string[]> = {
  1: ['dashboard', 'usuarios', 'roles', 'sucursales', 'vehiculos', 'productos', 'categorias',
      'bodegas', 'inventario', 'kardex', 'proveedores', 'compras', 'clientes', 'ventas',
      'pedidos', 'logistica', 'entregas', 'mapa', 'tracking', 'reclamos', 'configuracion'],
  2: ['productos', 'categorias', 'inventario', 'reclamos', 'kardex', 'ventas'],
  3: ['vehiculos', 'productos', 'categorias', 'bodegas', 'inventario', 'proveedores', 'compras', 'kardex'],
  4: ['mapa', 'reclamos'],
}



export function Sidebar() {
  const { usuario } = useAuthStore()
  const { sidebarOpen, toggleSidebar, theme } = useUIStore()
  const navigate = useNavigate()

  const allowed = MENU_POR_ROL[usuario?.id_rol ?? 1] ?? []
  const items = ALL_MENU.filter((m) => allowed.includes(m.key))

  return (
    <motion.aside
      animate={{ width: sidebarOpen ? 240 : 76 }}
      transition={{ duration: 0.25, ease: 'easeInOut' }}
      className={`fixed md:relative inset-y-0 left-0 flex-shrink-0 h-screen glass-card rounded-none rounded-r-[24px] flex flex-col z-40 md:z-20 transition-transform duration-300 md:translate-x-0 ${sidebarOpen ? 'translate-x-0 overflow-hidden' : '-translate-x-full md:translate-x-0 overflow-visible items-center py-4 gap-2'}`}
    >
      <div className={`${sidebarOpen ? 'border-b border-white/10 flex items-center justify-between px-4 py-5' : 'flex flex-col items-center w-full px-0'}`}>
        {sidebarOpen ? (
          <AnimatePresence>
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.2 }}
              className="flex items-center gap-2 cursor-pointer"
              onClick={() => navigate('/dashboard')}
            >
             <img 
                src={theme === 'dark' ? logoDark : logoLight}
                alt="Logo Orbital" 
                className="w-14 h-14 object-contain" 
              />
              <span className="text-white font-semibold text-m tracking-wide font-titles">Orbital Express</span>
            </motion.div>
          </AnimatePresence>
        ) : (
         <img 
            src={theme === 'dark' ? logoDark : logoLight}
            alt="Logo Orbital" 
            className="w-14 h-14 min-w-[56px] min-h-[56px] shrink-0 object-contain cursor-pointer mb-2 hover:scale-105 transition-transform"
            onClick={() => navigate('/dashboard')}
          />
        )}

        <button
          onClick={toggleSidebar}
          className={`sidebar-collapse-btn rounded-full w-8 h-8 flex items-center justify-center ${sidebarOpen ? 'ml-auto' : 'mb-4'}`}
          title={sidebarOpen ? 'Colapsar' : 'Expandir'}
        >
          {sidebarOpen ? <ChevronLeft size={16} strokeWidth={1.5} /> : <ChevronRight size={16} strokeWidth={1.5} />}
        </button>
      </div>

      {!sidebarOpen && <div className="w-10 h-px bg-white/10 mb-2" />}

      <nav className={`flex-1 ${sidebarOpen ? 'overflow-y-auto py-3 px-2 space-y-1 w-full' : 'overflow-visible overflow-x-visible overflow-y-auto w-full flex flex-col items-center gap-3 py-2 px-[14px]'}`}>
        {items.map((item) => {
          const Icon = item.icon
          if (sidebarOpen) {
            return (
              <NavLink
                key={item.key}
                to={item.path}
                className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}
                title={item.label}
              >
                <Icon size={18} strokeWidth={1.5} className="flex-shrink-0" />
                <motion.span
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: 'auto' }}
                  transition={{ duration: 0.2 }}
                  className="text-sm whitespace-nowrap overflow-hidden"
                >
                  {item.label}
                </motion.span>
              </NavLink>
            )
          }

          return (
            <NavLink
              key={item.key}
              to={item.path}
              className="w-full flex items-center justify-center overflow-visible py-[2px]"
              title={item.label}
            >
              {({ isActive }) => (
                <motion.div
                  className={`sidebar-item-collapsed ${isActive ? 'active' : ''}`}
                  initial={isActive ? { scale: 0.85, opacity: 0 } : false}
                  animate={isActive ? { scale: 1.12, opacity: 1 } : false}
                  transition={isActive ? { type: 'spring', stiffness: 350, damping: 20 } : undefined}
                >
                  <Icon size={22} strokeWidth={1.5} className="flex-shrink-0" />
                </motion.div>
              )}
            </NavLink>
          )
        })}
      </nav>

      <div className={`${sidebarOpen ? 'border-t border-white/10 px-3 py-3' : 'mt-auto pb-1'}`}>
        <div className={`flex items-center ${sidebarOpen ? 'gap-3' : 'justify-center'}`}>
          <div className={`sidebar-user-avatar rounded-full bg-gradient-to-br from-[#6A11CB] to-[#2575FC] flex items-center justify-center text-white text-xs font-semibold flex-shrink-0 ${sidebarOpen ? 'w-8 h-8' : 'w-10 h-10'}`}>
            {usuario?.nombre?.charAt(0).toUpperCase() ?? 'U'}
          </div>
          <AnimatePresence>
            {sidebarOpen && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
                <p className="text-white text-xs font-medium truncate max-w-[130px]">{usuario?.nombre ?? 'Usuario'}</p>
                <p className="text-white/40 text-xs">{ROLE_LABELS[usuario?.id_rol ?? 0] ?? 'Rol'}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.aside>
  )
}
