import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, Factory, Search } from 'lucide-react'
import { PageTitle } from '../../components/ui/PageTitle'
import { GlassButton } from '../../components/ui/GlassButton'
import { GlassModal } from '../../components/ui/GlassModal'
import { ConfirmModal } from '../../components/ui/ConfirmModal'
import { DataTable, Column } from '../../components/ui/DataTable'
import api from '../../api/axios'

interface Proveedor {
  id_proveedor: number
  nombre: string
  contacto: string | null
  telefono: string | null
  email: string | null
  direccion: string | null
}

interface ProveedorForm {
  nombre: string
  contacto: string
  telefono: string
  email: string
  direccion: string
}

const EMPTY: ProveedorForm = { nombre: '', contacto: '', telefono: '', email: '', direccion: '' }

export function ProveedoresPage() {
  const qc = useQueryClient()
  const [modal, setModal] = useState<{ open: boolean; editing: Proveedor | null }>({ open: false, editing: null })
  const [confirm, setConfirm] = useState<{ open: boolean; item: Proveedor | null }>({ open: false, item: null })
  const [form, setForm] = useState<ProveedorForm>(EMPTY)
  const [apiError, setApiError] = useState('')
  const [search, setSearch] = useState('')

  const { data: proveedores = [], isLoading, error } = useQuery<Proveedor[]>({
    queryKey: ['proveedores'],
    queryFn: async () => { const { data } = await api.get('/proveedores'); return data.data ?? [] },
  })

  const save = useMutation({
    mutationFn: (f: ProveedorForm) => {
      const payload = {
        nombre: f.nombre,
        contacto: f.contacto || null,
        telefono: f.telefono || null,
        email: f.email || null,
        direccion: f.direccion || null,
      }
      return modal.editing
        ? api.put(`/proveedores/${modal.editing.id_proveedor}`, payload)
        : api.post('/proveedores', payload)
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['proveedores'] }); closeModal() },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al guardar'),
  })

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/proveedores/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['proveedores'] }); setConfirm({ open: false, item: null }) },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al eliminar'),
  })

  const openCreate = () => { setForm(EMPTY); setApiError(''); setModal({ open: true, editing: null }) }
  const openEdit = (p: Proveedor) => {
    setForm({
      nombre: p.nombre,
      contacto: p.contacto ?? '',
      telefono: p.telefono ?? '',
      email: p.email ?? '',
      direccion: p.direccion ?? '',
    })
    setApiError('')
    setModal({ open: true, editing: p })
  }
  const closeModal = () => setModal({ open: false, editing: null })
  const set = (k: keyof ProveedorForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const columns: Column<Proveedor>[] = [
    { key: 'id_proveedor', label: 'ID', className: 'w-16 text-white/40' },
    { key: 'nombre', label: 'Proveedor', render: (r) => (
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#6A11CB]/30 to-[#2575FC]/30 flex items-center justify-center">
          <Factory size={13} strokeWidth={1.5} className="text-[#A29BFE]" />
        </div>
        <span className="font-medium text-white">{r.nombre}</span>
      </div>
    )},
    { key: 'contacto', label: 'Contacto', render: (r) => <span className="text-white/70">{r.contacto ?? '—'}</span> },
    { key: 'telefono', label: 'Telefono', render: (r) => <span className="text-white/70">{r.telefono ?? '—'}</span> },
    { key: 'email', label: 'Email', render: (r) => <span className="text-white/70">{r.email ?? '—'}</span> },
    { key: 'direccion', label: 'Direccion', render: (r) => <span className="text-white/60">{r.direccion ?? '—'}</span> },
  ]

  const filteredProveedores = useMemo(() => {
    const term = search.trim().toLowerCase()

    if (!term) {
      return proveedores
    }

    return proveedores.filter((proveedor) => proveedor.nombre.toLowerCase().includes(term))
  }, [proveedores, search])

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <PageTitle title="Proveedores" subtitle="Gestion de proveedores" />
        <GlassButton variant="primary" onClick={openCreate}>
          <Plus size={15} strokeWidth={1.5} /> Nuevo proveedor
        </GlassButton>
      </div>

      <div className="glass-card !p-3 mb-4">
        <div className="relative">
          <Search size={16} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar proveedor por nombre..."
            className="w-full bg-transparent text-white placeholder:text-white/30 pl-9 pr-4 py-2 text-sm outline-none"
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredProveedores}
        isLoading={isLoading}
        error={error ? 'Error al cargar proveedores' : null}
        keyExtractor={(r) => r.id_proveedor}
        actions={(r) => (
          <div className="flex items-center justify-end gap-2">
            <button onClick={() => openEdit(r)} className="glass-btn p-1.5 text-[#A29BFE]" title="Editar">
              <Pencil size={14} strokeWidth={1.5} />
            </button>
            <button onClick={() => setConfirm({ open: true, item: r })} className="glass-btn p-1.5 text-red-400 border-red-500/20 hover:bg-red-500/10" title="Eliminar">
              <Trash2 size={14} strokeWidth={1.5} />
            </button>
          </div>
        )}
      />

      <GlassModal open={modal.open} onClose={closeModal} title={modal.editing ? 'Editar proveedor' : 'Nuevo proveedor'}>
        <form onSubmit={(e) => { e.preventDefault(); save.mutate(form) }} className="space-y-4">
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Nombre *</label>
            <input value={form.nombre} onChange={set('nombre')} required className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Contacto</label>
              <input value={form.contacto} onChange={set('contacto')} className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none" />
            </div>
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Telefono</label>
              <input value={form.telefono} onChange={set('telefono')} className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none" />
            </div>
          </div>
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Email</label>
            <input type="email" value={form.email} onChange={set('email')} className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none" />
          </div>
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Direccion</label>
            <textarea value={form.direccion} onChange={set('direccion')} rows={2} className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none resize-none" />
          </div>
          {apiError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{apiError}</p>}
          <div className="flex gap-3 pt-1">
            <GlassButton type="button" variant="glass" className="flex-1" onClick={closeModal}>Cancelar</GlassButton>
            <GlassButton type="submit" variant="primary" className="flex-1" loading={save.isPending}>{modal.editing ? 'Guardar cambios' : 'Crear proveedor'}</GlassButton>
          </div>
        </form>
      </GlassModal>

      <ConfirmModal
        open={confirm.open}
        title="Eliminar proveedor"
        message={`¿Eliminar "${confirm.item?.nombre}"?`}
        confirmLabel="Eliminar"
        loading={remove.isPending}
        onConfirm={() => confirm.item && remove.mutate(confirm.item.id_proveedor)}
        onCancel={() => setConfirm({ open: false, item: null })}
      />
    </div>
  )
}
