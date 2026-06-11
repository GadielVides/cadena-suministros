import { useEffect, useMemo, useRef, useState, type CSSProperties, type ChangeEvent, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ChevronLeft, ChevronRight, Search, Trash2 } from 'lucide-react'
import { PageTitle } from '../../components/ui/PageTitle'
import { GlassButton } from '../../components/ui/GlassButton'
import { GlassModal } from '../../components/ui/GlassModal'
import api from '../../api/axios'

type TipoCompra = 'local' | 'importacion_aerea' | 'importacion_maritima'
type TipoDocumentoCompra = 'fcf' | 'ccf'
type EstadoCompra = 'solicitado' | 'pendiente' | 'en_transito' | 'recibida' | 'anulada' | 'cancelada'
type CondicionPago = 'contado' | 'credito'
type TerminoCredito = 'credito_30_dias' | 'credito_60_dias' | 'credito_90_dias' | null

interface Proveedor {
  id_proveedor: number
  nombre: string
}

interface Bodega {
  id_bodega: number
  nombre: string
}

interface Producto {
  id_producto: number
  nombre: string
  codigo?: string | null
}

interface CompraDetalleItem {
  id_detalle: number
  id_producto: number
  cantidad: number
  precio_unitario: number
  subtotal: number
  producto_nombre: string
}

interface CompraDetalle {
  id_compra: number
  id_proveedor: number
  id_bodega: number | null
  fecha: string | null
  total: number
  estado: EstadoCompra
  tipo_compra: TipoCompra
  tipo_documento: TipoDocumentoCompra
  condicion_pago: CondicionPago | null
  terminos_credito: TerminoCredito
  codigo_generacion: string | null
  numero_control: string | null
  sello_recepcion: string | null
  numero_importacion: string | null
  numero_factura: string | null
  proveedor_nombre: string
  detalle: CompraDetalleItem[]
}

interface ItemForm {
  id_producto: string
  cantidad: string
  precio_unitario: string
}

interface CompraForm {
  id_proveedor: string
  id_bodega: string
  fecha: string
  estado: EstadoCompra
  condicion_pago: CondicionPago
  terminos_credito: TerminoCredito
  tipo_compra: TipoCompra
  tipo_documento: TipoDocumentoCompra
  numero_importacion: string
  codigo_generacion: string
  numero_control: string
  sello_recepcion: string
  numero_factura: string
  detalle: ItemForm[]
}

const ITEMS_PER_PAGE = 10

const createEmptyForm = (tipo: TipoCompra = 'local'): CompraForm => ({
  id_proveedor: '',
  id_bodega: '',
  fecha: new Date().toISOString().slice(0, 10),
  estado: 'solicitado',
  condicion_pago: 'contado',
  terminos_credito: null,
  tipo_compra: tipo,
  tipo_documento: 'fcf',
  numero_importacion: '',
  codigo_generacion: '',
  numero_control: '',
  sello_recepcion: '',
  numero_factura: '',
  detalle: [],
})

const toInputDate = (value?: string | null): string => {
  if (!value) return new Date().toISOString().slice(0, 10)
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value.slice(0, 10)
  return date.toISOString().slice(0, 10)
}

const inferTipoImportacion = (numeroImportacion: string): Exclude<TipoCompra, 'local'> | null => {
  const codigo = numeroImportacion.trim().toUpperCase()
  if (codigo.startsWith('RTA')) return 'importacion_aerea'
  if (codigo.startsWith('RET')) return 'importacion_maritima'
  return null
}

const getImportPrefijo = (tipo: Exclude<TipoCompra, 'local'>) => (tipo === 'importacion_aerea' ? 'RTA' : 'RET')

const formatImportNumber = (tipo: Exclude<TipoCompra, 'local'>, correlativo: number) =>
  `${getImportPrefijo(tipo)}${String(correlativo).padStart(4, '0')}`

const extractImportCorrelative = (numeroImportacion: string): number | null => {
  const codigo = numeroImportacion.trim().toUpperCase()
  const match = codigo.match(/^(?:RTA|RET)-?(\d+)/)
  if (!match) return null
  const parsed = Number.parseInt(match[1], 10)
  return Number.isNaN(parsed) ? null : parsed
}

const getNextImportCorrelative = (compras: Array<{ numero_importacion: string | null }>) => {
  let max = 0
  for (const compra of compras) {
    const numero = compra.numero_importacion?.trim().toUpperCase()
    if (!numero) continue
    const parsed = extractImportCorrelative(numero)
    if (parsed && parsed > max) max = parsed
  }
  return max + 1
}

const getTipoCompraLabel = (tipo: TipoCompra) => {
  if (tipo === 'local') return 'Compra local'
  if (tipo === 'importacion_aerea') return 'Importación aérea'
  return 'Importación marítima'
}

const getTipoDocumentoLabel = (tipo: TipoDocumentoCompra) => {
  return tipo === 'fcf' ? 'Factura Consumidor Final' : 'Crédito Fiscal'
}

const getCondicionPagoLabel = (condicion: CondicionPago) => (condicion === 'credito' ? 'Crédito' : 'Contado')

const getTerminoCreditoLabel = (termino: TerminoCredito) => {
  switch (termino) {
    case 'credito_30_dias':
      return 'Crédito 30 días'
    case 'credito_60_dias':
      return 'Crédito 60 días'
    case 'credito_90_dias':
      return 'Crédito 90 días'
    default:
      return '—'
  }
}

export function CompraFormPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { tipo, id } = useParams<{ tipo?: string; id?: string }>()
  const editId = id ? Number.parseInt(id, 10) : null
  const isEditMode = editId !== null && !Number.isNaN(editId)
  const isImportRoute = tipo === 'importacion'
  const initialTipoCompra: TipoCompra = isImportRoute ? 'importacion_aerea' : 'local'

  const [form, setForm] = useState<CompraForm>(() => createEmptyForm(initialTipoCompra))
  const [apiError, setApiError] = useState('')
  const [creditTermsOpen, setCreditTermsOpen] = useState(false)
  const [detallePage, setDetallePage] = useState(1)
  const [productoSearch, setProductoSearch] = useState('')
  const [showProductSuggestions, setShowProductSuggestions] = useState(false)
  const [suggestionStyle, setSuggestionStyle] = useState<CSSProperties>({})
  const searchWrapperRef = useRef<HTMLDivElement>(null)
  const importNumberInitializedRef = useRef(false)

  const { data: proveedores = [] } = useQuery<Proveedor[]>({
    queryKey: ['proveedores', 'compras-form'],
    queryFn: async () => {
      const { data } = await api.get('/proveedores')
      return data.data ?? []
    },
  })

  const { data: bodegas = [] } = useQuery<Bodega[]>({
    queryKey: ['bodegas', 'compras-form'],
    queryFn: async () => {
      const { data } = await api.get('/bodegas')
      return data.data ?? []
    },
  })

  const { data: productos = [] } = useQuery<Producto[]>({
    queryKey: ['productos', 'compras-form'],
    queryFn: async () => {
      const { data } = await api.get('/productos?pagina=1&limite=500')
      return data.data ?? []
    },
  })

  const { data: compras = [] } = useQuery<Array<{ numero_importacion: string | null }>>({
    queryKey: ['compras', 'import-correlative'],
    queryFn: async () => {
      const { data } = await api.get('/compras')
      return data.data ?? []
    },
  })

  const { data: compraEdit, isLoading: loadingEdit } = useQuery<CompraDetalle | null>({
    queryKey: ['compras', editId, 'edit'],
    enabled: isEditMode,
    queryFn: async () => {
      if (editId === null) return null
      const { data } = await api.get(`/compras/${editId}`)
      return data.data ?? null
    },
  })

  const siguienteCorrelativoImportacion = useMemo(
    () => getNextImportCorrelative(compras),
    [compras],
  )

  useEffect(() => {
    if (!isEditMode || !compraEdit) return

    setForm({
      id_proveedor: String(compraEdit.id_proveedor ?? ''),
      id_bodega: compraEdit.id_bodega !== null ? String(compraEdit.id_bodega) : '',
      fecha: toInputDate(compraEdit.fecha),
      estado: compraEdit.estado,
      tipo_documento: compraEdit.tipo_documento ?? 'fcf',
      condicion_pago: compraEdit.condicion_pago ?? 'contado',
      terminos_credito: compraEdit.terminos_credito ?? null,
      tipo_compra: compraEdit.tipo_compra,
      numero_importacion: compraEdit.numero_importacion ?? '',
      codigo_generacion: compraEdit.codigo_generacion ?? '',
      numero_control: compraEdit.numero_control ?? '',
      sello_recepcion: compraEdit.sello_recepcion ?? '',
      numero_factura: compraEdit.numero_factura ?? '',
      detalle: compraEdit.detalle.map((item) => ({
        id_producto: String(item.id_producto),
        cantidad: String(item.cantidad),
        precio_unitario: String(item.precio_unitario),
      })),
    })
    setProductoSearch('')
    setShowProductSuggestions(false)
    setDetallePage(1)
    setApiError('')
  }, [compraEdit, isEditMode])

  useEffect(() => {
    if (isEditMode) return
    if (form.tipo_compra === 'local') return
    if (form.numero_importacion.trim()) return
    if (importNumberInitializedRef.current) return

    setForm((current) => ({
      ...current,
      numero_importacion: formatImportNumber(current.tipo_compra === 'local' ? 'importacion_aerea' : current.tipo_compra, siguienteCorrelativoImportacion),
    }))
    importNumberInitializedRef.current = true
  }, [form.tipo_compra, form.numero_importacion, isEditMode, siguienteCorrelativoImportacion])

  useEffect(() => {
    const onMouseDown = (event: MouseEvent) => {
      if (!searchWrapperRef.current) return
      if (!searchWrapperRef.current.contains(event.target as Node)) {
        setShowProductSuggestions(false)
      }
    }

    document.addEventListener('mousedown', onMouseDown)
    return () => document.removeEventListener('mousedown', onMouseDown)
  }, [])

  useEffect(() => {
    if (!showProductSuggestions || !searchWrapperRef.current) return
    const rect = searchWrapperRef.current.getBoundingClientRect()
    setSuggestionStyle({
      position: 'fixed',
      top: rect.bottom + 8,
      left: rect.left,
      width: rect.width,
      zIndex: 9999,
    })
  }, [showProductSuggestions, productoSearch, productos])

  useEffect(() => {
    const totalPages = Math.max(1, Math.ceil(form.detalle.length / ITEMS_PER_PAGE))
    setDetallePage((current) => Math.min(current, totalPages))
  }, [form.detalle.length])

  const productosFiltrados = useMemo(() => {
    const term = productoSearch.trim().toLowerCase()
    if (!term) return productos.slice(0, 12)

    return productos
      .filter((producto) => {
        const codigo = producto.codigo?.toLowerCase() ?? ''
        const nombre = producto.nombre.toLowerCase()
        return codigo.includes(term) || nombre.includes(term)
      })
      .slice(0, 12)
  }, [productoSearch, productos])

  const productosPorId = useMemo(() => {
    return new Map(productos.map((producto) => [producto.id_producto, producto]))
  }, [productos])

  const total = useMemo(() => {
    return form.detalle.reduce((acc, item) => {
      const cantidad = Number(item.cantidad || 0)
      const precio = Number(item.precio_unitario || 0)
      return acc + cantidad * precio
    }, 0)
  }, [form.detalle])

  const detallePagina = useMemo(() => {
    const inicio = (detallePage - 1) * ITEMS_PER_PAGE
    return form.detalle.slice(inicio, inicio + ITEMS_PER_PAGE)
  }, [detallePage, form.detalle])

  const isImportacion = form.tipo_compra !== 'local'
  const requiereDteCompleto = form.estado === 'recibida'
  const totalPages = Math.max(1, Math.ceil(form.detalle.length / ITEMS_PER_PAGE))

  const isEditLocked = Boolean(
    isEditMode &&
    compraEdit &&
    ['recibida', 'anulada', 'cancelada'].includes(compraEdit.estado)
  )

  const setField = (field: keyof Omit<CompraForm, 'detalle'>) =>
    (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const value = event.target.value
      setForm((current) => ({ ...current, [field]: value }))
    }

  const setDetalleField = (index: number, field: keyof ItemForm) =>
    (event: ChangeEvent<HTMLInputElement>) => {
      const value = event.target.value
      setForm((current) => ({
        ...current,
        detalle: current.detalle.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
      }))
    }

  const addProducto = (producto: Producto) => {
    setForm((current) => ({
      ...current,
      detalle: [
        { id_producto: String(producto.id_producto), cantidad: '1', precio_unitario: '0' },
        ...current.detalle,
      ],
    }))
    setDetallePage(1)
    setProductoSearch('')
    setShowProductSuggestions(false)
  }

  const removeDetalle = (index: number) => {
    setForm((current) => ({
      ...current,
      detalle: current.detalle.filter((_, i) => i !== index),
    }))
  }

  const setTipoImportacion = (tipoImportacion: Exclude<TipoCompra, 'local'>) => {
    setForm((current) => {
      const correlativo = extractImportCorrelative(current.numero_importacion) ?? siguienteCorrelativoImportacion
      return {
        ...current,
        tipo_compra: tipoImportacion,
        numero_importacion: formatImportNumber(tipoImportacion, correlativo),
      }
    })
  }

  const handleNumeroImportacionChange = (value: string) => {
    const normalized = value.toUpperCase().replace(/\s+/g, '')
    setForm((current) => {
      const tipoInferido = inferTipoImportacion(normalized)
      return {
        ...current,
        numero_importacion: normalized,
        tipo_compra: tipoInferido ?? current.tipo_compra,
      }
    })
  }

  const getProveedorNombre = (idProveedor: number) => {
    return proveedores.find((proveedor) => proveedor.id_proveedor === idProveedor)?.nombre ?? '—'
  }

  const buildPayload = (current: CompraForm) => ({
    id_proveedor: Number(current.id_proveedor),
    id_bodega: current.id_bodega ? Number(current.id_bodega) : null,
    fecha: current.fecha,
    estado: current.estado,
    tipo_documento: current.tipo_documento,
    condicion_pago: current.condicion_pago,
    terminos_credito: current.condicion_pago === 'credito' ? current.terminos_credito : null,
    tipo_compra: current.tipo_compra,
    numero_importacion: current.tipo_compra === 'local' ? null : current.numero_importacion || null,
    codigo_generacion: current.codigo_generacion.trim() || null,
    numero_control: current.numero_control.trim() || null,
    sello_recepcion: current.sello_recepcion.trim() || null,
    numero_factura: current.numero_factura.trim() || null,
    detalle: current.detalle.map((item) => ({
      id_producto: Number(item.id_producto),
      cantidad: Number(item.cantidad),
      precio_unitario: Number(item.precio_unitario),
    })),
  })

  const validateForm = (current: CompraForm): string | null => {
    if (!current.id_proveedor) return 'Selecciona un proveedor'
    if (!current.id_bodega) return 'Selecciona una bodega'
    if (!current.fecha) return 'Selecciona una fecha'
    if (current.detalle.length === 0) return 'Agrega al menos un producto al detalle'
    if (current.condicion_pago === 'credito' && !current.terminos_credito) return 'Selecciona los términos del crédito'

    if (current.tipo_compra !== 'local') {
      if (!current.numero_importacion.trim()) {
        return 'Ingresa el número de compra de importación'
      }
      const tipoDesdeNumero = inferTipoImportacion(current.numero_importacion)
      if (tipoDesdeNumero && tipoDesdeNumero !== current.tipo_compra) {
        return `El número debe coincidir con el tipo de importación (${getImportPrefijo(current.tipo_compra)})`
      }
    }

    if (current.estado === 'recibida') {
      if (!current.codigo_generacion.trim() || !current.numero_control.trim() || !current.sello_recepcion.trim()) {
        return 'Para una compra recibida debes completar número de documento, código de generación y sello de recepción'
      }
    }

    return null
  }

  const createMutation = useMutation({
    mutationFn: async (payload: ReturnType<typeof buildPayload>) => {
      return api.post('/compras', payload)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['compras'] })
      qc.invalidateQueries({ queryKey: ['inventario'] })
      navigate('/compras')
    },
    onError: (error: unknown) => {
      setApiError((error as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al crear compra')
    },
  })

  const updateMutation = useMutation({
    mutationFn: async (payload: ReturnType<typeof buildPayload>) => {
      if (editId === null) throw new Error('Id de compra inválido')
      return api.put(`/compras/${editId}`, payload)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['compras'] })
      qc.invalidateQueries({ queryKey: ['inventario'] })
      navigate('/compras')
    },
    onError: (error: unknown) => {
      setApiError((error as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al actualizar compra')
    },
  })

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setApiError('')

    if (isEditLocked) {
      setApiError('Esta compra ya no se puede editar')
      return
    }

    const validationError = validateForm(form)
    if (validationError) {
      setApiError(validationError)
      return
    }

    const payload = buildPayload(form)
    if (isEditMode) {
      updateMutation.mutate(payload)
    } else {
      createMutation.mutate(payload)
    }
  }

  if (isEditMode && loadingEdit && !compraEdit) {
    return (
      <div className="max-w-4xl mx-auto">
        <PageTitle title="Editar compra" subtitle="Cargando información..." />
        <div className="glass-card text-white/60 py-10 text-center">Cargando compra...</div>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between gap-4 mb-6">
        <div>
          <PageTitle
            title={isEditMode ? 'Editar compra' : 'Nueva compra'}
            subtitle={isEditMode ? 'Ajusta los datos de la compra seleccionada' : 'Registra una compra local o de importación'}
          />
          <p className="text-white/50 text-sm mt-2">
            {isImportacion
              ? 'Importación aérea o marítima con correlativo compartido y edición flexible.'
              : 'Compra local con fecha editable y campos DTE opcionales hasta la recepción.'}
          </p>
        </div>
        <GlassButton variant="glass" onClick={() => navigate('/compras')}>
          <ArrowLeft size={15} strokeWidth={1.5} /> Volver
        </GlassButton>
      </div>

      {isEditLocked && (
        <div className="glass-card mb-4 border border-amber-400/20 bg-amber-500/5 text-amber-200 text-sm">
          Esta compra ya está recibida o anulada, por lo que no se puede editar.
        </div>
      )}

      <form className="space-y-5" onSubmit={handleSubmit}>
        <fieldset disabled={isEditLocked} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Proveedor *</label>
              <select
                value={form.id_proveedor}
                onChange={setField('id_proveedor')}
                className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none"
                required
              >
                <option value="">Selecciona un proveedor</option>
                {proveedores.map((proveedor) => (
                  <option key={proveedor.id_proveedor} value={proveedor.id_proveedor}>
                    {proveedor.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Bodega *</label>
              <select
                value={form.id_bodega}
                onChange={setField('id_bodega')}
                className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none"
                required
              >
                <option value="">Selecciona una bodega</option>
                {bodegas.map((bodega) => (
                  <option key={bodega.id_bodega} value={bodega.id_bodega}>
                    {bodega.nombre}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Fecha *</label>
              <input
                type="date"
                value={form.fecha}
                onChange={setField('fecha')}
                className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none"
                required
              />
            </div>

            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Estado de compra *</label>
              <select
                value={form.estado}
                onChange={setField('estado')}
                className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none"
                required
              >
                <option value="solicitado">Solicitado</option>
                <option value="pendiente">Pendiente</option>
                <option value="en_transito">En tránsito</option>
                <option value="recibida">Recibido</option>
              </select>
            </div>

            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Condición de pago *</label>
              <select
                value={form.condicion_pago}
                onChange={(event) => {
                  const value = event.target.value as CondicionPago
                  if (value === 'credito') {
                    setForm((current) => ({ ...current, condicion_pago: 'credito' }))
                    setCreditTermsOpen(true)
                  } else {
                    setForm((current) => ({ ...current, condicion_pago: 'contado', terminos_credito: null }))
                    setCreditTermsOpen(false)
                  }
                }}
                className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none"
                required
              >
                <option value="contado">Contado</option>
                <option value="credito">Crédito</option>
              </select>
            </div>

            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Tipo de documento *</label>
              <select
                value={form.tipo_documento}
                onChange={setField('tipo_documento')}
                className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none"
                required
              >
                <option value="fcf">Factura Consumidor Final</option>
                <option value="ccf">Crédito Fiscal</option>
              </select>
              <p className="text-white/40 text-xs mt-1">{getTipoDocumentoLabel(form.tipo_documento)}</p>
            </div>

            <div className="glass-card !p-4">
              <p className="text-white/70 text-xs uppercase tracking-[0.2em]">Tipo de compra</p>
              <p className="text-white font-medium mt-1">{getTipoCompraLabel(form.tipo_compra)}</p>
            </div>
          </div>

          {isImportacion ? (
            <div className="glass-card !p-4 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-white font-medium">Importación</p>
                  <p className="text-white/50 text-sm">Usa un correlativo compartido entre aérea y marítima.</p>
                </div>
                <button
                  type="button"
                  className="text-[#A29BFE] text-sm font-medium"
                  onClick={() => {
                    importNumberInitializedRef.current = false
                    if (form.tipo_compra === 'importacion_aerea') {
                      setTipoImportacion('importacion_maritima')
                    } else {
                      setTipoImportacion('importacion_aerea')
                    }
                  }}
                >
                  Cambiar tipo
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-white/70 text-sm font-medium block mb-1.5">Tipo de importación *</label>
                  <select
                    value={form.tipo_compra}
                    onChange={(event) => {
                      importNumberInitializedRef.current = false
                      setTipoImportacion(event.target.value as Exclude<TipoCompra, 'local'>)
                    }}
                    className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none"
                  >
                    <option value="importacion_aerea">Aérea</option>
                    <option value="importacion_maritima">Marítima</option>
                  </select>
                </div>

                <div>
                  <label className="text-white/70 text-sm font-medium block mb-1.5">Número de compra *</label>
                  <input
                    value={form.numero_importacion}
                    onChange={(event) => handleNumeroImportacionChange(event.target.value)}
                    className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none"
                    placeholder="RET0001 o RTA0001"
                  />
                  <p className="text-white/40 text-xs mt-1">Puedes editarlo; el prefijo debe coincidir con el tipo de importación.</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="glass-card !p-4 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-white font-medium">Documentación de compra</p>
                  <p className="text-white/50 text-sm">Si no completas el número y la compra no está recibida, el sistema lo generará automáticamente.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-white/70 text-sm font-medium block mb-1.5">Código de generación</label>
                  <input
                    value={form.codigo_generacion}
                    onChange={setField('codigo_generacion')}
                    className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none"
                    placeholder={requiereDteCompleto ? 'Obligatorio' : 'Opcional'}
                  />
                </div>

                <div>
                  <label className="text-white/70 text-sm font-medium block mb-1.5">Número de control</label>
                  <input
                    value={form.numero_control}
                    onChange={setField('numero_control')}
                    className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none"
                    placeholder={requiereDteCompleto ? 'Obligatorio' : 'Se autogenerará si lo dejas vacío'}
                  />
                </div>
              </div>

              <div>
                <label className="text-white/70 text-sm font-medium block mb-1.5">Sello de recepción</label>
                <input
                  value={form.sello_recepcion}
                  onChange={setField('sello_recepcion')}
                  className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none"
                  placeholder={requiereDteCompleto ? 'Obligatorio' : 'Opcional'}
                />
              </div>

              <div>
                <label className="text-white/70 text-sm font-medium block mb-1.5">Número de factura</label>
                <input
                  value={form.numero_factura}
                  onChange={setField('numero_factura')}
                  className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none"
                  placeholder="Opcional"
                />
              </div>
            </div>
          )}

          <div className="glass-card !p-4 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-white font-medium">Detalle de compra</p>
                <p className="text-white/50 text-sm">Busca un producto y se agregará automáticamente al detalle.</p>
              </div>
              <div className="text-right">
                <p className="text-white/50 text-xs uppercase tracking-[0.2em]">Total</p>
                <p className="text-white text-lg font-semibold">${total.toFixed(2)}</p>
              </div>
            </div>

            <div className="relative" ref={searchWrapperRef}>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Buscar producto</label>
              <div className="relative">
                <Search size={15} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/35" />
                <input
                  value={productoSearch}
                  onChange={(event) => {
                    setProductoSearch(event.target.value)
                    setShowProductSuggestions(true)
                  }}
                  onFocus={() => setShowProductSuggestions(true)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      setShowProductSuggestions(false)
                    }
                    if (event.key === 'Enter' && productosFiltrados.length > 0) {
                      event.preventDefault()
                      addProducto(productosFiltrados[0])
                    }
                  }}
                  className="w-full glass-btn text-white pl-9 pr-3 py-2.5 text-sm outline-none"
                  placeholder="Busca por código o nombre"
                />
              </div>

              {showProductSuggestions && !isEditLocked && productosFiltrados.length > 0 && (
                <div
                  style={suggestionStyle}
                  className="max-h-72 overflow-y-auto overflow-x-hidden rounded-2xl border border-white/10 bg-[#0B1020]/98 backdrop-blur-xl shadow-2xl"
                >
                  {productosFiltrados.map((producto) => (
                    <button
                      type="button"
                      key={producto.id_producto}
                      onClick={() => addProducto(producto)}
                      className="flex w-full items-center justify-between gap-3 border-b border-white/5 px-4 py-3 text-left text-sm transition last:border-b-0 hover:bg-white/5"
                    >
                      <div>
                        <p className="text-white font-medium">{producto.nombre}</p>
                        <p className="text-white/40 text-xs">{producto.codigo ?? 'Sin código'}</p>
                      </div>
                      <span className="text-[#A29BFE] text-xs font-medium">Agregar</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {form.detalle.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-4 py-8 text-center text-white/45 text-sm">
                Selecciona un producto para empezar con el detalle.
              </div>
            ) : (
              <>
                <div className="overflow-hidden rounded-2xl border border-white/10">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-white/10 bg-white/[0.02] text-white/55">
                          <th className="px-4 py-3 text-left">Producto</th>
                          <th className="px-4 py-3 text-left w-28">Cantidad</th>
                          <th className="px-4 py-3 text-left w-40">Precio unitario</th>
                          <th className="px-4 py-3 text-left w-36">Subtotal</th>
                          <th className="px-4 py-3 text-right w-20">Acción</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detallePagina.map((item, index) => {
                          const realIndex = (detallePage - 1) * ITEMS_PER_PAGE + index
                          const producto = productosPorId.get(Number(item.id_producto))
                          const subtotal = Number(item.cantidad || 0) * Number(item.precio_unitario || 0)

                          return (
                            <tr key={`${realIndex}-${item.id_producto}`} className="border-b border-white/5 last:border-b-0">
                              <td className="px-4 py-3">
                                <p className="text-white font-medium">{producto?.nombre ?? 'Producto'}</p>
                                <p className="text-white/35 text-xs">{producto?.codigo ?? 'Sin código'}</p>
                              </td>
                              <td className="px-4 py-3">
                                <input
                                  type="number"
                                  min="1"
                                  value={item.cantidad}
                                  onChange={setDetalleField(realIndex, 'cantidad')}
                                  className="w-full glass-btn text-white px-3 py-2 text-sm outline-none"
                                />
                              </td>
                              <td className="px-4 py-3">
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={item.precio_unitario}
                                  onChange={setDetalleField(realIndex, 'precio_unitario')}
                                  className="w-full glass-btn text-white px-3 py-2 text-sm outline-none"
                                />
                              </td>
                              <td className="px-4 py-3 text-white/85">${subtotal.toFixed(2)}</td>
                              <td className="px-4 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => removeDetalle(realIndex)}
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-red-500/20 bg-red-500/10 text-red-300 transition hover:bg-red-500/20"
                                  aria-label="Eliminar producto"
                                >
                                  <Trash2 size={14} strokeWidth={1.5} />
                                </button>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 text-sm text-white/55">
                  <p>
                    Mostrando {Math.min(form.detalle.length, (detallePage - 1) * ITEMS_PER_PAGE + 1)}-
                    {Math.min(detallePage * ITEMS_PER_PAGE, form.detalle.length)} de {form.detalle.length}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDetallePage((current) => Math.max(1, current - 1))}
                      disabled={detallePage <= 1}
                      className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-white/75 transition hover:bg-white/[0.06] disabled:opacity-40"
                    >
                      <ChevronLeft size={14} strokeWidth={1.8} /> Anterior
                    </button>
                    <span className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-white/65">
                      {detallePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDetallePage((current) => Math.min(totalPages, current + 1))}
                      disabled={detallePage >= totalPages}
                      className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-white/75 transition hover:bg-white/[0.06] disabled:opacity-40"
                    >
                      Siguiente <ChevronRight size={14} strokeWidth={1.8} />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {form.condicion_pago === 'credito' && (
            <div className="glass-card !p-4">
              <p className="text-white/70 text-sm">
                Término seleccionado: <span className="text-white font-medium">{getTerminoCreditoLabel(form.terminos_credito)}</span>
              </p>
            </div>
          )}

          {apiError && (
            <p className="rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              {apiError}
            </p>
          )}

          <div className="flex gap-3 pt-1">
            <GlassButton type="button" variant="glass" className="flex-1" onClick={() => navigate('/compras')}>
              Cancelar
            </GlassButton>
            <GlassButton
              type="submit"
              variant="primary"
              className="flex-1"
              loading={createMutation.isPending || updateMutation.isPending}
            >
              {isEditMode ? 'Guardar cambios' : 'Crear compra'}
            </GlassButton>
          </div>
        </fieldset>
      </form>

      <GlassModal
        open={creditTermsOpen}
        onClose={() => {
          setCreditTermsOpen(false)
          setForm((current) => ({ ...current, condicion_pago: 'contado', terminos_credito: null }))
        }}
        title="Términos del crédito"
      >
        <div className="space-y-3">
          <p className="text-white/70 text-sm">Selecciona el plazo de crédito para esta compra.</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              ['credito_30_dias', 'Crédito 30 días'],
              ['credito_60_dias', 'Crédito 60 días'],
              ['credito_90_dias', 'Crédito 90 días'],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setForm((current) => ({
                    ...current,
                    condicion_pago: 'credito',
                    terminos_credito: value as NonNullable<TerminoCredito>,
                  }))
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
                setForm((current) => ({ ...current, condicion_pago: 'contado', terminos_credito: null }))
              }}
            >
              Cancelar
            </GlassButton>
          </div>
        </div>
      </GlassModal>
    </div>
  )
}



