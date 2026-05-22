import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, MapPin } from 'lucide-react'
import { PageTitle } from '../../../components/ui/PageTitle'
import { GlassButton } from '../../../components/ui/GlassButton'
import { GlassModal } from '../../../components/ui/GlassModal'
import { ConfirmModal } from '../../../components/ui/ConfirmModal'
import { DataTable, Column } from '../../../components/ui/DataTable'
import api from '../../../api/axios'

interface Sucursal {
  id_sucursal: number
  nombre: string
  direccion: string | null
  telefono: string | null
  activo: boolean
}

interface SucursalForm { nombre: string; direccion: string; telefono: string }

const EMPTY: SucursalForm = { nombre: '', direccion: '', telefono: '' }

export function SucursalesPage() {
  const qc = useQueryClient()
  const [modal, setModal]     = useState<{ open: boolean; editing: Sucursal | null }>({ open: false, editing: null })
  const [confirm, setConfirm] = useState<{ open: boolean; item: Sucursal | null }>({ open: false, item: null })
  const [form, setForm]       = useState<SucursalForm>(EMPTY)
  const [apiError, setApiError] = useState('')

  const { data: sucursales = [], isLoading, error } = useQuery<Sucursal[]>({
    queryKey: ['sucursales'],
    queryFn: async () => { const { data } = await api.get('/sucursales'); return data.data },
  })

  const save = useMutation({
    mutationFn: (f: SucursalForm) =>
      modal.editing
        ? api.put(`/sucursales/${modal.editing.id_sucursal}`, f)
        : api.post('/sucursales', f),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['sucursales'] }); closeModal() },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al guardar'),
  })

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/sucursales/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['sucursales'] }); setConfirm({ open: false, item: null }) },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al desactivar'),
  })

  const openCreate = () => { setForm(EMPTY); setApiError(''); setModal({ open: true, editing: null }) }
  const openEdit   = (s: Sucursal) => { setForm({ nombre: s.nombre, direccion: s.direccion ?? '', telefono: s.telefono ?? '' }); setApiError(''); setModal({ open: true, editing: s }) }
  const closeModal = () => setModal({ open: false, editing: null })
  const set = (k: keyof SucursalForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const columns: Column<Sucursal>[] = [
    { key: 'id_sucursal', label: 'ID', className: 'w-16 text-white/40' },
    { key: 'nombre',      label: 'Nombre', render: (r) => (
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#6A11CB]/30 to-[#2575FC]/30 flex items-center justify-center flex-shrink-0">
          <MapPin size={13} strokeWidth={1.5} className="text-[#A29BFE]" />
        </div>
        <span className="font-medium text-white">{r.nombre}</span>
      </div>
    )},
    { key: 'direccion', label: 'Dirección', render: (r) => <span className="text-white/60">{r.direccion ?? '—'}</span> },
    { key: 'telefono',  label: 'Teléfono',  render: (r) => <span className="text-white/60">{r.telefono ?? '—'}</span> },
    { key: 'activo',    label: 'Estado',    render: (r) => (
      <span className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium
        ${r.activo ? 'bg-green-500/15 text-green-400' : 'bg-red-500/15 text-red-400'}`}>
        <span className={`w-1.5 h-1.5 rounded-full ${r.activo ? 'bg-green-400' : 'bg-red-400'}`} />
        {r.activo ? 'Activa' : 'Inactiva'}
      </span>
    )},
  ]

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <PageTitle title="Sucursales" subtitle="Gestión de sucursales" />
        <GlassButton id="btn-nueva-sucursal" variant="primary" onClick={openCreate}>
          <Plus size={15} strokeWidth={1.5} /> Nueva sucursal
        </GlassButton>
      </div>

      <DataTable columns={columns} data={sucursales} isLoading={isLoading}
        error={error ? 'Error al cargar sucursales' : null}
        keyExtractor={(r) => r.id_sucursal}
        actions={(r) => (
          <div className="flex items-center justify-end gap-2">
            <button id={`btn-edit-suc-${r.id_sucursal}`} onClick={() => openEdit(r)}
              className="glass-btn p-1.5 text-[#A29BFE]" title="Editar">
              <Pencil size={14} strokeWidth={1.5} />
            </button>
            <button id={`btn-del-suc-${r.id_sucursal}`} onClick={() => setConfirm({ open: true, item: r })}
              className="glass-btn p-1.5 text-red-400 border-red-500/20 hover:bg-red-500/10" title="Desactivar">
              <Trash2 size={14} strokeWidth={1.5} />
            </button>
          </div>
        )}
      />

      <GlassModal open={modal.open} onClose={closeModal} title={modal.editing ? 'Editar sucursal' : 'Nueva sucursal'}>
        <form onSubmit={(e) => { e.preventDefault(); save.mutate(form) }} className="space-y-4">
          {[
            { id: 'input-suc-nombre',    k: 'nombre'    as const, label: 'Nombre *',    ph: 'Sucursal Centro',  req: true },
            { id: 'input-suc-dir',       k: 'direccion' as const, label: 'Dirección',   ph: 'Calle 1, Zona 5',  req: false },
            { id: 'input-suc-tel',       k: 'telefono'  as const, label: 'Teléfono',    ph: '555-1234',         req: false },
          ].map(({ id, k, label, ph, req }) => (
            <div key={k}>
              <label className="text-white/70 text-sm font-medium block mb-1.5">{label}</label>
              <input id={id} value={form[k]} onChange={set(k)} required={req} placeholder={ph}
                className="w-full glass-btn text-white placeholder:text-white/30 px-3 py-2.5 text-sm outline-none focus:border-[#6A11CB]/60" />
            </div>
          ))}
          {apiError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{apiError}</p>}
          <div className="flex gap-3 pt-1">
            <GlassButton type="button" variant="glass" className="flex-1" onClick={closeModal}>Cancelar</GlassButton>
            <GlassButton type="submit" variant="primary" className="flex-1" loading={save.isPending}>
              {modal.editing ? 'Guardar cambios' : 'Crear sucursal'}
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      <ConfirmModal
        open={confirm.open}
        title="Desactivar sucursal"
        message={`¿Desactivar "${confirm.item?.nombre}"?`}
        confirmLabel="Desactivar"
        loading={remove.isPending}
        onConfirm={() => confirm.item && remove.mutate(confirm.item.id_sucursal)}
        onCancel={() => setConfirm({ open: false, item: null })}
      />
    </div>
  )
}
