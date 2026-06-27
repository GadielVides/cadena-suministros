import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Plus, Activity, ArrowRight, Search, Ban, Trash2 } from 'lucide-react'
import { PageTitle } from '../../components/ui/PageTitle'
import { DataTable, Column } from '../../components/ui/DataTable'
import { GlassButton } from '../../components/ui/GlassButton'
import { GlassModal } from '../../components/ui/GlassModal'
import api from '../../api/axios'

interface OrderTrack {
  id_tracking: number
  id_pedido: number
  estado: string
  descripcion: string | null
  created_at: string
  pedido_codigo?: string
  cliente_nombre?: string
  cliente_apellido?: string
  codigo_viaje?: string
}

interface Pedido {
  id_pedido: number
  codigo?: string
  cliente_nombre: string
  cliente_apellido: string
  estado: string
}

export function TrackingPage() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ id_pedido: '', descripcion: '' })
  const [apiError, setApiError] = useState('')
  
  const [filterText, setFilterText] = useState('')
  const [searchForm, setSearchForm] = useState('')
  const [showFormDropdown, setShowFormDropdown] = useState(false)

  const { data: pedidos = [] } = useQuery<Pedido[]>({
    queryKey: ['pedidos'],
    queryFn: async () => {
      const { data } = await api.get('/pedidos')
      return data.data ?? []
    },
  })

  const { data: orderTracks = [], isLoading, error, refetch } = useQuery<OrderTrack[]>({
    queryKey: ['orders-with-tracking'],
    queryFn: async () => {
      const { data } = await api.get('/tracking')
      return data.data ?? []
    },
  })

  const create = useMutation({
    mutationFn: (newId: string) => api.post('/tracking', { id_pedido: Number(newId), estado: 'BOOKING', descripcion: form.descripcion || null }),
    onSuccess: () => { 
      setOpen(false)
      setForm({ id_pedido: '', descripcion: '' })
      setSearchForm('')
      setApiError('')
      refetch()
    },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al crear tracking'),
  })

  const cancelEntrega = useMutation({
    mutationFn: (newId: string) => api.post('/tracking', { id_pedido: Number(newId), estado: 'failure', descripcion: 'Cancelado por el administrador' }),
    onSuccess: () => {
      refetch()
    },
    onError: (e: unknown) => alert((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al cancelar entrega'),
  })

  const deleteTracking = useMutation({
    mutationFn: (pedidoId: string) => api.delete(`/tracking/pedido/${pedidoId}`),
    onSuccess: () => {
      refetch()
    },
    onError: (e: unknown) => alert((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al borrar tracking'),
  })

  const activeTrackedPedidoIds = new Set(
    orderTracks
      .filter((t) => t.estado !== 'failure' && t.estado !== 'cancelado')
      .map((t) => t.id_pedido)
  )

  const filteredTracks = orderTracks
    .filter((t) =>
      (t.pedido_codigo ?? `PED-${t.id_pedido}`).toLowerCase().includes(filterText.toLowerCase()) ||
      `${t.cliente_nombre ?? ''} ${t.cliente_apellido ?? ''}`.toLowerCase().includes(filterText.toLowerCase())
    )
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

  const columns: Column<OrderTrack>[] = [
    { key: 'id_pedido', label: 'ID Pedido', className: 'w-24 text-white/40' },
    { key: 'pedido_codigo', label: 'Código Pedido', render: (r) => (
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#4A00E0]/30 to-[#8E2DE2]/30 flex items-center justify-center">
          <Activity size={13} strokeWidth={1.5} className="text-[#A29BFE]" />
        </div>
        <span className="font-medium text-white">{r.pedido_codigo ?? `PED-${r.id_pedido}`}</span>
      </div>
    )},
    { key: 'codigo_viaje', label: 'Código Viaje', render: (r) => <span className="font-mono text-emerald-400 font-semibold">{r.codigo_viaje ?? '—'}</span> },
    { key: 'cliente_nombre', label: 'Cliente', render: (r) => <span className="text-white/70">{r.cliente_nombre ? `${r.cliente_nombre} ${r.cliente_apellido}` : '—'}</span> },
    { key: 'estado', label: 'Último Estado', render: (r) => <span className="font-mono text-[#A29BFE] font-bold">{r.estado}</span> },
    { key: 'descripcion', label: 'Descripción', render: (r) => <span className="text-white/60 text-xs">{r.descripcion ?? '—'}</span> },
    { key: 'created_at', label: 'Última Actualización', render: (r) => <span className="text-white/60 text-xs">{new Date(r.created_at).toLocaleString()}</span> },
  ]

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <PageTitle title="Tracking" subtitle="Pedidos con seguimiento activo" />
        <GlassButton variant="primary" onClick={() => { setOpen(true); setApiError('') }}>
          <Plus size={15} strokeWidth={1.5} /> Nuevo tracking
        </GlassButton>
      </div>

      <div className="glass-card !p-4 mb-4 flex items-end gap-3 relative">
        <div className="flex-1 relative">
          <label className="text-white/70 text-sm font-medium block mb-1.5">Filtrar pedidos</label>
          <div className="relative">
            <input
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Buscar por código de pedido o cliente..."
              className="w-full glass-btn text-white pl-10 pr-3 py-2.5 text-sm outline-none"
            />
            <Search size={14} strokeWidth={1.5} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
          </div>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredTracks}
        isLoading={isLoading}
        error={error ? 'Error al cargar lista de tracking' : null}
        keyExtractor={(r) => r.id_tracking}
        rowClassName={(r) => r.estado === 'failure' || r.estado === 'cancelado' ? '!bg-red-500/10 border-red-500/20 text-red-300' : ''}
        actions={(r) => (
          <div className="flex gap-2">
            {r.estado !== 'failure' && r.estado !== 'cancelado' ? (
              <>
                <button
                  onClick={() => navigate(`/tracking/detalle?pedidoId=${r.id_pedido}`)}
                  className="glass-btn p-1.5 text-green-400 hover:text-green-300"
                  title="Ver detalle"
                >
                  <ArrowRight size={14} strokeWidth={1.5} />
                </button>
                <button
                  onClick={() => {
                    if (confirm('¿Desea cancelar esta entrega? Esto marcará el estado como "failure" y bloqueará futuras actualizaciones.')) {
                      cancelEntrega.mutate(String(r.id_pedido))
                    }
                  }}
                  className="glass-btn p-1.5 text-red-400 hover:text-red-300"
                  title="Cancelar entrega"
                >
                  <Ban size={14} strokeWidth={1.5} />
                </button>
              </>
            ) : (
              <span className="text-xs font-semibold uppercase tracking-wider text-red-400/80 bg-red-500/10 border border-red-500/20 px-2.5 py-1 rounded-xl">Cancelado</span>
            )}
            <button
              onClick={() => {
                if (confirm('¿Está seguro de que desea borrar todo el historial de tracking de este pedido? Esto permitirá volver a asignarlo desde cero.')) {
                  deleteTracking.mutate(String(r.id_pedido))
                }
              }}
              className="glass-btn p-1.5 text-red-500 hover:text-red-400 hover:bg-red-500/10"
              title="Borrar todo el tracking"
            >
              <Trash2 size={14} strokeWidth={1.5} />
            </button>
          </div>
        )}
      />

      <GlassModal open={open} onClose={() => { setOpen(false); setSearchForm(''); setForm(f => ({ ...f, id_pedido: '' })) }} title="Nuevo tracking">
        <form onSubmit={(e) => { e.preventDefault(); create.mutate(form.id_pedido) }} className="space-y-4">
          <div className="relative">
            <label className="text-white/70 text-sm font-medium block mb-1.5">Pedido *</label>
            <input
              value={searchForm}
              onChange={(e) => {
                setSearchForm(e.target.value)
                setForm(f => ({ ...f, id_pedido: '' }))
                setShowFormDropdown(true)
              }}
              onFocus={() => setShowFormDropdown(true)}
              onBlur={() => setShowFormDropdown(false)}
              placeholder="Buscar por código o cliente..."
              required
              className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none"
            />
            {showFormDropdown && (
              <div className="absolute z-50 w-full mt-1 bg-[#1A1A3A]/95 border border-white/10 rounded-xl max-h-40 overflow-y-auto shadow-2xl backdrop-blur-xl">
                {pedidos
                  .filter(p => !activeTrackedPedidoIds.has(p.id_pedido))
                  .filter(p => p.estado !== 'entregado' && p.estado !== 'cancelado' && p.estado !== 'fallido')
                  .filter(p =>
                    (p.codigo ?? `PED-${p.id_pedido}`).toLowerCase().includes(searchForm.toLowerCase()) ||
                    `${p.cliente_nombre} ${p.cliente_apellido}`.toLowerCase().includes(searchForm.toLowerCase())
                  )
                  .map((p) => (
                    <button
                      key={p.id_pedido}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault()
                        setSearchForm(p.codigo ?? `PED-${p.id_pedido}`)
                        setForm(f => ({ ...f, id_pedido: String(p.id_pedido) }))
                        setShowFormDropdown(false)
                      }}
                      className="w-full text-left px-4 py-2.5 text-sm text-white/80 hover:bg-white/10 transition-colors border-b border-white/5 last:border-0"
                    >
                      <span className="font-semibold text-[#A29BFE]">{p.codigo ?? `PED-${p.id_pedido}`}</span>
                      <span className="ml-2 text-white/60 text-xs">— {p.cliente_nombre} {p.cliente_apellido}</span>
                    </button>
                  ))
                }
              </div>
            )}
          </div>
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Descripcion</label>
            <textarea value={form.descripcion} onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))} rows={3} className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none resize-none" />
          </div>
          {apiError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{apiError}</p>}
          <div className="flex gap-3">
            <GlassButton type="button" variant="glass" className="flex-1" onClick={() => { setOpen(false); setSearchForm(''); setForm(f => ({ ...f, id_pedido: '' })) }}>Cancelar</GlassButton>
            <GlassButton type="submit" variant="primary" className="flex-1" loading={create.isPending} disabled={!form.id_pedido}>Crear</GlassButton>
          </div>
        </form>
      </GlassModal>
    </div>
  )
}
