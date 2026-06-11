import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Search, Plus, Minus, Trash2, CreditCard } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AuroraBg } from '../../components/ui/AuroraBg'
import { GlassCard } from '../../components/ui/GlassCard'
import { GlassButton } from '../../components/ui/GlassButton'
import { GlassModal } from '../../components/ui/GlassModal'
import { AddressAutocomplete } from '../../components/ui/AddressAutocomplete'
import { useAuthStore } from '../../store/auth.store'
import type { NominatimResult } from '../../services/nominatim.service'
import api from '../../api/axios'

interface Producto {
  id_producto: number
  nombre: string
  precio_venta: number
  precio_costo: number
}

interface Cliente {
  id_cliente: number
  nombre: string
  apellido: string
  direccion: string | null
  sobrenombre: string | null
  latitud: number | null
  longitud: number | null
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

interface VentaOrigen {
  id_venta: number
  id_cliente: number
  id_sucursal: number
  tipo_documento: 'fcf' | 'ccf' | 'nce'
  cliente_nombre: string
  cliente_apellido: string
  numero_control: string | null
  codigo_generacion: string | null
  estado: string
}

interface CartItem extends Producto {
  cantidad: number
}

type TipoDocumentoVenta = 'fcf' | 'ccf' | 'nce'

const roundMoney = (value: number): number => Number(value.toFixed(2))
const tipoDocumentoLabel = (tipo: TipoDocumentoVenta) => {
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
const numeroDocumentoVenta = (venta: { numero_control: string | null; codigo_generacion: string | null }) =>
  venta.numero_control ?? venta.codigo_generacion ?? 'Sin documento'

export function POSPage() {
  const qc = useQueryClient()
  const { usuario } = useAuthStore()
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState<CartItem[]>([])
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [result, setResult] = useState<{ documento: string; total: number } | null>(null)
  const [clienteSearch, setClienteSearch] = useState('')
  const [clienteDropdownOpen, setClienteDropdownOpen] = useState(false)
  const [error, setError] = useState('')
  const [checkout, setCheckout] = useState({
    id_cliente: '',
    id_bodega: '',
    tipo_documento: 'fcf' as TipoDocumentoVenta,
    documento_origen_id: '',
    direccion_entrega: '',
    latitud: null as number | null,
    longitud: null as number | null,
    lugar_legible: null as string | null,
    id_sucursal: usuario?.id_sucursal ? String(usuario.id_sucursal) : '',
  })

  const { data: productos = [] } = useQuery<Producto[]>({
    queryKey: ['productos-pos'],
    queryFn: async () => {
      const { data } = await api.get('/productos?limite=100')
      return data.data ?? []
    },
  })
  const { data: clientes = [] } = useQuery<Cliente[]>({
    queryKey: ['clientes-pos'],
    queryFn: async () => {
      const { data } = await api.get('/clientes')
      return data.data ?? []
    },
  })
  const { data: ventasOrigen = [] } = useQuery<VentaOrigen[]>({
    queryKey: ['ventas-pos-origen'],
    queryFn: async () => {
      const { data } = await api.get('/ventas?pagina=1&limite=500')
      return (data.data ?? []).filter((venta: VentaOrigen) => venta.tipo_documento !== 'nce' && venta.estado === 'completada')
    },
  })
  const { data: bodegas = [] } = useQuery<Bodega[]>({
    queryKey: ['bodegas-pos'],
    queryFn: async () => {
      const { data } = await api.get('/bodegas')
      return data.data ?? []
    },
  })
  const { data: sucursales = [] } = useQuery<Sucursal[]>({
    queryKey: ['sucursales-pos'],
    queryFn: async () => {
      const { data } = await api.get('/sucursales')
      return data.data ?? []
    },
  })

  const filteredProducts = useMemo(
    () => productos.filter((p) => p.nombre.toLowerCase().includes(search.toLowerCase())),
    [productos, search]
  )
  const filteredClientes = useMemo(
    () => clientes.filter((c) => `${c.nombre} ${c.apellido} ${c.sobrenombre ?? ''} ${c.direccion ?? ''}`.toLowerCase().includes(clienteSearch.toLowerCase())),
    [clientes, clienteSearch]
  )
  const clienteSeleccionado = useMemo(
    () => clientes.find((c) => c.id_cliente === Number(checkout.id_cliente)) ?? null,
    [clientes, checkout.id_cliente]
  )
  const ventaOrigenSeleccionada = useMemo(
    () => ventasOrigen.find((v) => v.id_venta === Number(checkout.documento_origen_id)) ?? null,
    [ventasOrigen, checkout.documento_origen_id]
  )

  useEffect(() => {
    if (checkout.tipo_documento === 'nce' && ventaOrigenSeleccionada) {
      setClienteSearch(`${ventaOrigenSeleccionada.cliente_nombre} ${ventaOrigenSeleccionada.cliente_apellido}`)
      setClienteDropdownOpen(false)
    }
  }, [checkout.tipo_documento, ventaOrigenSeleccionada])

  const aplicarClienteCheckout = (cliente: Cliente | null) => {
    setCheckout((s) => ({
      ...s,
      id_cliente: cliente ? String(cliente.id_cliente) : '',
      direccion_entrega: cliente?.direccion ?? '',
      latitud: cliente?.latitud ?? null,
      longitud: cliente?.longitud ?? null,
      lugar_legible: cliente ? (cliente.sobrenombre ?? cliente.direccion ?? null) : null,
    }))
  }

  const totalBase = useMemo(
    () => roundMoney(cart.reduce((sum, i) => sum + i.precio_venta * i.cantidad, 0)),
    [cart]
  )

  const importesVista = useMemo(() => {
    if (totalBase <= 0) {
      return { subtotal: 0, iva: 0, retencion: 0, totalPagar: 0 }
    }

    if (checkout.tipo_documento === 'nce') {
      if (!ventaOrigenSeleccionada) {
        return { subtotal: 0, iva: 0, retencion: 0, totalPagar: 0 }
      }

      const esCCF = ventaOrigenSeleccionada.tipo_documento === 'ccf'
      const subtotalBase = esCCF ? totalBase : roundMoney(totalBase / 1.13)
      const ivaBase = roundMoney(subtotalBase * 0.13)
      const retencionBase = esCCF && subtotalBase >= 100 && clienteSeleccionado?.agente_retencion ? roundMoney(subtotalBase * 0.01) : 0

      return {
        subtotal: roundMoney(-subtotalBase),
        iva: roundMoney(-ivaBase),
        retencion: roundMoney(-retencionBase),
        totalPagar: roundMoney(-(subtotalBase + ivaBase - retencionBase)),
      }
    }

    if (checkout.tipo_documento === 'ccf') {
      const subtotal = totalBase
      const iva = roundMoney(subtotal * 0.13)
      const retencion = subtotal >= 100 && clienteSeleccionado?.agente_retencion ? roundMoney(subtotal * 0.01) : 0
      return { subtotal, iva, retencion, totalPagar: roundMoney(subtotal + iva - retencion) }
    }

    const subtotal = roundMoney(totalBase / 1.13)
    const iva = roundMoney(subtotal * 0.13)
    return { subtotal, iva, retencion: 0, totalPagar: roundMoney(totalBase) }
  }, [clienteSeleccionado?.agente_retencion, checkout.tipo_documento, totalBase, ventaOrigenSeleccionada])

  const cobrar = useMutation({
    mutationFn: async () => {
      const detalle = cart.map((i) => ({
        id_producto: i.id_producto,
        cantidad: i.cantidad,
        precio_unitario: i.precio_venta,
        costo_unitario: i.precio_costo,
      }))

      const payload = {
        id_cliente: Number(checkout.id_cliente),
        id_sucursal: Number(checkout.id_sucursal),
        id_bodega: Number(checkout.id_bodega),
        tipo_documento: checkout.tipo_documento,
        documento_origen_id: checkout.tipo_documento === 'nce' && checkout.documento_origen_id ? Number(checkout.documento_origen_id) : null,
        direccion_entrega: checkout.tipo_documento === 'nce' ? null : checkout.direccion_entrega,
        latitud: checkout.tipo_documento === 'nce' ? null : checkout.latitud,
        longitud: checkout.tipo_documento === 'nce' ? null : checkout.longitud,
        lugar_legible: checkout.tipo_documento === 'nce' ? null : checkout.lugar_legible,
        detalle,
      }

      return api.post('/ventas', payload)
    },
    onSuccess: (res) => {
      const venta = res.data?.data
      setResult({
        documento: venta?.numero_control ?? venta?.codigo_generacion ?? 'Sin documento',
        total: Number(venta?.total_pagar ?? venta?.total ?? totalBase),
      })
      setCheckoutOpen(false)
      qc.invalidateQueries({ queryKey: ['ventas'] })
      qc.invalidateQueries({ queryKey: ['inventario'] })
      setError('')
    },
    onError: (e: unknown) => setError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'No se pudo registrar la venta'),
  })

  const addToCart = (prod: Producto) => {
    setCart((prev) => {
      const found = prev.find((i) => i.id_producto === prod.id_producto)
      if (found) {
        return prev.map((i) => (i.id_producto === prod.id_producto ? { ...i, cantidad: i.cantidad + 1 } : i))
      }
      return [...prev, { ...prod, cantidad: 1 }]
    })
  }

  const updateQty = (id: number, delta: number) => {
    setCart((prev) => prev.map((i) => (i.id_producto === id ? { ...i, cantidad: Math.max(1, i.cantidad + delta) } : i)))
  }

  const removeItem = (id: number) => setCart((prev) => prev.filter((i) => i.id_producto !== id))

  const openCheckout = () => {
    setError('')
    if (!cart.length) return
    setCheckoutOpen(true)
  }

  const handleConfirmCobro = () => {
    setError('')

    if (!checkout.id_bodega || !checkout.id_sucursal) {
      setError('Completa bodega y sucursal')
      return
    }

    if (checkout.tipo_documento === 'nce' && !checkout.documento_origen_id) {
      setError('Selecciona el documento de origen')
      return
    }

    if (checkout.tipo_documento !== 'nce' && (!checkout.id_cliente || !checkout.direccion_entrega)) {
      setError('Completa cliente y direccion de entrega')
      return
    }

    cobrar.mutate()
  }

  const resetNuevaVenta = () => {
    setCart([])
    setCheckout({
      id_cliente: '',
      id_bodega: '',
      tipo_documento: 'fcf',
      documento_origen_id: '',
      direccion_entrega: '',
      latitud: null,
      longitud: null,
      lugar_legible: null,
      id_sucursal: usuario?.id_sucursal ? String(usuario.id_sucursal) : '',
    })
    setClienteSearch('')
    setResult(null)
  }

  return (
    <div className="aurora-bg h-screen flex flex-col overflow-hidden">
      <AuroraBg />
      <header className="h-14 flex items-center justify-between gap-2 px-3 sm:px-6 border-b border-white/10 bg-white/[0.03] backdrop-blur-sm flex-shrink-0">
        <Link to="/dashboard" className="glass-btn px-3 py-1.5 flex items-center gap-2 text-sm">
          <ArrowLeft size={16} strokeWidth={1.5} /> Volver
        </Link>
        <h1 className="text-white font-semibold text-sm sm:text-base flex items-center gap-2 min-w-0">
          <CreditCard size={18} strokeWidth={1.5} className="text-[#A29BFE]" />
          <span className="truncate">POS - Punto de Venta</span>
        </h1>
        <div className="hidden sm:block w-24" />
      </header>

      <div className="flex-1 flex flex-col lg:flex-row gap-4 p-3 sm:p-4 overflow-hidden">
        <div className="flex-1 flex flex-col gap-3 min-w-0 min-h-0">
          <GlassCard className="!p-3" animate={false}>
            <div className="relative">
              <Search size={16} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar producto..."
                className="w-full bg-transparent text-white placeholder:text-white/30 pl-9 pr-4 py-2 text-sm outline-none"
              />
            </div>
          </GlassCard>

          <div className="flex-1 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 content-start">
            {filteredProducts.map((p) => (
              <motion.button
                key={p.id_producto}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => addToCart(p)}
                className="glass-card-hover text-left flex flex-col gap-1 cursor-pointer"
              >
                <div className="w-full h-16 rounded-xl bg-gradient-to-br from-[#6A11CB]/30 to-[#2575FC]/30 flex items-center justify-center mb-1">
                  <span className="text-xl">□</span>
                </div>
                <p className="text-white text-xs font-medium line-clamp-2">{p.nombre}</p>
                <p className="text-[#A29BFE] text-sm font-semibold">${Number(p.precio_venta).toFixed(2)}</p>
              </motion.button>
            ))}
          </div>
        </div>

        <GlassCard className="w-full lg:w-80 max-h-[42vh] lg:max-h-none flex-shrink-0 flex flex-col !p-0 overflow-hidden" animate={false}>
          <div className="px-4 py-3 border-b border-white/10">
            <h2 className="text-white font-semibold text-sm">Carrito ({cart.length})</h2>
          </div>
          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
            {cart.length === 0 ? (
              <p className="text-white/30 text-xs text-center py-8">Agrega productos al carrito</p>
            ) : (
              cart.map((item) => (
                <div key={item.id_producto} className="flex items-center gap-2 bg-white/5 rounded-xl p-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-xs font-medium truncate">{item.nombre}</p>
                    <p className="text-[#A29BFE] text-xs">${Number(item.precio_venta).toFixed(2)}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => updateQty(item.id_producto, -1)} className="glass-btn !p-1 !rounded-lg">
                      <Minus size={12} strokeWidth={1.5} />
                    </button>
                    <span className="text-white text-xs w-5 text-center">{item.cantidad}</span>
                    <button onClick={() => updateQty(item.id_producto, 1)} className="glass-btn !p-1 !rounded-lg">
                      <Plus size={12} strokeWidth={1.5} />
                    </button>
                  </div>
                  <button onClick={() => removeItem(item.id_producto)} className="text-red-400/60 hover:text-red-400">
                    <Trash2 size={13} strokeWidth={1.5} />
                  </button>
                </div>
              ))
            )}
          </div>
          <div className="px-4 py-4 border-t border-white/10 space-y-3">
            <div className="flex justify-between text-white/60 text-sm">
              <span>Subtotal</span>
              <span>${totalBase.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-white font-semibold text-lg">
              <span>Total</span>
              <span>${totalBase.toFixed(2)}</span>
            </div>
            <GlassButton variant="primary" size="lg" onClick={openCheckout} disabled={!cart.length} className="w-full">
              <CreditCard size={16} strokeWidth={1.5} /> Cobrar ${totalBase.toFixed(2)}
            </GlassButton>
          </div>
        </GlassCard>
      </div>

      <GlassModal open={checkoutOpen} onClose={() => setCheckoutOpen(false)} title="Confirmar venta" maxWidth="max-w-2xl">
        <div className="space-y-4">
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Cliente *</label>
            <div className="relative">
              <input
                value={checkout.tipo_documento === 'nce' && ventaOrigenSeleccionada
                  ? `${ventaOrigenSeleccionada.cliente_nombre} ${ventaOrigenSeleccionada.cliente_apellido}`
                  : clienteSearch}
                onChange={(e) => {
                  setClienteSearch(e.target.value)
                  setCheckout((s) => ({ ...s, id_cliente: '' }))
                  setClienteDropdownOpen(true)
                }}
                onFocus={() => setClienteDropdownOpen(true)}
                onBlur={() => window.setTimeout(() => setClienteDropdownOpen(false), 120)}
                placeholder="Escribe para buscar..."
                disabled={checkout.tipo_documento === 'nce'}
                className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none placeholder:text-white/30 disabled:opacity-60"
              />
              {clienteDropdownOpen && checkout.tipo_documento !== 'nce' && filteredClientes.length > 0 ? (
                <div className="absolute left-0 right-0 top-full mt-2 z-[60] max-h-56 overflow-y-auto rounded-2xl border border-white/10 bg-[#2d2654] shadow-2xl">
                  {filteredClientes.slice(0, 6).map((c) => (
                    <button
                      key={c.id_cliente}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        aplicarClienteCheckout(c)
                        setClienteSearch(`${c.nombre} ${c.apellido}`)
                        setClienteDropdownOpen(false)
                      }}
                      className="flex w-full items-center justify-between px-4 py-3 text-left text-sm text-white/80 hover:bg-white/8"
                    >
                      <span>{c.nombre} {c.apellido}{c.sobrenombre ? ` - ${c.sobrenombre}` : ''}</span>
                      {c.agente_retencion ? <span className="text-xs text-[#A29BFE]">Agente</span> : null}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Tipo de documento *</label>
            <select
              value={checkout.tipo_documento}
              onChange={(e) => setCheckout((s) => ({
                ...s,
                tipo_documento: e.target.value as TipoDocumentoVenta,
                documento_origen_id: e.target.value === 'nce' ? s.documento_origen_id : '',
              }))}
              className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none"
            >
              <option value="fcf">Factura de Consumidor Final</option>
              <option value="ccf">Comprobante de Credito Fiscal</option>
              <option value="nce">Nota de Credito Electronica</option>
            </select>
          </div>

          {checkout.tipo_documento === 'nce' ? (
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Documento de origen *</label>
              <select
                value={checkout.documento_origen_id}
                onChange={(e) => setCheckout((s) => {
                  const ventaOrigen = ventasOrigen.find((v) => String(v.id_venta) === e.target.value) ?? null
                  const clienteOrigen = ventaOrigen ? clientes.find((c) => c.id_cliente === ventaOrigen.id_cliente) ?? null : null
                  return {
                    ...s,
                    documento_origen_id: e.target.value,
                    id_cliente: ventaOrigen ? String(ventaOrigen.id_cliente) : s.id_cliente,
                    id_sucursal: ventaOrigen ? String(ventaOrigen.id_sucursal) : s.id_sucursal,
                    direccion_entrega: clienteOrigen?.direccion ?? '',
                    latitud: clienteOrigen?.latitud ?? null,
                    longitud: clienteOrigen?.longitud ?? null,
                    lugar_legible: clienteOrigen ? (clienteOrigen.sobrenombre ?? clienteOrigen.direccion ?? null) : null,
                  }
                })}
                className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none"
              >
                <option value="">Selecciona documento de origen</option>
                {ventasOrigen.map((venta) => (
                  <option key={venta.id_venta} value={venta.id_venta}>
                    {numeroDocumentoVenta(venta)} - {venta.cliente_nombre} {venta.cliente_apellido} - {tipoDocumentoLabel(venta.tipo_documento)}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {checkout.tipo_documento === 'ccf' && clienteSeleccionado?.agente_retencion ? (
            <p className="text-xs text-[#A29BFE] mt-1">Cliente agente de retencion</p>
          ) : null}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Bodega *</label>
              <select value={checkout.id_bodega} onChange={(e) => setCheckout((s) => ({ ...s, id_bodega: e.target.value }))} className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
                <option value="">Selecciona bodega</option>
                {bodegas.map((b) => <option key={b.id_bodega} value={b.id_bodega}>{b.nombre}</option>)}
              </select>
            </div>
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Sucursal *</label>
              {usuario?.id_sucursal ? (
                <input
                  value={sucursales.find((s) => s.id_sucursal === usuario.id_sucursal)?.nombre ?? 'Sucursal asignada'}
                  disabled
                  className="w-full glass-btn text-white/70 px-3 py-2.5 text-sm outline-none"
                />
              ) : (
                <select value={checkout.id_sucursal} onChange={(e) => setCheckout((s) => ({ ...s, id_sucursal: e.target.value }))} className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
                  <option value="">Selecciona sucursal</option>
                  {sucursales.map((s) => <option key={s.id_sucursal} value={s.id_sucursal}>{s.nombre}</option>)}
                </select>
              )}
            </div>
          </div>

          {checkout.tipo_documento !== 'nce' ? (
              <AddressAutocomplete
              label="Direccion de entrega"
              required
              value={checkout.direccion_entrega}
              onChange={(value) => setCheckout((s) => ({
                ...s,
                direccion_entrega: value,
                latitud: null,
                longitud: null,
                lugar_legible: null,
              }))}
              placeholder="Buscar direccion..."
              onSelect={(result: NominatimResult) => setCheckout((s) => ({
                ...s,
                direccion_entrega: result.display_name,
                latitud: Number(result.lat),
                longitud: Number(result.lon),
                lugar_legible: result.display_name,
              }))}
            />
          ) : (
            <div className="glass-card !p-4">
              <p className="text-white/70 text-sm">La nota de credito usa el documento de origen y no requiere direccion de entrega.</p>
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="glass-card !p-3">
              <p className="text-white/50 text-xs uppercase">Subtotal</p>
              <p className="text-white font-semibold mt-1">${importesVista.subtotal.toFixed(2)}</p>
            </div>
            <div className="glass-card !p-3">
              <p className="text-white/50 text-xs uppercase">IVA</p>
              <p className="text-white font-semibold mt-1">${importesVista.iva.toFixed(2)}</p>
            </div>
            <div className="glass-card !p-3">
              <p className="text-white/50 text-xs uppercase">Retencion</p>
              <p className="text-white font-semibold mt-1">${importesVista.retencion.toFixed(2)}</p>
            </div>
            <div className="glass-card !p-3">
              <p className="text-white/50 text-xs uppercase">Total a pagar</p>
              <p className="text-white font-semibold mt-1">${importesVista.totalPagar.toFixed(2)}</p>
            </div>
          </div>

          {error && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{error}</p>}
          <div className="flex gap-3">
            <GlassButton variant="glass" className="flex-1" onClick={() => setCheckoutOpen(false)}>Cancelar</GlassButton>
            <GlassButton variant="primary" className="flex-1" onClick={handleConfirmCobro} loading={cobrar.isPending}>Confirmar cobro</GlassButton>
          </div>
        </div>
      </GlassModal>

      <GlassModal open={!!result} onClose={() => setResult(null)} title="Venta registrada">
        <div className="space-y-4">
          <p className="text-white/70 text-sm">Documento de venta: <span className="text-white font-semibold">{result?.documento}</span></p>
          <p className="text-white/70 text-sm">Total: <span className="text-white font-semibold">${Number(result?.total ?? 0).toFixed(2)}</span></p>
          <GlassButton variant="primary" className="w-full" onClick={resetNuevaVenta}>Nueva Venta</GlassButton>
        </div>
      </GlassModal>
    </div>
  )
}
