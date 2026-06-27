import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import './MapaGPS.dark.css'
import { PageTitle } from '../../../components/ui/PageTitle'
import api from '../../../api/axios'
import { useReverseGeocode } from '../../../hooks/useReverseGeocode'
import { toNullableNumber } from '../../../utils/number'
import { supabase } from '../../../api/supabase'
import { ChevronLeft, ChevronRight } from 'lucide-react'

interface GPSItem {
  id: number
  id_usuario: number
  id_logistica: number | null
  latitud: number
  longitud: number
  velocidad: number | null
  bateria: number | null
  updated_at: string
  usuario_nombre: string
  usuario_apellido: string
  estado_disponibilidad?: string
}

interface PedidoDestino {
  id_pedido: number
  id_venta: number
  codigo?: string
  direccion_entrega: string
  latitud: number | null
  longitud: number | null
  lugar_legible: string | null
  cliente_nombre: string
  cliente_apellido: string
  estado: string
  repartidor_nombre?: string
  repartidor_apellido?: string
}

interface ClienteMapa {
  id_cliente: number
  nombre: string
  apellido: string
  telefono: string | null
  direccion: string | null
  sobrenombre: string | null
  latitud: number | null
  longitud: number | null
}

const formatEstado = (estado: string) => {
  switch (estado) {
    case 'pendiente': return 'Pendiente'
    case 'en_camino': return 'En camino'
    default: return estado.charAt(0).toUpperCase() + estado.slice(1)
  }
}

const disponibleIcon = L.divIcon({
  className: '',
  html: '<div style="width:16px;height:16px;border-radius:9999px;background:linear-gradient(135deg,#00C853,#64DD17);border:2px solid rgba(255,255,255,0.9);box-shadow:0 0 0 6px rgba(0,200,83,0.14)"></div>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
})

const ocupadoIcon = L.divIcon({
  className: '',
  html: '<div style="width:28px;height:28px;border-radius:9999px;background:linear-gradient(135deg,#FF9F43,#FF5252);border:2px solid rgba(255,255,255,0.95);box-shadow:0 0 0 6px rgba(255,159,67,0.14);display:flex;align-items:center;justify-content:center;font-size:15px;line-height:1">🚗</div>',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
})

const offlineIcon = L.divIcon({
  className: '',
  html: '<div style="width:16px;height:16px;border-radius:9999px;background:linear-gradient(135deg,#7F8C8D,#95A5A6);border:2px solid rgba(255,255,255,0.9);box-shadow:0 0 0 6px rgba(127,140,141,0.14)"></div>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
})

const getRepartidorIcon = (estado: string) => {
  if (estado === 'ocupado') return ocupadoIcon
  if (estado === 'offline') return offlineIcon
  return disponibleIcon
}

const deliveryIcon = L.divIcon({
  className: '',
  html: '<div style="width:28px;height:28px;border-radius:9999px;background:linear-gradient(135deg,#6A11CB,#2575FC);border:2px solid rgba(255,255,255,0.95);box-shadow:0 0 0 6px rgba(106,17,203,0.14);display:flex;align-items:center;justify-content:center;font-size:15px;line-height:1">📦</div>',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
})

const clientIcon = L.divIcon({
  className: '',
  html: '<div style="width:28px;height:28px;border-radius:9999px;background:linear-gradient(135deg,#00C853,#64DD17);border:2px solid rgba(255,255,255,0.95);box-shadow:0 0 0 6px rgba(0,200,83,0.14);display:flex;align-items:center;justify-content:center;font-size:15px;line-height:1">🙂</div>',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
})

// ─── Componente que anima el mapa cuando cambia el centro ───────────────────
function AnimatedRecenter({ center }: { center: [number, number] | null }) {
  const map = useMap()
  const prevCenter = useRef<[number, number] | null>(null)

  useEffect(() => {
    if (!center) return
    const [lat, lng] = center
    const [pLat, pLng] = prevCenter.current ?? [null, null]

    // Si la posición cambió, animar suavemente
    if (pLat !== lat || pLng !== lng) {
      map.flyTo([lat, lng], map.getZoom(), {
        animate: true,
        duration: 0.8,      // segundos — equivalente al smooth camera de Flutter
        easeLinearity: 0.5,
      })
      prevCenter.current = [lat, lng]
    }
  }, [center, map])

  return null
}

// ─── Detecta cambios de posición en el tracking y dispara callback ──────────
function usePositionAnimation(
  tracking: GPSItem[],
  onMoved: (item: GPSItem) => void
) {
  const prevPositions = useRef<Record<number, { lat: number; lng: number }>>({})

  useEffect(() => {
    for (const item of tracking) {
      const lat = toNullableNumber(item.latitud)
      const lng = toNullableNumber(item.longitud)
      if (lat === null || lng === null) continue

      const prev = prevPositions.current[item.id_usuario]
      if (prev && (prev.lat !== lat || prev.lng !== lng)) {
        onMoved(item)
      }
      prevPositions.current[item.id_usuario] = { lat, lng }
    }
  }, [tracking, onMoved])
}

const formatTimeAgo = (dateStr: string | Date | undefined | null): string => {
  if (!dateStr) return '—'
  const str = typeof dateStr === 'string' ? dateStr : dateStr.toString()
  let dateObj = new Date(str)
  if (!str.endsWith('Z') && !str.includes('+') && !str.includes('-')) {
    const isoLike = str.replace(' ', 'T')
    dateObj = new Date(isoLike.endsWith('Z') ? isoLike : `${isoLike}Z`)
  }
  if (Number.isNaN(dateObj.getTime())) return '—'

  const now = new Date()
  const diffMs = now.getTime() - dateObj.getTime()
  const diffSec = Math.floor(diffMs / 1000)
  const diffMin = Math.floor(diffSec / 60)
  const diffHrs = Math.floor(diffMin / 60)
  const diffDays = Math.floor(diffHrs / 24)

  if (diffSec < 60) return 'Hace un momento'
  if (diffMin < 60) return diffMin === 1 ? 'Hace 1 minuto' : `Hace ${diffMin} minutos`
  if (diffHrs < 24) return diffHrs === 1 ? 'Hace 1 hora' : `Hace ${diffHrs} horas`
  if (diffDays < 7) return diffDays === 1 ? 'Hace 1 día' : `Hace ${diffDays} días`
  const diffWeeks = Math.floor(diffDays / 7)
  if (diffDays < 30) return diffWeeks === 1 ? 'Hace 1 semana' : `Hace ${diffWeeks} semanas`
  const diffMonths = Math.floor(diffDays / 30)
  return diffMonths === 1 ? 'Hace 1 mes' : `Hace ${diffMonths} meses`
}

export function MapaGPSPage() {
  const queryClient = useQueryClient()
  const { reverseGeocodeWithCache } = useReverseGeocode()
  const [trackingAddressById, setTrackingAddressById] = useState<Record<number, string>>({})
  const [deliveryAddressById, setDeliveryAddressById] = useState<Record<number, string>>({})
  const [loadingTrackingId, setLoadingTrackingId] = useState<number | null>(null)
  const [loadingDeliveryId, setLoadingDeliveryId] = useState<number | null>(null)

  const [selectedRepartidorId, setSelectedRepartidorId] = useState<number | null>(null)
  const [activeCenter, setActiveCenter] = useState<[number, number] | null>(null)
  const [autoFollow, setAutoFollow] = useState(false)

  // ── Estado del panel lateral ──────────────────────────────────────────────
  const [sidebarOpen, setSidebarOpen] = useState(true)

  // ── IDs que acaban de moverse (para pulso visual) ─────────────────────────
  const [movedIds, setMovedIds] = useState<Set<number>>(new Set())

  const { data: tracking = [], isLoading, error } = useQuery<GPSItem[]>({
    queryKey: ['tracking-gps'],
    queryFn: async () => {
      const { data } = await api.get('/tracking-gps')
      return data.data ?? []
    },
    refetchInterval: 60000,
  })

  useEffect(() => {
    if (!supabase) return
    const channel = supabase
      .channel('tracking-gps-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tracking_gps' },
        () => { void queryClient.invalidateQueries({ queryKey: ['tracking-gps'] }) }
      )
      .subscribe()

    return () => { void supabase?.removeChannel(channel) }
  }, [queryClient])

  const onRepartidorMoved = useCallback((item: GPSItem) => {
    setMovedIds((prev) => {
      const next = new Set(prev)
      next.add(item.id_usuario)
      return next
    })
    // Si el repartidor seleccionado se movió, seguir su cámara suavemente
    if (autoFollow && selectedRepartidorId === item.id_usuario) {
      const lat = toNullableNumber(item.latitud)
      const lng = toNullableNumber(item.longitud)
      if (lat !== null && lng !== null) {
        setActiveCenter([lat, lng])
      }
    }
    // Limpiar el pulso visual tras 1.5s
    setTimeout(() => {
      setMovedIds((prev) => {
        const next = new Set(prev)
        next.delete(item.id_usuario)
        return next
      })
    }, 1500)
  }, [autoFollow, selectedRepartidorId])

  // ── Hook de animación: detecta repartidores que se movieron ──────────────
  usePositionAnimation(tracking, onRepartidorMoved)

  const { data: pedidos = [] } = useQuery<PedidoDestino[]>({
    queryKey: ['pedidos', 'mapa'],
    queryFn: async () => {
      const { data } = await api.get('/pedidos')
      return data.data ?? []
    },
    refetchInterval: 10000,
  })

  const { data: clientes = [] } = useQuery<ClienteMapa[]>({
    queryKey: ['clientes'],
    queryFn: async () => {
      const { data } = await api.get('/clientes')
      return data.data ?? []
    },
    refetchInterval: 10000,
  })

  const destinos = useMemo(
    () =>
      pedidos.filter(
        (p) =>
          toNullableNumber(p.latitud) !== null &&
          toNullableNumber(p.longitud) !== null &&
          p.estado !== 'entregado' &&
          p.estado !== 'fallido',
      ),
    [pedidos],
  )

  const clientesConUbicacion = useMemo(
    () => clientes.filter((c) => toNullableNumber(c.latitud) !== null && toNullableNumber(c.longitud) !== null),
    [clientes],
  )

  const handleTrackingClick = async (item: GPSItem) => {
    setSelectedRepartidorId(item.id_usuario)
    if (trackingAddressById[item.id] || loadingTrackingId === item.id) return

    const lat = toNullableNumber(item.latitud)
    const lon = toNullableNumber(item.longitud)
    if (lat === null || lon === null) return

    setLoadingTrackingId(item.id)
    const address = await reverseGeocodeWithCache(lat, lon)
    if (address) {
      setTrackingAddressById((current) => ({ ...current, [item.id]: address }))
    }
    setLoadingTrackingId(null)
  }

  const handleDeliveryClick = async (pedido: PedidoDestino) => {
    if (deliveryAddressById[pedido.id_pedido] || loadingDeliveryId === pedido.id_pedido) return

    if (pedido.lugar_legible) {
      setDeliveryAddressById((current) => ({ ...current, [pedido.id_pedido]: pedido.lugar_legible as string }))
      return
    }

    const lat = toNullableNumber(pedido.latitud)
    const lon = toNullableNumber(pedido.longitud)

    if (lat === null || lon === null) {
      setDeliveryAddressById((current) => ({ ...current, [pedido.id_pedido]: pedido.direccion_entrega }))
      return
    }

    setLoadingDeliveryId(pedido.id_pedido)
    const address = await reverseGeocodeWithCache(lat, lon)
    setDeliveryAddressById((current) => ({
      ...current,
      [pedido.id_pedido]: address ?? pedido.direccion_entrega,
    }))
    setLoadingDeliveryId(null)
  }

  const defaultCenter: [number, number] = [13.979669, -89.563931]

  return (
    <div>
      <PageTitle title="Mapa GPS" subtitle="Seguimiento en tiempo real de repartidores" />

      {error && <p className="mb-3 text-sm text-red-400">Error al cargar ubicaciones</p>}
      {isLoading && <p className="mb-3 text-sm text-[var(--text-secondary)]">Cargando mapa...</p>}

      <div className="glass-card !p-2 overflow-hidden">
        <div className="mb-3 flex items-center justify-between px-1">
          <div>
            <h2 className="text-sm font-semibold" style={{ color: 'var(--mapa-text-primary)' }}>Tracking + destinos + clientes</h2>
            <p className="text-xs" style={{ color: 'var(--mapa-text-muted)' }}>Repartidores en vivo, entregas y clientes con ubicación registrada.</p>
          </div>
          <div className="text-right text-xs" style={{ color: 'var(--mapa-text-muted)' }}>
            <p>{tracking.length} repartidores</p>
            <p>{destinos.length} destinos</p>
            <p>{clientesConUbicacion.length} clientes</p>
          </div>
        </div>

        <div className="flex h-[68vh] w-full overflow-hidden rounded-2xl backdrop-blur-md" style={{ border: '1px solid var(--mapa-border)', background: 'var(--mapa-surface-1)' }}>
          {/* Map area */}
          <div className="flex-1 h-full relative">
            <MapContainer
              center={defaultCenter}
              zoom={15}
              scrollWheelZoom
              doubleClickZoom
              dragging
              touchZoom
              zoomControl
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                attribution='&copy; OpenStreetMap contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              <AnimatedRecenter center={activeCenter} />

              {clientesConUbicacion.map((cliente) => {
                const lat = toNullableNumber(cliente.latitud)
                const lon = toNullableNumber(cliente.longitud)
                if (lat === null || lon === null) return null
                return (
                  <Marker key={`cliente-${cliente.id_cliente}`} position={[lat, lon]} icon={clientIcon}>
                    <Popup>
                      <div className="space-y-1 text-sm">
                        <p className="font-semibold text-white">{cliente.nombre} {cliente.apellido}</p>
                        {cliente.sobrenombre && <p className="text-white/70">{cliente.sobrenombre}</p>}
                        <p className="text-white/70">{cliente.direccion ?? 'Sin dirección registrada'}</p>
                        {cliente.telefono && <p className="text-xs text-white/40">Tel: {cliente.telefono}</p>}
                        <p className="text-xs text-white/40">Lat: {lat.toFixed(5)} · Lng: {lon.toFixed(5)}</p>
                      </div>
                    </Popup>
                  </Marker>
                )
              })}

              {destinos.map((pedido) => {
                const lat = toNullableNumber(pedido.latitud)
                const lon = toNullableNumber(pedido.longitud)
                if (lat === null || lon === null) return null
                return (
                  <Marker
                    key={`pedido-${pedido.id_pedido}`}
                    position={[lat, lon]}
                    icon={deliveryIcon}
                    zIndexOffset={500}
                    eventHandlers={{ click: () => { void handleDeliveryClick(pedido) } }}
                  >
                    <Popup className="custom-popup">
                      <div className="space-y-1 text-sm min-w-[200px] min-h-[50px]">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-white">Entrega {pedido.codigo ?? 'sin codigo'}</p>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            pedido.estado === 'pendiente' ? 'bg-yellow-500/20 text-yellow-300' :
                            pedido.estado === 'en_camino' ? 'bg-blue-500/20 text-blue-300' :
                            'bg-purple-500/20 text-purple-300'
                          }`}>
                            {formatEstado(pedido.estado)}
                          </span>
                        </div>
                        <p className="text-white/70">
                          {deliveryAddressById[pedido.id_pedido] ?? (loadingDeliveryId === pedido.id_pedido ? 'Obteniendo dirección...' : pedido.lugar_legible ?? pedido.direccion_entrega)}
                        </p>
                        <p className="text-xs text-white/40">Cliente: {pedido.cliente_nombre} {pedido.cliente_apellido}</p>
                        {pedido.repartidor_nombre ? (
                          <p className="text-xs text-aurora-lavender font-medium">
                            Repartidor: {pedido.repartidor_nombre} {pedido.repartidor_apellido}
                          </p>
                        ) : (
                          <p className="text-xs text-white/30 italic">Sin repartidor asignado</p>
                        )}
                        <p className="text-xs text-white/40">Lat: {lat.toFixed(5)} · Lng: {lon.toFixed(5)}</p>
                      </div>
                    </Popup>
                  </Marker>
                )
              })}

              {tracking.map((p) => {
                const lat = toNullableNumber(p.latitud)
                const lon = toNullableNumber(p.longitud)
                if (lat === null || lon === null) return null

                const estado = p.estado_disponibilidad ?? (p.id_logistica ? 'ocupado' : 'disponible')
                const icon = getRepartidorIcon(estado)
                const speedVal = toNullableNumber(p.velocidad)
                const speed = speedVal !== null ? `${speedVal.toFixed(1)} km/h` : '0.0 km/h'
                const batteryVal = toNullableNumber(p.bateria)
                const battery = batteryVal !== null ? `${batteryVal.toFixed(0)}%` : '—'

                return (
                  <Marker
                    key={`tracking-${p.id_usuario}`}
                    position={[lat, lon]}
                    icon={icon}
                    zIndexOffset={1000}
                    eventHandlers={{ click: () => { void handleTrackingClick(p) } }}
                  >
                    <Popup>
                      <div className="space-y-1.5 text-sm min-w-[180px]">
                        <div className="flex items-center justify-between gap-2 border-b border-white/5 pb-1.5 mb-1.5">
                          <p className="font-semibold text-white">{p.usuario_nombre} {p.usuario_apellido}</p>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold uppercase ${
                            estado === 'disponible' ? 'bg-green-500/20 text-green-300' :
                            estado === 'ocupado' ? 'bg-orange-500/20 text-orange-300' :
                            'bg-white/10 text-white/40'
                          }`}>
                            {estado}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs text-white/70">
                          <span>Velocidad:</span>
                          <span className="font-mono font-semibold text-emerald-400">{speed}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs text-white/70">
                          <span>Batería:</span>
                          <span className="font-mono text-white/60">🔋 {battery}</span>
                        </div>
                        <p className="text-[11px] text-white/40 pt-1.5 border-t border-white/5 mt-1.5">
                          Actualizado: {formatTimeAgo(p.updated_at)}
                        </p>
                      </div>
                    </Popup>
                  </Marker>
                )
              })}
            </MapContainer>
          </div>

          {/* ── Sidebar ───────────────────────────────────────────────────── */}
          <div
            className="h-full flex flex-col transition-all duration-300 overflow-hidden"
            style={{ borderLeft: '1px solid var(--mapa-border)', background: 'var(--mapa-surface-2)', width: sidebarOpen ? '20rem' : '2.75rem', minWidth: sidebarOpen ? '20rem' : '2.75rem' }}
          >
            {/* Header del sidebar */}
            <div className="flex items-center justify-between px-3 py-2.5 flex-shrink-0" style={{ borderBottom: '1px solid var(--mapa-border)' }}>
              {sidebarOpen && (
                <div className="flex items-center gap-2 min-w-0">
                  <h3 className="text-sm font-semibold truncate" style={{ color: 'var(--mapa-text-primary)' }}>
                    Repartidores Activos
                  </h3>
                  {tracking.length > 0 && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: 'var(--mapa-accent-bg)', color: 'var(--mapa-accent-text)' }}>
                      {tracking.length}
                    </span>
                  )}
                </div>
              )}
              <button
                onClick={() => setSidebarOpen((v) => !v)}
                className="p-1 rounded-lg transition-colors flex-shrink-0" style={{ color: 'var(--mapa-text-muted)' }}
                title={sidebarOpen ? 'Colapsar panel' : 'Expandir panel'}
              >
                {sidebarOpen ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
              </button>
            </div>

            {/* Lista de repartidores — visible solo cuando está abierto */}
            {sidebarOpen && (
              <div className="flex-1 overflow-y-auto p-2 space-y-1.5 custom-scrollbar">
                {tracking.length > 0 && (
                  <div className="flex items-center gap-2 px-1.5 py-1 mb-1.5 border-b border-[var(--mapa-border)] pb-2">
                    <input
                      type="checkbox"
                      id="auto-follow-gps"
                      checked={autoFollow}
                      onChange={(e) => setAutoFollow(e.target.checked)}
                      className="rounded bg-white/5 border-white/20 text-purple-600 focus:ring-purple-500 focus:ring-offset-0 cursor-pointer"
                    />
                    <label htmlFor="auto-follow-gps" className="text-xs font-medium cursor-pointer select-none" style={{ color: 'var(--mapa-text-secondary)' }}>
                      Auto-seguir repartidor seleccionado
                    </label>
                  </div>
                )}
                {tracking.length === 0 ? (
                  <p className="text-xs text-center py-8 italic" style={{ color: 'var(--mapa-text-muted)' }}>
                    Ningún repartidor activo
                  </p>
                ) : (
                  tracking.map((p) => {
                    const isSelected = selectedRepartidorId === p.id_usuario
                    const hasMoved = movedIds.has(p.id_usuario)
                    const batteryVal = toNullableNumber(p.bateria)
                    const speedVal = toNullableNumber(p.velocidad)
                    const battery = batteryVal !== null ? `${batteryVal.toFixed(0)}%` : '—'
                    const speed = speedVal !== null ? `${speedVal.toFixed(1)} km/h` : '0.0 km/h'
                    const estado = p.estado_disponibilidad ?? (p.id_logistica ? 'ocupado' : 'disponible')

                    let estadoLabel = 'Disponible'
                    let estadoCls = 'bg-green-500/15 text-green-300'
                    if (estado === 'ocupado') {
                      estadoLabel = 'Ocupado'
                      estadoCls = 'bg-orange-500/15 text-orange-300'
                    } else if (estado === 'offline') {
                      estadoLabel = 'Offline'
                      estadoCls = 'bg-white/10 text-white/50'
                    }

                    return (
                      <button
                        key={p.id_usuario}
                        onClick={() => {
                          const lat = toNullableNumber(p.latitud)
                          const lon = toNullableNumber(p.longitud)
                          if (lat !== null && lon !== null) {
                            setSelectedRepartidorId(p.id_usuario)
                            setActiveCenter([lat, lon])
                            void handleTrackingClick(p)
                          }
                        }}
                        className={[
                          'w-full text-left p-2.5 rounded-xl border transition-all duration-200 flex flex-col gap-1.5',
                          hasMoved ? 'ring-2 ring-emerald-400/40' : '',
                        ].join(' ')}
                        style={{
                          background: isSelected ? 'var(--mapa-card-selected)' : 'var(--mapa-card-bg)',
                          border: `1px solid ${isSelected ? 'var(--mapa-card-border-sel)' : 'var(--mapa-border)'}`,
                        }}
                      >
                        {/* Nombre + estado */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {/* Dot de estado */}
                            <span className={`w-2 h-2 rounded-full flex-shrink-0 ${
                              estado === 'disponible' ? 'bg-green-500' :
                              estado === 'ocupado' ? 'bg-orange-400' :
                              'bg-[var(--text-muted)]'
                            }`} />
                            <span className="font-semibold text-xs truncate" style={{ color: isSelected ? 'var(--mapa-accent-text)' : 'var(--mapa-text-primary)' }}>
                              {p.usuario_nombre} {p.usuario_apellido}
                            </span>
                          </div>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono flex-shrink-0 ${estadoCls}`}>
                            {estadoLabel}
                          </span>
                        </div>

                        {/* Métricas */}
                        <div className="flex items-center justify-between text-[11px] font-mono" style={{ color: 'var(--mapa-text-secondary)' }}>
                          <span>🔋 {battery}</span>
                          <span>⚡ {speed}</span>
                        </div>

                        {/* Última actualización */}
                        <p className="text-[10px] leading-none" style={{ color: 'var(--mapa-text-muted)' }}>
                          {formatTimeAgo(p.updated_at)}
                          {hasMoved && (
                            <span className="ml-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                              · posición actualizada
                            </span>
                          )}
                        </p>
                      </button>
                    )
                  })
                )}
              </div>
            )}

            {/* Sidebar colapsado: iconos verticales de estado */}
            {!sidebarOpen && (
              <div className="flex-1 overflow-y-auto py-2 flex flex-col items-center gap-2">
                {tracking.map((p) => {
                  const isSelected = selectedRepartidorId === p.id_usuario
                  const estado = p.estado_disponibilidad ?? (p.id_logistica ? 'ocupado' : 'disponible')
                  const hasMoved = movedIds.has(p.id_usuario)
                  return (
                    <button
                      key={p.id_usuario}
                      onClick={() => {
                        const lat = toNullableNumber(p.latitud)
                        const lon = toNullableNumber(p.longitud)
                        if (lat !== null && lon !== null) {
                          setSidebarOpen(true)
                          setSelectedRepartidorId(p.id_usuario)
                          setActiveCenter([lat, lon])
                          void handleTrackingClick(p)
                        }
                      }}
                      title={`${p.usuario_nombre} ${p.usuario_apellido} · ${estado}`}
                      className={[
                        'w-7 h-7 rounded-full border-2 transition-all',
                        hasMoved ? 'ring-2 ring-emerald-400/40' : '',
                        isSelected
                          ? 'border-purple-400/50 scale-110'
                          : 'border-white/20 hover:border-white/40',
                        estado === 'disponible' ? 'bg-green-500' :
                        estado === 'ocupado' ? 'bg-orange-400' :
                        'bg-gray-500',
                      ].join(' ')}
                    />
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}