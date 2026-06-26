import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import './MapaGPS.dark.css'
import { PageTitle } from '../../../components/ui/PageTitle'
import api from '../../../api/axios'
import { useReverseGeocode } from '../../../hooks/useReverseGeocode'
import { toNullableNumber } from '../../../utils/number'

interface GPSItem {
  id: number
  id_usuario: number
  latitud: number
  longitud: number
  updated_at: string
  usuario_nombre: string
  usuario_apellido: string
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

export function MapaGPSPage() {
  const { reverseGeocodeWithCache } = useReverseGeocode()
  const [trackingAddressById, setTrackingAddressById] = useState<Record<number, string>>({})
  const [deliveryAddressById, setDeliveryAddressById] = useState<Record<number, string>>({})
  const [loadingTrackingId, setLoadingTrackingId] = useState<number | null>(null)
  const [loadingDeliveryId, setLoadingDeliveryId] = useState<number | null>(null)

  const { data: tracking = [], isLoading, error } = useQuery<GPSItem[]>({
    queryKey: ['tracking-gps'],
    queryFn: async () => {
      const { data } = await api.get('/tracking-gps')
      return data.data ?? []
    },
    refetchInterval: 10000,
  })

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

  const center: [number, number] = [13.979669, -89.563931]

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

        <div className="h-[68vh] w-full overflow-hidden rounded-2xl border border-white/10">
          <MapContainer
            center={center}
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
                        Actualizado: {new Date(p.updated_at).toLocaleString()}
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
      </div>
    </div>
  )
}