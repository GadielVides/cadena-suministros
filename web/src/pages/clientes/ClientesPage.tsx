import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, UserCheck } from 'lucide-react'
import { PageTitle } from '../../components/ui/PageTitle'
import { GlassButton } from '../../components/ui/GlassButton'
import { GlassModal } from '../../components/ui/GlassModal'
import { ConfirmModal } from '../../components/ui/ConfirmModal'
import { DataTable, Column } from '../../components/ui/DataTable'
import api from '../../api/axios'

interface Cliente {
  id_cliente: number
  nombre: string
  apellido: string
  email: string | null
  telefono: string | null
  direccion: string | null
  agente_retencion: boolean
  codigo?: string
}

interface ClienteForm {
  nombre: string
  apellido: string
  email: string
  telefono: string
  direccion: string
  agente_retencion: boolean
}

const EMPTY: ClienteForm = { nombre: '', apellido: '', email: '', telefono: '', direccion: '', agente_retencion: false }

export function ClientesPage() {
  const qc = useQueryClient()
  const [modal, setModal] = useState<{ open: boolean; editing: Cliente | null }>({ open: false, editing: null })
  const [confirm, setConfirm] = useState<{ open: boolean; item: Cliente | null }>({ open: false, item: null })
  const [form, setForm] = useState<ClienteForm>(EMPTY)
  const [apiError, setApiError] = useState('')

  const { data: clientes = [], isLoading, error } = useQuery<Cliente[]>({
    queryKey: ['clientes'],
    queryFn: async () => { const { data } = await api.get('/clientes'); return data.data ?? [] },
  })

  const save = useMutation({
    mutationFn: (f: ClienteForm) => {
      const payload = {
        nombre: f.nombre,
        apellido: f.apellido,
        email: f.email || null,
        telefono: f.telefono || null,
        direccion: f.direccion || null,
        agente_retencion: f.agente_retencion,
      }
      return modal.editing ? api.put(`/clientes/${modal.editing.id_cliente}`, payload) : api.post('/clientes', payload)
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['clientes'] }); closeModal() },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al guardar'),
  })

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/clientes/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['clientes'] }); setConfirm({ open: false, item: null }) },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al eliminar'),
  })

  const openCreate = () => { setForm(EMPTY); setApiError(''); setModal({ open: true, editing: null }) }
  const openEdit = (c: Cliente) => {
    setForm({
      nombre: c.nombre,
      apellido: c.apellido,
      email: c.email ?? '',
      telefono: c.telefono ?? '',
      direccion: c.direccion ?? '',
      agente_retencion: c.agente_retencion,
    })
    setApiError('')
    setModal({ open: true, editing: c })
  }
  const closeModal = () => setModal({ open: false, editing: null })
  const set = (k: keyof ClienteForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const columns: Column<Cliente>[] = [
        { key: 'nombre', label: 'Cliente', render: (r) => (
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#12C2E9]/30 to-[#2575FC]/30 flex items-center justify-center">
          <UserCheck size={13} strokeWidth={1.5} className="text-[#A29BFE]" />
        </div>
        <span className="font-medium text-white">{r.nombre} {r.apellido}</span>
      </div>
    )},
    { key: 'email', label: 'Email', render: (r) => <span className="text-white/70">{r.email ?? '—'}</span> },
    { key: 'telefono', label: 'Telefono', render: (r) => <span className="text-white/70">{r.telefono ?? '—'}</span> },
    { key: 'direccion', label: 'Direccion', render: (r) => <span className="text-white/60">{r.direccion ?? '—'}</span> },
  ]

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <PageTitle title="Clientes" subtitle="Gestion de clientes" />
        <GlassButton variant="primary" onClick={openCreate}>
          <Plus size={15} strokeWidth={1.5} /> Nuevo cliente
        </GlassButton>
      </div>

      <DataTable
        columns={columns}
        data={clientes}
        isLoading={isLoading}
        error={error ? 'Error al cargar clientes' : null}
        keyExtractor={(r) => r.id_cliente}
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

      <GlassModal open={modal.open} onClose={closeModal} title={modal.editing ? 'Editar cliente' : 'Nuevo cliente'}>
        <form onSubmit={(e) => { e.preventDefault(); save.mutate(form) }} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Nombre *</label>
              <input value={form.nombre} onChange={set('nombre')} required className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none" />
            </div>
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Apellido *</label>
              <input value={form.apellido} onChange={set('apellido')} required className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Email</label>
              <input type="email" value={form.email} onChange={set('email')} className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none" />
            </div>
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Telefono</label>
              <input value={form.telefono} onChange={set('telefono')} className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none" />
            </div>
          </div>
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Direccion</label>
            <textarea value={form.direccion} onChange={set('direccion')} rows={2} className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none resize-none" />
          </div>
          <label className="flex items-center gap-3 text-sm text-white/80">
            <input
              type="checkbox"
              checked={form.agente_retencion}
              onChange={(e) => setForm((f) => ({ ...f, agente_retencion: e.target.checked }))}
              className="h-4 w-4 rounded border-white/20 bg-[#0F0C29] text-[#A29BFE] focus:ring-[#A29BFE]"
            />
            Agente de retención
          </label>
          {apiError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{apiError}</p>}
          <div className="flex gap-3 pt-1">
            <GlassButton type="button" variant="glass" className="flex-1" onClick={closeModal}>Cancelar</GlassButton>
            <GlassButton type="submit" variant="primary" className="flex-1" loading={save.isPending}>{modal.editing ? 'Guardar cambios' : 'Crear cliente'}</GlassButton>
          </div>
        </form>
      </GlassModal>

      <ConfirmModal
        open={confirm.open}
        title="Eliminar cliente"
        message={`¿Eliminar a "${confirm.item?.nombre} ${confirm.item?.apellido}"?`}
        confirmLabel="Eliminar"
        loading={remove.isPending}
        onConfirm={() => confirm.item && remove.mutate(confirm.item.id_cliente)}
        onCancel={() => setConfirm({ open: false, item: null })}
      />
    </div>
  )
}
