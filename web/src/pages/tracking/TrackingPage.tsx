import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Plus, Activity } from 'lucide-react'
import { PageTitle } from '../../components/ui/PageTitle'
import { DataTable, Column } from '../../components/ui/DataTable'
import { GlassButton } from '../../components/ui/GlassButton'
import { GlassModal } from '../../components/ui/GlassModal'
import api from '../../api/axios'

interface Track {
  id_tracking: number
  id_pedido: number
  pedido_codigo?: string
  estado: string
  descripcion: string | null
  created_at: string
}

interface Pedido {
  id_pedido: number
  codigo?: string
  cliente_nombre: string
  cliente_apellido: string
}

export function TrackingPage() {
  const [currentPedidoId, setCurrentPedidoId] = useState('')
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ id_pedido: '', estado: '', descripcion: '' })
  const [apiError, setApiError] = useState('')
  
  const [searchFilter, setSearchFilter] = useState('')
  const [showFilterDropdown, setShowFilterDropdown] = useState(false)
  const [searchForm, setSearchForm] = useState('')
  const [showFormDropdown, setShowFormDropdown] = useState(false)

  const { data: pedidos = [] } = useQuery<Pedido[]>({
    queryKey: ['pedidos'],
    queryFn: async () => {
      const { data } = await api.get('/pedidos')
      return data.data ?? []
    },
  })

  const { data: tracks = [], isLoading, error, refetch } = useQuery<Track[]>({
    queryKey: ['tracking-pedido', currentPedidoId],
    enabled: !!currentPedidoId,
    queryFn: async () => {
      const { data } = await api.get(`/tracking/pedido/${currentPedidoId}`)
      return data.data ?? []
    },
  })

  const create = useMutation({
    mutationFn: () => api.post('/tracking', { id_pedido: Number(form.id_pedido), estado: form.estado, descripcion: form.descripcion || null }),
    onSuccess: () => { 
      setOpen(false)
      setForm({ id_pedido: '', estado: '', descripcion: '' })
      setSearchForm('')
      setApiError('')
      if (currentPedidoId) refetch() 
    },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al crear tracking'),
  })

  const filteredPedidosSearch = pedidos.filter((p: Pedido) =>
    (p.codigo ?? `PED-${p.id_pedido}`).toLowerCase().includes(searchFilter.toLowerCase()) ||
    `${p.cliente_nombre} ${p.cliente_apellido}`.toLowerCase().includes(searchFilter.toLowerCase())
  )

  const columns: Column<Track>[] = [
    { key: 'id_tracking', label: 'ID', className: 'w-16 text-white/40' },
    { key: 'id_pedido', label: 'Pedido', render: (r) => (
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#4A00E0]/30 to-[#8E2DE2]/30 flex items-center justify-center">
          <Activity size={13} strokeWidth={1.5} className="text-[#A29BFE]" />
        </div>
        <span className="font-medium text-white">{r.pedido_codigo ?? 'Pedido'}</span>
      </div>
    )},
    { key: 'estado', label: 'Estado', render: (r) => <span className="text-white/70">{r.estado}</span> },
    { key: 'descripcion', label: 'Descripcion', render: (r) => <span className="text-white/60">{r.descripcion ?? '—'}</span> },
    { key: 'created_at', label: 'Fecha', render: (r) => <span className="text-white/60">{new Date(r.created_at).toLocaleString()}</span> },
  ]

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <PageTitle title="Tracking" subtitle="Historial de estados por pedido" />
        <GlassButton variant="primary" onClick={() => { setOpen(true); setApiError('') }}>
          <Plus size={15} strokeWidth={1.5} /> Nuevo tracking
        </GlassButton>
      </div>

      <div className="glass-card !p-4 mb-4 flex items-end gap-3 relative">
        <div className="flex-1 relative">
          <label className="text-white/70 text-sm font-medium block mb-1.5">Filtrar por pedido</label>
          <input
            value={searchFilter}
            onChange={(e) => {
              setSearchFilter(e.target.value)
              if (!e.target.value) setCurrentPedidoId('')
              setShowFilterDropdown(true)
            }}
            onFocus={() => setShowFilterDropdown(true)}
            onBlur={() => setTimeout(() => setShowFilterDropdown(false), 200)}
            placeholder="Buscar por código o cliente..."
            className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none"
          />
          {showFilterDropdown && (
            <div className="absolute z-50 w-full mt-1 bg-[#1A1A3A]/95 border border-white/10 rounded-xl max-h-60 overflow-y-auto shadow-2xl backdrop-blur-xl">
              {filteredPedidosSearch.length > 0 ? (
                filteredPedidosSearch.map((p) => (
                  <button
                    key={p.id_pedido}
                    type="button"
                    onClick={() => {
                      setSearchFilter(p.codigo ?? `PED-${p.id_pedido}`)
                      setCurrentPedidoId(String(p.id_pedido))
                      setShowFilterDropdown(false)
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm text-white/80 hover:bg-white/10 transition-colors border-b border-white/5 last:border-0"
                  >
                    <span className="font-semibold text-[#A29BFE]">{p.codigo ?? `PED-${p.id_pedido}`}</span>
                    <span className="ml-2 text-white/60 text-xs">— {p.cliente_nombre} {p.cliente_apellido}</span>
                  </button>
                ))
              ) : (
                <div className="px-4 py-3 text-xs text-white/40">Sin resultados</div>
              )}
            </div>
          )}
        </div>
      </div>

      <DataTable
        columns={columns}
        data={tracks}
        isLoading={isLoading}
        error={error ? 'Error al cargar tracking' : currentPedidoId ? null : 'Ingresa un pedido para consultar'}
        keyExtractor={(r) => r.id_tracking}
      />

      <GlassModal open={open} onClose={() => { setOpen(false); setSearchForm(''); setForm(f => ({ ...f, id_pedido: '' })) }} title="Nuevo tracking">
        <form onSubmit={(e) => { e.preventDefault(); create.mutate() }} className="space-y-4">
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
              onBlur={() => setTimeout(() => setShowFormDropdown(false), 200)}
              placeholder="Buscar por código o cliente..."
              required
              className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none"
            />
            {showFormDropdown && (
              <div className="absolute z-50 w-full mt-1 bg-[#1A1A3A]/95 border border-white/10 rounded-xl max-h-40 overflow-y-auto shadow-2xl backdrop-blur-xl">
                {pedidos
                  .filter(p =>
                    (p.codigo ?? `PED-${p.id_pedido}`).toLowerCase().includes(searchForm.toLowerCase()) ||
                    `${p.cliente_nombre} ${p.cliente_apellido}`.toLowerCase().includes(searchForm.toLowerCase())
                  )
                  .map((p) => (
                    <button
                      key={p.id_pedido}
                      type="button"
                      onClick={() => {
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
            <label className="text-white/70 text-sm font-medium block mb-1.5">Estado *</label>
            <select
              value={form.estado}
              onChange={(e) => setForm((f) => ({ ...f, estado: e.target.value }))}
              required
              className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none bg-[#1A1A3A]"
            >
              <option value="" className="text-white/50">Seleccionar estado...</option>
              <option value="pendiente">Pendiente</option>
              <option value="asignado">Asignado</option>
              <option value="en_camino">En camino / En ruta</option>
              <option value="entregado">Entregado</option>
              <option value="fallido">Fallido</option>
              <option value="cancelado">Cancelado</option>
            </select>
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
