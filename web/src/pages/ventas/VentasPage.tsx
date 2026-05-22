import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, CheckCircle2, XCircle, Receipt, Trash2 } from 'lucide-react'
import { PageTitle } from '../../components/ui/PageTitle'
import { GlassButton } from '../../components/ui/GlassButton'
import { GlassModal } from '../../components/ui/GlassModal'
import { ConfirmModal } from '../../components/ui/ConfirmModal'
import { DataTable, Column } from '../../components/ui/DataTable'
import api from '../../api/axios'

interface Venta {
  id_venta: number
  id_cliente: number
  fecha: string
  total: number
  estado: 'pendiente' | 'completada' | 'cancelada' | string
  cliente_nombre: string
  cliente_apellido: string
}

interface Cliente { id_cliente: number; nombre: string; apellido: string }
interface Bodega { id_bodega: number; nombre: string }
interface Sucursal { id_sucursal: number; nombre: string }
interface Producto { id_producto: number; nombre: string; precio_venta: number; precio_costo: number }
interface Inventario { id_bodega: number; id_producto: number; cantidad: number; producto_nombre: string; bodega_nombre: string }

interface ItemForm {
  id_producto: string
  cantidad: string
  precio_unitario: string
  costo_unitario: string
}

interface VentaForm {
  id_cliente: string
  id_sucursal: string
  id_bodega: string
  direccion_entrega: string
  detalle: ItemForm[]
}

const LIMIT = 10
const EMPTY_ITEM: ItemForm = { id_producto: '', cantidad: '1', precio_unitario: '0', costo_unitario: '0' }
const EMPTY_FORM: VentaForm = { id_cliente: '', id_sucursal: '', id_bodega: '', direccion_entrega: '', detalle: [{ ...EMPTY_ITEM }] }

export function VentasPage() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [createOpen, setCreateOpen] = useState(false)
  const [completeTarget, setCompleteTarget] = useState<Venta | null>(null)
  const [cancelTarget, setCancelTarget] = useState<Venta | null>(null)
  const [cancelBodegaId, setCancelBodegaId] = useState('')
  const [form, setForm] = useState<VentaForm>(EMPTY_FORM)
  const [apiError, setApiError] = useState('')

  const { data: res, isLoading, error } = useQuery<{ data: Venta[]; total: number }>({
    queryKey: ['ventas', page],
    queryFn: async () => {
      const { data } = await api.get(`/ventas?pagina=${page}&limite=${LIMIT}`)
      return { data: data.data ?? [], total: data.total ?? 0 }
    },
  })

  const { data: clientes = [] } = useQuery<Cliente[]>({
    queryKey: ['clientes', 'for-ventas'],
    queryFn: async () => { const { data } = await api.get('/clientes'); return data.data ?? [] },
  })
  const { data: sucursales = [] } = useQuery<Sucursal[]>({
    queryKey: ['sucursales', 'for-ventas'],
    queryFn: async () => { const { data } = await api.get('/sucursales'); return data.data ?? [] },
  })
  const { data: bodegas = [] } = useQuery<Bodega[]>({
    queryKey: ['bodegas', 'for-ventas'],
    queryFn: async () => { const { data } = await api.get('/bodegas'); return data.data ?? [] },
  })
  const { data: productos = [] } = useQuery<Producto[]>({
    queryKey: ['productos', 'for-ventas'],
    queryFn: async () => { const { data } = await api.get('/productos?pagina=1&limite=500'); return data.data ?? [] },
  })
  const { data: inventario = [] } = useQuery<Inventario[]>({
    queryKey: ['inventario', 'for-ventas'],
    queryFn: async () => { const { data } = await api.get('/inventario'); return data.data ?? [] },
  })

  const data = res?.data ?? []
  const total = res?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / LIMIT))

  const completar = useMutation({
    mutationFn: (id_venta: number) => api.put(`/ventas/${id_venta}/completar`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['ventas'] }); setCompleteTarget(null) },
  })

  const cancelar = useMutation({
    mutationFn: ({ id_venta, id_bodega }: { id_venta: number; id_bodega: number }) => api.put(`/ventas/${id_venta}/cancelar`, { id_bodega }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['ventas'] }); qc.invalidateQueries({ queryKey: ['inventario'] }); setCancelTarget(null); setCancelBodegaId('') },
  })

  const create = useMutation({
    mutationFn: (f: VentaForm) => api.post('/ventas', {
      id_cliente: Number(f.id_cliente),
      id_sucursal: Number(f.id_sucursal),
      id_bodega: Number(f.id_bodega),
      direccion_entrega: f.direccion_entrega,
      detalle: f.detalle.map((d) => ({
        id_producto: Number(d.id_producto),
        cantidad: Number(d.cantidad),
        precio_unitario: Number(d.precio_unitario),
        costo_unitario: Number(d.costo_unitario),
      })),
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ventas'] })
      qc.invalidateQueries({ queryKey: ['inventario'] })
      setCreateOpen(false)
      setForm(EMPTY_FORM)
      setApiError('')
    },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al crear venta'),
  })

  const verifyStock = (f: VentaForm): string | null => {
    const bodegaId = Number(f.id_bodega)
    if (!bodegaId) return 'Selecciona una bodega'
    for (const d of f.detalle) {
      const idProducto = Number(d.id_producto)
      const qty = Number(d.cantidad)
      const inv = inventario.find((i) => i.id_bodega === bodegaId && i.id_producto === idProducto)
      if (!inv) return `No hay inventario para producto #${idProducto} en esa bodega`
      if (inv.cantidad < qty) return `Stock insuficiente para ${inv.producto_nombre} (disp: ${inv.cantidad})`
    }
    return null
  }

  const submitCreate = () => {
    const stockError = verifyStock(form)
    if (stockError) { setApiError(stockError); return }
    create.mutate(form)
  }

  const setMain = (k: keyof Omit<VentaForm, 'detalle'>) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))
  const setItem = (idx: number, key: keyof ItemForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const value = e.target.value
    setForm((f) => ({ ...f, detalle: f.detalle.map((it, i) => i === idx ? { ...it, [key]: value } : it) }))
  }
  const addItem = () => setForm((f) => ({ ...f, detalle: [...f.detalle, { ...EMPTY_ITEM }] }))
  const removeItem = (idx: number) => setForm((f) => ({ ...f, detalle: f.detalle.filter((_, i) => i !== idx) }))
  const onProductoChange = (idx: number, id: string) => {
    const p = productos.find((x) => x.id_producto === Number(id))
    setForm((f) => ({
      ...f,
      detalle: f.detalle.map((it, i) => i === idx ? {
        ...it,
        id_producto: id,
        precio_unitario: p ? String(p.precio_venta) : it.precio_unitario,
        costo_unitario: p ? String(p.precio_costo) : it.costo_unitario,
      } : it),
    }))
  }

  const subtotales = useMemo(() => form.detalle.map((d) => Number(d.cantidad || 0) * Number(d.precio_unitario || 0)), [form.detalle])
  const totalVenta = useMemo(() => subtotales.reduce((a, b) => a + b, 0), [subtotales])

  const estadoBadge = (estado: Venta['estado']) => (
    <span className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium
      ${estado === 'pendiente' ? 'bg-amber-500/15 text-amber-300'
      : estado === 'completada' ? 'bg-green-500/15 text-green-400'
      : 'bg-red-500/15 text-red-400'}`}>
      {estado}
    </span>
  )

  const columns: Column<Venta>[] = [
    { key: 'id_venta', label: 'ID', className: 'w-16 text-white/40' },
    { key: 'cliente_nombre', label: 'Cliente', render: (r) => (
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#6A11CB]/30 to-[#2575FC]/30 flex items-center justify-center">
          <Receipt size={13} strokeWidth={1.5} className="text-[#A29BFE]" />
        </div>
        <span className="font-medium text-white">{r.cliente_nombre} {r.cliente_apellido}</span>
      </div>
    )},
    { key: 'fecha', label: 'Fecha', render: (r) => <span className="text-white/70">{new Date(r.fecha).toLocaleString()}</span> },
    { key: 'total', label: 'Total', render: (r) => <span className="font-medium text-white">${Number(r.total).toFixed(2)}</span> },
    { key: 'estado', label: 'Estado', render: (r) => estadoBadge(r.estado) },
  ]

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <PageTitle title="Ventas" subtitle="Gestion de ventas" />
        <GlassButton variant="primary" onClick={() => { setCreateOpen(true); setApiError('') }}>
          <Plus size={15} strokeWidth={1.5} /> Nueva venta
        </GlassButton>
      </div>

      <DataTable
        columns={columns}
        data={data}
        isLoading={isLoading}
        error={error ? 'Error al cargar ventas' : null}
        keyExtractor={(r) => r.id_venta}
        actions={(r) => (
          <div className="flex items-center justify-end gap-2">
            {r.estado === 'pendiente' && (
              <button onClick={() => setCompleteTarget(r)} className="glass-btn p-1.5 text-green-400 border-green-500/20 hover:bg-green-500/10" title="Completar">
                <CheckCircle2 size={14} strokeWidth={1.5} />
              </button>
            )}
            {r.estado !== 'cancelada' && (
              <button onClick={() => setCancelTarget(r)} className="glass-btn p-1.5 text-red-400 border-red-500/20 hover:bg-red-500/10" title="Cancelar">
                <XCircle size={14} strokeWidth={1.5} />
              </button>
            )}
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

      <GlassModal open={createOpen} onClose={() => setCreateOpen(false)} title="Nueva venta" maxWidth="max-w-4xl">
        <form onSubmit={(e) => { e.preventDefault(); submitCreate() }} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Cliente *</label>
              <select value={form.id_cliente} onChange={setMain('id_cliente')} required className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
                <option value="">Selecciona cliente</option>
                {clientes.map((c) => <option key={c.id_cliente} value={c.id_cliente}>{c.nombre} {c.apellido}</option>)}
              </select>
            </div>
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Sucursal *</label>
              <select value={form.id_sucursal} onChange={setMain('id_sucursal')} required className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
                <option value="">Selecciona sucursal</option>
                {sucursales.map((s) => <option key={s.id_sucursal} value={s.id_sucursal}>{s.nombre}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Bodega *</label>
              <select value={form.id_bodega} onChange={setMain('id_bodega')} required className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
                <option value="">Selecciona bodega</option>
                {bodegas.map((b) => <option key={b.id_bodega} value={b.id_bodega}>{b.nombre}</option>)}
              </select>
            </div>
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Direccion entrega *</label>
              <input value={form.direccion_entrega} onChange={setMain('direccion_entrega')} required className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none" />
            </div>
          </div>

          <div className="glass-card !p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-white font-medium">Detalle de venta</p>
              <GlassButton type="button" variant="glass" size="sm" onClick={addItem}><Plus size={14} strokeWidth={1.5} /> Agregar item</GlassButton>
            </div>
            <div className="space-y-3">
              {form.detalle.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-end">
                  <div className="col-span-4">
                    <label className="text-white/60 text-xs block mb-1">Producto *</label>
                    <select value={item.id_producto} onChange={(e) => onProductoChange(idx, e.target.value)} required className="w-full glass-btn text-white bg-[#0F0C29] px-2 py-2 text-sm outline-none">
                      <option value="">Producto</option>
                      {productos.map((p) => <option key={p.id_producto} value={p.id_producto}>{p.nombre}</option>)}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="text-white/60 text-xs block mb-1">Cantidad *</label>
                    <input type="number" min="1" value={item.cantidad} onChange={setItem(idx, 'cantidad')} required className="w-full glass-btn text-white px-2 py-2 text-sm outline-none" />
                  </div>
                  <div className="col-span-2">
                    <label className="text-white/60 text-xs block mb-1">Precio *</label>
                    <input type="number" min="0" step="0.01" value={item.precio_unitario} onChange={setItem(idx, 'precio_unitario')} required className="w-full glass-btn text-white px-2 py-2 text-sm outline-none" />
                  </div>
                  <div className="col-span-2">
                    <label className="text-white/60 text-xs block mb-1">Costo *</label>
                    <input type="number" min="0" step="0.01" value={item.costo_unitario} onChange={setItem(idx, 'costo_unitario')} required className="w-full glass-btn text-white px-2 py-2 text-sm outline-none" />
                  </div>
                  <div className="col-span-1 text-white/70 text-sm">${(subtotales[idx] ?? 0).toFixed(2)}</div>
                  <div className="col-span-1 flex justify-end">
                    <button type="button" onClick={() => removeItem(idx)} disabled={form.detalle.length === 1} className="glass-btn p-2 text-red-400 disabled:opacity-40">
                      <Trash2 size={13} strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 text-right">
              <p className="text-white/60 text-sm">Total</p>
              <p className="text-white font-semibold text-lg">${totalVenta.toFixed(2)}</p>
            </div>
          </div>

          {apiError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{apiError}</p>}
          <div className="flex gap-3 pt-1">
            <GlassButton type="button" variant="glass" className="flex-1" onClick={() => setCreateOpen(false)}>Cancelar</GlassButton>
            <GlassButton type="submit" variant="primary" className="flex-1" loading={create.isPending}>Crear venta</GlassButton>
          </div>
        </form>
      </GlassModal>

      <ConfirmModal
        open={!!completeTarget}
        title="Completar venta"
        message={`¿Marcar venta #${completeTarget?.id_venta} como completada?`}
        confirmLabel="Completar"
        loading={completar.isPending}
        onConfirm={() => completeTarget && completar.mutate(completeTarget.id_venta)}
        onCancel={() => setCompleteTarget(null)}
      />

      <GlassModal open={!!cancelTarget} onClose={() => setCancelTarget(null)} title={`Cancelar venta #${cancelTarget?.id_venta ?? ''}`}>
        <div className="space-y-4">
          <p className="text-white/70 text-sm">Debes indicar la bodega para restaurar stock.</p>
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Bodega *</label>
            <select value={cancelBodegaId} onChange={(e) => setCancelBodegaId(e.target.value)} className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
              <option value="">Selecciona bodega</option>
              {bodegas.map((b) => <option key={b.id_bodega} value={b.id_bodega}>{b.nombre}</option>)}
            </select>
          </div>
          <div className="flex gap-3">
            <GlassButton variant="glass" className="flex-1" onClick={() => setCancelTarget(null)}>Cerrar</GlassButton>
            <GlassButton
              variant="primary"
              className="flex-1"
              loading={cancelar.isPending}
              onClick={() => {
                if (!cancelTarget || !cancelBodegaId) return
                cancelar.mutate({ id_venta: cancelTarget.id_venta, id_bodega: Number(cancelBodegaId) })
              }}
              disabled={!cancelBodegaId}
            >
              Confirmar cancelacion
            </GlassButton>
          </div>
        </div>
      </GlassModal>
    </div>
  )
}
