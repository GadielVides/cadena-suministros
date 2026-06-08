import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, Package } from 'lucide-react'
import { PageTitle } from '../../components/ui/PageTitle'
import { GlassButton } from '../../components/ui/GlassButton'
import { GlassModal } from '../../components/ui/GlassModal'
import { ConfirmModal } from '../../components/ui/ConfirmModal'
import { DataTable, Column } from '../../components/ui/DataTable'
import api from '../../api/axios'

interface Producto {
  id_producto: number
  nombre: string
  descripcion: string | null
  precio_venta: number
  precio_costo: number
  id_categoria: number
  activo: boolean
}

interface Categoria {
  id_categoria: number
  nombre: string
}

interface ProductosResponse {
  data: Producto[]
  total: number
  pagina: number
  limite: number
}

interface ProdForm {
  nombre: string
  descripcion: string
  precio_venta: string
  precio_costo: string
  id_categoria: string
}

const EMPTY: ProdForm = { nombre: '', descripcion: '', precio_venta: '', precio_costo: '', id_categoria: '' }
const LIMIT = 10

export function ProductosPage() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState<{ open: boolean; editing: Producto | null }>({ open: false, editing: null })
  const [confirm, setConfirm] = useState<{ open: boolean; item: Producto | null }>({ open: false, item: null })
  const [form, setForm] = useState<ProdForm>(EMPTY)
  const [apiError, setApiError] = useState('')

  const { data: res, isLoading, error } = useQuery<ProductosResponse>({
    queryKey: ['productos', page],
    queryFn: async () => {
      const { data } = await api.get(`/productos?pagina=${page}&limite=${LIMIT}`)
      return { data: data.data ?? [], total: data.total ?? 0, pagina: data.pagina ?? page, limite: data.limite ?? LIMIT }
    },
  })

  const { data: categorias = [] } = useQuery<Categoria[]>({
    queryKey: ['categorias', 'for-productos'],
    queryFn: async () => { const { data } = await api.get('/categorias'); return data.data ?? [] },
  })

  const data = res?.data ?? []
  const total = res?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / LIMIT))

  const save = useMutation({
    mutationFn: (f: ProdForm) => {
      const payload = {
        nombre: f.nombre,
        descripcion: f.descripcion || null,
        precio_venta: Number(f.precio_venta),
        precio_costo: Number(f.precio_costo),
        id_categoria: Number(f.id_categoria),
      }
      return modal.editing ? api.put(`/productos/${modal.editing.id_producto}`, payload) : api.post('/productos', payload)
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['productos'] }); closeModal() },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al guardar'),
  })

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/productos/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['productos'] }); setConfirm({ open: false, item: null }) },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al eliminar'),
  })

  const openCreate = () => { setForm(EMPTY); setApiError(''); setModal({ open: true, editing: null }) }
  const openEdit = (p: Producto) => {
    setForm({
      nombre: p.nombre,
      descripcion: p.descripcion ?? '',
      precio_venta: String(p.precio_venta),
      precio_costo: String(p.precio_costo),
      id_categoria: String(p.id_categoria),
    })
    setApiError('')
    setModal({ open: true, editing: p })
  }
  const closeModal = () => setModal({ open: false, editing: null })
  const set = (k: keyof ProdForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const catName = (id: number) => categorias.find((c) => c.id_categoria === id)?.nombre ?? 'Sin categoria'

  const columns: Column<Producto>[] = [
    { key: 'id_producto', label: 'ID', className: 'w-16 text-white/40' },
    { key: 'nombre', label: 'Producto', render: (r) => (
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#6A11CB]/30 to-[#2575FC]/30 flex items-center justify-center flex-shrink-0">
          <Package size={13} strokeWidth={1.5} className="text-[#A29BFE]" />
        </div>
        <span className="font-medium text-white">{r.nombre}</span>
      </div>
    )},
    { key: 'descripcion', label: 'Descripcion', render: (r) => <span className="text-white/60">{r.descripcion ?? '—'}</span> },
    { key: 'id_categoria', label: 'Categoria', render: (r) => <span className="text-white/70">{catName(r.id_categoria)}</span> },
    { key: 'precio_costo', label: 'Costo', render: (r) => <span className="text-white/70">${Number(r.precio_costo).toFixed(2)}</span> },
    { key: 'precio_venta', label: 'Venta', render: (r) => <span className="font-medium text-white">${Number(r.precio_venta).toFixed(2)}</span> },
  ]

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <PageTitle title="Productos" subtitle="Catalogo de productos" />
        <GlassButton id="btn-nuevo-producto" variant="primary" onClick={openCreate}>
          <Plus size={15} strokeWidth={1.5} /> Nuevo producto
        </GlassButton>
      </div>

      <DataTable columns={columns} data={data} isLoading={isLoading}
        error={error ? 'Error al cargar productos' : null}
        keyExtractor={(r) => r.id_producto}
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

      <div className="flex items-center justify-between mt-4">
        <p className="text-white/50 text-sm">Pagina {page} de {totalPages} · {total} registros</p>
        <div className="flex gap-2">
          <GlassButton variant="glass" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>Anterior</GlassButton>
          <GlassButton variant="glass" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>Siguiente</GlassButton>
        </div>
      </div>

      <GlassModal open={modal.open} onClose={closeModal} title={modal.editing ? 'Editar producto' : 'Nuevo producto'}>
        <form onSubmit={(e) => { e.preventDefault(); save.mutate(form) }} className="space-y-4">
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Nombre *</label>
            <input value={form.nombre} onChange={set('nombre')} required
              className="w-full glass-btn text-white placeholder:text-white/30 px-3 py-2.5 text-sm outline-none focus:border-[#6A11CB]/60" />
          </div>
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Descripcion</label>
            <textarea value={form.descripcion} onChange={set('descripcion')} rows={3}
              className="w-full glass-btn text-white placeholder:text-white/30 px-3 py-2.5 text-sm outline-none focus:border-[#6A11CB]/60 resize-none" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Precio costo *</label>
              <input type="number" min="0" step="0.01" value={form.precio_costo} onChange={set('precio_costo')} required
                className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none focus:border-[#6A11CB]/60" />
            </div>
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Precio venta *</label>
              <input type="number" min="0" step="0.01" value={form.precio_venta} onChange={set('precio_venta')} required
                className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none focus:border-[#6A11CB]/60" />
            </div>
          </div>
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Categoria *</label>
            <select value={form.id_categoria} onChange={set('id_categoria')} required
              className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none focus:border-[#6A11CB]/60">
              <option value="">Selecciona una categoria</option>
              {categorias.map((c) => <option key={c.id_categoria} value={c.id_categoria}>{c.nombre}</option>)}
            </select>
          </div>
          {apiError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{apiError}</p>}
          <div className="flex gap-3 pt-1">
            <GlassButton type="button" variant="glass" className="flex-1" onClick={closeModal}>Cancelar</GlassButton>
            <GlassButton type="submit" variant="primary" className="flex-1" loading={save.isPending}>
              {modal.editing ? 'Guardar cambios' : 'Crear producto'}
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      <ConfirmModal
        open={confirm.open}
        title="Eliminar producto"
        message={`¿Eliminar "${confirm.item?.nombre}"?`}
        confirmLabel="Eliminar"
        loading={remove.isPending}
        onConfirm={() => confirm.item && remove.mutate(confirm.item.id_producto)}
        onCancel={() => setConfirm({ open: false, item: null })}
      />
    </div>
  )
}
