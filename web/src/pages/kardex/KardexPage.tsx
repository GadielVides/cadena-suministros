import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, BookOpen } from 'lucide-react'
import { PageTitle } from '../../components/ui/PageTitle'
import { GlassButton } from '../../components/ui/GlassButton'
import { GlassModal } from '../../components/ui/GlassModal'
import { DataTable, Column } from '../../components/ui/DataTable'
import api from '../../api/axios'

interface Kardex {
  id_kardex: number
  id_inventario: number
  tipo_movimiento: string
  cantidad: number
  saldo_anterior: number
  saldo_actual: number
  motivo: string
  id_usuario: number
  created_at: string
  bodega_nombre: string
  producto_nombre: string
}

interface KardexResponse {
  data: Kardex[]
  total: number
  pagina: number
  limite: number
}

interface InventarioOpt {
  id_inventario: number
  producto_nombre: string
  bodega_nombre: string
}

interface AjusteForm {
  id_inventario: string
  cantidad: string
}

const LIMIT = 15
const EMPTY: AjusteForm = { id_inventario: '', cantidad: '' }

export function KardexPage() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState<AjusteForm>(EMPTY)
  const [apiError, setApiError] = useState('')

  const { data: res, isLoading, error } = useQuery<KardexResponse>({
    queryKey: ['kardex', page],
    queryFn: async () => {
      const { data } = await api.get(`/kardex?pagina=${page}&limite=${LIMIT}`)
      return { data: data.data ?? [], total: data.total ?? 0, pagina: data.pagina ?? page, limite: data.limite ?? LIMIT }
    },
  })

  const { data: inventario = [] } = useQuery<InventarioOpt[]>({
    queryKey: ['inventario', 'for-kardex-ajuste'],
    queryFn: async () => { const { data } = await api.get('/inventario'); return data.data ?? [] },
  })

  const data = res?.data ?? []
  const total = res?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / LIMIT))

  const ajuste = useMutation({
    mutationFn: (f: AjusteForm) => api.post('/kardex/ajuste', { id_inventario: Number(f.id_inventario), cantidad: Number(f.cantidad) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['kardex'] })
      qc.invalidateQueries({ queryKey: ['inventario'] })
      setModalOpen(false)
      setForm(EMPTY)
      setApiError('')
    },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al registrar ajuste'),
  })

  const set = (k: keyof AjusteForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const columns: Column<Kardex>[] = [
    { key: 'id_kardex', label: 'ID', className: 'w-16 text-white/40' },
    { key: 'producto_nombre', label: 'Producto', render: (r) => (
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#4A00E0]/30 to-[#12C2E9]/30 flex items-center justify-center flex-shrink-0">
          <BookOpen size={13} strokeWidth={1.5} className="text-[#A29BFE]" />
        </div>
        <span className="font-medium text-white">{r.producto_nombre}</span>
      </div>
    )},
    { key: 'bodega_nombre', label: 'Bodega', render: (r) => <span className="text-white/70">{r.bodega_nombre}</span> },
    { key: 'tipo_movimiento', label: 'Tipo', render: (r) => (
      <span className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium
        ${r.tipo_movimiento === 'entrada' ? 'bg-green-500/15 text-green-400'
          : r.tipo_movimiento === 'salida' ? 'bg-red-500/15 text-red-400'
          : 'bg-amber-500/15 text-amber-300'}`}>
        {r.tipo_movimiento}
      </span>
    )},
    { key: 'cantidad', label: 'Cantidad', render: (r) => <span className="text-white">{r.cantidad}</span> },
    { key: 'saldo_anterior', label: 'Saldo ant.' },
    { key: 'saldo_actual', label: 'Saldo act.' },
    { key: 'created_at', label: 'Fecha', render: (r) => <span className="text-white/60">{new Date(r.created_at).toLocaleString()}</span> },
  ]

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <PageTitle title="Kardex" subtitle="Historial de movimientos de inventario" />
        <GlassButton variant="primary" onClick={() => { setModalOpen(true); setApiError('') }}>
          <Plus size={15} strokeWidth={1.5} /> Ajuste manual
        </GlassButton>
      </div>

      <DataTable
        columns={columns}
        data={data}
        isLoading={isLoading}
        error={error ? 'Error al cargar kardex' : null}
        keyExtractor={(r) => r.id_kardex}
      />

      <div className="flex items-center justify-between mt-4">
        <p className="text-white/50 text-sm">Pagina {page} de {totalPages} · {total} movimientos</p>
        <div className="flex gap-2">
          <GlassButton variant="glass" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>Anterior</GlassButton>
          <GlassButton variant="glass" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>Siguiente</GlassButton>
        </div>
      </div>

      <GlassModal open={modalOpen} onClose={() => setModalOpen(false)} title="Registrar ajuste manual">
        <form onSubmit={(e) => { e.preventDefault(); ajuste.mutate(form) }} className="space-y-4">
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Inventario *</label>
            <select value={form.id_inventario} onChange={set('id_inventario')} required
              className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none focus:border-[#6A11CB]/60">
              <option value="">Selecciona registro</option>
              {inventario.map((i) => (
                <option key={i.id_inventario} value={i.id_inventario}>
                  #{i.id_inventario} · {i.producto_nombre} / {i.bodega_nombre}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Cantidad ajuste *</label>
            <input type="number" value={form.cantidad} onChange={set('cantidad')} required
              placeholder="Usa negativo para salida, positivo para entrada"
              className="w-full glass-btn text-white placeholder:text-white/30 px-3 py-2.5 text-sm outline-none focus:border-[#6A11CB]/60" />
          </div>
          {apiError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{apiError}</p>}
          <div className="flex gap-3 pt-1">
            <GlassButton type="button" variant="glass" className="flex-1" onClick={() => setModalOpen(false)}>Cancelar</GlassButton>
            <GlassButton type="submit" variant="primary" className="flex-1" loading={ajuste.isPending}>Registrar ajuste</GlassButton>
          </div>
        </form>
      </GlassModal>
    </div>
  )
}
