import { useQuery } from '@tanstack/react-query'
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { PageTitle } from '../../../components/ui/PageTitle'
import api from '../../../api/axios'

interface GPSItem {
  id: number
  id_usuario: number
  latitud: number
  longitud: number
  updated_at: string
  usuario_nombre: string
  usuario_apellido: string
}

delete (L.Icon.Default.prototype as { _getIconUrl?: unknown })._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

export function MapaGPSPage() {
  const { data = [], isLoading, error } = useQuery<GPSItem[]>({
    queryKey: ['tracking-gps'],
    queryFn: async () => { const { data } = await api.get('/tracking-gps'); return data.data ?? [] },
    refetchInterval: 10000,
  })

  const center: [number, number] = [13.979669, -89.563931]

  return (
    <div>
      <PageTitle title="Mapa GPS" subtitle="Seguimiento en tiempo real de repartidores" />

      {error && <p className="text-red-400 text-sm mb-3">Error al cargar ubicaciones</p>}
      {isLoading && <p className="text-white/60 text-sm mb-3">Cargando mapa...</p>}

      <div className="glass-card !p-2 overflow-hidden">
        <div className="h-[68vh] w-full rounded-2xl overflow-hidden border border-white/10">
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
            {data.map((p) => (
              <Marker key={p.id} position={[p.latitud, p.longitud]}>
                <Popup>
                  <div>
                    <p><strong>{p.usuario_nombre} {p.usuario_apellido}</strong></p>
                    <p>Actualizado: {new Date(p.updated_at).toLocaleString()}</p>
                    <p>Lat: {p.latitud.toFixed(5)} · Lng: {p.longitud.toFixed(5)}</p>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>
      </div>
    </div>
  )
}
