import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, Warehouse } from 'lucide-react'
import { PageTitle } from '../../components/ui/PageTitle'
import { GlassButton } from '../../components/ui/GlassButton'
import { GlassModal } from '../../components/ui/GlassModal'
import { ConfirmModal } from '../../components/ui/ConfirmModal'
import { DataTable, Column } from '../../components/ui/DataTable'
import api from '../../api/axios'

interface Bodega {
  id_bodega: number
  nombre: string
  ubicacion: string | null
  id_sucursal: number
  activo: boolean
}

interface Sucursal {
  id_sucursal: number
  nombre: string
}

interface BodegaForm {
  nombre: string
  ubicacion: string
  id_sucursal: string
}

const EMPTY: BodegaForm = { nombre: '', ubicacion: '', id_sucursal: '' }

export function BodegasPage() {
  const qc = useQueryClient()
  const [modal, setModal] = useState<{ open: boolean; editing: Bodega | null }>({ open: false, editing: null })
  const [confirm, setConfirm] = useState<{ open: boolean; item: Bodega | null }>({ open: false, item: null })
  const [form, setForm] = useState<BodegaForm>(EMPTY)
  const [apiError, setApiError] = useState('')

  const { data: bodegas = [], isLoading, error } = useQuery<Bodega[]>({
    queryKey: ['bodegas'],
    queryFn: async () => { const { data } = await api.get('/bodegas'); return data.data ?? [] },
  })

  const { data: sucursales = [] } = useQuery<Sucursal[]>({
    queryKey: ['sucursales', 'for-bodegas'],
    queryFn: async () => { const { data } = await api.get('/sucursales'); return data.data ?? [] },
  })

  const save = useMutation({
    mutationFn: (f: BodegaForm) => {
      const payload = { nombre: f.nombre, ubicacion: f.ubicacion || null, id_sucursal: Number(f.id_sucursal) }
      return modal.editing ? api.put(`/bodegas/${modal.editing.id_bodega}`, payload) : api.post('/bodegas', payload)
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['bodegas'] }); closeModal() },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al guardar'),
  })

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/bodegas/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['bodegas'] }); setConfirm({ open: false, item: null }) },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al eliminar'),
  })

  const openCreate = () => { setForm(EMPTY); setApiError(''); setModal({ open: true, editing: null }) }
  const openEdit = (b: Bodega) => {
    setForm({ nombre: b.nombre, ubicacion: b.ubicacion ?? '', id_sucursal: String(b.id_sucursal) })
    setApiError('')
    setModal({ open: true, editing: b })
  }
  const closeModal = () => setModal({ open: false, editing: null })
  const set = (k: keyof BodegaForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const sucursalNombre = (id: number) => sucursales.find((s) => s.id_sucursal === id)?.nombre ?? 'Sin sucursal'

  const columns: Column<Bodega>[] = [
    { key: 'id_bodega', label: 'ID', className: 'w-16 text-white/40' },
    { key: 'nombre', label: 'Bodega', render: (r) => (
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#4A00E0]/30 to-[#8E2DE2]/30 flex items-center justify-center flex-shrink-0">
          <Warehouse size={13} strokeWidth={1.5} className="text-[#A29BFE]" />
        </div>
        <span className="font-medium text-white">{r.nombre}</span>
      </div>
    )},
    { key: 'ubicacion', label: 'Ubicacion', render: (r) => <span className="text-white/60">{r.ubicacion ?? '—'}</span> },
    { key: 'id_sucursal', label: 'Sucursal', render: (r) => <span className="text-white/70">{sucursalNombre(r.id_sucursal)}</span> },
  ]

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <PageTitle title="Bodegas" subtitle="Gestion de bodegas" />
        <GlassButton id="btn-nueva-bodega" variant="primary" onClick={openCreate}>
          <Plus size={15} strokeWidth={1.5} /> Nueva bodega
        </GlassButton>
      </div>

      <DataTable
        columns={columns}
        data={bodegas}
        isLoading={isLoading}
        error={error ? 'Error al cargar bodegas' : null}
        keyExtractor={(r) => r.id_bodega}
        actions={(r) => (
          <div className="flex items-center justify-end gap-2">
            <button onClick={() => openEdit(r)} className="glass-btn p-1.5 text-[#A29BFE]" title="Editar">
              <Pencil size={14} strokeWidth={1.5} />
            </button>
            <button onClick={() => setConfirm({ open: true, item: r })}
              className="glass-btn p-1.5 text-red-400 border-red-500/20 hover:bg-red-500/10" title="Eliminar">
              <Trash2 size={14} strokeWidth={1.5} />
            </button>
          </div>
        )}
      />

      <GlassModal open={modal.open} onClose={closeModal} title={modal.editing ? 'Editar bodega' : 'Nueva bodega'}>
        <form onSubmit={(e) => { e.preventDefault(); save.mutate(form) }} className="space-y-4">
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Nombre *</label>
            <input value={form.nombre} onChange={set('nombre')} required
              className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none focus:border-[#6A11CB]/60" />
          </div>
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Ubicacion</label>
            <input value={form.ubicacion} onChange={set('ubicacion')}
              className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none focus:border-[#6A11CB]/60" />
          </div>
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Sucursal *</label>
            <select value={form.id_sucursal} onChange={set('id_sucursal')} required
              className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none focus:border-[#6A11CB]/60">
              <option value="">Selecciona una sucursal</option>
              {sucursales.map((s) => <option key={s.id_sucursal} value={s.id_sucursal}>{s.nombre}</option>)}
            </select>
          </div>
          {apiError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{apiError}</p>}
          <div className="flex gap-3 pt-1">
            <GlassButton type="button" variant="glass" className="flex-1" onClick={closeModal}>Cancelar</GlassButton>
            <GlassButton type="submit" variant="primary" className="flex-1" loading={save.isPending}>
              {modal.editing ? 'Guardar cambios' : 'Crear bodega'}
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      <ConfirmModal
        open={confirm.open}
        title="Eliminar bodega"
        message={`¿Eliminar "${confirm.item?.nombre}"?`}
        confirmLabel="Eliminar"
        loading={remove.isPending}
        onConfirm={() => confirm.item && remove.mutate(confirm.item.id_bodega)}
        onCancel={() => setConfirm({ open: false, item: null })}
      />
    </div>
  )
}
