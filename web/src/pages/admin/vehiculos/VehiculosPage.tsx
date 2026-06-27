import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, Truck } from 'lucide-react'
import { PageTitle } from '../../../components/ui/PageTitle'
import { GlassButton } from '../../../components/ui/GlassButton'
import { GlassModal } from '../../../components/ui/GlassModal'
import { ConfirmModal } from '../../../components/ui/ConfirmModal'
import { DataTable, Column } from '../../../components/ui/DataTable'
import api from '../../../api/axios'

interface Vehiculo {
  id_vehiculo: number
  placa: string
  marca: string
  modelo: string | null
  tipo: 'moto' | 'camion' | 'pickup' | 'furgon'
  activo: boolean
}

interface VehForm { placa: string; marca: string; modelo: string; tipo: 'moto' | 'camion' | 'pickup' | 'furgon' | '' }
const EMPTY: VehForm = { placa: '', marca: '', modelo: '', tipo: '' }

export function VehiculosPage() {
  const qc = useQueryClient()
  const [modal, setModal]     = useState<{ open: boolean; editing: Vehiculo | null }>({ open: false, editing: null })
  const [confirm, setConfirm] = useState<{ open: boolean; item: Vehiculo | null }>({ open: false, item: null })
  const [form, setForm]       = useState<VehForm>(EMPTY)
  const [apiError, setApiError] = useState('')

  const { data: vehiculos = [], isLoading, error } = useQuery<Vehiculo[]>({
    queryKey: ['vehiculos'],
    queryFn: async () => { const { data } = await api.get('/vehiculos'); return data.data },
  })

  const save = useMutation({
    mutationFn: (f: VehForm) => {
      const payload = { placa: f.placa, marca: f.marca, modelo: f.modelo || undefined, tipo: f.tipo || undefined }
      return modal.editing
        ? api.put(`/vehiculos/${modal.editing.id_vehiculo}`, payload)
        : api.post('/vehiculos', payload)
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['vehiculos'] }); closeModal() },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al guardar'),
  })

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/vehiculos/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['vehiculos'] }); setConfirm({ open: false, item: null }) },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al desactivar'),
  })

  const openCreate = () => { setForm(EMPTY); setApiError(''); setModal({ open: true, editing: null }) }
  const openEdit   = (v: Vehiculo) => {
    setForm({ placa: v.placa, marca: v.marca, modelo: v.modelo ?? '', tipo: v.tipo ?? '' })
    setApiError(''); setModal({ open: true, editing: v })
  }
  const closeModal = () => setModal({ open: false, editing: null })
  const set = (k: keyof VehForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const StatusBadge = ({ activo }: { activo: boolean }) => (
    <span className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium
      ${activo ? 'bg-green-500/15 text-green-400' : 'bg-red-500/15 text-red-400'}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${activo ? 'bg-green-400' : 'bg-red-400'}`} />
      {activo ? 'Activo' : 'Inactivo'}
    </span>
  )

  const columns: Column<Vehiculo>[] = [
    { key: 'id_vehiculo', label: 'ID',    className: 'w-16 text-white/40' },
    { key: 'placa',  label: 'Placa', render: (r) => (
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#4A00E0]/30 to-[#8E2DE2]/30 flex items-center justify-center">
          <Truck size={13} strokeWidth={1.5} className="text-[#A29BFE]" />
        </div>
        <span className="font-mono font-semibold text-white tracking-wider">{r.placa}</span>
      </div>
    )},
    { key: 'marca',  label: 'Marca',  render: (r) => <span className="text-white/80">{r.marca}</span> },
    { key: 'modelo', label: 'Modelo', render: (r) => <span className="text-white/60">{r.modelo ?? '—'}</span> },
    { key: 'tipo',   label: 'Tipo',   render: (r) => <span className="text-white/60 capitalize">{r.tipo}</span> },
    { key: 'activo', label: 'Estado', render: (r) => <StatusBadge activo={r.activo} /> },
  ]

  const fields = [
    { id: 'input-veh-placa',  k: 'placa' as const,  label: 'Placa *', ph: 'P123ABC', req: true  },
    { id: 'input-veh-marca',  k: 'marca' as const,  label: 'Marca *', ph: 'Toyota',  req: true  },
    { id: 'input-veh-modelo', k: 'modelo' as const, label: 'Modelo',  ph: 'Hilux',   req: false },
  ]

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <PageTitle title="Vehículos" subtitle="Gestión de vehículos de reparto" />
        <GlassButton id="btn-nuevo-vehiculo" variant="primary" onClick={openCreate}>
          <Plus size={15} strokeWidth={1.5} /> Nuevo vehículo
        </GlassButton>
      </div>

      <DataTable columns={columns} data={vehiculos} isLoading={isLoading}
        error={error ? 'Error al cargar vehículos' : null}
        keyExtractor={(r) => r.id_vehiculo}
        actions={(r) => (
          <div className="flex items-center justify-end gap-2">
            <button id={`btn-edit-veh-${r.id_vehiculo}`} onClick={() => openEdit(r)}
              className="glass-btn p-1.5 text-[#A29BFE]" title="Editar">
              <Pencil size={14} strokeWidth={1.5} />
            </button>
            <button id={`btn-del-veh-${r.id_vehiculo}`} onClick={() => setConfirm({ open: true, item: r })}
              className="glass-btn p-1.5 text-red-400 border-red-500/20 hover:bg-red-500/10" title="Desactivar">
              <Trash2 size={14} strokeWidth={1.5} />
            </button>
          </div>
        )}
      />

      <GlassModal open={modal.open} onClose={closeModal} title={modal.editing ? 'Editar vehículo' : 'Nuevo vehículo'}>
        <form onSubmit={(e) => { e.preventDefault(); save.mutate(form) }} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {fields.map(({ id, k, label, ph, req }) => (
              <div key={k}>
                <label className="text-white/70 text-sm font-medium block mb-1.5">{label}</label>
                <input id={id} value={form[k]} onChange={set(k)} required={req} placeholder={ph} type="text"
                  className="w-full glass-btn text-white placeholder:text-white/30 px-3 py-2.5 text-sm outline-none focus:border-[#6A11CB]/60" />
              </div>
            ))}
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Tipo *</label>
              <select id="input-veh-tipo" value={form.tipo} onChange={(e) => setForm(f => ({ ...f, tipo: e.target.value as any }))} required
                className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none focus:border-[#6A11CB]/60">
                <option value="" disabled>Seleccionar tipo</option>
                <option value="moto">Moto</option>
                <option value="camion">Camión</option>
                <option value="pickup">Pickup</option>
                <option value="furgon">Furgón</option>
              </select>
            </div>
          </div>
          {apiError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{apiError}</p>}
          <div className="flex gap-3 pt-1">
            <GlassButton type="button" variant="glass" className="flex-1" onClick={closeModal}>Cancelar</GlassButton>
            <GlassButton type="submit" variant="primary" className="flex-1" loading={save.isPending}>
              {modal.editing ? 'Guardar cambios' : 'Crear vehículo'}
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      <ConfirmModal
        open={confirm.open}
        title="Desactivar vehículo"
        message={`¿Desactivar el vehículo con placa "${confirm.item?.placa}"?`}
        confirmLabel="Desactivar"
        loading={remove.isPending}
        onConfirm={() => confirm.item && remove.mutate(confirm.item.id_vehiculo)}
        onCancel={() => setConfirm({ open: false, item: null })}
      />
    </div>
  )
}
