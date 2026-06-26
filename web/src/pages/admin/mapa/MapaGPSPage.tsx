import { useEffect, useMemo, useState } from 'react'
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
    case 'pendiente':
      return 'Pendiente'
    case 'en_camino':
      return 'En camino'
    default:
      return estado.charAt(0).toUpperCase() + estado.slice(1)
  }
}

const trackingIcon = L.divIcon({
  className: '',
  html: '<div style="width:16px;height:16px;border-radius:9999px;background:linear-gradient(135deg,#12C2E9,#4A00E0);border:2px solid rgba(255,255,255,0.9);box-shadow:0 0 0 6px rgba(18,194,233,0.14)"></div>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
})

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

function RecenterMap({ center }: { center: [number, number] | null }) {
  const map = useMap()
  if (center) {
    map.flyTo(center, 16)
  }
  return null
}

const parseBackendDate = (dateStr: string | Date | undefined | null): string => {
  if (!dateStr) return '—'
  const str = typeof dateStr === 'string' ? dateStr : dateStr.toString()
  let dateObj = new Date(str)
  if (!str.endsWith('Z') && !str.includes('+') && !str.includes('-')) {
    const isoLike = str.replace(' ', 'T')
    dateObj = new Date(isoLike.endsWith('Z') ? isoLike : `${isoLike}Z`)
  }
  return Number.isNaN(dateObj.getTime()) ? str : dateObj.toLocaleString()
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

  const { data: tracking = [], isLoading, error } = useQuery<GPSItem[]>({
    queryKey: ['tracking-gps'],
    queryFn: async () => {
      const { data } = await api.get('/tracking-gps')
      const list = data.data ?? []
      console.log('📡 [REACT GPS] tracking list:', list)
      return list
    },
    refetchInterval: 60000,
  })

  useEffect(() => {
    console.log('🔌 [REALTIME] Suscribiendo a cambios en tracking_gps...')
    const channel = supabase
      .channel('tracking-gps-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tracking_gps' },
        (payload) => {
          console.log('⚡ [REALTIME] Cambio detectado:', payload)
          void queryClient.invalidateQueries({ queryKey: ['tracking-gps'] })
        }
      )
      .subscribe((status) => {
        console.log(`🔌 [REALTIME] Estado suscripcion: ${status}`)
      })

    return () => {
      console.log('🔌 [REALTIME] Desuscribiendo de tracking_gps...')
      void supabase.removeChannel(channel)
    }
  }, [queryClient])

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
    if (trackingAddressById[item.id] || loadingTrackingId === item.id) {
      return
    }

    const lat = toNullableNumber(item.latitud)
    const lon = toNullableNumber(item.longitud)

    if (lat === null || lon === null) {
      return
    }

    setLoadingTrackingId(item.id)
    const address = await reverseGeocodeWithCache(lat, lon)
    if (address) {
      setTrackingAddressById((current) => ({ ...current, [item.id]: address }))
    }
    setLoadingTrackingId(null)
  }

  const handleDeliveryClick = async (pedido: PedidoDestino) => {
    if (deliveryAddressById[pedido.id_pedido] || loadingDeliveryId === pedido.id_pedido) {
      return
    }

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
      {isLoading && <p className="mb-3 text-sm text-white/60">Cargando mapa...</p>}

      <div className="glass-card !p-2 overflow-hidden">
        <div className="mb-3 flex items-center justify-between px-1">
          <div>
            <h2 className="text-sm font-semibold text-white">Tracking + destinos + clientes</h2>
            <p className="text-xs text-white/50">Repartidores en vivo, entregas y clientes con ubicación registrada.</p>
          </div>
          <div className="text-right text-xs text-white/40">
            <p>{tracking.length} repartidores</p>
            <p>{destinos.length} destinos</p>
            <p>{clientesConUbicacion.length} clientes</p>
          </div>
        </div>

        <div className="flex h-[68vh] w-full overflow-hidden rounded-2xl border border-white/10 bg-[#0F0C29]/50 backdrop-blur-md">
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

              <RecenterMap center={activeCenter} />

              {clientesConUbicacion.map((cliente) => (
                (() => {
                  const lat = toNullableNumber(cliente.latitud)
                  const lon = toNullableNumber(cliente.longitud)

                  if (lat === null || lon === null) {
                    return null
                  }

                  return (
                    <Marker
                      key={`cliente-${cliente.id_cliente}`}
                      position={[lat, lon]}
                      icon={clientIcon}
                    >
                      <Popup>
                        <div className="space-y-1 text-sm">
                          <p className="font-semibold text-white">
                            {cliente.nombre} {cliente.apellido}
                          </p>
                          {cliente.sobrenombre && (
                            <p className="text-white/70">{cliente.sobrenombre}</p>
                          )}
                          <p className="text-white/70">
                            {cliente.direccion ?? 'Sin dirección registrada'}
                          </p>
                          {cliente.telefono && (
                            <p className="text-xs text-white/40">Tel: {cliente.telefono}</p>
                          )}
                          <p className="text-xs text-white/40">
                            Lat: {lat.toFixed(5)} · Lng: {lon.toFixed(5)}
                          </p>
                        </div>
                      </Popup>
                    </Marker>
                  )
                })()
              ))}

              {destinos.map((pedido) => (
                (() => {
                  const lat = toNullableNumber(pedido.latitud)
                  const lon = toNullableNumber(pedido.longitud)

                  if (lat === null || lon === null) {
                    return null
                  }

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
                            <p className="font-semibold text-white">
                              Entrega {pedido.codigo ?? 'sin codigo'}
                            </p>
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
                          <p className="text-xs text-white/40">
                            Cliente: {pedido.cliente_nombre} {pedido.cliente_apellido}
                          </p>
                          {pedido.repartidor_nombre ? (
                            <p className="text-xs text-aurora-lavender font-medium">
                              Repartidor: {pedido.repartidor_nombre} {pedido.repartidor_apellido}
                            </p>
                          ) : (
                            <p className="text-xs text-white/30 italic">Sin repartidor asignado</p>
                          )}
                          <p className="text-xs text-white/40">
                            Lat: {lat.toFixed(5)} · Lng: {lon.toFixed(5)}
                          </p>
                        </div>
                      </Popup>
                    </Marker>
                  )
                })()
              ))}

              {tracking.map((p) => {
                const lat = toNullableNumber(p.latitud)
                const lon = toNullableNumber(p.longitud)

                if (lat === null || lon === null) {
                  return null
                }

                return (
                  <Marker
                    key={`tracking-${p.id}`}
                    position={[lat, lon]}
                    icon={trackingIcon}
                    zIndexOffset={1000}
                    eventHandlers={{ click: () => { void handleTrackingClick(p) } }}
                  >
                    <Popup>
                      <div className="space-y-1 text-sm">
                        <p className="font-semibold text-white">{p.usuario_nombre} {p.usuario_apellido}</p>
                        <p className="text-white/70">
                          {trackingAddressById[p.id] ?? (loadingTrackingId === p.id ? 'Obteniendo dirección...' : 'Sin dirección disponible')}
                        </p>
                        <p className="text-xs text-white/40">
                          Actualizado: {parseBackendDate(p.updated_at)}
                        </p>
                        <p className="text-xs text-white/40">
                          Lat: {lat.toFixed(5)} · Lng: {lon.toFixed(5)}
                        </p>
                      </div>
                    </Popup>
                  </Marker>
                )
              })}
            </MapContainer>
          </div>

          {/* Sidebar Area */}
          <div className="w-80 h-full border-l border-white/10 bg-[#0F0C29]/80 flex flex-col">
            <div className="p-3 border-b border-white/10">
              <h3 className="text-sm font-semibold text-white">Repartidores Activos</h3>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1.5 custom-scrollbar">
              {tracking.length === 0 ? (
                <p className="text-xs text-white/30 text-center py-8 italic">Ningún repartidor activo</p>
              ) : (
                tracking.map((p) => {
                  const isSelected = selectedRepartidorId === p.id_usuario
                  const batteryVal = toNullableNumber(p.bateria)
                  const speedVal = toNullableNumber(p.velocidad)
                  const battery = batteryVal !== null ? `${batteryVal.toFixed(0)}%` : '—'
                  const speed = speedVal !== null ? `${speedVal.toFixed(1)} km/h` : '0.0 km/h'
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
                      className={`w-full text-left p-2.5 rounded-xl border transition-all flex flex-col gap-1
                        ${isSelected 
                          ? 'bg-gradient-to-br from-[#4A00E0]/30 to-[#8E2DE2]/30 border-[#A29BFE] text-white' 
                          : 'bg-white/5 border-white/5 hover:border-white/10 hover:bg-white/10 text-white/80'}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-xs text-white">{p.usuario_nombre} {p.usuario_apellido}</span>
                        {(() => {
                          const estado = p.estado_disponibilidad ?? (p.id_logistica ? 'ocupado' : 'disponible')
                          let label = 'Disponible'
                          let cls = 'bg-green-500/20 text-green-300'
                          if (estado === 'ocupado') {
                            label = 'Ocupado'
                            cls = 'bg-blue-500/20 text-blue-300'
                          } else if (estado === 'offline') {
                            label = 'Offline'
                            cls = 'bg-white/10 text-white/40'
                          }
                          return (
                            <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${cls}`}>
                              {label}
                            </span>
                          )
                        })()}
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-white/50 font-mono">
                        <span>🔋 {battery}</span>
                        <span>⚡ {speed}</span>
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}