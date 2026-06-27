import { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Boxes, Search } from 'lucide-react'
import { PageTitle } from '../../components/ui/PageTitle'
import { GlassButton } from '../../components/ui/GlassButton'
import { GlassModal } from '../../components/ui/GlassModal'
import { DataTable, Column } from '../../components/ui/DataTable'
import api from '../../api/axios'

interface Inventario {
  id_inventario: number
  id_bodega: number
  id_producto: number
  cantidad: number
  stock_minimo: number
  stock_maximo: number
  bodega_nombre: string
  producto_nombre: string
  codigo?: string
}

interface Opcion {
  id_bodega?: number
  id_producto?: number
  id_categoria?: number
  nombre: string
  codigo?: string
}

interface Categoria {
  id_categoria: number
  nombre: string
}

interface InvForm {
  id_bodega: string
  id_producto: string
  stock_minimo: string
  stock_maximo: string
}

const EMPTY: InvForm = { id_bodega: '', id_producto: '', stock_minimo: '0', stock_maximo: '0' }

export function InventarioPage() {
  const qc = useQueryClient()
  const [modal, setModal] = useState<{ open: boolean; editing: Inventario | null }>({ open: false, editing: null })
  const [detailModal, setDetailModal] = useState<{ open: boolean; producto_id: number | null; producto_nombre: string }>({ open: false, producto_id: null, producto_nombre: '' })
  const [form, setForm] = useState<InvForm>(EMPTY)
  const [apiError, setApiError] = useState('')
  const [search, setSearch] = useState('')
  const [categoriaFilter, setCategoriaFilter] = useState('')
  const [bodegaFilter, setBodegaFilter] = useState('')
  const [cantidadOrder, setCantidadOrder] = useState<'none' | 'asc' | 'desc'>('none')

  const { data: inventario = [], isLoading, error } = useQuery<Inventario[]>({
    queryKey: ['inventario'],
    queryFn: async () => { const { data } = await api.get('/inventario'); return data.data ?? [] },
  })

  const { data: bodegas = [] } = useQuery<Opcion[]>({
    queryKey: ['bodegas', 'for-inventario'],
    queryFn: async () => { const { data } = await api.get('/bodegas'); return data.data ?? [] },
  })

  const { data: productos = [] } = useQuery<Opcion[]>({
    queryKey: ['productos', 'for-inventario'],
    queryFn: async () => {
      const { data } = await api.get('/productos?pagina=1&limite=500')
      return data.data ?? []
    },
  })

  const { data: categorias = [] } = useQuery<Categoria[]>({
    queryKey: ['categorias', 'for-inventario-filter'],
    queryFn: async () => { const { data } = await api.get('/categorias'); return data.data ?? [] },
  })

  const {
    data: detailInventario = [],
    isLoading: isDetailLoading,
    error: detailError,
  } = useQuery<Inventario[]>({
    queryKey: ['inventario', 'producto', detailModal.producto_id],
    queryFn: async () => {
      const { data } = await api.get(`/inventario/producto/${detailModal.producto_id}`)
      return data.data ?? []
    },
    enabled: detailModal.open && detailModal.producto_id !== null,
  })

  const save = useMutation({
    mutationFn: (f: InvForm) => {
      if (modal.editing) {
        return api.put(`/inventario/${modal.editing.id_inventario}`, {
          stock_minimo: Number(f.stock_minimo),
          stock_maximo: Number(f.stock_maximo),
        })
      }
      return api.post('/inventario', {
        id_bodega: Number(f.id_bodega),
        id_producto: Number(f.id_producto),
        stock_minimo: Number(f.stock_minimo),
        stock_maximo: Number(f.stock_maximo),
      })
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['inventario'] }); closeModal() },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al guardar'),
  })

  const openCreate = () => { setForm(EMPTY); setApiError(''); setModal({ open: true, editing: null }) }
  const openEdit = (i: Inventario) => {
    setForm({
      id_bodega: String(i.id_bodega),
      id_producto: String(i.id_producto),
      stock_minimo: String(i.stock_minimo),
      stock_maximo: String(i.stock_maximo),
    })
    setApiError('')
    setModal({ open: true, editing: i })
  }
  const closeModal = () => setModal({ open: false, editing: null })
  const openDetail = (productoId: number, productoNombre: string) => {
    setDetailModal({ open: true, producto_id: productoId, producto_nombre: productoNombre })
  }
  const closeDetail = () => setDetailModal({ open: false, producto_id: null, producto_nombre: '' })
  const set = (k: keyof InvForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const columns: Column<Inventario>[] = [
    { key: 'producto_nombre', label: 'Producto', render: (r) => (
      <button 
        onClick={() => openDetail(r.id_producto, r.producto_nombre)}
        className="flex items-center gap-2 hover:opacity-80 transition-opacity cursor-pointer"
      >
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#12C2E9]/30 to-[#2575FC]/30 flex items-center justify-center flex-shrink-0">
          <Boxes size={13} strokeWidth={1.5} className="text-[#A29BFE]" />
        </div>
        <span className="font-medium text-white">{r.producto_nombre}</span>
      </button>
    )},
    { key: 'bodega_nombre', label: 'Bodega', render: (r) => <span className="text-white/70">{r.bodega_nombre}</span> },
    { key: 'codigo', label: 'Código', render: (r) => ( <span className="font-mono text-[#A29BFE]">{r.codigo ?? `PRD-${String(r.id_producto).padStart(5, '0')}`}</span> ) },
    { key: 'cantidad', label: 'Cantidad actual', render: (r) => (
      <span className={`font-semibold ${r.cantidad <= r.stock_minimo ? 'text-red-400' : 'text-white'}`}>{r.cantidad}</span>
    )},
    { key: 'stock_minimo', label: 'Stock minimo' },
    { key: 'stock_maximo', label: 'Stock maximo' },
  ]

  const filteredInventario = useMemo(() => {
    const term = search.trim().toLowerCase()
    const idCategoria = categoriaFilter ? Number(categoriaFilter) : null
    const idBodega = bodegaFilter ? Number(bodegaFilter) : null

    const filtered = inventario.filter((item) => {
      const producto = productos.find((p) => p.id_producto === item.id_producto)
      const matchesSearch = !term || item.producto_nombre.toLowerCase().includes(term)
      const matchesCategoria = !idCategoria || producto?.id_categoria === idCategoria
      const matchesBodega = !idBodega || item.id_bodega === idBodega

      return matchesSearch && matchesCategoria && matchesBodega
    })

    if (cantidadOrder === 'none') {
      return filtered
    }

    return [...filtered].sort((a, b) => (
      cantidadOrder === 'asc' ? a.cantidad - b.cantidad : b.cantidad - a.cantidad
    ))
  }, [bodegaFilter, cantidadOrder, categoriaFilter, inventario, productos, search])

  const warning = useMemo(() => modal.editing ? 'La cantidad no se edita aqui. Solo se ajusta stock minimo/maximo.' : '', [modal.editing])

  const productosDisponibles = useMemo(() => {
    if (!form.id_bodega) return productos
    const bodegaId = Number(form.id_bodega)
    const yaRegistrados = new Set(
      inventario.filter((i) => i.id_bodega === bodegaId).map((i) => i.id_producto)
    )
    return productos.filter((p) => !yaRegistrados.has(p.id_producto!))
  }, [productos, inventario, form.id_bodega])

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <PageTitle title="Inventario" subtitle="Stock por bodega" />
        <GlassButton id="btn-nuevo-inventario" variant="primary" onClick={openCreate}>
          <Plus size={15} strokeWidth={1.5} /> Asociar Producto
        </GlassButton>
      </div>

      <div className="glass-card !p-4 mb-4 space-y-4">
        <div>
          <label className="text-white/80 text-sm font-semibold block mb-2 flex items-center gap-2">
            <Search size={16} strokeWidth={1.5} className="text-[#12C2E9]" />
            Buscar producto
          </label>
          <div className="relative">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ingresa nombre del producto"
              className="w-full bg-[#0F0C29] border border-white/15 rounded-xl text-white placeholder:text-white/40 px-4 py-3 text-sm outline-none transition-all focus:border-white/30 focus:bg-[#0F0C29] focus:shadow-lg focus:shadow-white/10"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <select
            value={categoriaFilter}
            onChange={(e) => setCategoriaFilter(e.target.value)}
            className="glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none"
          >
            <option value="">Todas las categorias</option>
            {categorias.map((categoria) => (
              <option key={categoria.id_categoria} value={categoria.id_categoria}>{categoria.nombre}</option>
            ))}
          </select>

          <select
            value={bodegaFilter}
            onChange={(e) => setBodegaFilter(e.target.value)}
            className="glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none"
          >
            <option value="">Todas las bodegas</option>
            {bodegas.map((bodega) => (
              <option key={bodega.id_bodega} value={bodega.id_bodega}>{bodega.nombre}</option>
            ))}
          </select>

          <select
            value={cantidadOrder}
            onChange={(e) => setCantidadOrder(e.target.value as 'none' | 'asc' | 'desc')}
            className="glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none"
          >
            <option value="none">Sin ordenar</option>
            <option value="asc">Cantidad ascendente</option>
            <option value="desc">Cantidad descendente</option>
          </select>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredInventario}
        isLoading={isLoading}
        error={error ? 'Error al cargar inventario' : null}
        keyExtractor={(r) => r.id_inventario}
        actions={(r) => (
          <div className="flex items-center justify-end gap-2">
            <button onClick={() => openEdit(r)} className="glass-btn p-1.5 text-[#A29BFE]" title="Editar min/max">
              <Pencil size={14} strokeWidth={1.5} />
            </button>
          </div>
        )}
      />

      <GlassModal open={modal.open} onClose={closeModal} title={modal.editing ? 'Editar Stock' : 'Asociar Producto'}>
        <form onSubmit={(e) => { e.preventDefault(); save.mutate(form) }} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Bodega *</label>
              <select value={form.id_bodega} onChange={(e) => {
                const nextBodega = e.target.value;
                setForm(f => {
                  const nextForm = { ...f, id_bodega: nextBodega };
                  if (!nextBodega) return nextForm;
                  const yaRegistrados = new Set(
                    inventario.filter(i => i.id_bodega === Number(nextBodega)).map(i => i.id_producto)
                  );
                  if (f.id_producto && yaRegistrados.has(Number(f.id_producto))) {
                    nextForm.id_producto = '';
                  }
                  return nextForm;
                });
              }} disabled={!!modal.editing} required
                className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none disabled:opacity-60">
              <option value="">Selecciona bodega</option>
                {bodegas.map((b) => <option key={b.id_bodega} value={b.id_bodega}>{b.codigo ?? `BOD-${String(b.id_bodega).padStart(3, '0')}`} Â· {b.nombre}</option>)}
              </select>
            </div>
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Producto *</label>
              <select value={form.id_producto} onChange={set('id_producto')} disabled={!!modal.editing} required
                className="w-full glass-btn text-white bg-[#0F0C29] px-3 py-2.5 text-sm outline-none disabled:opacity-60">
                <option value="">Selecciona producto</option>
                {productosDisponibles.map((p) => <option key={p.id_producto} value={p.id_producto}>{p.codigo ?? `PRD-${String(p.id_producto).padStart(5, '0')}`} Â· {p.nombre}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Stock minimo *</label>
              <input type="number" min="0" value={form.stock_minimo} onChange={set('stock_minimo')} required
                className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none focus:border-[#6A11CB]/60" />
            </div>
            <div>
              <label className="text-white/70 text-sm font-medium block mb-1.5">Stock maximo *</label>
              <input type="number" min="0" value={form.stock_maximo} onChange={set('stock_maximo')} required
                className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none focus:border-[#6A11CB]/60" />
            </div>
          </div>
          {warning && <p className="text-amber-300 text-sm bg-amber-400/10 border border-amber-300/20 rounded-xl px-3 py-2">{warning}</p>}
          {apiError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{apiError}</p>}
          <div className="flex gap-3 pt-1">
            <GlassButton type="button" variant="glass" className="flex-1" onClick={closeModal}>Cancelar</GlassButton>
            <GlassButton type="submit" variant="primary" className="flex-1" loading={save.isPending}>
              Guardar cambios
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      <GlassModal open={detailModal.open} onClose={closeDetail} title="Stock por Bodega">
        <div className="space-y-4">
          <div className="text-center">
            <h2 className="text-xl font-bold text-white mb-1">{detailModal.producto_nombre}</h2>
            <p className="text-white/60 text-sm">Disponibilidad en todas las bodegas</p>
          </div>
          
          {isDetailLoading ? (
            <div className="text-center py-8 text-white/60">
              <p>Cargando stock por bodega...</p>
            </div>
          ) : detailError ? (
            <div className="text-center py-8 text-red-300">
              <p>Error al consultar el stock del producto</p>
            </div>
          ) : detailInventario.length > 0 ? (
            <>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {detailInventario.map((item) => (
                  <div key={item.id_inventario} className="bg-white/5 border border-white/10 rounded-lg p-3 flex items-center justify-between">
                    <div className="flex-1">
                      <p className="text-white font-medium">{item.bodega_nombre}</p>
                      <p className="text-white/60 text-xs mt-1">
                        Stock: <span className="text-white font-semibold">{item.cantidad}</span> 
                        (Mín: {item.stock_minimo} | Máx: {item.stock_maximo})
                      </p>
                    </div>
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap ml-2 ${
                      item.cantidad <= item.stock_minimo 
                        ? 'bg-red-500/20 text-red-300' 
                        : item.cantidad >= item.stock_maximo 
                        ? 'bg-green-500/20 text-green-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}>
                      {item.cantidad <= item.stock_minimo ? 'Bajo' : item.cantidad >= item.stock_maximo ? 'Óptimo' : 'Normal'}
                    </span>
                  </div>
                ))}
              </div>
              <div className="bg-[#12C2E9]/10 border border-[#12C2E9]/20 rounded-lg p-3 flex items-center justify-between">
                <span className="text-white font-semibold">Stock total</span>
                <span className="text-[#12C2E9] text-lg font-bold">
                  {detailInventario.reduce((total, item) => total + Number(item.cantidad), 0)}
                </span>
              </div>
            </>
          ) : (
            <div className="text-center py-8 text-white/60">
              <p>No hay stock disponible para este producto en ninguna bodega</p>
            </div>
          )}
          
          <div className="flex gap-3 pt-2">
            <GlassButton type="button" variant="primary" className="flex-1" onClick={closeDetail}>Cerrar</GlassButton>
          </div>
        </div>
      </GlassModal>
    </div>
  )
}
