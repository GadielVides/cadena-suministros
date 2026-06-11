import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Eye, CheckCircle2, XCircle, PencilLine, ShoppingCart, Trash2 } from 'lucide-react'
import { PageTitle } from '../../components/ui/PageTitle'
import { GlassButton } from '../../components/ui/GlassButton'
import { GlassModal } from '../../components/ui/GlassModal'
import { ConfirmModal } from '../../components/ui/ConfirmModal'
import { DataTable, Column } from '../../components/ui/DataTable'
import api from '../../api/axios'

interface Compra {
  id_compra: number
  id_proveedor: number
  id_bodega: number | null
  fecha: string | null
  total: number
  estado: 'solicitado' | 'pendiente' | 'en_transito' | 'recibida' | 'anulada' | 'cancelada'
  tipo_compra: 'local' | 'importacion_aerea' | 'importacion_maritima'
  tipo_documento: 'fcf' | 'ccf'
  condicion_pago: 'contado' | 'credito'
  terminos_credito: 'credito_30_dias' | 'credito_60_dias' | 'credito_90_dias' | null
  codigo_generacion: string | null
  numero_control: string | null
  sello_recepcion: string | null
  numero_importacion: string | null
  numero_factura: string | null
  proveedor_nombre: string
}

interface CompraDetalleItem {
  id_detalle: number
  id_producto: number
  cantidad: number
  precio_unitario: number
  subtotal: number
  producto_nombre: string
}

interface CompraDetalle extends Compra {
  detalle: CompraDetalleItem[]
}

interface Proveedor { id_proveedor: number; nombre: string }
interface Bodega { id_bodega: number; nombre: string }
interface Producto { id_producto: number; nombre: string }

interface ItemForm {
  id_producto: string
  cantidad: string
  precio_unitario: string
}

interface CompraForm {
  id_proveedor: string
  id_bodega: string
  fecha: string
  estado: Compra['estado']
  condicion_pago: Compra['condicion_pago']
  terminos_credito: Compra['terminos_credito']
  tipo_compra: 'local' | 'importacion_aerea' | 'importacion_maritima'
  numero_importacion: string
  codigo_generacion: string
  numero_control: string
  sello_recepcion: string
  numero_factura: string
  detalle: ItemForm[]
}

const EMPTY_ITEM: ItemForm = { id_producto: '', cantidad: '1', precio_unitario: '0' }
const EMPTY_FORM: CompraForm = {
  id_proveedor: '',
  id_bodega: '',
  fecha: '',
  estado: 'solicitado',
  condicion_pago: 'contado',
  terminos_credito: null,
  tipo_compra: 'local',
  numero_importacion: '',
  codigo_generacion: '',
  numero_control: '',
  sello_recepcion: '',
  numero_factura: '',
  detalle: [{ ...EMPTY_ITEM }],
}

const inferTipoImportacion = (numeroImportacion: string): Compra['tipo_compra'] | null => {
  const codigo = numeroImportacion.trim().toUpperCase()
  if (codigo.startsWith('RTA')) return 'importacion_aerea'
  if (codigo.startsWith('RET')) return 'importacion_maritima'
  return null
}

const getImportacionPrefijo = (tipo: Exclude<Compra['tipo_compra'], 'local'>) => {
  return tipo === 'importacion_aerea' ? 'RTA' : 'RET'
}

const formatearNumeroImportacion = (
  tipo: Exclude<Compra['tipo_compra'], 'local'>,
  correlativo: number
) => {
  return `${getImportacionPrefijo(tipo)}${String(correlativo).padStart(4, '0')}`
}

const obtenerSiguienteCorrelativoImportacion = (listaCompras: Compra[]) => {
  let maxCorrelativo = 0

  for (const compra of listaCompras) {
    const codigo = compra.numero_importacion?.trim().toUpperCase()
    if (!codigo) continue

    const match = codigo.match(/^(?:RTA|RET)-?(\d+)/)
    if (!match) continue

    const numero = Number.parseInt(match[1], 10)
    if (!Number.isNaN(numero)) {
      maxCorrelativo = Math.max(maxCorrelativo, numero)
    }
  }

  return maxCorrelativo + 1
}

const createEmptyCompraForm = (): CompraForm => ({
  ...EMPTY_FORM,
  fecha: new Date().toISOString().slice(0, 10),
})

export function ComprasPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [purchaseTypeOpen, setPurchaseTypeOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [detailId, setDetailId] = useState<number | null>(null)
  const [receiveTarget, setReceiveTarget] = useState<Compra | null>(null)
  const [receiveBodegaId, setReceiveBodegaId] = useState('')
  const [cancelTarget, setCancelTarget] = useState<Compra | null>(null)
  const [creditTermsOpen, setCreditTermsOpen] = useState(false)
  const [form, setForm] = useState<CompraForm>(createEmptyCompraForm())
  const [apiError, setApiError] = useState('')
  const [ultimoNumeroImportacionAuto, setUltimoNumeroImportacionAuto] = useState('')

  const { data: compras = [], isLoading, error } = useQuery<Compra[]>({
    queryKey: ['compras'],
    queryFn: async () => { const { data } = await api.get('/compras'); return data.data ?? [] },
  })

  const siguienteCorrelativoImportacion = useMemo(
    () => obtenerSiguienteCorrelativoImportacion(compras),
    [compras],
  )

  const { data: proveedores = [] } = useQuery<Proveedor[]>({
    queryKey: ['proveedores', 'for-compras'],
    queryFn: async () => { const { data } = await api.get('/proveedores'); return data.data ?? [] },
  })
  const { data: bodegas = [] } = useQuery<Bodega[]>({
    queryKey: ['bodegas', 'for-compras'],
    queryFn: async () => { const { data } = await api.get('/bodegas'); return data.data ?? [] },
  })
  const { data: productos = [] } = useQuery<Producto[]>({
    queryKey: ['productos', 'for-compras'],
    queryFn: async () => { const { data } = await api.get('/productos?pagina=1&limite=500'); return data.data ?? [] },
  })

  const { data: detalleCompra, isLoading: loadingDetalle } = useQuery<CompraDetalle | null>({
    queryKey: ['compra-detalle', detailId],
    enabled: detailId !== null,
    queryFn: async () => {
      if (!detailId) return null
      const { data } = await api.get(`/compras/${detailId}`)
      return data.data ?? null
    },
  })

  const create = useMutation({
    mutationFn: (f: CompraForm) => api.post('/compras', {
      id_proveedor: Number(f.id_proveedor),
      id_bodega: Number(f.id_bodega),
      fecha: f.fecha,
      estado: f.estado,
      condicion_pago: f.condicion_pago,
      terminos_credito: f.condicion_pago === 'credito' ? f.terminos_credito : null,
      tipo_compra: f.tipo_compra,
      numero_importacion: f.tipo_compra === 'local' ? null : f.numero_importacion || null,
      codigo_generacion: f.codigo_generacion || null,
      numero_control: f.numero_control || null,
      sello_recepcion: f.sello_recepcion || null,
      numero_factura: f.numero_factura || null,
      detalle: f.detalle.map((i) => ({
        id_producto: Number(i.id_producto),
        cantidad: Number(i.cantidad),
        precio_unitario: Number(i.precio_unitario),
      })),
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['compras'] })
      setCreateOpen(false)
      setPurchaseTypeOpen(false)
      setForm(createEmptyCompraForm())
      setApiError('')
      setCreditTermsOpen(false)
    },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al crear compra'),
  })

  const recibir = useMutation({
    mutationFn: ({ id_compra, id_bodega }: { id_compra: number; id_bodega: number }) => api.put(`/compras/${id_compra}/recibir`, { id_bodega }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['compras'] })
      qc.invalidateQueries({ queryKey: ['inventario'] })
      setReceiveTarget(null)
      setReceiveBodegaId('')
    },
  })

  const handleReceive = (compra: Compra) => {
    if (compra.id_bodega) {
      recibir.mutate({ id_compra: compra.id_compra, id_bodega: compra.id_bodega })
      return
    }

    setReceiveTarget(compra)
    setReceiveBodegaId('')
  }

  const cancelar = useMutation({
    mutationFn: (id_compra: number) => api.put(`/compras/${id_compra}/cancelar`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['compras'] }); setCancelTarget(null) },
  })

  const setMain = (k: keyof Omit<CompraForm, 'detalle'>) => (e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const setItem = (idx: number, key: keyof ItemForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const value = e.target.value
    setForm((f) => ({ ...f, detalle: f.detalle.map((it, i) => i === idx ? { ...it, [key]: value } : it) }))
  }

  const addItem = () => setForm((f) => ({ ...f, detalle: [...f.detalle, { ...EMPTY_ITEM }] }))
  const removeItem = (idx: number) => setForm((f) => ({ ...f, detalle: f.detalle.filter((_, i) => i !== idx) }))
  const openCreateForType = (tipo: 'local' | 'importacion') => {
    if (tipo === 'local') {
      setUltimoNumeroImportacionAuto('')
      setForm({
        ...createEmptyCompraForm(),
        tipo_compra: 'local',
        numero_importacion: '',
      })
    } else {
      const tipoImportacionInicial: CompraForm['tipo_compra'] = 'importacion_aerea'
      const numeroAuto = formatearNumeroImportacion(tipoImportacionInicial, siguienteCorrelativoImportacion)
      setUltimoNumeroImportacionAuto(numeroAuto)
      setForm({
        ...createEmptyCompraForm(),
        tipo_compra: tipoImportacionInicial,
        numero_importacion: numeroAuto,
      })
    }
    setApiError('')
    setCreditTermsOpen(false)
    setPurchaseTypeOpen(false)
    setCreateOpen(true)
  }

  const setTipoImportacion = (tipoImportacion: Exclude<Compra['tipo_compra'], 'local'>) => {
    const numeroAuto = formatearNumeroImportacion(tipoImportacion, siguienteCorrelativoImportacion)
    setForm((f) => {
      const debeReemplazar = !f.numero_importacion || f.numero_importacion === ultimoNumeroImportacionAuto

      return {
        ...f,
        tipo_compra: tipoImportacion,
        numero_importacion: debeReemplazar ? numeroAuto : f.numero_importacion,
      }
    })
    setUltimoNumeroImportacionAuto(numeroAuto)
  }

  const handleNumeroImportacionChange = (value: string) => {
    const tipoImportacion = inferTipoImportacion(value)
    setForm((f) => ({
      ...f,
      numero_importacion: value,
      tipo_compra: tipoImportacion ?? f.tipo_compra,
    }))
  }

  const detalleResumen = useMemo(
    () => form.detalle.map((i) => Number(i.cantidad || 0) * Number(i.precio_unitario || 0)),
    [form.detalle],
  )
  const total = useMemo(() => detalleResumen.reduce((a, b) => a + b, 0), [detalleResumen])

  const getEstadoCompraLabel = (estado: Compra['estado']) => {
    switch (estado) {
      case 'solicitado':
        return 'Solicitado'
      case 'pendiente':
        return 'Pendiente'
      case 'en_transito':
        return 'En trÃ¡nsito'
      case 'recibida':
        return 'Recibido'
      case 'anulada':
      case 'cancelada':
        return 'Anulada'
      default:
        return 'Solicitado'
    }
  }

  const getEstadoBadge = (estado: Compra['estado']) => {
    const normalized = estado === 'cancelada' ? 'anulada' : estado
    const classes =
      normalized === 'solicitado'
        ? 'bg-sky-500/15 text-sky-300'
        : normalized === 'pendiente'
          ? 'bg-amber-500/15 text-amber-300'
          : normalized === 'en_transito'
            ? 'bg-[#A29BFE]/15 text-[#A29BFE]'
            : normalized === 'recibida'
              ? 'bg-green-500/15 text-green-400'
              : 'bg-red-500/15 text-red-400'

    return (
      <span className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium ${classes}`}>
        {getEstadoCompraLabel(estado)}
      </span>
    )
  }

  const getTipoCompraLabel = (tipo: Compra['tipo_compra']) => {
    if (tipo === 'local') return 'Local'
    return tipo === 'importacion_aerea' ? 'ImportaciÃ³n aÃ©rea' : 'ImportaciÃ³n marÃ­tima'
  }

  const getTipoDocumentoLabel = (tipo: Compra['tipo_documento']) => {
    return tipo === 'fcf' ? 'Factura Consumidor Final' : 'CrÃ©dito Fiscal'
  }

  const getCondicionPagoLabel = (condicion: Compra['condicion_pago']) => {
    return condicion === 'credito' ? 'CrÃ©dito' : 'Contado'
  }

  const getTerminosCreditoLabel = (terminos: Compra['terminos_credito']) => {
    switch (terminos) {
      case 'credito_30_dias':
        return 'CrÃ©dito 30 dÃ­as'
      case 'credito_60_dias':
        return 'CrÃ©dito 60 dÃ­as'
      case 'credito_90_dias':
        return 'CrÃ©dito 90 dÃ­as'
      default:
        return '—'
    }
  }

  const getNumeroDocumento = (compra: Compra) => {
    if (compra.tipo_compra === 'local') return compra.numero_control ?? compra.codigo_generacion ?? '—'
    return compra.numero_importacion ?? compra.numero_control ?? '—'
  }

  const getFacturaProveedor = (compra: Compra) => {
    if (compra.tipo_compra === 'local') return compra.sello_recepcion ?? '—'
    return compra.numero_factura ?? '—'
  }

  const columns: Column<Compra>[] = [
    { key: 'fecha', label: 'Fecha', render: (r) => <span className="text-white/70">{r.fecha ? new Date(r.fecha).toLocaleDateString() : '—'}</span> },
    { key: 'numero_documento', label: 'Número de documento', render: (r) => (
      <span className="font-mono text-[#A29BFE]">{getNumeroDocumento(r)}</span>
    )},
    { key: 'proveedor_nombre', label: 'Proveedor', render: (r) => (
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#4A00E0]/30 to-[#8E2DE2]/30 flex items-center justify-center">
          <ShoppingCart size={13} strokeWidth={1.5} className="text-[#A29BFE]" />
        </div>
        <span className="font-medium text-white">{r.proveedor_nombre}</span>
      </div>
    )},
    { key: 'numero_factura', label: 'Factura del proveedor', render: (r) => <span className="text-white/70">{getFacturaProveedor(r)}</span> },
    { key: 'tipo_compra', label: 'Tipo de compra', render: (r) => <span className="text-white/70">{getTipoCompraLabel(r.tipo_compra)}</span> },
    { key: 'estado', label: 'Estado', render: (r) => getEstadoBadge(r.estado) },
    { key: 'condicion_pago', label: 'Condición de pago', render: (r) => <span className="text-white/70">{getCondicionPagoLabel(r.condicion_pago)}</span> },
    { key: 'terminos_credito', label: 'Términos del crÃ©dito', render: (r) => <span className="text-white/70">{getTerminosCreditoLabel(r.terminos_credito)}</span> },
  ]

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <PageTitle title="Compras" subtitle="Gestión de órdenes de compra" />
        <GlassButton variant="primary" onClick={() => navigate('/compras/nueva')}>
          <Plus size={15} strokeWidth={1.5} /> Nueva compra
        </GlassButton>
      </div>

      <DataTable
        columns={columns}
        data={compras}
        isLoading={isLoading}
        error={error ? 'Error al cargar compras' : null}
        keyExtractor={(r) => r.id_compra}
        actions={(r) => (
          <div className="flex items-center justify-end gap-2">
            <button onClick={() => setDetailId(r.id_compra)} className="glass-btn p-1.5 text-[#A29BFE]" title="Ver detalle">
              <Eye size={14} strokeWidth={1.5} />
            </button>
            {!['recibida', 'anulada', 'cancelada'].includes(r.estado) && (
              <button
                onClick={() => navigate(`/compras/editar/${r.id_compra}`)}
                className="glass-btn p-1.5 text-sky-300 border-sky-500/20 hover:bg-sky-500/10"
                title="Editar"
              >
                <PencilLine size={14} strokeWidth={1.5} />
              </button>
            )}
            {!['recibida', 'anulada', 'cancelada'].includes(r.estado) && (
              <>
                <button onClick={() => handleReceive(r)} className="glass-btn p-1.5 text-green-400 border-green-500/20 hover:bg-green-500/10" title="Recibir">
                  <CheckCircle2 size={14} strokeWidth={1.5} />
                </button>
                <button onClick={() => setCancelTarget(r)} className="glass-btn p-1.5 text-red-400 border-red-500/20 hover:bg-red-500/10" title="Cancelar">
                  <XCircle size={14} strokeWidth={1.5} />
                </button>
              </>
            )}
          </div>
        )}
      />

      <GlassModal open={purchaseTypeOpen} onClose={() => setPurchaseTypeOpen(false)} title="Nueva compra" maxWidth="max-w-2xl">
        <div className="space-y-4">
          <p className="text-white/70 text-sm">Selecciona el tipo de compra antes de continuar.</p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => openCreateForType('local')}
              className="glass-card !p-4 text-left hover:ring-1 hover:ring-[#A29BFE] transition"
            >
              <p className="text-white font-medium">Compra Local</p>
              <p className="text-white/60 text-sm mt-1">Aplica para facturaciÃ³n local con DTE.</p>
            </button>
            <button
              type="button"
              onClick={() => openCreateForType('importacion')}
              className="glass-card !p-4 text-left hover:ring-1 hover:ring-[#A29BFE] transition"
            >
              <p className="text-white font-medium">Compra de ImportaciÃ³n</p>
              <p className="text-white/60 text-sm mt-1">Elige aÃ©rea o marÃ­tima dentro de la compra y el correlativo se comparte.</p>
            </button>
          </div>
          <div className="flex justify-end">
            <GlassButton variant="glass" onClick={() => setPurchaseTypeOpen(false)}>Cancelar</GlassButton>
          </div>
        </div>
      </GlassModal>

      <GlassModal open={createOpen} onClose={() => { setCreateOpen(false); setCreditTermsOpen(false) }} title="Nueva compra" maxWidth="max-w-4xl">
        <form onSubmit={(e) => {
          e.preventDefault()
          if (form.condicion_pago === 'credito' && !form.terminos_credito) {
            setApiError('Selecciona los tÃ©rminos del crÃ©dito')
            setCreditTermsOpen(true)
            return
          }
          if (form.tipo_compra !== 'local') {
            const tipoDesdeNumero = inferTipoImportacion(form.numero_importacion)
            if (!tipoDesdeNumero) {
              setApiError('Ingresa el nÃºmero de compra con prefijo RET o RTA')
              return
            }

            if (tipoDesdeNumero !== form.tipo_compra) {
              setApiError(
                form.tipo_compra === 'importacion_aerea'
                  ? 'El nÃºmero de compra debe iniciar con RTA'
                  : 'El nÃºmero de compra debe iniciar con RET'
              )
              return
            }
          }
          create.mutate(form)
        }} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Proveedor *</label>
              <select value={form.id_proveedor} onChange={setMain('id_proveedor')} required className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
                <option value="">Selecciona proveedor</option>
                {proveedores.map((p) => <option key={p.id_proveedor} value={p.id_proveedor}>{p.nombre}</option>)}
              </select>
            </div>
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Bodega (para recibir) *</label>
              <select value={form.id_bodega} onChange={setMain('id_bodega')} required className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
                <option value="">Selecciona bodega</option>
                {bodegas.map((b) => <option key={b.id_bodega} value={b.id_bodega}>{b.nombre}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Fecha *</label>
              <input
                type="date"
                value={form.fecha}
                onChange={setMain('fecha')}
                required
                className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none"
              />
            </div>
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Estado de compra *</label>
              <select value={form.estado} onChange={setMain('estado')} className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
                <option value="solicitado">Solicitado</option>
                <option value="pendiente">Pendiente</option>
                <option value="en_transito">En trÃ¡nsito</option>
                <option value="recibida">Recibido</option>
              </select>
            </div>
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Condición de pago *</label>
              <select
                value={form.condicion_pago}
                onChange={(e) => {
                  const value = e.target.value as CompraForm['condicion_pago']
                  if (value === 'credito') {
                    setForm((f) => ({ ...f, condicion_pago: 'credito' }))
                    setCreditTermsOpen(true)
                    return
                  }

                  setForm((f) => ({ ...f, condicion_pago: 'contado', terminos_credito: null }))
                  setCreditTermsOpen(false)
                }}
                className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none"
              >
                <option value="contado">Contado</option>
                <option value="credito">CrÃ©dito</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="glass-card !p-4">
              <p className="text-white/70 text-xs uppercase tracking-[0.2em]">Tipo de compra</p>
              <p className="text-white font-medium mt-1">{getTipoCompraLabel(form.tipo_compra)}</p>
              <button
                type="button"
                className="mt-3 text-[#A29BFE] text-sm font-medium"
                onClick={() => {
                  setCreateOpen(false)
                  setPurchaseTypeOpen(true)
                }}
              >
                Cambiar tipo
              </button>
            </div>
            <div>
              {form.tipo_compra !== 'local' && (
                <div className="mb-4">
                  <label className="text-white/70 text-sm font-medium block mb-1.5">Tipo de importaciÃ³n *</label>
                  <select
                    value={form.tipo_compra}
                    onChange={(e) => setTipoImportacion(e.target.value as Exclude<Compra['tipo_compra'], 'local'>)}
                    className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none"
                  >
                    <option value="importacion_aerea">AÃ©rea</option>
                    <option value="importacion_maritima">MarÃ­tima</option>
                  </select>
                </div>
              )}
              <label className="text-white/70 text-sm font-medium block mb-1.5">
                {form.tipo_compra === 'local' ? 'Número de factura' : 'Número de compra *'}
              </label>
              {form.tipo_compra === 'local' ? (
                <input
                  value={form.numero_factura}
                  onChange={setMain('numero_factura')}
                  className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none"
                  placeholder="Opcional"
                />
              ) : (
                <input
                  value={form.numero_importacion}
                  onChange={(e) => handleNumeroImportacionChange(e.target.value)}
                  required
                  className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none"
                  placeholder="RET0001 o RTA0001"
                />
              )}
            </div>
          </div>

          {form.tipo_compra === 'local' ? (
            <div className="glass-card !p-4 space-y-4">
              <p className="text-white font-medium">Datos DTE del proveedor</p>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-white/70 text-sm font-medium block mb-1.5">CÃ³digo de generaciÃ³n</label>
                  <input value={form.codigo_generacion} onChange={setMain('codigo_generacion')} className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none" placeholder="Opcional" />
                </div>
                <div>
                  <label className="text-white/70 text-sm font-medium block mb-1.5">Número de control</label>
                  <input value={form.numero_control} onChange={setMain('numero_control')} className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none" placeholder="Opcional" />
                </div>
              </div>
              <div>
                <label className="text-white/70 text-sm font-medium block mb-1.5">Sello de recepciÃ³n</label>
                <input value={form.sello_recepcion} onChange={setMain('sello_recepcion')} className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none" placeholder="Opcional" />
              </div>
            </div>
          ) : (
            <div className="glass-card !p-4">
              <p className="text-white/70 text-sm">
                El nÃºmero de importaciÃ³n usa un correlativo compartido entre aÃ©rea y marÃ­tima.
              </p>
            </div>
          )}

          <div className="glass-card !p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-white font-medium">Detalle de compra</p>
              <GlassButton type="button" variant="glass" size="sm" onClick={addItem}><Plus size={14} strokeWidth={1.5} /> Agregar item</GlassButton>
            </div>
            <div className="space-y-3">
              {form.detalle.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-end">
                  <div className="col-span-5">
                    <label className="text-white/60 text-xs block mb-1">Producto *</label>
                    <select value={item.id_producto} onChange={setItem(idx, 'id_producto')} required className="w-full glass-btn text-white bg-[#0F0C29] px-2 py-2 text-sm outline-none">
                      <option value="">Producto</option>
                      {productos.map((p) => <option key={p.id_producto} value={p.id_producto}>{p.nombre}</option>)}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="text-white/60 text-xs block mb-1">Cantidad *</label>
                    <input type="number" min="1" value={item.cantidad} onChange={setItem(idx, 'cantidad')} required className="w-full glass-btn text-white px-2 py-2 text-sm outline-none" />
                  </div>
                  <div className="col-span-3">
                    <label className="text-white/60 text-xs block mb-1">Precio unitario *</label>
                    <input type="number" min="0" step="0.01" value={item.precio_unitario} onChange={setItem(idx, 'precio_unitario')} required className="w-full glass-btn text-white px-2 py-2 text-sm outline-none" />
                  </div>
                  <div className="col-span-1 text-white/70 text-sm">${(detalleResumen[idx] ?? 0).toFixed(2)}</div>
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
              <p className="text-white font-semibold text-lg">${total.toFixed(2)}</p>
            </div>
          </div>

          {apiError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{apiError}</p>}
          <div className="flex gap-3 pt-1">
            <GlassButton type="button" variant="glass" className="flex-1" onClick={() => setCreateOpen(false)}>Cancelar</GlassButton>
            <GlassButton type="submit" variant="primary" className="flex-1" loading={create.isPending}>Crear compra</GlassButton>
          </div>
        </form>
      </GlassModal>

      <GlassModal
        open={creditTermsOpen}
        onClose={() => {
          setCreditTermsOpen(false)
          setForm((f) => ({ ...f, condicion_pago: 'contado', terminos_credito: null }))
        }}
        title="Términos del CrÃ©dito"
      >
        <div className="space-y-3">
          <p className="text-white/70 text-sm">Selecciona el plazo de crÃ©dito para esta compra.</p>
          <div className="grid grid-cols-3 gap-3">
            {[
              ['credito_30_dias', 'CrÃ©dito 30 dÃ­as'],
              ['credito_60_dias', 'CrÃ©dito 60 dÃ­as'],
              ['credito_90_dias', 'CrÃ©dito 90 dÃ­as'],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setForm((f) => ({ ...f, condicion_pago: 'credito', terminos_credito: value as Compra['terminos_credito'] }))
                  setCreditTermsOpen(false)
                }}
                className={`glass-card !p-4 text-left transition ${form.terminos_credito === value ? 'ring-1 ring-[#A29BFE]' : ''}`}
              >
                <p className="text-white font-medium">{label}</p>
              </button>
            ))}
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <GlassButton
              variant="glass"
              onClick={() => {
                setCreditTermsOpen(false)
                setForm((f) => ({ ...f, condicion_pago: 'contado', terminos_credito: null }))
              }}
            >
              Cancelar
            </GlassButton>
          </div>
        </div>
      </GlassModal>

      <GlassModal open={detailId !== null} onClose={() => setDetailId(null)} title="Detalle de compra" maxWidth="max-w-3xl">
        {loadingDetalle || !detalleCompra ? (
          <p className="text-white/60 text-sm">Cargando detalle...</p>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <p className="text-white/70">Proveedor: <span className="text-white">{detalleCompra.proveedor_nombre}</span></p>
              <p className="text-white/70">Estado: {getEstadoBadge(detalleCompra.estado)}</p>
              <p className="text-white/70">Tipo: <span className="text-white">{getTipoCompraLabel(detalleCompra.tipo_compra)}</span></p>
              <p className="text-white/70">Tipo de documento: <span className="text-white">{getTipoDocumentoLabel(detalleCompra.tipo_documento)}</span></p>
              <p className="text-white/70">Condición de pago: <span className="text-white">{getCondicionPagoLabel(detalleCompra.condicion_pago)}</span></p>
              <p className="text-white/70">Términos del crÃ©dito: <span className="text-white">{getTerminosCreditoLabel(detalleCompra.terminos_credito)}</span></p>
              <p className="text-white/70">Número de documento: <span className="text-white font-mono">{getNumeroDocumento(detalleCompra)}</span></p>
              <p className="text-white/70">Fecha: <span className="text-white">{detalleCompra.fecha ? new Date(detalleCompra.fecha).toLocaleDateString() : '—'}</span></p>
              <p className="text-white/70">Total: <span className="text-white font-semibold">${Number(detalleCompra.total).toFixed(2)}</span></p>
              <p className="text-white/70">Factura del proveedor: <span className="text-white">{getFacturaProveedor(detalleCompra)}</span></p>
            </div>
            {(detalleCompra.codigo_generacion || detalleCompra.numero_control || detalleCompra.sello_recepcion) && (
              <div className="glass-card !p-4">
                <p className="mb-3 text-white font-medium">DTE</p>
                <div className="space-y-2">
                  <p className="text-white/70">CÃ³digo de generaciÃ³n: <span className="text-white">{detalleCompra.codigo_generacion ?? '—'}</span></p>
                  <p className="text-white/70">Número de control: <span className="text-white">{detalleCompra.numero_control ?? '—'}</span></p>
                  <p className="text-white/70">Sello de recepciÃ³n: <span className="text-white break-all">{detalleCompra.sello_recepcion ?? '—'}</span></p>
                </div>
              </div>
            )}
            <div className="glass-card !p-0 overflow-hidden">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-white/10 text-white/60">
                  <th className="text-left px-3 py-2">Producto</th>
                  <th className="text-left px-3 py-2">Cantidad</th>
                  <th className="text-left px-3 py-2">P. Unitario</th>
                  <th className="text-left px-3 py-2">Subtotal</th>
                </tr></thead>
                <tbody>
                  {detalleCompra.detalle.map((d) => (
                    <tr key={d.id_detalle} className="border-b border-white/5 text-white/80">
                      <td className="px-3 py-2">{d.producto_nombre}</td>
                      <td className="px-3 py-2">{d.cantidad}</td>
                      <td className="px-3 py-2">${Number(d.precio_unitario).toFixed(2)}</td>
                      <td className="px-3 py-2">${Number(d.subtotal).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </GlassModal>

      <GlassModal open={!!receiveTarget} onClose={() => setReceiveTarget(null)} title="Recibir compra">
        <div className="space-y-4">
          <p className="text-white/70 text-sm">Selecciona la bodega donde se ingresara el inventario.</p>
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Bodega *</label>
            <select value={receiveBodegaId} onChange={(e) => setReceiveBodegaId(e.target.value)} className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
              <option value="">Selecciona bodega</option>
              {bodegas.map((b) => <option key={b.id_bodega} value={b.id_bodega}>{b.nombre}</option>)}
            </select>
          </div>
          <div className="flex gap-3">
            <GlassButton variant="glass" className="flex-1" onClick={() => setReceiveTarget(null)}>Cerrar</GlassButton>
            <GlassButton
              variant="primary"
              className="flex-1"
              loading={recibir.isPending}
              disabled={!receiveBodegaId}
              onClick={() => receiveTarget && recibir.mutate({ id_compra: receiveTarget.id_compra, id_bodega: Number(receiveBodegaId) })}
            >
              Confirmar recepcion
            </GlassButton>
          </div>
        </div>
      </GlassModal>

      <ConfirmModal
        open={!!cancelTarget}
        title="Cancelar compra"
        message="Cancelar esta compra?"
        confirmLabel="Cancelar compra"
        loading={cancelar.isPending}
        onConfirm={() => cancelTarget && cancelar.mutate(cancelTarget.id_compra)}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  )
}




