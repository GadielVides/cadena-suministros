import { useMemo, useState } from 'react'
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
interface Cliente { id_cliente: number; nombre: string; apellido: string }
interface Bodega { id_bodega: number; nombre: string }
interface Sucursal { id_sucursal: number; nombre: string }
interface CartItem extends Producto { cantidad: number }

export function POSPage() {
  const qc = useQueryClient()
  const { usuario } = useAuthStore()
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState<CartItem[]>([])
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [result, setResult] = useState<{ documento: string; total: number } | null>(null)
  const [clienteSearch, setClienteSearch] = useState('')
  const [error, setError] = useState('')
  const [checkout, setCheckout] = useState({
    id_cliente: '',
    id_bodega: '',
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
    queryFn: async () => { const { data } = await api.get('/clientes'); return data.data ?? [] },
  })
  const { data: bodegas = [] } = useQuery<Bodega[]>({
    queryKey: ['bodegas-pos'],
    queryFn: async () => { const { data } = await api.get('/bodegas'); return data.data ?? [] },
  })
  const { data: sucursales = [] } = useQuery<Sucursal[]>({
    queryKey: ['sucursales-pos'],
    queryFn: async () => { const { data } = await api.get('/sucursales'); return data.data ?? [] },
  })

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
        direccion_entrega: checkout.direccion_entrega,
        latitud: checkout.latitud,
        longitud: checkout.longitud,
        lugar_legible: checkout.lugar_legible,
        detalle,
      }
      return api.post('/ventas', payload)
    },
    onSuccess: (res) => {
      const venta = res.data?.data
      setResult({
        documento: venta?.numero_control ?? venta?.codigo_generacion ?? 'Sin documento',
        total: Number(venta?.total ?? total),
      })
      setCheckoutOpen(false)
      qc.invalidateQueries({ queryKey: ['ventas'] })
      qc.invalidateQueries({ queryKey: ['inventario'] })
      setError('')
    },
    onError: (e: unknown) => setError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'No se pudo registrar la venta'),
  })

  const filteredProducts = useMemo(() => productos.filter((p) => p.nombre.toLowerCase().includes(search.toLowerCase())), [productos, search])
  const filteredClientes = useMemo(() => clientes.filter((c) => `${c.nombre} ${c.apellido}`.toLowerCase().includes(clienteSearch.toLowerCase())), [clientes, clienteSearch])

  const addToCart = (prod: Producto) => {
    setCart((prev) => {
      const found = prev.find((i) => i.id_producto === prod.id_producto)
      if (found) return prev.map((i) => i.id_producto === prod.id_producto ? { ...i, cantidad: i.cantidad + 1 } : i)
      return [...prev, { ...prod, cantidad: 1 }]
    })
  }
  const updateQty = (id: number, delta: number) => {
    setCart((prev) => prev.map((i) => i.id_producto === id ? { ...i, cantidad: Math.max(1, i.cantidad + delta) } : i))
  }
  const removeItem = (id: number) => setCart((prev) => prev.filter((i) => i.id_producto !== id))
  const total = useMemo(() => cart.reduce((sum, i) => sum + i.precio_venta * i.cantidad, 0), [cart])

  const openCheckout = () => {
    setError('')
    if (!cart.length) return
    setCheckoutOpen(true)
  }

  const handleConfirmCobro = () => {
    setError('')
    if (!checkout.id_cliente || !checkout.id_bodega || !checkout.direccion_entrega || !checkout.id_sucursal) {
      setError('Completa cliente, bodega, sucursal y direccion de entrega')
      return
    }
    cobrar.mutate()
  }

  const resetNuevaVenta = () => {
    setCart([])
    setCheckout({
      id_cliente: '',
      id_bodega: '',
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
    <div className="aurora-bg min-h-screen flex flex-col">
      <AuroraBg />
      <header className="h-14 flex items-center justify-between px-6 border-b border-white/10 bg-white/[0.03] backdrop-blur-sm flex-shrink-0">
        <Link to="/dashboard" className="glass-btn px-3 py-1.5 flex items-center gap-2 text-sm">
          <ArrowLeft size={16} strokeWidth={1.5} /> Volver
        </Link>
        <h1 className="text-white font-semibold text-base flex items-center gap-2">
          <CreditCard size={18} strokeWidth={1.5} className="text-[#A29BFE]" />
          POS - Punto de Venta
        </h1>
        <div className="w-24" />
      </header>

      <div className="flex-1 flex gap-4 p-4 overflow-hidden">
        <div className="flex-1 flex flex-col gap-3 min-w-0">
          <GlassCard className="!p-3" animate={false}>
            <div className="relative">
              <Search size={16} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar producto..." className="w-full bg-transparent text-white placeholder:text-white/30 pl-9 pr-4 py-2 text-sm outline-none" />
            </div>
          </GlassCard>
          <div className="flex-1 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 content-start">
            {filteredProducts.map((p) => (
              <motion.button key={p.id_producto} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={() => addToCart(p)} className="glass-card-hover text-left flex flex-col gap-1 cursor-pointer">
                <div className="w-full h-16 rounded-xl bg-gradient-to-br from-[#6A11CB]/30 to-[#2575FC]/30 flex items-center justify-center mb-1">
                  <span className="text-xl">□</span>
                </div>
                <p className="text-white text-xs font-medium line-clamp-2">{p.nombre}</p>
                <p className="text-[#A29BFE] text-sm font-semibold">${Number(p.precio_venta).toFixed(2)}</p>
              </motion.button>
            ))}
          </div>
        </div>

        <GlassCard className="w-80 flex-shrink-0 flex flex-col !p-0 overflow-hidden" animate={false}>
          <div className="px-4 py-3 border-b border-white/10">
            <h2 className="text-white font-semibold text-sm">Carrito ({cart.length})</h2>
          </div>
          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
            {cart.length === 0 ? <p className="text-white/30 text-xs text-center py-8">Agrega productos al carrito</p> : cart.map((item) => (
              <div key={item.id_producto} className="flex items-center gap-2 bg-white/5 rounded-xl p-2">
                <div className="flex-1 min-w-0">
                  <p className="text-white text-xs font-medium truncate">{item.nombre}</p>
                  <p className="text-[#A29BFE] text-xs">${Number(item.precio_venta).toFixed(2)}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => updateQty(item.id_producto, -1)} className="glass-btn !p-1 !rounded-lg"><Minus size={12} strokeWidth={1.5} /></button>
                  <span className="text-white text-xs w-5 text-center">{item.cantidad}</span>
                  <button onClick={() => updateQty(item.id_producto, 1)} className="glass-btn !p-1 !rounded-lg"><Plus size={12} strokeWidth={1.5} /></button>
                </div>
                <button onClick={() => removeItem(item.id_producto)} className="text-red-400/60 hover:text-red-400"><Trash2 size={13} strokeWidth={1.5} /></button>
              </div>
            ))}
          </div>
          <div className="px-4 py-4 border-t border-white/10 space-y-3">
            <div className="flex justify-between text-white/60 text-sm"><span>Subtotal</span><span>${total.toFixed(2)}</span></div>
            <div className="flex justify-between text-white font-semibold text-lg"><span>Total</span><span>${total.toFixed(2)}</span></div>
            <GlassButton variant="primary" size="lg" onClick={openCheckout} disabled={!cart.length} className="w-full">
              <CreditCard size={16} strokeWidth={1.5} /> Cobrar ${total.toFixed(2)}
            </GlassButton>
          </div>
        </GlassCard>
      </div>

      <GlassModal open={checkoutOpen} onClose={() => setCheckoutOpen(false)} title="Confirmar venta" maxWidth="max-w-2xl">
        <div className="space-y-4">
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Buscar cliente</label>
            <input value={clienteSearch} onChange={(e) => setClienteSearch(e.target.value)} placeholder="Nombre del cliente..." className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none placeholder:text-white/30" />
          </div>
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Cliente *</label>
            <select value={checkout.id_cliente} onChange={(e) => setCheckout((s) => ({ ...s, id_cliente: e.target.value }))} className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
              <option value="">Selecciona cliente</option>
              {filteredClientes.map((c) => <option key={c.id_cliente} value={c.id_cliente}>{c.nombre} {c.apellido}</option>)}
            </select>
          </div>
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
                <input value={sucursales.find((s) => s.id_sucursal === usuario.id_sucursal)?.nombre ?? 'Sucursal asignada'} disabled className="w-full glass-btn text-white/70 px-3 py-2.5 text-sm outline-none" />
              ) : (
                <select value={checkout.id_sucursal} onChange={(e) => setCheckout((s) => ({ ...s, id_sucursal: e.target.value }))} className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none">
                  <option value="">Selecciona sucursal</option>
                  {sucursales.map((s) => <option key={s.id_sucursal} value={s.id_sucursal}>{s.nombre}</option>)}
                </select>
              )}
            </div>
          </div>
          <AddressAutocomplete
            label="Dirección de entrega"
            required
            value={checkout.direccion_entrega}
            onChange={(value) => setCheckout((s) => ({
              ...s,
              direccion_entrega: value,
              latitud: null,
              longitud: null,
              lugar_legible: null,
            }))}
            placeholder="Buscar dirección..."
            onSelect={(result: NominatimResult) => setCheckout((s) => ({
              ...s,
              direccion_entrega: result.display_name,
              latitud: Number(result.lat),
              longitud: Number(result.lon),
              lugar_legible: result.display_name,
            }))}
          />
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
