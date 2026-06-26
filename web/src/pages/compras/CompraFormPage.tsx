import { useEffect, useMemo, useRef, useState, type CSSProperties, type ChangeEvent, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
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

interface GastoImportacionCatalogo {
  id_gasto_importacion_catalogo: number
  codigo: string
  nombre: string
}

interface GastoImportacionCatalogoForm {
  codigo: string
  nombre: string
}

interface GastoImportacionItem {
  id_compra_gasto_importacion: number
  id_gasto_importacion_catalogo: number
  monto: number
  observacion: string | null
  codigo?: string
  nombre?: string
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
  gastos_importacion: GastoImportacionItem[]
}

interface ItemForm {
  id_producto: string
  cantidad: string
  precio_unitario: string
}

interface GastoImportacionForm {
  id_gasto_importacion_catalogo: string
  monto: string
  observacion: string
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
  gastos_importacion: GastoImportacionForm[]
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
  gastos_importacion: [],
})

const createEmptyGastoImportacionCatalogoForm = (): GastoImportacionCatalogoForm => ({
  codigo: '',
  nombre: '',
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

const roundMoney = (value: number) => Number(value.toFixed(2))

const distribuirGastosImportacion = (detalle: Array<{ cantidad: string; precio_unitario: string }>, totalGastos: number) => {
  if (detalle.length === 0 || totalGastos <= 0) return detalle.map(() => 0)

  const bases = detalle.map((item) => Math.max(Number(item.cantidad || 0) * Number(item.precio_unitario || 0), 0))
  const totalBase = bases.reduce((acc, value) => acc + value, 0)
  if (totalBase <= 0) return detalle.map(() => 0)

  let acumulado = 0
  return bases.map((base, index) => {
    if (index === bases.length - 1) {
      return roundMoney(totalGastos - acumulado)
    }
    const asignado = roundMoney(totalGastos * (base / totalBase))
    acumulado += asignado
    return asignado
  })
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
  const [successMessage, setSuccessMessage] = useState('')
  const [creditTermsOpen, setCreditTermsOpen] = useState(false)
  const [detallePage, setDetallePage] = useState(1)
  const [productoSearch, setProductoSearch] = useState('')
  const [showProductSuggestions, setShowProductSuggestions] = useState(false)
  const [suggestionStyle, setSuggestionStyle] = useState<CSSProperties>({})
  const searchInputRef = useRef<HTMLInputElement>(null)
  const gastoSearchInputRef = useRef<HTMLInputElement>(null)
  const [gastoSearch, setGastoSearch] = useState('')
  const [showGastoSuggestions, setShowGastoSuggestions] = useState(false)
  const [gastoSuggestionStyle, setGastoSuggestionStyle] = useState<CSSProperties>({})
  const [gastosImportacionHabilitados, setGastosImportacionHabilitados] = useState(false)
  const [gastoCatalogoOpen, setGastoCatalogoOpen] = useState(false)
  const [gastoCatalogoForm, setGastoCatalogoForm] = useState<GastoImportacionCatalogoForm>(() => createEmptyGastoImportacionCatalogoForm())
  const [gastoCatalogoError, setGastoCatalogoError] = useState('')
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

  const { data: gastosCatalogo = [] } = useQuery<GastoImportacionCatalogo[]>({
    queryKey: ['compras', 'gastos-importacion', 'catalogo'],
    queryFn: async () => {
      const { data } = await api.get('/compras/gastos-importacion/catalogo')
      return data.data ?? []
    },
  })

  const createGastoCatalogoMutation = useMutation({
    mutationFn: (payload: GastoImportacionCatalogoForm) =>
      api.post('/compras/gastos-importacion/catalogo', {
        codigo: payload.codigo.trim() || null,
        nombre: payload.nombre.trim(),
      }),
    onSuccess: async (response) => {
      await qc.invalidateQueries({ queryKey: ['compras', 'gastos-importacion', 'catalogo'] })
      const creado = response.data?.data as GastoImportacionCatalogo | undefined
      if (creado) {
        addGastoImportacion(creado)
      }
      setGastoCatalogoOpen(false)
      setGastoCatalogoForm(createEmptyGastoImportacionCatalogoForm())
      setGastoCatalogoError('')
    },
    onError: (error: unknown) => {
      setGastoCatalogoError((error as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al crear gasto')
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
      gastos_importacion: compraEdit.gastos_importacion?.map((gasto) => ({
        id_gasto_importacion_catalogo: String(gasto.id_gasto_importacion_catalogo),
        monto: String(gasto.monto),
        observacion: gasto.observacion ?? '',
      })) ?? [],
    })
    setGastosImportacionHabilitados(Boolean(compraEdit.gastos_importacion?.length))
    setProductoSearch('')
    setShowProductSuggestions(false)
    setGastoSearch('')
    setShowGastoSuggestions(false)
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
      if (!searchInputRef.current) return
      if (!searchInputRef.current.contains(event.target as Node)) {
        setShowProductSuggestions(false)
      }
    }

    document.addEventListener('mousedown', onMouseDown)
    return () => document.removeEventListener('mousedown', onMouseDown)
  }, [])

  useEffect(() => {
    const onMouseDown = (event: MouseEvent) => {
      if (!gastoSearchInputRef.current) return
      if (!gastoSearchInputRef.current.contains(event.target as Node)) {
        setShowGastoSuggestions(false)
      }
    }

    document.addEventListener('mousedown', onMouseDown)
    return () => document.removeEventListener('mousedown', onMouseDown)
  }, [])

  const updateProductoPos = () => {
    if (searchInputRef.current) {
      const rect = searchInputRef.current.getBoundingClientRect()
      setSuggestionStyle({ position: 'fixed', top: rect.bottom + 6, left: rect.left, width: rect.width, zIndex: 9999 })
    }
  }

  const updateGastoPos = () => {
    if (gastoSearchInputRef.current) {
      const rect = gastoSearchInputRef.current.getBoundingClientRect()
      setGastoSuggestionStyle({ position: 'fixed', top: rect.bottom + 6, left: rect.left, width: rect.width, zIndex: 9999 })
    }
  }

  useEffect(() => {
    if (showProductSuggestions) updateProductoPos()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showProductSuggestions, productoSearch, productos])

  useEffect(() => {
    if (!showProductSuggestions) return
    window.addEventListener('scroll', updateProductoPos, true)
    return () => window.removeEventListener('scroll', updateProductoPos, true)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showProductSuggestions])

  useEffect(() => {
    if (showGastoSuggestions) updateGastoPos()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showGastoSuggestions, gastoSearch, gastosCatalogo])

  useEffect(() => {
    if (!showGastoSuggestions) return
    window.addEventListener('scroll', updateGastoPos, true)
    return () => window.removeEventListener('scroll', updateGastoPos, true)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showGastoSuggestions])

  useEffect(() => {
    const totalPages = Math.max(1, Math.ceil(form.detalle.length / ITEMS_PER_PAGE))
    setDetallePage((current) => Math.min(current, totalPages))
  }, [form.detalle.length])

  useEffect(() => {
    if (form.tipo_compra === 'local') {
      setGastosImportacionHabilitados(false)
      if (form.gastos_importacion.length > 0) {
        setForm((current) => ({ ...current, gastos_importacion: [] }))
      }
    }
  }, [form.tipo_compra, form.gastos_importacion.length])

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

  const totalGastosImportacion = useMemo(() => {
    return form.gastos_importacion.reduce((acc, gasto) => acc + Number(gasto.monto || 0), 0)
  }, [form.gastos_importacion])

  const gastosDistribuidos = useMemo(() => {
    return distribuirGastosImportacion(form.detalle, totalGastosImportacion)
  }, [form.detalle, totalGastosImportacion])

  const detalleConCosto = useMemo(() => {
    return form.detalle.map((item, index) => {
      const cantidad = Number(item.cantidad || 0)
      const precio = Number(item.precio_unitario || 0)
      const subtotal = roundMoney(cantidad * precio)
      const gastoAsignado = gastosDistribuidos[index] ?? 0
      const costoTotal = roundMoney(subtotal + gastoAsignado)
      const costoUnitario = cantidad > 0 ? roundMoney(costoTotal / cantidad) : 0

      return {
        subtotal,
        gastoAsignado,
        costoTotal,
        costoUnitario,
      }
    })
  }, [form.detalle, gastosDistribuidos])

  const factorGastosImportacion = useMemo(() => {
    if (total <= 0 || totalGastosImportacion <= 0) return 0
    return totalGastosImportacion / total
  }, [total, totalGastosImportacion])

  const costoTotalAjustado = useMemo(() => roundMoney(total + totalGastosImportacion), [total, totalGastosImportacion])

  const detallePagina = useMemo(() => {
    const inicio = (detallePage - 1) * ITEMS_PER_PAGE
    return form.detalle.slice(inicio, inicio + ITEMS_PER_PAGE)
  }, [detallePage, form.detalle])

  const gastosFiltrados = useMemo(() => {
    const term = gastoSearch.trim().toLowerCase()
    if (!term) return gastosCatalogo.slice(0, 8)
    return gastosCatalogo
      .filter((gasto) => gasto.nombre.toLowerCase().includes(term) || gasto.codigo.toLowerCase().includes(term))
      .slice(0, 8)
  }, [gastoSearch, gastosCatalogo])

  const isImportacion = form.tipo_compra !== 'local'
  const requiereDteCompleto = form.estado === 'recibida'
  const totalPages = Math.max(1, Math.ceil(form.detalle.length / ITEMS_PER_PAGE))

  const isEditLocked = Boolean(
    isEditMode &&
    compraEdit &&
    ['anulada', 'cancelada'].includes(compraEdit.estado)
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

  const addGastoImportacion = (gasto: GastoImportacionCatalogo) => {
    setGastosImportacionHabilitados(true)
    setForm((current) => ({
      ...current,
      gastos_importacion: [
        { id_gasto_importacion_catalogo: String(gasto.id_gasto_importacion_catalogo), monto: '0', observacion: '' },
        ...current.gastos_importacion,
      ],
    }))
    setGastoSearch('')
    setShowGastoSuggestions(false)
  }

  const setGastoField = (index: number, field: keyof GastoImportacionForm) =>
    (event: ChangeEvent<HTMLInputElement>) => {
      const value = event.target.value
      setForm((current) => ({
        ...current,
        gastos_importacion: current.gastos_importacion.map((gasto, i) => (i === index ? { ...gasto, [field]: value } : gasto)),
      }))
    }

  const removeGastoImportacion = (index: number) => {
    setForm((current) => {
      const gastos = current.gastos_importacion.filter((_, i) => i !== index)
      if (gastos.length === 0) {
        setGastosImportacionHabilitados(false)
      }
      return { ...current, gastos_importacion: gastos }
    })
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

  const handleGastoSearchChange = (value: string) => {
    setGastoSearch(value)
    setShowGastoSuggestions(true)
  }

  const chooseGasto = (gasto: GastoImportacionCatalogo) => {
    addGastoImportacion(gasto)
  }

  const openGastoCatalogoModal = () => {
    setGastoCatalogoForm(createEmptyGastoImportacionCatalogoForm())
    setGastoCatalogoError('')
    setGastoCatalogoOpen(true)
  }

  const closeGastoCatalogoModal = () => {
    setGastoCatalogoOpen(false)
    setGastoCatalogoError('')
  }

  const setGastoCatalogoField = (field: keyof GastoImportacionCatalogoForm) =>
    (event: ChangeEvent<HTMLInputElement>) => {
      const value = event.target.value
      setGastoCatalogoForm((current) => ({ ...current, [field]: value }))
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
    gastos_importacion: gastosImportacionHabilitados
      ? current.gastos_importacion.map((gasto) => ({
          id_gasto_importacion_catalogo: Number(gasto.id_gasto_importacion_catalogo),
          monto: Number(gasto.monto),
          observacion: gasto.observacion.trim() || null,
        }))
      : [],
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
      if (current.tipo_compra === 'local') {
        const faltantes: string[] = []
        if (!current.codigo_generacion.trim()) faltantes.push('código de generación')
        if (!current.numero_control.trim()) faltantes.push('número de documento')
        if (!current.sello_recepcion.trim()) faltantes.push('sello de recepción')
        if (!current.numero_factura.trim()) faltantes.push('número de factura')
        if (faltantes.length > 0) {
          return `Para una compra local recibida debes completar: ${faltantes.join(', ')}`
        }
      } else {
        const faltantes: string[] = []
        if (!current.numero_importacion.trim()) faltantes.push('número de compra')
        if (!current.numero_factura.trim()) faltantes.push('número de factura')
        if (faltantes.length > 0) {
          return `Para una compra de importación recibida debes completar: ${faltantes.join(', ')}`
        }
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
      setSuccessMessage(isEditMode ? 'Compra actualizada con éxito' : 'Compra registrada con éxito')
      setTimeout(() => navigate('/compras'), 2000) // 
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
      setApiError('Esta compra está anulada o cancelada y no se puede editar')
      return
    }

    const validationError = validateForm(form)
    if (validationError) {
      console.warn('Compra submit bloqueado por validacion:', validationError)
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
          Esta compra está anulada o cancelada, por lo que no se puede editar.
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

              <div>
                <label className="text-white/70 text-sm font-medium block mb-1.5">Número de factura *</label>
                <input
                  value={form.numero_factura}
                  onChange={setField('numero_factura')}
                  className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none"
                  placeholder={requiereDteCompleto ? 'Obligatorio' : 'Opcional'}
                />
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

          {isImportacion && (
            <div className="glass-card !p-4 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-white font-medium">Gastos de importación</p>
                  <p className="text-white/50 text-sm">Activa este bloque para sumar gastos y calcular el factor estimado del costo.</p>
                </div>
                <div className="flex items-center gap-3">
                  <GlassButton type="button" variant="glass" onClick={openGastoCatalogoModal}>
                    Nuevo gasto
                  </GlassButton>
                  <label className="inline-flex items-center gap-2 text-sm text-white/75 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={gastosImportacionHabilitados}
                      onChange={(event) => {
                        const enabled = event.target.checked
                        setGastosImportacionHabilitados(enabled)
                        if (!enabled) {
                          setForm((current) => ({ ...current, gastos_importacion: [] }))
                          setGastoSearch('')
                          setShowGastoSuggestions(false)
                        }
                      }}
                      className="h-4 w-4 rounded border-white/20 bg-[#0F0C29] text-[#A29BFE]"
                    />
                    Activar gastos
                  </label>
                </div>
              </div>

              {gastosImportacionHabilitados && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="md:col-span-2">
                      <label className="text-white/70 text-sm font-medium block mb-1.5">Buscar gasto</label>
                      <div className="relative">
                        <Search size={15} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/35" />
                        <input
                          ref={gastoSearchInputRef}
                          value={gastoSearch}
                          onChange={(event) => handleGastoSearchChange(event.target.value)}
                          onFocus={() => { setShowGastoSuggestions(true); updateGastoPos() }}
                          onKeyDown={(event) => {
                            if (event.key === 'Escape') {
                              setShowGastoSuggestions(false)
                            }
                            if (event.key === 'Enter' && gastosFiltrados.length > 0) {
                              event.preventDefault()
                              chooseGasto(gastosFiltrados[0])
                            }
                          }}
                          className="w-full glass-btn text-white pl-9 pr-3 py-2.5 text-sm outline-none"
                          placeholder="Busca por código o nombre del gasto"
                        />
                      </div>

                      {showGastoSuggestions && gastosFiltrados.length > 0 && createPortal(
                        <div
                          style={gastoSuggestionStyle}
                          className="max-h-72 overflow-y-auto overflow-x-hidden rounded-2xl border border-white/10 bg-[#0B1020]/98 backdrop-blur-xl shadow-2xl"
                        >
                          {gastosFiltrados.map((gasto) => (
                            <button
                              type="button"
                              key={gasto.id_gasto_importacion_catalogo}
                              onMouseDown={(e) => { e.preventDefault(); chooseGasto(gasto) }}
                              className="flex w-full items-center justify-between gap-3 border-b border-white/5 px-4 py-3 text-left text-sm transition last:border-b-0 hover:bg-white/5"
                            >
                              <div>
                                <p className="text-white font-medium">{gasto.nombre}</p>
                                <p className="text-white/40 text-xs">{gasto.codigo}</p>
                              </div>
                              <span className="text-[#A29BFE] text-xs font-medium">Agregar</span>
                            </button>
                          ))}
                        </div>,
                        document.body
                      )}
                    </div>

                    <div className="glass-card !p-4">
                      <p className="text-white/50 text-xs uppercase tracking-[0.2em]">Resumen costo</p>
                      <p className="text-white font-semibold mt-1">${total.toFixed(2)} + ${totalGastosImportacion.toFixed(2)}</p>
                      <p className="text-white/35 text-xs mt-2">FOB productos: ${total.toFixed(2)}</p>
                      <p className="text-white/35 text-xs">Gastos aplicados: ${totalGastosImportacion.toFixed(2)}</p>
                      <p className="text-white/35 text-xs">Costo total estimado: ${costoTotalAjustado.toFixed(2)}</p>
                      <p className="text-white/35 text-xs">Factor estimado: {(factorGastosImportacion * 100).toFixed(2)}%</p>
                    </div>
                  </div>

                  {form.gastos_importacion.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-4 py-6 text-center text-white/45 text-sm">
                      Agrega un gasto para comenzar a distribuir el costo.
                    </div>
                  ) : (
                    <div className="overflow-hidden rounded-2xl border border-white/10">
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-white/10 bg-white/[0.02] text-white/55">
                              <th className="px-4 py-3 text-left">Gasto</th>
                              <th className="px-4 py-3 text-left w-36">Monto</th>
                              <th className="px-4 py-3 text-left">Observación</th>
                              <th className="px-4 py-3 text-right w-20">Acción</th>
                            </tr>
                          </thead>
                          <tbody>
                            {form.gastos_importacion.map((gasto, index) => {
                              const catalogo = gastosCatalogo.find((item) => String(item.id_gasto_importacion_catalogo) === gasto.id_gasto_importacion_catalogo)
                              return (
                                <tr key={`${index}-${gasto.id_gasto_importacion_catalogo}`} className="border-b border-white/5 last:border-b-0">
                                  <td className="px-4 py-3">
                                    <p className="text-white font-medium">{catalogo?.nombre ?? 'Gasto'}</p>
                                    <p className="text-white/35 text-xs">{catalogo?.codigo ?? 'Sin código'}</p>
                                  </td>
                                  <td className="px-4 py-3">
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.01"
                                      value={gasto.monto}
                                      onChange={setGastoField(index, 'monto')}
                                      className="w-full glass-btn text-white px-3 py-2 text-sm outline-none"
                                    />
                                  </td>
                                  <td className="px-4 py-3">
                                    <input
                                      type="text"
                                      value={gasto.observacion}
                                      onChange={setGastoField(index, 'observacion')}
                                      className="w-full glass-btn text-white px-3 py-2 text-sm outline-none"
                                      placeholder="Opcional"
                                    />
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    <button
                                      type="button"
                                      onClick={() => removeGastoImportacion(index)}
                                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-red-500/20 bg-red-500/10 text-red-300 transition hover:bg-red-500/20"
                                      aria-label="Eliminar gasto"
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
                  )}
                </>
              )}
            </div>
          )}

          <div className="glass-card !p-4 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-white font-medium">Detalle de compra</p>
                <p className="text-white/50 text-sm">Busca un producto y se agregará automáticamente al detalle.</p>
              </div>
              <div className="text-right">
                <p className="text-white/50 text-xs uppercase tracking-[0.2em]">Total estimado</p>
                <p className="text-white text-lg font-semibold">${costoTotalAjustado.toFixed(2)}</p>
                <p className="text-white/40 text-xs">FOB ${total.toFixed(2)} + gastos ${totalGastosImportacion.toFixed(2)}</p>
              </div>
            </div>

            <div className="relative">
              <label className="text-white/70 text-sm font-medium block mb-1.5">Buscar producto</label>
              <div className="relative">
                <Search size={15} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/35" />
                <input
                  ref={searchInputRef}
                  value={productoSearch}
                  onChange={(event) => {
                    setProductoSearch(event.target.value)
                    setShowProductSuggestions(true)
                  }}
                  onFocus={() => { setShowProductSuggestions(true); updateProductoPos() }}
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

              {showProductSuggestions && !isEditLocked && productosFiltrados.length > 0 && createPortal(
                <div
                  style={suggestionStyle}
                  className="max-h-72 overflow-y-auto overflow-x-hidden rounded-2xl border border-white/10 bg-[#0B1020]/98 backdrop-blur-xl shadow-2xl"
                >
                  {productosFiltrados.map((producto) => (
                    <button
                      type="button"
                      key={producto.id_producto}
                      onMouseDown={(e) => { e.preventDefault(); addProducto(producto) }}
                      className="flex w-full items-center justify-between gap-3 border-b border-white/5 px-4 py-3 text-left text-sm transition last:border-b-0 hover:bg-white/5"
                    >
                      <div>
                        <p className="text-white font-medium">{producto.nombre}</p>
                        <p className="text-white/40 text-xs">{producto.codigo ?? 'Sin código'}</p>
                      </div>
                      <span className="text-[#A29BFE] text-xs font-medium">Agregar</span>
                    </button>
                  ))}
                </div>,
                document.body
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
                          <th className="px-4 py-3 text-left w-40">Costo unitario</th>
                          <th className="px-4 py-3 text-left w-36">Subtotal</th>
                          <th className="px-4 py-3 text-left w-36">Costo total</th>
                          <th className="px-4 py-3 text-right w-20">Acción</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detallePagina.map((item, index) => {
                          const realIndex = (detallePage - 1) * ITEMS_PER_PAGE + index
                          const producto = productosPorId.get(Number(item.id_producto))
                          const costo = detalleConCosto[realIndex]
                          const subtotal = costo?.subtotal ?? roundMoney(Number(item.cantidad || 0) * Number(item.precio_unitario || 0))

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
                              <td className="px-4 py-3 text-white/85">${costo?.costoUnitario.toFixed(2) ?? '0.00'}</td>
                              <td className="px-4 py-3 text-white/85">${subtotal.toFixed(2)}</td>
                              <td className="px-4 py-3 text-white/85">${costo?.costoTotal.toFixed(2) ?? subtotal.toFixed(2)}</td>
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
          {successMessage && (
            <p className="rounded-xl border border-green-500/20 bg-green-500/10 px-3 py-2 text-sm text-green-300">
              ✓ {successMessage}
            </p>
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
        open={gastoCatalogoOpen}
        onClose={closeGastoCatalogoModal}
        title="Nuevo gasto de importación"
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            createGastoCatalogoMutation.mutate(gastoCatalogoForm)
          }}
        >
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Nombre *</label>
            <input
              value={gastoCatalogoForm.nombre}
              onChange={setGastoCatalogoField('nombre')}
              required
              className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none"
              placeholder="Ej: Flete internacional"
            />
          </div>
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Código</label>
            <input
              value={gastoCatalogoForm.codigo}
              onChange={setGastoCatalogoField('codigo')}
              className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none"
              placeholder="Opcional, se autogenera si lo dejas vacío"
            />
          </div>
          {gastoCatalogoError && (
            <p className="rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              {gastoCatalogoError}
            </p>
          )}
          <div className="flex justify-end gap-3 pt-2">
            <GlassButton type="button" variant="glass" onClick={closeGastoCatalogoModal}>
              Cancelar
            </GlassButton>
            <GlassButton type="submit" variant="primary" loading={createGastoCatalogoMutation.isPending}>
              Crear gasto
            </GlassButton>
          </div>
        </form>
      </GlassModal>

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
