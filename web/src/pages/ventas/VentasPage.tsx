import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, CheckCircle2, XCircle, Receipt, Trash2, Eye } from 'lucide-react'
import { PageTitle } from '../../components/ui/PageTitle'
import { GlassButton } from '../../components/ui/GlassButton'
import { GlassModal } from '../../components/ui/GlassModal'
import { AddressAutocomplete } from '../../components/ui/AddressAutocomplete'
import { ConfirmModal } from '../../components/ui/ConfirmModal'
import { DataTable, Column } from '../../components/ui/DataTable'
import type { NominatimResult } from '../../services/nominatim.service'
import api from '../../api/axios'

interface Venta {
  id_venta: number
  id_cliente: number
  id_sucursal: number
  fecha: string
  tipo_documento: 'fcf' | 'ccf' | 'nce'
  subtotal: number
  iva: number
  retencion: number
  total: number
  total_pagar: number
  estado: 'pendiente' | 'completada' | 'cancelada' | string
  codigo_generacion: string | null
  numero_control: string | null
  sello_recepcion: string | null
  documento_origen_id: number | null
  cliente_agente_retencion: boolean
  cliente_nombre: string
  cliente_apellido: string
}

interface Cliente {
  id_cliente: number
  nombre: string
  apellido: string
  agente_retencion: boolean
}

interface Bodega {
  id_bodega: number
  nombre: string
}

interface Sucursal {
  id_sucursal: number
  nombre: string
}

interface Producto {
  id_producto: number
  nombre: string
  precio_venta: number
  precio_costo: number
}

interface Inventario {
  id_bodega: number
  id_producto: number
  cantidad: number
  producto_nombre: string
  bodega_nombre: string
}

interface VentaOrigen {
  id_venta: number
  id_cliente: number
  id_sucursal: number
  tipo_documento: Venta['tipo_documento']
  fecha: string
  numero_control: string | null
  codigo_generacion: string | null
  cliente_nombre: string
  cliente_apellido: string
  estado: string
}

interface VentaDetalle extends Venta {
  detalle: Array<{
    id_detalle: number
    id_venta: number
    id_producto: number
    cantidad: number
    precio_unitario: number
    costo_unitario: number
    subtotal: number
    producto_nombre: string
  }>
}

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
  tipo_documento: Venta['tipo_documento']
  documento_origen_id: string
  direccion_entrega: string
  latitud: number | null
  longitud: number | null
  lugar_legible: string | null
  detalle: ItemForm[]
}

const LIMIT = 10
const EMPTY_ITEM: ItemForm = { id_producto: '', cantidad: '1', precio_unitario: '0', costo_unitario: '0' }
const EMPTY_FORM: VentaForm = {
  id_cliente: '',
  id_sucursal: '',
  id_bodega: '',
  tipo_documento: 'fcf',
  documento_origen_id: '',
  direccion_entrega: '',
  latitud: null,
  longitud: null,
  lugar_legible: null,
  detalle: [{ ...EMPTY_ITEM }],
}

const roundMoney = (value: number): number => Number(value.toFixed(2))

const formatearFechaVenta = (value: string) => {
  const fecha = new Date(value)

  if (Number.isNaN(fecha.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat('es-SV', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(fecha)
}

const numeroDocumentoVentaVisible = (venta: Pick<Venta, 'id_venta' | 'numero_control' | 'codigo_generacion'>) => {
  const numeroControl = venta.numero_control?.trim()
  if (numeroControl) {
    return numeroControl
  }

  const codigoGeneracion = venta.codigo_generacion?.trim()
  if (codigoGeneracion) {
    return codigoGeneracion
  }

  return `VENTA-${String(venta.id_venta).padStart(6, '0')}`
}

const tipoDocumentoLabel = (tipo: Venta['tipo_documento']) => {
  switch (tipo) {
    case 'ccf':
      return 'Comprobante de Credito Fiscal'
    case 'nce':
      return 'Nota de Credito Electronica'
    case 'fcf':
    default:
      return 'Factura de Consumidor Final'
  }
}

const formatearImporte = (value: number) => `$${Number(value).toFixed(2)}`

export function VentasPage() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [createOpen, setCreateOpen] = useState(false)
  const [completeTarget, setCompleteTarget] = useState<Venta | null>(null)
  const [cancelTarget, setCancelTarget] = useState<Venta | null>(null)
  const [detailId, setDetailId] = useState<number | null>(null)
  const [form, setForm] = useState<VentaForm>(EMPTY_FORM)
  const [apiError, setApiError] = useState('')

  const { data: res, isLoading, error } = useQuery<{ data: Venta[]; total: number }>({
    queryKey: ['ventas', page],
    queryFn: async () => {
      const { data } = await api.get(`/ventas?pagina=${page}&limite=${LIMIT}`)
      return { data: data.data ?? [], total: data.total ?? 0 }
    },
  })

  const { data: ventaDetalle, isLoading: loadingDetalle } = useQuery<VentaDetalle | null>({
    queryKey: ['venta-detalle', detailId],
    enabled: detailId !== null,
    queryFn: async () => {
      if (!detailId) return null
      const { data } = await api.get(`/ventas/${detailId}`)
      return data.data ?? null
    },
  })

  const { data: clientes = [] } = useQuery<Cliente[]>({
    queryKey: ['clientes', 'for-ventas'],
    queryFn: async () => {
      const { data } = await api.get('/clientes')
      return data.data ?? []
    },
  })
  const { data: ventasOrigen = [] } = useQuery<VentaOrigen[]>({
    queryKey: ['ventas', 'origenes-venta'],
    queryFn: async () => {
      const { data } = await api.get('/ventas?pagina=1&limite=500')
      return (data.data ?? []).filter((venta: Venta) => venta.tipo_documento !== 'nce' && venta.estado === 'completada')
    },
  })
  const { data: sucursales = [] } = useQuery<Sucursal[]>({
    queryKey: ['sucursales', 'for-ventas'],
    queryFn: async () => {
      const { data } = await api.get('/sucursales')
      return data.data ?? []
    },
  })
  const { data: bodegas = [] } = useQuery<Bodega[]>({
    queryKey: ['bodegas', 'for-ventas'],
    queryFn: async () => {
      const { data } = await api.get('/bodegas')
      return data.data ?? []
    },
  })
  const { data: productos = [] } = useQuery<Producto[]>({
    queryKey: ['productos', 'for-ventas'],
    queryFn: async () => {
      const { data } = await api.get('/productos?pagina=1&limite=500')
      return data.data ?? []
    },
  })
  const { data: inventario = [] } = useQuery<Inventario[]>({
    queryKey: ['inventario', 'for-ventas'],
    queryFn: async () => {
      const { data } = await api.get('/inventario')
      return data.data ?? []
    },
  })

  const data = res?.data ?? []
  const total = res?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / LIMIT))
  const clienteSeleccionado = useMemo(
    () => clientes.find((c) => c.id_cliente === Number(form.id_cliente)) ?? null,
    [clientes, form.id_cliente]
  )
  const ventaOrigenSeleccionada = useMemo(
    () => ventasOrigen.find((v) => v.id_venta === Number(form.documento_origen_id)) ?? null,
    [ventasOrigen, form.documento_origen_id]
  )
  const documentoOrigenVisible = useMemo(() => {
    if (!ventaDetalle?.documento_origen_id) {
      return null
    }

    const origen = ventasOrigen.find((venta) => venta.id_venta === ventaDetalle.documento_origen_id)
    return numeroDocumentoVentaVisible(
      origen ?? {
        id_venta: ventaDetalle.documento_origen_id,
        numero_control: null,
        codigo_generacion: null,
      }
    )
  }, [ventaDetalle?.documento_origen_id, ventasOrigen])
  const puedeAnular = (venta: Venta) => {
    if (venta.estado !== 'completada') {
      return false
    }
    if (venta.tipo_documento === 'nce') {
      return false
    }

    const horasTranscurridas = (Date.now() - new Date(venta.fecha).getTime()) / (1000 * 60 * 60)
    return horasTranscurridas <= 24
  }

  const completar = useMutation({
    mutationFn: (id_venta: number) => api.put(`/ventas/${id_venta}/completar`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ventas'] })
      setCompleteTarget(null)
    },
  })

  const cancelar = useMutation({
    mutationFn: (id_venta: number) => api.put(`/ventas/${id_venta}/cancelar`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ventas'] })
      qc.invalidateQueries({ queryKey: ['inventario'] })
      setCancelTarget(null)
    },
  })

  const create = useMutation({
    mutationFn: (f: VentaForm) => api.post('/ventas', {
      id_cliente: Number(f.id_cliente),
      id_sucursal: Number(f.id_sucursal),
      id_bodega: Number(f.id_bodega),
      tipo_documento: f.tipo_documento,
      documento_origen_id: f.tipo_documento === 'nce' && f.documento_origen_id ? Number(f.documento_origen_id) : null,
      direccion_entrega: f.direccion_entrega,
      latitud: f.latitud,
      longitud: f.longitud,
      lugar_legible: f.lugar_legible,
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
    if (f.tipo_documento === 'nce') {
      return null
    }

    const bodegaId = Number(f.id_bodega)
    if (!bodegaId) return 'Selecciona una bodega'

    for (const d of f.detalle) {
      const idProducto = Number(d.id_producto)
      const qty = Number(d.cantidad)
      const producto = productos.find((p) => p.id_producto === idProducto)
      const inv = inventario.find((i) => i.id_bodega === bodegaId && i.id_producto === idProducto)
      if (!inv) return `No hay inventario para ${producto?.nombre ?? 'ese producto'} en esa bodega`
      if (inv.cantidad < qty) return `Stock insuficiente para ${inv.producto_nombre} (disp: ${inv.cantidad})`
    }

    return null
  }

  const submitCreate = () => {
    if (form.tipo_documento === 'nce' && !form.documento_origen_id) {
      setApiError('Selecciona el documento de origen')
      return
    }

    const stockError = verifyStock(form)
    if (stockError) {
      setApiError(stockError)
      return
    }

    create.mutate(form)
  }

  const setMain = (k: 'id_cliente' | 'id_sucursal' | 'id_bodega' | 'direccion_entrega') =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }))

  const setTipoDocumento = (e: React.ChangeEvent<HTMLSelectElement>) =>
    setForm((f) => ({
      ...f,
      tipo_documento: e.target.value as VentaForm['tipo_documento'],
      documento_origen_id: e.target.value === 'nce' ? f.documento_origen_id : '',
    }))

  const setDocumentoOrigen = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const documentoOrigenId = e.target.value
    const ventaOrigen = ventasOrigen.find((v) => String(v.id_venta) === documentoOrigenId) ?? null

    setForm((f) => ({
      ...f,
      documento_origen_id: documentoOrigenId,
      id_cliente: ventaOrigen ? String(ventaOrigen.id_cliente) : f.id_cliente,
      id_sucursal: ventaOrigen ? String(ventaOrigen.id_sucursal) : f.id_sucursal,
    }))
  }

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

  const baseDocumento = useMemo(
    () => roundMoney(form.detalle.reduce((acc, d) => acc + Number(d.cantidad || 0) * Number(d.precio_unitario || 0), 0)),
    [form.detalle]
  )
  const subtotales = useMemo(
    () => form.detalle.map((d) => roundMoney(Number(d.cantidad || 0) * Number(d.precio_unitario || 0))),
    [form.detalle]
  )
  const importesVista = useMemo(() => {
    if (baseDocumento <= 0) {
      return null
    }

    if (form.tipo_documento === 'nce') {
      if (!ventaOrigenSeleccionada) {
        return null
      }

      const esCCF = ventaOrigenSeleccionada.tipo_documento === 'ccf'
      const subtotalBase = esCCF ? roundMoney(baseDocumento) : roundMoney(baseDocumento / 1.13)
      const ivaBase = roundMoney(subtotalBase * 0.13)
      const retencionBase = esCCF && subtotalBase >= 100 && clienteSeleccionado?.agente_retencion ? roundMoney(subtotalBase * 0.01) : 0

      return {
        subtotal: roundMoney(-subtotalBase),
        iva: roundMoney(-ivaBase),
        retencion: roundMoney(-retencionBase),
        totalPagar: roundMoney(-(subtotalBase + ivaBase - retencionBase)),
      }
    }

    if (form.tipo_documento === 'ccf') {
      const subtotal = roundMoney(baseDocumento)
      const iva = roundMoney(subtotal * 0.13)
      const retencion = subtotal >= 100 && clienteSeleccionado?.agente_retencion ? roundMoney(subtotal * 0.01) : 0
      return { subtotal, iva, retencion, totalPagar: roundMoney(subtotal + iva - retencion) }
    }

    const subtotal = roundMoney(baseDocumento / 1.13)
    const iva = roundMoney(subtotal * 0.13)
    return { subtotal, iva, retencion: 0, totalPagar: roundMoney(baseDocumento) }
  }, [baseDocumento, clienteSeleccionado?.agente_retencion, form.tipo_documento, ventaOrigenSeleccionada])

  const estadoBadge = (estado: Venta['estado']) => (
    <span className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium
      ${estado === 'pendiente' ? 'bg-amber-500/15 text-amber-300'
      : estado === 'completada' ? 'bg-green-500/15 text-green-400'
      : 'bg-red-500/15 text-red-400'}`}>
      {estado}
    </span>
  )

  const tipoBadge = (tipo: Venta['tipo_documento']) => (
    <span
      className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium
      ${tipo === 'fcf' ? 'bg-[#12C2E9]/15 text-[#12C2E9]'
      : tipo === 'ccf' ? 'bg-[#A29BFE]/15 text-[#A29BFE]'
      : 'bg-rose-500/15 text-rose-300'}`}
    >
      {tipoDocumentoLabel(tipo)}
    </span>
  )

  const columns: Column<Venta>[] = [
    { key: 'fecha', label: 'Fecha', render: (r) => <span className="text-white/70">{formatearFechaVenta(r.fecha)}</span> },
    { key: 'numero_control', label: 'Numero de documento', render: (r) => <span className="font-mono text-[#A29BFE]">{numeroDocumentoVentaVisible(r)}</span> },
    { key: 'tipo_documento', label: 'Tipo', render: (r) => tipoBadge(r.tipo_documento) },
    {
      key: 'cliente_nombre',
      label: 'Cliente',
      render: (r) => (
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#6A11CB]/30 to-[#2575FC]/30 flex items-center justify-center">
            <Receipt size={13} strokeWidth={1.5} className="text-[#A29BFE]" />
          </div>
          <span className="font-medium text-white">{r.cliente_nombre} {r.cliente_apellido}</span>
        </div>
      ),
    },
    { key: 'subtotal', label: 'Subtotal', render: (r) => <span className="font-medium text-white">{formatearImporte(r.subtotal)}</span> },
    { key: 'iva', label: 'IVA', render: (r) => <span className="font-medium text-white">{formatearImporte(r.iva)}</span> },
    { key: 'total_pagar', label: 'Total', render: (r) => <span className="font-medium text-white">{formatearImporte(r.total_pagar ?? r.total)}</span> },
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
            <button onClick={() => setDetailId(r.id_venta)} className="glass-btn p-1.5 text-[#A29BFE]" title="Ver detalle">
              <Eye size={14} strokeWidth={1.5} />
            </button>
            {r.estado === 'pendiente' && (
              <button onClick={() => setCompleteTarget(r)} className="glass-btn p-1.5 text-green-400 border-green-500/20 hover:bg-green-500/10" title="Completar">
                <CheckCircle2 size={14} strokeWidth={1.5} />
              </button>
            )}
            {puedeAnular(r) && (
              <button onClick={() => setCancelTarget(r)} className="glass-btn p-1.5 text-amber-400 border-amber-500/20 hover:bg-amber-500/10" title="Anular">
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

      <GlassModal open={detailId !== null} onClose={() => setDetailId(null)} title="Detalle de venta" maxWidth="max-w-3xl">
        {loadingDetalle || !ventaDetalle ? (
          <p className="text-white/60 text-sm">Cargando detalle...</p>
        ) : (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <p className="text-white/70">Cliente: <span className="text-white">{ventaDetalle.cliente_nombre} {ventaDetalle.cliente_apellido}</span></p>
              <p className="text-white/70">Estado: <span className="text-white">{ventaDetalle.estado}</span></p>
              <p className="text-white/70">Fecha: <span className="text-white">{formatearFechaVenta(ventaDetalle.fecha)}</span></p>
              <p className="text-white/70">Tipo: <span className="text-white">{tipoDocumentoLabel(ventaDetalle.tipo_documento)}</span></p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="glass-card !p-3">
                <p className="text-white/50 text-xs uppercase">Subtotal</p>
                <p className="text-white font-semibold mt-1">{formatearImporte(ventaDetalle.subtotal)}</p>
              </div>
              <div className="glass-card !p-3">
                <p className="text-white/50 text-xs uppercase">IVA</p>
                <p className="text-white font-semibold mt-1">{formatearImporte(ventaDetalle.iva)}</p>
              </div>
              <div className="glass-card !p-3">
                <p className="text-white/50 text-xs uppercase">Retencion</p>
                <p className="text-white font-semibold mt-1">{formatearImporte(ventaDetalle.retencion)}</p>
              </div>
              <div className="glass-card !p-3">
                <p className="text-white/50 text-xs uppercase">Total a pagar</p>
                <p className="text-white font-semibold mt-1">{formatearImporte(ventaDetalle.total_pagar ?? ventaDetalle.total)}</p>
              </div>
            </div>

            {(ventaDetalle.codigo_generacion || ventaDetalle.numero_control || ventaDetalle.sello_recepcion || ventaDetalle.documento_origen_id) && (
              <div className="glass-card !p-4">
                <p className="mb-3 text-white font-medium">DTE</p>
                <div className="space-y-2">
                  <p className="text-white/70">Codigo de generacion: <span className="text-white">{ventaDetalle.codigo_generacion ?? '—'}</span></p>
                  <p className="text-white/70">Numero de control: <span className="text-white">{ventaDetalle.numero_control ?? '—'}</span></p>
                  <p className="text-white/70">Sello de recepcion: <span className="text-white break-all">{ventaDetalle.sello_recepcion ?? '—'}</span></p>
                  {documentoOrigenVisible ? (
                    <p className="text-white/70">Documento de origen: <span className="text-white">{documentoOrigenVisible}</span></p>
                  ) : null}
                </div>
              </div>
            )}

            <div className="glass-card !p-0 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-white/60">
                    <th className="text-left px-3 py-2">Producto</th>
                    <th className="text-left px-3 py-2">Cantidad</th>
                    <th className="text-left px-3 py-2">P. Unitario</th>
                    <th className="text-left px-3 py-2">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {ventaDetalle.detalle.map((d) => (
                    <tr key={d.id_detalle} className="border-b border-white/5 text-white/80">
                      <td className="px-3 py-2">{d.producto_nombre}</td>
                      <td className="px-3 py-2">{d.cantidad}</td>
                      <td className="px-3 py-2">{formatearImporte(d.precio_unitario)}</td>
                      <td className="px-3 py-2">{formatearImporte(d.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </GlassModal>

      <GlassModal open={createOpen} onClose={() => setCreateOpen(false)} title={form.tipo_documento === 'nce' ? 'Nueva nota de credito' : 'Nueva venta'} maxWidth="max-w-4xl">
        <form onSubmit={(e) => { e.preventDefault(); submitCreate() }} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Cliente *</label>
              <select
                value={form.id_cliente}
                onChange={setMain('id_cliente')}
                required
                disabled={form.tipo_documento === 'nce'}
                className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none disabled:opacity-60"
              >
                <option value="">{form.tipo_documento === 'nce' ? 'Se toma del documento de origen' : 'Selecciona cliente'}</option>
                {clientes.map((c) => <option key={c.id_cliente} value={c.id_cliente}>{c.nombre} {c.apellido}</option>)}
              </select>
              {form.tipo_documento === 'ccf' && clienteSeleccionado?.agente_retencion ? (
                <p className="text-xs text-[#A29BFE] mt-1">Cliente agente de retencion</p>
              ) : null}
            </div>
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Tipo de documento *</label>
              <select value={form.tipo_documento} onChange={setTipoDocumento} className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
                <option value="fcf">Factura de Consumidor Final</option>
                <option value="ccf">Comprobante de Credito Fiscal</option>
                <option value="nce">Nota de Credito Electronica</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Sucursal *</label>
              <select value={form.id_sucursal} onChange={setMain('id_sucursal')} required className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
                <option value="">Selecciona sucursal</option>
                {sucursales.map((s) => <option key={s.id_sucursal} value={s.id_sucursal}>{s.nombre}</option>)}
              </select>
            </div>
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Bodega *</label>
              <select value={form.id_bodega} onChange={setMain('id_bodega')} required className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
                <option value="">Selecciona bodega</option>
                {bodegas.map((b) => <option key={b.id_bodega} value={b.id_bodega}>{b.nombre}</option>)}
              </select>
            </div>
          </div>

          {form.tipo_documento === 'nce' ? (
            <div className="glass-card !p-4">
              <label className="text-white/70 text-sm font-medium block mb-1.5">Documento de origen *</label>
              <select value={form.documento_origen_id} onChange={setDocumentoOrigen} required className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
                <option value="">Selecciona documento de origen</option>
                {ventasOrigen.map((venta) => (
                  <option key={venta.id_venta} value={venta.id_venta}>
                    {numeroDocumentoVentaVisible(venta)} - {venta.cliente_nombre} {venta.cliente_apellido} - {tipoDocumentoLabel(venta.tipo_documento)}
                  </option>
                ))}
              </select>
              <p className="text-xs text-white/50 mt-2">La nota de credito toma el cliente y la sucursal del documento de origen.</p>
            </div>
          ) : (
            <div>
              <AddressAutocomplete
                label="Direccion entrega"
                required
                value={form.direccion_entrega}
                onChange={(value) => setForm((f) => ({
                  ...f,
                  direccion_entrega: value,
                  latitud: null,
                  longitud: null,
                  lugar_legible: null,
                }))}
                placeholder="Buscar direccion..."
                onSelect={(result: NominatimResult) => setForm((f) => ({
                  ...f,
                  direccion_entrega: result.display_name,
                  latitud: Number(result.lat),
                  longitud: Number(result.lon),
                  lugar_legible: result.display_name,
                }))}
              />
            </div>
          )}

          <div className="glass-card !p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-white font-medium">Detalle de documento</p>
              <GlassButton type="button" variant="glass" size="sm" onClick={addItem}>
                <Plus size={14} strokeWidth={1.5} /> Agregar item
              </GlassButton>
            </div>
            <div className="space-y-3">
              {form.detalle.map((item, idx) => (
                <div key={idx} className="grid grid-cols-10 gap-2 items-end">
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
                  <div className="col-span-2 text-white/70 text-sm flex items-center">{formatearImporte(subtotales[idx] ?? 0)}</div>
                  <div className="col-span-2 flex justify-end">
                    <button type="button" onClick={() => removeItem(idx)} disabled={form.detalle.length === 1} className="glass-btn p-2 text-red-400 disabled:opacity-40">
                      <Trash2 size={13} strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="glass-card !p-3">
                <p className="text-white/50 text-xs uppercase">Subtotal</p>
                <p className="text-white font-semibold mt-1">{formatearImporte(importesVista?.subtotal ?? 0)}</p>
              </div>
              <div className="glass-card !p-3">
                <p className="text-white/50 text-xs uppercase">IVA</p>
                <p className="text-white font-semibold mt-1">{formatearImporte(importesVista?.iva ?? 0)}</p>
              </div>
              <div className="glass-card !p-3">
                <p className="text-white/50 text-xs uppercase">Retencion</p>
                <p className="text-white font-semibold mt-1">{formatearImporte(importesVista?.retencion ?? 0)}</p>
              </div>
              <div className="glass-card !p-3">
                <p className="text-white/50 text-xs uppercase">Total a pagar</p>
                <p className="text-white font-semibold mt-1">{formatearImporte(importesVista?.totalPagar ?? 0)}</p>
              </div>
            </div>
          </div>

          {apiError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{apiError}</p>}
          <div className="flex gap-3 pt-1">
            <GlassButton type="button" variant="glass" className="flex-1" onClick={() => setCreateOpen(false)}>Cancelar</GlassButton>
            <GlassButton type="submit" variant="primary" className="flex-1" loading={create.isPending}>
              {form.tipo_documento === 'nce' ? 'Crear nota de credito' : 'Crear venta'}
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      <ConfirmModal
        open={!!completeTarget}
        title="Completar venta"
        message="Marcar esta venta como completada?"
        confirmLabel="Completar"
        loading={completar.isPending}
        onConfirm={() => completeTarget && completar.mutate(completeTarget.id_venta)}
        onCancel={() => setCompleteTarget(null)}
      />

            <GlassModal open={!!cancelTarget} onClose={() => setCancelTarget(null)} title="Anular venta">
        <div className="space-y-4">
          <p className="text-white/70 text-sm">La anulación restaurará el stock en la misma bodega con la que se emitió la venta. Solo aplica para Factura de Consumidor Final y Crédito Fiscal dentro de 24 horas.</p>
          <div className="flex gap-3">
            <GlassButton variant="glass" className="flex-1" onClick={() => setCancelTarget(null)}>Cerrar</GlassButton>
            <GlassButton
              variant="primary"
              className="flex-1"
              loading={cancelar.isPending}
              onClick={() => {
                if (!cancelTarget) return
                cancelar.mutate(cancelTarget.id_venta)
              }}
            >
              Confirmar anulacion
            </GlassButton>
          </div>
        </div>
      </GlassModal>
    </div>
  )
}


