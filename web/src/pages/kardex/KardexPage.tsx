import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { CSSProperties } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, BookOpen, Search, X } from 'lucide-react'
import { PageTitle } from '../../components/ui/PageTitle'
import { GlassButton } from '../../components/ui/GlassButton'
import { GlassModal } from '../../components/ui/GlassModal'
import { DataTable, Column } from '../../components/ui/DataTable'
import api from '../../api/axios'

interface Kardex {
  id_kardex: number
  codigo: string
  tipo_movimiento: string
  cantidad: number
  costo_unitario?: number | null
  costo_total?: number | null
  saldo_anterior: number
  saldo_actual: number
  motivo: string
  id_usuario: number
  created_at: string
  bodega_nombre: string
  producto_nombre: string
  referencia_tipo?: string | null
  referencia_id?: number | null
  tercero_tipo?: string | null
  tercero_nombre?: string | null
  sucursal_nombre?: string | null
  compra_tipo?: string | null
  compra_numero_control?: string | null
  compra_numero_importacion?: string | null
  venta_numero_control?: string | null
}

interface KardexResponse {
  data: Kardex[]
  total: number
  pagina: number
  limite: number
}

interface InventarioOpt {
  id_inventario: number
  codigo: string
  producto_nombre: string
  bodega_nombre: string
}

interface Bodega {
  id_bodega: number
  codigo: string
  nombre: string
}

interface ProductoOpt {
  id_producto: number
  codigo: string
  nombre: string
}

interface AjusteForm {
  id_inventario: string
  cantidad: string
}

const LIMIT = 15
const EMPTY: AjusteForm = { id_inventario: '', cantidad: '' }
const formatearImporte = (value?: number | null) => `$${Number(value ?? 0).toFixed(2)}`
const formatearOrigenEntrada = (row: Kardex) => {
  if (row.tipo_movimiento === 'entrada' && row.referencia_tipo === 'compra') {
    const esLocal = row.compra_tipo === 'local'
    const numeroDocumento = esLocal
      ? row.compra_numero_control
      : row.compra_numero_importacion

    return numeroDocumento ?? '---'
  }

  if (row.tipo_movimiento === 'salida' && (row.referencia_tipo === 'venta' || row.referencia_tipo === 'nota_credito')) {
    return row.venta_numero_control ?? '---'
  }

  if (row.tipo_movimiento === 'entrada' && row.referencia_tipo === 'venta') {
    return row.venta_numero_control ?? '---'
  }

  return '---'
}

export function KardexPage() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [idBodega, setIdBodega] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedProduct, setSelectedProduct] = useState<ProductoOpt | null>(null)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const [dropdownStyle, setDropdownStyle] = useState<CSSProperties>({})
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState<AjusteForm>(EMPTY)
  const [apiError, setApiError] = useState('')

  const { data: res, isLoading, error } = useQuery<KardexResponse>({
    queryKey: ['kardex', page, idBodega, selectedProduct?.id_producto],
    enabled: selectedProduct !== null,
    queryFn: async () => {
      const params = new URLSearchParams()
      params.set('pagina', String(page))
      params.set('limite', String(LIMIT))
      if (idBodega) params.set('id_bodega', idBodega)
      if (selectedProduct) params.set('id_producto', String(selectedProduct.id_producto))
      const { data } = await api.get(`/kardex?${params.toString()}`)
      return { data: data.data ?? [], total: data.total ?? 0, pagina: data.pagina ?? page, limite: data.limite ?? LIMIT }
    },
  })

  const { data: inventario = [] } = useQuery<InventarioOpt[]>({
    queryKey: ['inventario', 'for-kardex-ajuste'],
    queryFn: async () => { const { data } = await api.get('/inventario'); return data.data ?? [] },
  })

  const { data: bodegas = [] } = useQuery<Bodega[]>({
    queryKey: ['bodegas', 'for-kardex'],
    queryFn: async () => { const { data } = await api.get('/bodegas'); return data.data ?? [] },
  })

  const { data: productos = [] } = useQuery<ProductoOpt[]>({
    queryKey: ['productos', 'for-kardex-search'],
    queryFn: async () => {
      const { data } = await api.get('/productos?pagina=1&limite=500')
      return (data.data ?? []).map((p: { id_producto: number; codigo?: string; nombre: string }) => ({
        id_producto: p.id_producto,
        codigo: p.codigo ?? `PRD-${String(p.id_producto).padStart(5, '0')}`,
        nombre: p.nombre,
      }))
    },
  })

  const data = res?.data ?? []
  const total = res?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / LIMIT))
  const canSearch = Boolean(selectedProduct)

  const filteredProducts = useMemo(() => {
    const term = searchTerm.trim().toLowerCase()
    if (!term) return []
    return productos
      .filter((p) => p.nombre.toLowerCase().includes(term) || p.codigo.toLowerCase().includes(term))
      .slice(0, 8)
  }, [productos, searchTerm])

  const updateDropdownPos = () => {
    if (inputRef.current) {
      const rect = inputRef.current.getBoundingClientRect()
      setDropdownStyle({
        position: 'fixed',
        top: rect.bottom + 6,
        left: rect.left,
        width: rect.width,
        zIndex: 9999,
      })
    }
  }

  useEffect(() => {
    if (showSuggestions && filteredProducts.length > 0) {
      updateDropdownPos()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showSuggestions, searchTerm, filteredProducts.length])

  // Cerrar al hacer click fuera
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (inputRef.current && !inputRef.current.contains(e.target as Node)) {
        setShowSuggestions(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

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

  const handleBodegaChange = (value: string) => {
    setPage(1)
    setIdBodega(value)
  }

  const handleSearchChange = (value: string) => {
    setPage(1)
    setSearchTerm(value)
    setSelectedProduct(null)
    setShowSuggestions(true)
  }

  const chooseProduct = (product: ProductoOpt) => {
    setPage(1)
    setSelectedProduct(product)
    setSearchTerm(`${product.codigo} · ${product.nombre}`)
    setShowSuggestions(false)
  }

  const clearSearch = () => {
    setPage(1)
    setSearchTerm('')
    setSelectedProduct(null)
    setShowSuggestions(false)
  }

  const columns: Column<Kardex>[] = [
    { key: 'producto_nombre', label: 'Producto', render: (r) => (
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#4A00E0]/30 to-[#12C2E9]/30 flex items-center justify-center flex-shrink-0">
          <BookOpen size={13} strokeWidth={1.5} className="text-[#A29BFE]" />
        </div>
        <span className="font-medium text-white">{r.producto_nombre}</span>
      </div>
    )},
    { key: 'tercero_nombre', label: 'Proveedor/Cliente', render: (r) => (
      <div className="min-w-0">
        <p className="text-sm font-medium text-white truncate">
          {r.tercero_nombre ?? 'Sistema'}
        </p>
        <p className="text-xs text-white/45 truncate">
          {r.tercero_tipo ?? 'Sistema'}
        </p>
      </div>
    )},
    { key: 'sucursal_nombre', label: 'Sucursal', render: (r) => (
      <span className="text-white/70">{r.sucursal_nombre ?? 'Sin sucursal'}</span>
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
    { key: 'referencia_tipo', label: 'Documento', render: (r) => (
      <div className="min-w-0">
        <p className="text-sm font-medium text-white truncate">
          {formatearOrigenEntrada(r)}
        </p>
      </div>
    )},
    { key: 'cantidad', label: 'Cantidad', render: (r) => <span className="text-white">{r.cantidad}</span> },
    { key: 'costo_unitario', label: 'Costo unitario', render: (r) => <span className="text-white/85">{r.costo_unitario !== null && r.costo_unitario !== undefined ? formatearImporte(r.costo_unitario) : '—'}</span> },
    { key: 'costo_total', label: 'Costo total', render: (r) => <span className="text-white/85">{r.costo_total !== null && r.costo_total !== undefined ? formatearImporte(r.costo_total) : '—'}</span> },
    { key: 'saldo_anterior', label: 'Saldo ant.' },
    { key: 'saldo_actual', label: 'Existencia Final' },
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

      <div className="glass-card !p-4 mb-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Bodega</label>
            <select
              value={idBodega}
              onChange={(e) => handleBodegaChange(e.target.value)}
              className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none"
            >
              <option value="">Todas las bodegas</option>
              {bodegas.map((b) => (
                <option key={b.id_bodega} value={b.id_bodega}>
                  {b.codigo} · {b.nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="text-white/70 text-sm font-medium block mb-1.5">Buscar producto</label>
            <div className="relative">
              <Search size={16} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/35" />
              <input
                ref={inputRef}
                value={searchTerm}
                onChange={(e) => handleSearchChange(e.target.value)}
                onFocus={() => { setShowSuggestions(true); updateDropdownPos() }}
                placeholder="Código del producto o nombre"
                className="w-full glass-btn text-white placeholder:text-white/30 pl-9 pr-10 py-2.5 text-sm outline-none focus:border-[#6A11CB]/60"
              />
              {(searchTerm || selectedProduct) && (
                <button
                  type="button"
                  onClick={clearSearch}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
                  title="Limpiar producto"
                >
                  <X size={15} strokeWidth={1.5} />
                </button>
              )}

              {showSuggestions && !selectedProduct && filteredProducts.length > 0 && createPortal(
                <div
                  style={dropdownStyle}
                  className="max-h-72 overflow-y-auto overflow-x-hidden rounded-2xl border border-white/10 bg-[#0B1020]/98 backdrop-blur-xl shadow-2xl"
                >
                  {filteredProducts.map((product) => (
                    <button
                      type="button"
                      key={product.id_producto}
                      onMouseDown={(e) => {
                        e.preventDefault()
                        chooseProduct(product)
                      }}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-white/5 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">{product.nombre}</p>
                        <p className="text-xs text-white/40 font-mono">{product.codigo}</p>
                      </div>
                      <span className="text-xs text-[#A29BFE]">Seleccionar</span>
                    </button>
                  ))}
                </div>,
                document.body
              )}
            </div>
          </div>
        </div>

        <div className="mt-3 flex justify-end">
          <GlassButton
            variant="glass"
            size="sm"
            onClick={() => {
              setPage(1)
              setIdBodega('')
            }}
          >
            Limpiar bodega
          </GlassButton>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={canSearch ? data : []}
        isLoading={isLoading}
        error={error ? 'Error al cargar kardex' : null}
        keyExtractor={(r) => `${r.codigo}-${r.created_at}-${r.id_kardex}`}
        emptyMessage={canSearch ? 'Sin registros' : 'Busca y selecciona un producto para ver su kardex'}
      />

      {canSearch && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-white/50 text-sm">Página {page} de {totalPages} · {total} movimientos</p>
          <div className="flex gap-2">
            <GlassButton variant="glass" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>Anterior</GlassButton>
            <GlassButton variant="glass" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>Siguiente</GlassButton>
          </div>
        </div>
      )}

      <GlassModal open={modalOpen} onClose={() => setModalOpen(false)} title="Registrar ajuste manual">
        <form onSubmit={(e) => { e.preventDefault(); ajuste.mutate(form) }} className="space-y-4">
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Inventario *</label>
            <select value={form.id_inventario} onChange={set('id_inventario')} required
              className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none focus:border-[#6A11CB]/60">
              <option value="">Selecciona registro</option>
              {inventario.map((i) => (
                <option key={i.id_inventario} value={i.id_inventario}>
                  {i.codigo} · {i.producto_nombre} / {i.bodega_nombre}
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
