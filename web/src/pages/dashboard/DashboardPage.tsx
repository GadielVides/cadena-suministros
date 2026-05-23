import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { TrendingUp, Package, ShoppingCart, Users, AlertCircle, Truck, ArrowUpRight } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { GlassCard } from '../../components/ui/GlassCard'
import { PageTitle } from '../../components/ui/PageTitle'
import { useAuthStore } from '../../store/auth.store'
import api from '../../api/axios'

interface Venta { fecha: string; total: number; estado: string; id_venta: number }
interface Producto { activo: boolean }
interface Pedido { id_pedido: number; id_venta?: number }
interface Cliente { id_cliente: number }
interface Inventario { id_inventario: number }
interface Logistica { estado: string }

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

function CardStat({
  label,
  value,
  sub,
  Icon,
  color,
}: {
  label: string
  value: string
  sub: string
  Icon: LucideIcon
  color: string
}) {
  return (
    <div className="glass-card-hover flex items-center gap-4">
      <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${color} flex items-center justify-center flex-shrink-0 icon-inset`}>
        <Icon size={22} strokeWidth={1.5} className="text-white" />
      </div>
      <div>
        <p className="text-white/60 text-xs">{label}</p>
        <p className="text-white text-xl font-semibold">{value}</p>
        <p className="text-white/30 text-xs">{sub}</p>
      </div>
    </div>
  )
}

export function DashboardPage() {
  const { usuario } = useAuthStore()

  const ventasQ = useQuery<Venta[]>({
    queryKey: ['dashboard-ventas'],
    queryFn: async () => {
      const { data } = await api.get('/ventas?pagina=1&limite=500')
      return data.data ?? []
    },
  })
  const productosQ = useQuery<Producto[]>({
    queryKey: ['dashboard-productos'],
    queryFn: async () => {
      const { data } = await api.get('/productos?pagina=1&limite=500')
      return data.data ?? []
    },
  })
  const pedidosQ = useQuery<Pedido[]>({
    queryKey: ['dashboard-pedidos'],
    queryFn: async () => {
      const { data } = await api.get('/pedidos')
      return data.data ?? []
    },
  })
  const clientesQ = useQuery<Cliente[]>({
    queryKey: ['dashboard-clientes'],
    queryFn: async () => {
      const { data } = await api.get('/clientes')
      return data.data ?? []
    },
  })
  const stockBajoQ = useQuery<Inventario[]>({
    queryKey: ['dashboard-stock-bajo'],
    queryFn: async () => {
      const { data } = await api.get('/inventario/stock-bajo')
      return data.data ?? []
    },
  })
  const logisticaQ = useQuery<Logistica[]>({
    queryKey: ['dashboard-logistica'],
    queryFn: async () => {
      const { data } = await api.get('/logistica')
      return data.data ?? []
    },
  })

  const ventasMes = useMemo(() => {
    const now = new Date()
    const ini = startOfMonth(now)
    return (ventasQ.data ?? [])
      .filter((v) => v.estado === 'completada' && new Date(v.fecha) >= ini && new Date(v.fecha) <= now)
      .reduce((sum, v) => sum + Number(v.total), 0)
  }, [ventasQ.data])

  const productosActivos = useMemo(() => (productosQ.data ?? []).filter((p) => p.activo).length, [productosQ.data])
  const clientesTotal = (clientesQ.data ?? []).length
  const stockBajoTotal = (stockBajoQ.data ?? []).length
  const enReparto = useMemo(
    () => (logisticaQ.data ?? []).filter((l) => l.estado === 'en_camino' || l.estado === 'en_ruta').length,
    [logisticaQ.data],
  )

  const pedidosHoy = useMemo(() => {
    // Limitacion backend: /pedidos no devuelve created_at.
    // Fallback: contar pedidos cuyo id_venta corresponde a venta de hoy.
    const ventasHoyIds = new Set(
      (ventasQ.data ?? [])
        .filter((v) => {
          const d = new Date(v.fecha)
          const now = new Date()
          return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
        })
        .map((v) => v.id_venta),
    )
    return (pedidosQ.data ?? []).filter((p) => p.id_venta && ventasHoyIds.has(p.id_venta)).length
  }, [pedidosQ.data, ventasQ.data])

  const statSub = (qLoading: boolean, qError: boolean, okText = 'Actualizado') => {
    if (qLoading) return 'Cargando...'
    if (qError) return 'Error al cargar'
    return okText
  }

  return (
    <div>
      <PageTitle title={`Bienvenido, ${usuario?.nombre ?? 'Usuario'}`} subtitle="Panel de control - Cadena de Suministros" />

      <GlassCard className="mb-6" delay={0.05}>
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <p className="text-white/60 text-sm">Hoy es</p>
            <p className="text-white font-semibold">
              {new Date().toLocaleDateString('es-SV', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
          <div className="flex items-center gap-2 glass-btn px-4 py-2 text-sm text-white/70">
            <ArrowUpRight size={16} strokeWidth={1.5} className="text-[#A29BFE]" />
            Sistema operativo
          </div>
        </div>
      </GlassCard>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <CardStat
          label="Ventas del mes"
          value={`$${ventasMes.toFixed(2)}`}
          sub={statSub(ventasQ.isLoading, !!ventasQ.error)}
          Icon={TrendingUp}
          color="from-[#6A11CB] to-[#2575FC]"
        />
        <CardStat
          label="Productos activos"
          value={String(productosActivos)}
          sub={statSub(productosQ.isLoading, !!productosQ.error)}
          Icon={Package}
          color="from-[#4A00E0] to-[#8E2DE2]"
        />
        <CardStat
          label="Pedidos hoy"
          value={String(pedidosHoy)}
          sub={statSub(pedidosQ.isLoading || ventasQ.isLoading, !!pedidosQ.error || !!ventasQ.error, 'Estimado por ventas de hoy')}
          Icon={ShoppingCart}
          color="from-[#12C2E9] to-[#2575FC]"
        />
        <CardStat
          label="Clientes"
          value={String(clientesTotal)}
          sub={statSub(clientesQ.isLoading, !!clientesQ.error)}
          Icon={Users}
          color="from-[#8E2DE2] to-[#6A11CB]"
        />
        <CardStat
          label="Stock bajo"
          value={String(stockBajoTotal)}
          sub={statSub(stockBajoQ.isLoading, !!stockBajoQ.error)}
          Icon={AlertCircle}
          color="from-[#FC4A1A] to-[#F7B733]"
        />
        <CardStat
          label="En reparto"
          value={String(enReparto)}
          sub={statSub(logisticaQ.isLoading, !!logisticaQ.error)}
          Icon={Truck}
          color="from-[#1A2980] to-[#26D0CE]"
        />
      </div>
    </div>
  )
}
