import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, XCircle, Receipt, Eye } from 'lucide-react'
import { PageTitle } from '../../components/ui/PageTitle'
import { GlassButton } from '../../components/ui/GlassButton'
import { GlassModal } from '../../components/ui/GlassModal'
import { ConfirmModal } from '../../components/ui/ConfirmModal'
import { DataTable, Column } from '../../components/ui/DataTable'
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

const LIMIT = 10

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
  const [completeTarget, setCompleteTarget] = useState<Venta | null>(null)
  const [cancelTarget, setCancelTarget] = useState<Venta | null>(null)
  const [detailId, setDetailId] = useState<number | null>(null)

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

  const { data: ventasOrigen = [] } = useQuery<VentaOrigen[]>({
    queryKey: ['ventas', 'origenes-venta'],
    queryFn: async () => {
      const { data } = await api.get('/ventas?pagina=1&limite=500')
      return (data.data ?? []).filter((venta: Venta) => venta.tipo_documento !== 'nce' && venta.estado === 'completada')
    },
  })

  const data = res?.data ?? []
  const total = res?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / LIMIT))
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
              Confirmar anulación
            </GlassButton>
          </div>
        </div>
      </GlassModal>
    </div>
  )
}
