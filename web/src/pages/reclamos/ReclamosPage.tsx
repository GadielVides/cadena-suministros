import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, AlertCircle, Pencil } from 'lucide-react'
import { PageTitle } from '../../components/ui/PageTitle'
import { DataTable, Column } from '../../components/ui/DataTable'
import { GlassButton } from '../../components/ui/GlassButton'
import { GlassModal } from '../../components/ui/GlassModal'
import api from '../../api/axios'

interface Reclamo {
  id_reclamo: number
  id_pedido: number
  pedido_codigo?: string
  id_cliente: number
  tipo: string
  descripcion: string
  estado: string
  created_at: string
  cliente_nombre: string
  cliente_apellido: string
}

interface Cliente { id_cliente: number; nombre: string; apellido: string }
interface Pedido { id_pedido: number; codigo?: string; id_cliente?: number }

const TIPOS = ['dano', 'retraso', 'producto_incorrecto', 'otro']
const ESTADOS = ['abierto', 'en_revision', 'resuelto', 'cerrado']

const TIPO_LABELS: Record<string, string> = {
  dano: 'Producto dañado',
  retraso: 'Entrega tardía',
  producto_incorrecto: 'Producto incorrecto / Faltante',
  otro: 'Otro',
}

const ESTADO_LABELS: Record<string, string> = {
  abierto: 'Abierto',
  en_revision: 'En revisión',
  resuelto: 'Resuelto',
  cerrado: 'Cerrado',
}

export function ReclamosPage() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Reclamo | null>(null)
  const [estadoEdit, setEstadoEdit] = useState('')
  const [apiError, setApiError] = useState('')
  const [form, setForm] = useState({ id_pedido: '', id_cliente: '', tipo: 'otro', descripcion: '' })


  const { data: res, isLoading, error } = useQuery<{ data: Reclamo[]; total: number; limite: number }>({
    queryKey: ['reclamos', page],
    queryFn: async () => {
      const { data } = await api.get(`/reclamos?pagina=${page}&limite=10`)
      return { data: data.data ?? [], total: data.total ?? 0, limite: data.limite ?? 10 }
    },
  })
  const { data: clientes = [] } = useQuery<Cliente[]>({
    queryKey: ['clientes', 'for-reclamos'],
    queryFn: async () => { const { data } = await api.get('/clientes'); return data.data ?? [] },
  })
  const { data: pedidos = [] } = useQuery<Pedido[]>({
    queryKey: ['pedidos', 'for-reclamos'],
    queryFn: async () => { const { data } = await api.get('/pedidos'); return data.data ?? [] },
  })

  const create = useMutation({
    mutationFn: () => api.post('/reclamos', {
      id_pedido: Number(form.id_pedido),
      id_cliente: Number(form.id_cliente),
      tipo: form.tipo,
      descripcion: form.descripcion,
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['reclamos'] }); setOpen(false); setForm({ id_pedido: '', id_cliente: '', tipo: 'otro', descripcion: '' }); setApiError('') },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al crear reclamo'),
  })

  const updateEstado = useMutation({
    mutationFn: ({ id, estado }: { id: number; estado: string }) => api.put(`/reclamos/${id}/estado`, { estado }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['reclamos'] }); setEditing(null) },
  })

  const rows = res?.data ?? []
  const total = res?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / (res?.limite ?? 10)))

  const tipoBadge = (tipo: string) => <span className="inline-flex text-xs px-2.5 py-1 rounded-full bg-blue-500/15 text-blue-300">{tipo}</span>
  const estadoBadge = (estado: string) => (
    <span className={`inline-flex text-xs px-2.5 py-1 rounded-full
      ${estado === 'abierto' ? 'bg-amber-500/15 text-amber-300'
      : estado === 'resuelto' || estado === 'cerrado' ? 'bg-green-500/15 text-green-400'
      : 'bg-purple-500/15 text-purple-300'}`}>
      {estado}
    </span>
  )

  const columns: Column<Reclamo>[] = [
    { key: 'id_reclamo', label: 'ID', className: 'w-16 text-white/40' },
    { key: 'cliente_nombre', label: 'Cliente', render: (r) => (
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#6A11CB]/30 to-[#2575FC]/30 flex items-center justify-center">
          <AlertCircle size={13} strokeWidth={1.5} className="text-[#A29BFE]" />
        </div>
        <span className="font-medium text-white">{r.cliente_nombre} {r.cliente_apellido}</span>
      </div>
    )},
    { key: 'id_pedido', label: 'Pedido', render: (r) => <span className="text-white/70">{r.pedido_codigo ?? 'Pedido'}</span> },
    { key: 'tipo', label: 'Tipo', render: (r) => tipoBadge(TIPO_LABELS[r.tipo] ?? r.tipo) },
    { key: 'estado', label: 'Estado', render: (r) => estadoBadge(ESTADO_LABELS[r.estado] ?? r.estado) },
    { key: 'created_at', label: 'Fecha', render: (r) => <span className="text-white/60">{new Date(r.created_at).toLocaleString()}</span> },
  ]

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <PageTitle title="Reclamos" subtitle="Gestion de reclamos de clientes" />
        <GlassButton variant="primary" onClick={() => setOpen(true)}>
          <Plus size={15} strokeWidth={1.5} /> Nuevo reclamo
        </GlassButton>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        isLoading={isLoading}
        error={error ? 'Error al cargar reclamos' : null}
        keyExtractor={(r) => r.id_reclamo}
        actions={(r) => (
          <button onClick={() => { setEditing(r); setEstadoEdit(r.estado) }} className="glass-btn p-1.5 text-[#A29BFE]" title="Cambiar estado">
            <Pencil size={14} strokeWidth={1.5} />
          </button>
        )}
      />

      <div className="flex items-center justify-between mt-4">
        <p className="text-white/50 text-sm">Pagina {page} de {totalPages} · {total} reclamos</p>
        <div className="flex gap-2">
          <GlassButton variant="glass" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>Anterior</GlassButton>
          <GlassButton variant="glass" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>Siguiente</GlassButton>
        </div>
      </div>

      <GlassModal open={open} onClose={() => setOpen(false)} title="Nuevo reclamo">
        <form onSubmit={(e) => { e.preventDefault(); create.mutate() }} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Pedido *</label>
              <select value={form.id_pedido} onChange={(e) => { const pid = e.target.value; setForm((f) => ({ ...f, id_pedido: pid })); const selected = pedidos.find(p => p.id_pedido === Number(pid)); if (selected && selected.id_cliente) { setForm((f) => ({ ...f, id_cliente: selected.id_cliente!.toString() })); } else { setForm((f) => ({ ...f, id_cliente: '' })); } }} required className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
                <option value="">Selecciona pedido</option>
                {pedidos.map((p) => <option key={p.id_pedido} value={p.id_pedido}>{p.codigo ?? 'Pedido'}</option>)}
              </select>
            </div>
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Cliente *</label>
              <select value={form.id_cliente} onChange={(e) => setForm((f) => ({ ...f, id_cliente: e.target.value }))} required disabled className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
                <option value="">Selecciona cliente</option>
                {clientes.map((c) => <option key={c.id_cliente} value={c.id_cliente}>{c.nombre} {c.apellido}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Tipo *</label>
            <select value={form.tipo} onChange={(e) => setForm((f) => ({ ...f, tipo: e.target.value }))} className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
              {TIPOS.map((t) => (
                  <option key={t} value={t}>
                    {TIPO_LABELS[t]}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Descripcion *</label>
            <textarea value={form.descripcion} onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))} rows={3} required className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none resize-none" />
          </div>
          {apiError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{apiError}</p>}
          <div className="flex gap-3">
            <GlassButton type="button" variant="glass" className="flex-1" onClick={() => setOpen(false)}>Cancelar</GlassButton>
            <GlassButton type="submit" variant="primary" className="flex-1" loading={create.isPending}>Crear</GlassButton>
          </div>
        </form>
      </GlassModal>

      <GlassModal open={!!editing} onClose={() => setEditing(null)} title="Cambiar estado del reclamo">
        <div className="space-y-4">
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Estado *</label>
            <select value={estadoEdit} onChange={(e) => setEstadoEdit(e.target.value)} className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
              {ESTADOS.map((e) => <option key={e} value={e}>{ESTADO_LABELS[e]}</option>)}
            </select>
          </div>
          <div className="flex gap-3">
            <GlassButton variant="glass" className="flex-1" onClick={() => setEditing(null)}>Cancelar</GlassButton>
            <GlassButton variant="primary" className="flex-1" loading={updateEstado.isPending} onClick={() => editing && updateEstado.mutate({ id: editing.id_reclamo, estado: estadoEdit })}>
              Guardar
            </GlassButton>
          </div>
        </div>
      </GlassModal>
    </div>
  )
}
