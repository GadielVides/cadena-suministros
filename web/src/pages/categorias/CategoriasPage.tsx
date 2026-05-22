import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, Tag } from 'lucide-react'
import { PageTitle } from '../../components/ui/PageTitle'
import { GlassButton } from '../../components/ui/GlassButton'
import { GlassModal } from '../../components/ui/GlassModal'
import { ConfirmModal } from '../../components/ui/ConfirmModal'
import { DataTable, Column } from '../../components/ui/DataTable'
import api from '../../api/axios'

interface Categoria { id_categoria: number; nombre: string; descripcion: string | null }
interface CatForm { nombre: string; descripcion: string }
const EMPTY: CatForm = { nombre: '', descripcion: '' }

export function CategoriasPage() {
  const qc = useQueryClient()
  const [modal, setModal]     = useState<{ open: boolean; editing: Categoria | null }>({ open: false, editing: null })
  const [confirm, setConfirm] = useState<{ open: boolean; item: Categoria | null }>({ open: false, item: null })
  const [form, setForm]       = useState<CatForm>(EMPTY)
  const [apiError, setApiError] = useState('')

  const { data: cats = [], isLoading, error } = useQuery<Categoria[]>({
    queryKey: ['categorias'],
    queryFn: async () => { const { data } = await api.get('/categorias'); return data.data },
  })

  const save = useMutation({
    mutationFn: (f: CatForm) =>
      modal.editing
        ? api.put(`/categorias/${modal.editing.id_categoria}`, f)
        : api.post('/categorias', f),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['categorias'] }); closeModal() },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al guardar'),
  })

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/categorias/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['categorias'] }); setConfirm({ open: false, item: null }) },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al eliminar'),
  })

  const openCreate = () => { setForm(EMPTY); setApiError(''); setModal({ open: true, editing: null }) }
  const openEdit   = (c: Categoria) => { setForm({ nombre: c.nombre, descripcion: c.descripcion ?? '' }); setApiError(''); setModal({ open: true, editing: c }) }
  const closeModal = () => setModal({ open: false, editing: null })
  const set = (k: keyof CatForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const COLORS = ['from-[#6A11CB]/30 to-[#2575FC]/30','from-[#4A00E0]/30 to-[#8E2DE2]/30',
    'from-[#12C2E9]/30 to-[#2575FC]/30','from-[#8E2DE2]/30 to-[#6A11CB]/30']

  const columns: Column<Categoria>[] = [
    { key: 'id_categoria', label: 'ID', className: 'w-16 text-white/40' },
    { key: 'nombre', label: 'Categoría', render: (r) => (
      <div className="flex items-center gap-2">
        <div className={`w-7 h-7 rounded-lg bg-gradient-to-br ${COLORS[r.id_categoria % COLORS.length]} flex items-center justify-center flex-shrink-0`}>
          <Tag size={13} strokeWidth={1.5} className="text-[#A29BFE]" />
        </div>
        <span className="font-medium text-white">{r.nombre}</span>
      </div>
    )},
    { key: 'descripcion', label: 'Descripción', render: (r) => <span className="text-white/60">{r.descripcion ?? '—'}</span> },
  ]

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <PageTitle title="Categorías" subtitle="Categorías de productos" />
        <GlassButton id="btn-nueva-categoria" variant="primary" onClick={openCreate}>
          <Plus size={15} strokeWidth={1.5} /> Nueva categoría
        </GlassButton>
      </div>

      <DataTable columns={columns} data={cats} isLoading={isLoading}
        error={error ? 'Error al cargar categorías' : null}
        keyExtractor={(r) => r.id_categoria}
        actions={(r) => (
          <div className="flex items-center justify-end gap-2">
            <button id={`btn-edit-cat-${r.id_categoria}`} onClick={() => openEdit(r)}
              className="glass-btn p-1.5 text-[#A29BFE]" title="Editar">
              <Pencil size={14} strokeWidth={1.5} />
            </button>
            <button id={`btn-del-cat-${r.id_categoria}`} onClick={() => setConfirm({ open: true, item: r })}
              className="glass-btn p-1.5 text-red-400 border-red-500/20 hover:bg-red-500/10" title="Eliminar">
              <Trash2 size={14} strokeWidth={1.5} />
            </button>
          </div>
        )}
      />

      <GlassModal open={modal.open} onClose={closeModal} title={modal.editing ? 'Editar categoría' : 'Nueva categoría'}>
        <form onSubmit={(e) => { e.preventDefault(); save.mutate(form) }} className="space-y-4">
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Nombre *</label>
            <input id="input-cat-nombre" value={form.nombre} onChange={set('nombre')} required placeholder="Ej: Bebidas"
              className="w-full glass-btn text-white placeholder:text-white/30 px-3 py-2.5 text-sm outline-none focus:border-[#6A11CB]/60" />
          </div>
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Descripción</label>
            <textarea id="input-cat-desc" value={form.descripcion} onChange={set('descripcion')} rows={3}
              placeholder="Descripción opcional"
              className="w-full glass-btn text-white placeholder:text-white/30 px-3 py-2.5 text-sm outline-none focus:border-[#6A11CB]/60 resize-none" />
          </div>
          {apiError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{apiError}</p>}
          <div className="flex gap-3 pt-1">
            <GlassButton type="button" variant="glass" className="flex-1" onClick={closeModal}>Cancelar</GlassButton>
            <GlassButton type="submit" variant="primary" className="flex-1" loading={save.isPending}>
              {modal.editing ? 'Guardar cambios' : 'Crear categoría'}
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      <ConfirmModal
        open={confirm.open}
        title="Eliminar categoría"
        message={`¿Eliminar la categoría "${confirm.item?.nombre}"?`}
        confirmLabel="Eliminar"
        loading={remove.isPending}
        onConfirm={() => confirm.item && remove.mutate(confirm.item.id_categoria)}
        onCancel={() => setConfirm({ open: false, item: null })}
      />
    </div>
  )
}
