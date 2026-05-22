import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, Search, Plus, Minus, Trash2, CreditCard, CheckCircle, X } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { AuroraBg } from '../../components/ui/AuroraBg'
import { GlassCard } from '../../components/ui/GlassCard'
import { GlassButton } from '../../components/ui/GlassButton'
import api from '../../api/axios'

interface Producto { id_producto: number; nombre: string; precio_venta: number; codigo?: string }
interface CartItem extends Producto { cantidad: number }

export function POSPage() {
  const [search, setSearch]       = useState('')
  const [cart, setCart]           = useState<CartItem[]>([])
  const [loading, setLoading]     = useState(false)
  const [success, setSuccess]     = useState(false)
  const [error, setError]         = useState('')

  const { data: productos = [] } = useQuery<Producto[]>({
    queryKey: ['productos-pos'],
    queryFn: async () => {
      const { data } = await api.get('/productos?limite=100')
      return data.data ?? []
    },
  })

  const filtered = useMemo(() =>
    productos.filter((p) =>
      p.nombre.toLowerCase().includes(search.toLowerCase()) ||
      (p.codigo ?? '').toLowerCase().includes(search.toLowerCase())
    ), [productos, search])

  const addToCart = (prod: Producto) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.id_producto === prod.id_producto)
      if (existing) return prev.map((i) => i.id_producto === prod.id_producto ? { ...i, cantidad: i.cantidad + 1 } : i)
      return [...prev, { ...prod, cantidad: 1 }]
    })
  }

  const updateQty = (id: number, delta: number) => {
    setCart((prev) =>
      prev.map((i) => i.id_producto === id ? { ...i, cantidad: Math.max(1, i.cantidad + delta) } : i)
    )
  }

  const removeItem = (id: number) => setCart((prev) => prev.filter((i) => i.id_producto !== id))

  const total = cart.reduce((sum, i) => sum + i.precio_venta * i.cantidad, 0)

  const handleCobrar = async () => {
    if (!cart.length) return
    setError('')
    setLoading(true)
    try {
      await api.post('/ventas', {
        detalle: cart.map((i) => ({ id_producto: i.id_producto, cantidad: i.cantidad, precio_unitario: i.precio_venta })),
      })
      setSuccess(true)
      setCart([])
      setTimeout(() => setSuccess(false), 3000)
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { mensaje?: string } } })
        ?.response?.data?.mensaje ?? 'Error al procesar la venta'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="aurora-bg min-h-screen flex flex-col">
      <AuroraBg />

      {/* Header POS */}
      <header className="h-14 flex items-center justify-between px-6 border-b border-white/10 bg-white/[0.03] backdrop-blur-sm flex-shrink-0">
        <Link to="/dashboard" id="btn-pos-back"
          className="glass-btn px-3 py-1.5 flex items-center gap-2 text-sm">
          <ArrowLeft size={16} strokeWidth={1.5} /> Volver
        </Link>
        <h1 className="text-white font-semibold text-base flex items-center gap-2">
          <CreditCard size={18} strokeWidth={1.5} className="text-[#A29BFE]" />
          POS — Punto de Venta
        </h1>
        <div className="w-24" />
      </header>

      {/* Body */}
      <div className="flex-1 flex gap-4 p-4 overflow-hidden">

        {/* LEFT: Products */}
        <div className="flex-1 flex flex-col gap-3 min-w-0">
          {/* Search */}
          <GlassCard className="!p-3" animate={false}>
            <div className="relative">
              <Search size={16} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
              <input
                id="pos-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar producto por nombre o código…"
                className="w-full bg-transparent text-white placeholder:text-white/30 pl-9 pr-4 py-2 text-sm outline-none"
              />
            </div>
          </GlassCard>

          {/* Grid */}
          <div className="flex-1 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 content-start">
            {filtered.length === 0 ? (
              <div className="col-span-full text-center text-white/30 py-12 text-sm">
                {productos.length === 0 ? 'Conectando con el servidor…' : 'Sin resultados'}
              </div>
            ) : (
              filtered.map((p) => (
                <motion.button
                  key={p.id_producto}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => addToCart(p)}
                  className="glass-card-hover text-left flex flex-col gap-1 cursor-pointer"
                >
                  <div className="w-full h-16 rounded-xl bg-gradient-to-br from-[#6A11CB]/30 to-[#2575FC]/30
                                  flex items-center justify-center mb-1">
                    <span className="text-2xl">📦</span>
                  </div>
                  <p className="text-white text-xs font-medium line-clamp-2">{p.nombre}</p>
                  <p className="text-[#A29BFE] text-sm font-semibold">
                    Q{Number(p.precio_venta).toFixed(2)}
                  </p>
                </motion.button>
              ))
            )}
          </div>
        </div>

        {/* RIGHT: Cart */}
        <GlassCard className="w-80 flex-shrink-0 flex flex-col !p-0 overflow-hidden" animate={false}>
          <div className="px-4 py-3 border-b border-white/10">
            <h2 className="text-white font-semibold text-sm">Carrito ({cart.length})</h2>
          </div>

          {/* Items */}
          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
            <AnimatePresence>
              {cart.length === 0 ? (
                <p className="text-white/30 text-xs text-center py-8">Agrega productos al carrito</p>
              ) : (
                cart.map((item) => (
                  <motion.div
                    key={item.id_producto}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    className="flex items-center gap-2 bg-white/5 rounded-xl p-2"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-white text-xs font-medium truncate">{item.nombre}</p>
                      <p className="text-[#A29BFE] text-xs">Q{Number(item.precio_venta).toFixed(2)}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => updateQty(item.id_producto, -1)}
                        className="glass-btn !p-1 !rounded-lg"><Minus size={12} strokeWidth={1.5} /></button>
                      <span className="text-white text-xs w-5 text-center">{item.cantidad}</span>
                      <button onClick={() => updateQty(item.id_producto, 1)}
                        className="glass-btn !p-1 !rounded-lg"><Plus size={12} strokeWidth={1.5} /></button>
                    </div>
                    <button onClick={() => removeItem(item.id_producto)}
                      className="text-red-400/60 hover:text-red-400 transition-colors">
                      <Trash2 size={13} strokeWidth={1.5} />
                    </button>
                  </motion.div>
                ))
              )}
            </AnimatePresence>
          </div>

          {/* Footer */}
          <div className="px-4 py-4 border-t border-white/10 space-y-3">
            <div className="flex justify-between text-white/60 text-sm">
              <span>Subtotal</span><span>Q{total.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-white font-semibold text-lg">
              <span>Total</span><span>Q{total.toFixed(2)}</span>
            </div>

            {error && (
              <p className="text-red-400 text-xs bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2 flex gap-1">
                <X size={12} className="flex-shrink-0 mt-0.5" />{error}
              </p>
            )}

            <AnimatePresence>
              {success && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="text-green-400 text-xs bg-green-500/10 border border-green-500/20 rounded-xl px-3 py-2 flex gap-1">
                  <CheckCircle size={12} className="flex-shrink-0 mt-0.5" />Venta registrada exitosamente
                </motion.div>
              )}
            </AnimatePresence>

            <GlassButton
              id="btn-cobrar"
              variant="primary"
              size="lg"
              loading={loading}
              onClick={handleCobrar}
              disabled={!cart.length}
              className="w-full"
            >
              <CreditCard size={16} strokeWidth={1.5} />
              Cobrar Q{total.toFixed(2)}
            </GlassButton>
          </div>
        </GlassCard>
      </div>
    </div>
  )
}
