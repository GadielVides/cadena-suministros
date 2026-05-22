import { motion } from 'framer-motion'
import {
  TrendingUp, Package, ShoppingCart, Users,
  AlertCircle, Truck, ArrowUpRight,
} from 'lucide-react'
import { GlassCard } from '../../components/ui/GlassCard'
import { PageTitle } from '../../components/ui/PageTitle'
import { useAuthStore } from '../../store/auth.store'

const stats = [
  { label: 'Ventas del mes',   value: '$0',  sub: 'Sin datos aún', icon: TrendingUp,   color: 'from-[#6A11CB] to-[#2575FC]', delay: 0.1 },
  { label: 'Productos activos',value: '—',   sub: 'Sin datos aún', icon: Package,      color: 'from-[#4A00E0] to-[#8E2DE2]', delay: 0.15 },
  { label: 'Pedidos hoy',      value: '—',   sub: 'Sin datos aún', icon: ShoppingCart, color: 'from-[#12C2E9] to-[#2575FC]', delay: 0.2 },
  { label: 'Clientes',         value: '—',   sub: 'Sin datos aún', icon: Users,        color: 'from-[#8E2DE2] to-[#6A11CB]', delay: 0.25 },
  { label: 'Stock bajo',       value: '—',   sub: 'Sin datos aún', icon: AlertCircle,  color: 'from-[#FC4A1A] to-[#F7B733]', delay: 0.3 },
  { label: 'En reparto',       value: '—',   sub: 'Sin datos aún', icon: Truck,        color: 'from-[#1A2980] to-[#26D0CE]', delay: 0.35 },
]

export function DashboardPage() {
  const { usuario } = useAuthStore()

  return (
    <div>
      <PageTitle
        title={`Bienvenido, ${usuario?.nombre ?? 'Usuario'} 👋`}
        subtitle="Panel de control — Cadena de Suministros"
      />

      {/* Welcome card */}
      <GlassCard className="mb-6" delay={0.05}>
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <p className="text-white/60 text-sm">Hoy es</p>
            <p className="text-white font-semibold">
              {new Date().toLocaleDateString('es-GT', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
          <div className="flex items-center gap-2 glass-btn px-4 py-2 text-sm text-white/70">
            <ArrowUpRight size={16} strokeWidth={1.5} className="text-[#A29BFE]" />
            Sistema operativo
          </div>
        </div>
      </GlassCard>

      {/* Stats grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {stats.map((s) => {
          const Icon = s.icon
          return (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: s.delay }}
              className="glass-card-hover flex items-center gap-4"
            >
              <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${s.color}
                              flex items-center justify-center flex-shrink-0 shadow-lg`}>
                <Icon size={22} strokeWidth={1.5} className="text-white" />
              </div>
              <div>
                <p className="text-white/60 text-xs">{s.label}</p>
                <p className="text-white text-xl font-semibold">{s.value}</p>
                <p className="text-white/30 text-xs">{s.sub}</p>
              </div>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}
