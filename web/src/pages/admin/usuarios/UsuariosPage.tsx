import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, KeyRound, Users } from 'lucide-react'
import { PageTitle } from '../../../components/ui/PageTitle'
import { GlassButton } from '../../../components/ui/GlassButton'
import { GlassModal } from '../../../components/ui/GlassModal'
import { ConfirmModal } from '../../../components/ui/ConfirmModal'
import { DataTable, Column } from '../../../components/ui/DataTable'
import api from '../../../api/axios'

interface Usuario {
  id_usuario: number
  id_rol: number
  id_sucursal: number | null
  nombre: string
  apellido: string | null
  email: string
  activo: boolean
}

interface Rol { id_rol: number; nombre: string }
interface Sucursal { id_sucursal: number; nombre: string }
interface Vehiculo { id_vehiculo: number; placa: string }

interface UserForm {
  nombre: string
  apellido: string
  email: string
  password: string
  id_rol: string
  id_sucursal: string
  id_vehiculo: string
}

interface PasswordForm {
  current_password: string
  new_password: string
  confirm_password: string
}

const EMPTY: UserForm = { nombre: '', apellido: '', email: '', password: '', id_rol: '', id_sucursal: '', id_vehiculo: '' }
const EMPTY_PASS: PasswordForm = { current_password: '', new_password: '', confirm_password: '' }

export function UsuariosPage() {
  const qc = useQueryClient()
  const [modal, setModal] = useState<{ open: boolean; editing: Usuario | null }>({ open: false, editing: null })
  const [confirm, setConfirm] = useState<{ open: boolean; item: Usuario | null }>({ open: false, item: null })
  const [passModal, setPassModal] = useState<{ open: boolean; item: Usuario | null }>({ open: false, item: null })
  const [form, setForm] = useState<UserForm>(EMPTY)
  const [passForm, setPassForm] = useState<PasswordForm>(EMPTY_PASS)
  const [apiError, setApiError] = useState('')
  const [passError, setPassError] = useState('')

  const { data: usuarios = [], isLoading, error } = useQuery<Usuario[]>({
    queryKey: ['usuarios'],
    queryFn: async () => { const { data } = await api.get('/usuarios'); return data.data ?? [] },
  })
  const { data: roles = [] } = useQuery<Rol[]>({
    queryKey: ['roles', 'for-usuarios'],
    queryFn: async () => { const { data } = await api.get('/roles'); return data.data ?? [] },
  })
  const { data: sucursales = [] } = useQuery<Sucursal[]>({
    queryKey: ['sucursales', 'for-usuarios'],
    queryFn: async () => { const { data } = await api.get('/sucursales'); return data.data ?? [] },
  })
  const { data: vehiculos = [] } = useQuery<Vehiculo[]>({
    queryKey: ['vehiculos', 'for-usuarios'],
    queryFn: async () => { const { data } = await api.get('/vehiculos'); return data.data ?? [] },
  })

  const save = useMutation({
    mutationFn: (f: UserForm) => {
      const payload = {
        nombre: f.nombre,
        apellido: f.apellido || null,
        email: f.email,
        ...(modal.editing ? {} : { password: f.password }),
        id_rol: Number(f.id_rol),
        id_sucursal: f.id_sucursal ? Number(f.id_sucursal) : null,
        id_vehiculo: f.id_vehiculo ? Number(f.id_vehiculo) : null,
      }
      return modal.editing
        ? api.put(`/usuarios/${modal.editing.id_usuario}`, payload)
        : api.post('/usuarios', payload)
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['usuarios'] }); closeModal() },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al guardar usuario'),
  })

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/usuarios/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['usuarios'] }); setConfirm({ open: false, item: null }) },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al desactivar usuario'),
  })

  const changePassword = useMutation({
    mutationFn: ({ id, current_password, new_password }: { id: number; current_password: string; new_password: string }) =>
      api.put(`/usuarios/${id}/password`, { current_password, new_password }),
    onSuccess: () => {
      setPassModal({ open: false, item: null })
      setPassForm(EMPTY_PASS)
      setPassError('')
    },
    onError: (e: unknown) => setPassError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al actualizar contraseña'),
  })

  const rolNombre = (id: number) => roles.find((r) => r.id_rol === id)?.nombre ?? `#${id}`
  const sucursalNombre = (id: number | null) => id ? (sucursales.find((s) => s.id_sucursal === id)?.nombre ?? `#${id}`) : '—'

  const openCreate = () => { setForm(EMPTY); setApiError(''); setModal({ open: true, editing: null }) }
  const openEdit = (u: Usuario) => {
    setForm({
      nombre: u.nombre,
      apellido: u.apellido ?? '',
      email: u.email,
      password: '',
      id_rol: String(u.id_rol),
      id_sucursal: u.id_sucursal ? String(u.id_sucursal) : '',
      id_vehiculo: '',
    })
    setApiError('')
    setModal({ open: true, editing: u })
  }
  const closeModal = () => setModal({ open: false, editing: null })
  const set = (k: keyof UserForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))
  const setPass = (k: keyof PasswordForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setPassForm((f) => ({ ...f, [k]: e.target.value }))

  const submitPassword = () => {
    setPassError('')
    if (!passModal.item) return
    if (!passForm.current_password || !passForm.new_password || !passForm.confirm_password) {
      setPassError('Completa todos los campos')
      return
    }
    if (passForm.new_password !== passForm.confirm_password) {
      setPassError('La confirmacion no coincide')
      return
    }
    changePassword.mutate({
      id: passModal.item.id_usuario,
      current_password: passForm.current_password,
      new_password: passForm.new_password,
    })
  }

  const columns: Column<Usuario>[] = [
    { key: 'nombre', label: 'Nombre', render: (r) => (
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#6A11CB]/30 to-[#2575FC]/30 flex items-center justify-center">
          <Users size={13} strokeWidth={1.5} className="text-[#A29BFE]" />
        </div>
        <span className="font-medium text-white">{r.nombre} {r.apellido ?? ''}</span>
      </div>
    )},
    { key: 'email', label: 'Email', render: (r) => <span className="text-white/70">{r.email}</span> },
    { key: 'id_rol', label: 'Rol', render: (r) => <span className="text-white/70">{rolNombre(r.id_rol)}</span> },
    { key: 'id_sucursal', label: 'Sucursal', render: (r) => <span className="text-white/60">{sucursalNombre(r.id_sucursal)}</span> },
    { key: 'activo', label: 'Estado', render: (r) => (
      <span className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium ${r.activo ? 'bg-green-500/15 text-green-400' : 'bg-red-500/15 text-red-400'}`}>
        {r.activo ? 'Activo' : 'Inactivo'}
      </span>
    )},
  ]

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <PageTitle title="Usuarios" subtitle="Gestion de usuarios del sistema" />
        <GlassButton variant="primary" onClick={openCreate}>
          <Plus size={15} strokeWidth={1.5} /> Nuevo usuario
        </GlassButton>
      </div>

      <DataTable
        columns={columns}
        data={usuarios}
        isLoading={isLoading}
        error={error ? 'Error al cargar usuarios' : null}
        keyExtractor={(r) => r.id_usuario}
        actions={(r) => (
          <div className="flex items-center justify-end gap-2">
            <button onClick={() => openEdit(r)} className="glass-btn p-1.5 text-[#A29BFE]" title="Editar">
              <Pencil size={14} strokeWidth={1.5} />
            </button>
            <button onClick={() => { setPassModal({ open: true, item: r }); setPassForm(EMPTY_PASS); setPassError('') }} className="glass-btn p-1.5 text-blue-300 border-blue-400/20 hover:bg-blue-500/10" title="Cambiar contraseña">
              <KeyRound size={14} strokeWidth={1.5} />
            </button>
            <button onClick={() => setConfirm({ open: true, item: r })} className="glass-btn p-1.5 text-red-400 border-red-500/20 hover:bg-red-500/10" title="Desactivar">
              <Trash2 size={14} strokeWidth={1.5} />
            </button>
          </div>
        )}
      />

      <GlassModal open={modal.open} onClose={closeModal} title={modal.editing ? 'Editar usuario' : 'Nuevo usuario'} maxWidth="max-w-2xl">
        <form onSubmit={(e) => { e.preventDefault(); save.mutate(form) }} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Nombre *</label>
              <input value={form.nombre} onChange={set('nombre')} required className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none" />
            </div>
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Apellido</label>
              <input value={form.apellido} onChange={set('apellido')} className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Email *</label>
              <input type="email" value={form.email} onChange={set('email')} required className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none" />
            </div>
            {!modal.editing && (
              <div>
                <label className="text-white/70 text-sm font-medium block mb-1.5">Password *</label>
                <input type="password" value={form.password} onChange={set('password')} required className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none" />
              </div>
            )}
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Rol *</label>
              <select value={form.id_rol} onChange={set('id_rol')} required className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
                <option value="">Selecciona rol</option>
                {roles.map((r) => <option key={r.id_rol} value={r.id_rol}>{r.nombre}</option>)}
              </select>
            </div>
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Sucursal</label>
              <select value={form.id_sucursal} onChange={set('id_sucursal')} className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
                <option value="">Sin sucursal</option>
                {sucursales.map((s) => <option key={s.id_sucursal} value={s.id_sucursal}>{s.nombre}</option>)}
              </select>
            </div>
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Vehiculo (opcional)</label>
              <select value={form.id_vehiculo} onChange={set('id_vehiculo')} className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
                <option value="">Sin vehiculo</option>
                {vehiculos.map((v) => <option key={v.id_vehiculo} value={v.id_vehiculo}>{v.placa}</option>)}
              </select>
            </div>
          </div>
          {apiError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{apiError}</p>}
          <div className="flex gap-3">
            <GlassButton type="button" variant="glass" className="flex-1" onClick={closeModal}>Cancelar</GlassButton>
            <GlassButton type="submit" variant="primary" className="flex-1" loading={save.isPending}>{modal.editing ? 'Guardar cambios' : 'Crear usuario'}</GlassButton>
          </div>
        </form>
      </GlassModal>

      <GlassModal open={passModal.open} onClose={() => setPassModal({ open: false, item: null })} title={`Cambiar contraseña #${passModal.item?.id_usuario ?? ''}`}>
        <div className="space-y-4">
          <input type="password" value={passForm.current_password} onChange={setPass('current_password')} placeholder="current_password" className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none placeholder:text-white/30" />
          <input type="password" value={passForm.new_password} onChange={setPass('new_password')} placeholder="new_password" className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none placeholder:text-white/30" />
          <input type="password" value={passForm.confirm_password} onChange={setPass('confirm_password')} placeholder="confirm_password" className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none placeholder:text-white/30" />
          {passError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{passError}</p>}
          <div className="flex gap-3">
            <GlassButton variant="glass" className="flex-1" onClick={() => setPassModal({ open: false, item: null })}>Cancelar</GlassButton>
            <GlassButton variant="primary" className="flex-1" loading={changePassword.isPending} onClick={submitPassword}>Actualizar</GlassButton>
          </div>
        </div>
      </GlassModal>

      <ConfirmModal
        open={confirm.open}
        title="Desactivar usuario"
        message={`¿Desactivar a "${confirm.item?.nombre} ${confirm.item?.apellido ?? ''}"?`}
        confirmLabel="Desactivar"
        loading={remove.isPending}
        onConfirm={() => confirm.item && remove.mutate(confirm.item.id_usuario)}
        onCancel={() => setConfirm({ open: false, item: null })}
      />
    </div>
  )
}
