import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Plus, Activity, Search } from 'lucide-react'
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

export function TrackingPage() {
  const [pedidoId, setPedidoId] = useState('')
  const [currentPedidoId, setCurrentPedidoId] = useState('')
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ id_pedido: '', estado: '', descripcion: '' })
  const [apiError, setApiError] = useState('')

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
    onSuccess: () => { setOpen(false); setForm({ id_pedido: '', estado: '', descripcion: '' }); setApiError(''); if (currentPedidoId) refetch() },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al crear tracking'),
  })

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

      <div className="glass-card !p-4 mb-4 flex items-end gap-3">
        <div className="flex-1">
          <label className="text-white/70 text-sm font-medium block mb-1.5">Filtrar por pedido</label>
          <input value={pedidoId} onChange={(e) => setPedidoId(e.target.value)} placeholder="Ingresa el numero interno" className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none" />
        </div>
        <GlassButton variant="glass" onClick={() => setCurrentPedidoId(pedidoId)}>
          <Search size={14} strokeWidth={1.5} /> Buscar
        </GlassButton>
      </div>

      <DataTable
        columns={columns}
        data={tracks}
        isLoading={isLoading}
        error={error ? 'Error al cargar tracking' : currentPedidoId ? null : 'Ingresa un pedido para consultar'}
        keyExtractor={(r) => r.id_tracking}
      />

      <GlassModal open={open} onClose={() => setOpen(false)} title="Nuevo tracking">
        <form onSubmit={(e) => { e.preventDefault(); create.mutate() }} className="space-y-4">
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Pedido *</label>
            <input type="number" min="1" value={form.id_pedido} onChange={(e) => setForm((f) => ({ ...f, id_pedido: e.target.value }))} required className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none" />
          </div>
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Estado *</label>
            <input value={form.estado} onChange={(e) => setForm((f) => ({ ...f, estado: e.target.value }))} required className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none" />
          </div>
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Descripcion</label>
            <textarea value={form.descripcion} onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))} rows={3} className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none resize-none" />
          </div>
          {apiError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{apiError}</p>}
          <div className="flex gap-3">
            <GlassButton type="button" variant="glass" className="flex-1" onClick={() => setOpen(false)}>Cancelar</GlassButton>
            <GlassButton type="submit" variant="primary" className="flex-1" loading={create.isPending}>Crear</GlassButton>
          </div>
        </form>
      </GlassModal>
    </div>
  )
}
