import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PackageCheck, Pencil } from 'lucide-react'
import { PageTitle } from '../../components/ui/PageTitle'
import { DataTable, Column } from '../../components/ui/DataTable'
import { GlassModal } from '../../components/ui/GlassModal'
import { GlassButton } from '../../components/ui/GlassButton'
import api from '../../api/axios'
import { toNullableNumber } from '../../utils/number'

interface Pedido {
  id_pedido: number
  id_venta: number
  id_cliente: number
  direccion_entrega: string
  latitud: number | null
  longitud: number | null
  lugar_legible: string | null
  fecha_estimada: string | null
  estado: 'pendiente' | 'en_camino' | 'entregado' | 'fallido' | string
  cliente_nombre: string
  cliente_apellido: string
}

const ESTADOS = ['pendiente', 'en_camino', 'entregado', 'fallido']

export function PedidosPage() {
  const qc = useQueryClient()
  const [editing, setEditing] = useState<Pedido | null>(null)
  const [estado, setEstado] = useState('')
  const [apiError, setApiError] = useState('')

  const { data: pedidos = [], isLoading, error } = useQuery<Pedido[]>({
    queryKey: ['pedidos'],
    queryFn: async () => {
      const { data } = await api.get('/pedidos')
      return data.data ?? []
    },
  })

  const updateEstado = useMutation({
    mutationFn: ({ id, value }: { id: number; value: string }) => api.put(`/pedidos/${id}/estado`, { estado: value }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pedidos'] })
      setEditing(null)
      setApiError('')
    },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al actualizar estado'),
  })

  const badge = (value: Pedido['estado']) => (
    <span className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium
      ${value === 'pendiente' ? 'bg-amber-500/15 text-amber-300'
      : value === 'en_camino' ? 'bg-blue-500/15 text-blue-300'
      : value === 'entregado' ? 'bg-green-500/15 text-green-400'
      : 'bg-red-500/15 text-red-400'}`}>
      {value}
    </span>
  )

  const columns: Column<Pedido>[] = [
    { key: 'id_pedido', label: 'ID', className: 'w-16 text-white/40' },
    { key: 'cliente_nombre', label: 'Cliente', render: (r) => (
      <div className="flex items-center gap-2">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#6A11CB]/30 to-[#2575FC]/30">
          <PackageCheck size={13} strokeWidth={1.5} className="text-[#A29BFE]" />
        </div>
        <span className="font-medium text-white">{r.cliente_nombre} {r.cliente_apellido}</span>
      </div>
    )},
    { key: 'direccion_entrega', label: 'Direccion', render: (r) => <span className="text-white/70">{r.direccion_entrega}</span> },
    { key: 'lugar_legible', label: 'Ubicacion', render: (r) => (
      <div className="max-w-[280px]">
        {(() => {
          const lat = toNullableNumber(r.latitud)
          const lon = toNullableNumber(r.longitud)

          return (
            <>
        <p className="line-clamp-2 text-sm text-white/70">
              {r.lugar_legible ?? (lat !== null && lon !== null ? `${lat.toFixed(6)}, ${lon.toFixed(6)}` : 'Sin coordenadas')}
        </p>
              {lat !== null && lon !== null && (
          <p className="mt-0.5 text-[11px] text-white/35">
                  {lat.toFixed(6)}, {lon.toFixed(6)}
          </p>
              )}
            </>
          )
        })()}
      </div>
    )},
    { key: 'fecha_estimada', label: 'Fecha estimada', render: (r) => <span className="text-white/60">{r.fecha_estimada ? new Date(r.fecha_estimada).toLocaleDateString() : '—'}</span> },
    { key: 'estado', label: 'Estado', render: (r) => badge(r.estado) },
  ]

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <PageTitle title="Pedidos" subtitle="Gestion de pedidos" />
      </div>

      <DataTable
        columns={columns}
        data={pedidos}
        isLoading={isLoading}
        error={error ? 'Error al cargar pedidos' : null}
        keyExtractor={(r) => r.id_pedido}
        actions={(r) => (
          <button onClick={() => { setEditing(r); setEstado(r.estado); setApiError('') }} className="glass-btn p-1.5 text-[#A29BFE]" title="Cambiar estado">
            <Pencil size={14} strokeWidth={1.5} />
          </button>
        )}
      />

      <GlassModal open={!!editing} onClose={() => setEditing(null)} title="Cambiar estado del pedido">
        <div className="space-y-4">
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Estado *</label>
            <select value={estado} onChange={(e) => setEstado(e.target.value)} className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
              {ESTADOS.map((e) => <option key={e} value={e}>{e}</option>)}
            </select>
          </div>
          {apiError && <p className="rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-sm text-red-400">{apiError}</p>}
          <div className="flex gap-3">
            <GlassButton variant="glass" className="flex-1" onClick={() => setEditing(null)}>Cancelar</GlassButton>
            <GlassButton variant="primary" className="flex-1" loading={updateEstado.isPending} onClick={() => editing && updateEstado.mutate({ id: editing.id_pedido, value: estado })}>
              Guardar
            </GlassButton>
          </div>
        </div>
      </GlassModal>
    </div>
  )
}
