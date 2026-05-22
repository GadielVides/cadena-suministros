import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import { PageTitle } from '../../../components/ui/PageTitle'
import { GlassButton } from '../../../components/ui/GlassButton'
import { GlassModal } from '../../../components/ui/GlassModal'
import { ConfirmModal } from '../../../components/ui/ConfirmModal'
import { DataTable, Column } from '../../../components/ui/DataTable'
import api from '../../../api/axios'

interface Rol {
  id_rol: number
  nombre: string
  descripcion: string | null
}

interface RolForm { nombre: string; descripcion: string }

const EMPTY: RolForm = { nombre: '', descripcion: '' }

export function RolesPage() {
  const qc = useQueryClient()
  const [modal, setModal]     = useState<{ open: boolean; editing: Rol | null }>({ open: false, editing: null })
  const [confirm, setConfirm] = useState<{ open: boolean; rol: Rol | null }>({ open: false, rol: null })
  const [form, setForm]       = useState<RolForm>(EMPTY)
  const [apiError, setApiError] = useState('')

  // ── Query ────────────────────────────────────────────────────────────────
  const { data: roles = [], isLoading, error } = useQuery<Rol[]>({
    queryKey: ['roles'],
    queryFn: async () => { const { data } = await api.get('/roles'); return data.data },
  })

  // ── Mutations ────────────────────────────────────────────────────────────
  const save = useMutation({
    mutationFn: (f: RolForm) =>
      modal.editing
        ? api.put(`/roles/${modal.editing.id_rol}`, f)
        : api.post('/roles', f),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['roles'] }); closeModal() },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al guardar'),
  })

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/roles/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['roles'] }); setConfirm({ open: false, rol: null }) },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al eliminar'),
  })

  // ── Helpers ──────────────────────────────────────────────────────────────
  const openCreate = () => { setForm(EMPTY); setApiError(''); setModal({ open: true, editing: null }) }
  const openEdit   = (r: Rol) => { setForm({ nombre: r.nombre, descripcion: r.descripcion ?? '' }); setApiError(''); setModal({ open: true, editing: r }) }
  const closeModal = () => setModal({ open: false, editing: null })
  const set = (k: keyof RolForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  // ── Columns ──────────────────────────────────────────────────────────────
  const columns: Column<Rol>[] = [
    { key: 'id_rol',      label: 'ID',          className: 'w-16 text-white/40' },
    { key: 'nombre',      label: 'Nombre',      render: (r: Rol) => <span className="font-medium text-white">{r.nombre}</span> },
    { key: 'descripcion', label: 'Descripción', render: (r: Rol) => <span className="text-white/60">{r.descripcion ?? '—'}</span> },
  ]

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <PageTitle title="Roles" subtitle="Gestión de roles del sistema" />
        <GlassButton id="btn-nuevo-rol" variant="primary" onClick={openCreate}>
          <Plus size={15} strokeWidth={1.5} /> Nuevo rol
        </GlassButton>
      </div>

      <DataTable
        columns={columns}
        data={roles}
        isLoading={isLoading}
        error={error ? 'Error al cargar roles' : null}
        keyExtractor={(r: Rol) => r.id_rol}
        actions={(r: Rol) => (
          <div className="flex items-center justify-end gap-2">
            <button id={`btn-edit-rol-${r.id_rol}`} onClick={() => openEdit(r)}
              className="glass-btn p-1.5 text-[#A29BFE]" title="Editar">
              <Pencil size={14} strokeWidth={1.5} />
            </button>
            <button id={`btn-del-rol-${r.id_rol}`} onClick={() => setConfirm({ open: true, rol: r })}
              className="glass-btn p-1.5 text-red-400 border-red-500/20 hover:bg-red-500/10" title="Eliminar">
              <Trash2 size={14} strokeWidth={1.5} />
            </button>
          </div>
        )}
      />

      {/* Create / Edit Modal */}
      <GlassModal open={modal.open} onClose={closeModal}
        title={modal.editing ? 'Editar rol' : 'Nuevo rol'}>
        <form onSubmit={(e) => { e.preventDefault(); save.mutate(form) }} className="space-y-4">
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Nombre *</label>
            <input id="input-rol-nombre" value={form.nombre} onChange={set('nombre')} required
              placeholder="Ej: auditor"
              className="w-full glass-btn text-white placeholder:text-white/30 px-3 py-2.5 text-sm outline-none focus:border-[#6A11CB]/60" />
          </div>
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Descripción</label>
            <textarea id="input-rol-desc" value={form.descripcion} onChange={set('descripcion')} rows={3}
              placeholder="Descripción opcional"
              className="w-full glass-btn text-white placeholder:text-white/30 px-3 py-2.5 text-sm outline-none focus:border-[#6A11CB]/60 resize-none" />
          </div>
          {apiError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{apiError}</p>}
          <div className="flex gap-3 pt-1">
            <GlassButton type="button" variant="glass" className="flex-1" onClick={closeModal}>Cancelar</GlassButton>
            <GlassButton type="submit" variant="primary" className="flex-1" loading={save.isPending}>
              {modal.editing ? 'Guardar cambios' : 'Crear rol'}
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* Confirm Delete */}
      <ConfirmModal
        open={confirm.open}
        title="Eliminar rol"
        message={`¿Eliminar el rol "${confirm.rol?.nombre}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        loading={remove.isPending}
        onConfirm={() => confirm.rol && remove.mutate(confirm.rol.id_rol)}
        onCancel={() => setConfirm({ open: false, rol: null })}
      />
    </div>
  )
}
