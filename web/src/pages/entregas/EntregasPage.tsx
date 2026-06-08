import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Truck } from 'lucide-react'
import { PageTitle } from '../../components/ui/PageTitle'
import { DataTable, Column } from '../../components/ui/DataTable'
import api from '../../api/axios'

interface Entrega {
  id_entrega: number
  id_logistica: number
  codigo?: string
  fecha_inicio_ruta: string | null
  fecha_entrega: string | null
  nombre_receptor: string | null
  observaciones: string | null
  fotos: Array<{ id_foto: number; url: string }>
}

interface LogisticaRef {
  id_logistica: number
  codigo?: string
}

export function EntregasPage() {
  const { data: entregas = [], isLoading, error } = useQuery<Entrega[]>({
    queryKey: ['entregas'],
    queryFn: async () => {
      const { data: logData } = await api.get('/logistica')
      const refs: LogisticaRef[] = logData.data ?? []

      const detalles = await Promise.all(
        refs.map(async (r) => {
          try {
            const { data } = await api.get(`/entregas/${r.id_logistica}`)
            return data.data as Entrega
          } catch {
            return null
          }
        }),
      )

      return detalles.filter((x): x is Entrega => x !== null)
    },
  })

  const entregasHistoricas = useMemo(
    () =>
      entregas
        .filter((entrega) => Boolean(entrega.fecha_entrega))
        .sort((a, b) => {
          const fechaA = new Date(a.fecha_entrega ?? a.fecha_inicio_ruta ?? 0).getTime()
          const fechaB = new Date(b.fecha_entrega ?? b.fecha_inicio_ruta ?? 0).getTime()
          return fechaB - fechaA
        }),
    [entregas],
  )

  const columns: Column<Entrega>[] = [
    { key: 'id_entrega', label: 'ID', className: 'w-16 text-white/40' },
    {
      key: 'id_logistica',
      label: 'Logistica',
      render: (r) => (
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#4A00E0]/30 to-[#12C2E9]/30">
            <Truck size={13} strokeWidth={1.5} className="text-[#A29BFE]" />
          </div>
          <span className="text-white">{r.codigo ?? 'Logistica'}</span>
        </div>
      ),
    },
    {
      key: 'fecha_inicio_ruta',
      label: 'Inicio ruta',
      render: (r) => (
        <span className="text-white/70">
          {r.fecha_inicio_ruta ? new Date(r.fecha_inicio_ruta).toLocaleString() : '—'}
        </span>
      ),
    },
    {
      key: 'fecha_entrega',
      label: 'Fecha entrega',
      render: (r) => (
        <span className="text-white/70">
          {r.fecha_entrega ? new Date(r.fecha_entrega).toLocaleString() : '—'}
        </span>
      ),
    },
    {
      key: 'nombre_receptor',
      label: 'Receptor',
      render: (r) => <span className="text-white/70">{r.nombre_receptor ?? '—'}</span>,
    },
    {
      key: 'observaciones',
      label: 'Observaciones',
      render: (r) => (
        <span className="text-white/70">
          {r.observaciones?.trim() ? r.observaciones : '—'}
        </span>
      ),
    },
    {
      key: 'fotos',
      label: 'Fotos',
      className: 'w-24',
      render: (r) => (
        <span className="text-white/70">{r.fotos?.length ? `${r.fotos.length}` : '0'}</span>
      ),
    },
  ]

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <PageTitle title="Entregas" subtitle="Historial de entregas completadas" />
      </div>

      <DataTable
        columns={columns}
        data={entregasHistoricas}
        isLoading={isLoading}
        error={error ? 'Error al cargar entregas' : null}
        keyExtractor={(r) => r.id_entrega}
        emptyMessage="No hay entregas completadas"
      />
    </div>
  )
}
