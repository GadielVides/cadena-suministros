import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Plus, Route, Pencil, Search, Ban, ArrowRight } from 'lucide-react'
import { PageTitle } from '../../components/ui/PageTitle'
import { DataTable, Column } from '../../components/ui/DataTable'
import { GlassButton } from '../../components/ui/GlassButton'
import { GlassModal } from '../../components/ui/GlassModal'
import api from '../../api/axios'

interface Logistica {
  id_logistica: number
  id_pedido: number
  id_repartidor: number
  id_vehiculo: number
  estado: string
  repartidor_nombre: string
  repartidor_apellido: string
  vehiculo_placa: string
  pedido_codigo: string
  repartidor_codigo: string
  vehiculo_codigo: string
  codigo: string
}

interface Pedido { id_pedido: number; codigo: string; estado: string; direccion_entrega: string; repartidor_nombre?: string | null }
interface Usuario { id_usuario: number; codigo: string; id_rol: number; nombre: string; apellido: string }
interface Vehiculo { id_vehiculo: number; codigo: string; placa: string }

export function LogisticaPage() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<Logistica | null>(null)
  const [repartidorFilter, setRepartidorFilter] = useState('')
  const [editForm, setEditForm] = useState({ id_repartidor: '', id_vehiculo: '' })
  const [form, setForm] = useState({ id_pedido: '', id_repartidor: '', id_vehiculo: '' })
  const [apiError, setApiError] = useState('')

  const { data: logistica = [], isLoading, error } = useQuery<Logistica[]>({
    queryKey: ['logistica'],
    queryFn: async () => { const { data } = await api.get('/logistica'); return data.data ?? [] },
  })
  const { data: pedidos = [] } = useQuery<Pedido[]>({
    queryKey: ['pedidos', 'for-logistica'],
    queryFn: async () => { const { data } = await api.get('/pedidos'); return (data.data ?? []).filter((p: Pedido) => p.estado === 'pendiente' && !p.repartidor_nombre) },
  })
  const { data: usuarios = [] } = useQuery<Usuario[]>({
    queryKey: ['usuarios', 'for-logistica'],
    queryFn: async () => { const { data } = await api.get('/usuarios'); return (data.data ?? []).filter((u: Usuario) => u.id_rol === 4) },
  })
  const { data: vehiculos = [] } = useQuery<Vehiculo[]>({
    queryKey: ['vehiculos', 'for-logistica'],
    queryFn: async () => { const { data } = await api.get('/vehiculos'); return data.data ?? [] },
  })

  const create = useMutation({
    mutationFn: () => api.post('/logistica', {
      id_pedido: Number(form.id_pedido),
      id_repartidor: Number(form.id_repartidor),
      id_vehiculo: Number(form.id_vehiculo),
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['logistica'] }); qc.invalidateQueries({ queryKey: ['pedidos'] }); setCreateOpen(false); setForm({ id_pedido: '', id_repartidor: '', id_vehiculo: '' }); setApiError('') },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al crear asignacion'),
  })

  const updateLogistica = useMutation({
    mutationFn: ({ id, repartidor, vehiculo }: { id: number; repartidor: number; vehiculo: number }) =>
      api.put(`/logistica/${id}`, { id_repartidor: repartidor, id_vehiculo: vehiculo }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['logistica'] })
      qc.invalidateQueries({ queryKey: ['pedidos'] })
      setEditing(null)
      setApiError('')
    },
    onError: (e: unknown) =>
      setApiError(
        (e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ??
          'Error al actualizar asignación'
      ),
  })

  const cancelLogistica = useMutation({
    mutationFn: (id: number) => api.put(`/logistica/${id}/estado`, { estado: 'cancelado' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['logistica'] })
      qc.invalidateQueries({ queryKey: ['pedidos'] })
    },
    onError: (e: unknown) =>
      alert(
        (e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ??
          'Error al cancelar asignación'
      ),
  })

  const filterByRepartidor = useMutation({
    mutationFn: (id: number) => api.get(`/logistica/repartidor/${id}`),
    onSuccess: (res) => qc.setQueryData(['logistica'], res.data.data ?? []),
    onError: () => setApiError('No se pudo filtrar por repartidor'),
  })

  const badge = (estado: string) => (
    <span className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium
      ${estado === 'asignado' ? 'bg-blue-500/15 text-blue-300'
      : estado === 'en_camino' ? 'bg-amber-500/15 text-amber-300'
      : estado === 'completado' ? 'bg-green-500/15 text-green-400'
      : 'bg-red-500/15 text-red-400'}`}>
      {estado}
    </span>
  )

  const columns: Column<Logistica>[] = [
    { key: 'codigo', label: 'Código', render: (r) => <span className="font-mono text-[#A29BFE]">{r.codigo}</span> },
    { key: 'pedido_codigo', label: 'Pedido', render: (r) => <span className="font-mono text-white">{r.pedido_codigo}</span> },
    { key: 'repartidor_nombre', label: 'Repartidor', render: (r) => (
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#4A00E0]/30 to-[#8E2DE2]/30 flex items-center justify-center">
          <Route size={13} strokeWidth={1.5} className="text-[#A29BFE]" />
        </div>
        <span className="font-medium text-white">{r.repartidor_nombre} {r.repartidor_apellido}</span>
      </div>
    )},
    { key: 'vehiculo_placa', label: 'Vehiculo', render: (r) => <span className="text-white/70">{r.vehiculo_placa}</span> },
    { key: 'estado', label: 'Estado', render: (r) => badge(r.estado) },
  ]

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <PageTitle title="Logistica" subtitle="Asignacion de repartidores y vehiculos" />
        <GlassButton variant="primary" onClick={() => setCreateOpen(true)}>
          <Plus size={15} strokeWidth={1.5} /> Nueva asignacion
        </GlassButton>
      </div>

      <div className="glass-card !p-4 mb-4 flex items-end gap-3">
        <div className="flex-1">
          <label className="text-white/70 text-sm font-medium block mb-1.5">Filtrar por repartidor</label>
          <input value={repartidorFilter} onChange={(e) => setRepartidorFilter(e.target.value)} className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none" placeholder="Código o número" />
        </div>
        <GlassButton variant="glass" onClick={() => repartidorFilter ? filterByRepartidor.mutate(Number(repartidorFilter)) : qc.invalidateQueries({ queryKey: ['logistica'] })}>
          <Search size={14} strokeWidth={1.5} /> Buscar
        </GlassButton>
      </div>

      <DataTable
        columns={columns}
        data={logistica}
        isLoading={isLoading}
        error={error ? 'Error al cargar logistica' : null}
        keyExtractor={(r) => r.id_logistica}
        actions={(r) => (
          <div className="flex gap-2">
            <button
              onClick={() => navigate(`/tracking/detalle?pedidoId=${r.id_pedido}`)}
              className="glass-btn p-1.5 text-green-400 hover:text-green-300"
              title="Ver tracking"
            >
              <ArrowRight size={14} strokeWidth={1.5} />
            </button>
            {r.estado !== 'cancelado' && r.estado !== 'completado' && (
              <>
                <button
                  onClick={() => {
                    setEditing(r)
                    setEditForm({
                      id_repartidor: String(r.id_repartidor),
                      id_vehiculo: String(r.id_vehiculo),
                    })
                    setApiError('')
                  }}
                  className="glass-btn p-1.5 text-[#A29BFE]"
                  title="Editar asignación"
                >
                  <Pencil size={14} strokeWidth={1.5} />
                </button>
                <button
                  onClick={() => {
                    if (confirm('¿Desea cancelar esta asignación logística? El pedido volverá a quedar pendiente.')) {
                      cancelLogistica.mutate(r.id_logistica)
                    }
                  }}
                  className="glass-btn p-1.5 text-red-400 hover:text-red-300"
                  title="Cancelar asignación"
                >
                  <Ban size={14} strokeWidth={1.5} />
                </button>
              </>
            )}
          </div>
        )}
      />

      <GlassModal open={createOpen} onClose={() => setCreateOpen(false)} title="Nueva asignacion logistica">
        <form onSubmit={(e) => { e.preventDefault(); create.mutate() }} className="space-y-4">
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Pedido pendiente *</label>
            <select value={form.id_pedido} onChange={(e) => setForm((f) => ({ ...f, id_pedido: e.target.value }))} required className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
              <option value="">Selecciona pedido</option>
              {pedidos.map((p) => <option key={p.id_pedido} value={p.id_pedido}>{p.codigo} · {p.direccion_entrega}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Repartidor *</label>
              <select value={form.id_repartidor} onChange={(e) => setForm((f) => ({ ...f, id_repartidor: e.target.value }))} required className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
                <option value="">Selecciona repartidor</option>
                {usuarios.map((u) => <option key={u.id_usuario} value={u.id_usuario}>{u.codigo} · {u.nombre} {u.apellido}</option>)}
              </select>
            </div>
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Vehiculo *</label>
              <select value={form.id_vehiculo} onChange={(e) => setForm((f) => ({ ...f, id_vehiculo: e.target.value }))} required className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
                <option value="">Selecciona vehiculo</option>
                {vehiculos.map((v) => <option key={v.id_vehiculo} value={v.id_vehiculo}>{v.codigo} · {v.placa}</option>)}
              </select>
            </div>
          </div>
          {apiError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{apiError}</p>}
          <div className="flex gap-3">
            <GlassButton type="button" variant="glass" className="flex-1" onClick={() => setCreateOpen(false)}>Cancelar</GlassButton>
            <GlassButton type="submit" variant="primary" className="flex-1" loading={create.isPending}>Crear</GlassButton>
          </div>
        </form>
      </GlassModal>

      <GlassModal open={!!editing} onClose={() => setEditing(null)} title="Editar asignación logística">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Repartidor *</label>
              <select
                value={editForm.id_repartidor}
                onChange={(e) => setEditForm((f) => ({ ...f, id_repartidor: e.target.value }))}
                required
                className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none"
              >
                <option value="">Selecciona repartidor</option>
                {usuarios.map((u) => <option key={u.id_usuario} value={u.id_usuario}>{u.codigo} · {u.nombre} {u.apellido}</option>)}
              </select>
            </div>
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Vehiculo *</label>
              <select
                value={editForm.id_vehiculo}
                onChange={(e) => setEditForm((f) => ({ ...f, id_vehiculo: e.target.value }))}
                required
                className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none"
              >
                <option value="">Selecciona vehiculo</option>
                {vehiculos.map((v) => <option key={v.id_vehiculo} value={v.id_vehiculo}>{v.codigo} · {v.placa}</option>)}
              </select>
            </div>
          </div>
          {apiError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{apiError}</p>}
          <div className="flex gap-3">
            <GlassButton variant="glass" className="flex-1" onClick={() => setEditing(null)}>Cancelar</GlassButton>
            <GlassButton
              variant="primary"
              className="flex-1"
              loading={updateLogistica.isPending}
              onClick={() =>
                editing &&
                updateLogistica.mutate({
                  id: editing.id_logistica,
                  repartidor: Number(editForm.id_repartidor),
                  vehiculo: Number(editForm.id_vehiculo),
                })
              }
            >
              Guardar
            </GlassButton>
          </div>
        </div>
      </GlassModal>
    </div>
  )
}
