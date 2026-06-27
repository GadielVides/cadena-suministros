import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { Plus, Pencil, ArrowLeft } from 'lucide-react'
import { PageTitle } from '../../components/ui/PageTitle'
import { GlassButton } from '../../components/ui/GlassButton'
import { GlassModal } from '../../components/ui/GlassModal'
import api from '../../api/axios'

interface Track {
  id_tracking: number
  id_pedido: number
  pedido_codigo?: string
  estado: string
  descripcion: string | null
  created_at: string
}

interface Pedido {
  id_pedido: number
  codigo?: string
  cliente_nombre: string
  cliente_apellido: string
}

const ESTADOS_GRUPOS = {
  inicio: [
    { codigo: 'BOOKING', descripcion: 'Reserva de envío creada' },
    { codigo: 'BOOKING_CONFIRMED', descripcion: 'Reserva confirmada por el transportista' },
    { codigo: 'DOCS_RECEIVED', descripcion: 'Documentos recibidos' },
    { codigo: 'DOCS_RELEASED', descripcion: 'Documentos liberados' },
    { codigo: 'REQUESTED_PICKUP', descripcion: 'Recolección solicitada' },
    { codigo: 'ESTIMATED_PICKUP', descripcion: 'Recolección programada' },
    { codigo: 'PCF', descripcion: 'Carga recolectada' },
    { codigo: 'RCS', descripcion: 'Carga recibida en bodega' },
  ],
  desarrollo: [
    { codigo: 'PL', descripcion: 'Procesado en instalación' },
    { codigo: 'AF', descripcion: 'Llegó a instalación' },
    { codigo: 'DF', descripcion: 'Salió de instalación' },
    { codigo: 'TR', descripcion: 'En tránsito' },
    { codigo: 'IC', descripcion: 'En proceso de aduana' },
    { codigo: 'ICL', descripcion: 'En proceso de aduana' },
    { codigo: 'RR', descripcion: 'Aduana iniciada' },
    { codigo: 'UD', descripcion: 'Evento de aduana' },
    { codigo: 'CR', descripcion: 'Aduana liberada' },
    { codigo: 'ICC', descripcion: 'Aduana liberada' },
    { codigo: 'ICD', descripcion: 'Aduana de importación: documentos requeridos' },
  ],
  espera: [
    { codigo: 'OH', descripcion: 'Envío retenido' },
    { codigo: 'HLD', descripcion: 'Carga retenida' },
    { codigo: 'WC', descripcion: 'En camino al destinatario' },
    { codigo: 'REQUESTED_DELIVERY', descripcion: 'Entrega solicitada' },
    { codigo: 'ESTIMATED_DELIVERY', descripcion: 'Entrega programada' },
  ],
  llegada: [
    { codigo: 'DLV', descripcion: 'Entregado al destinatario' },
    { codigo: 'OK', descripcion: 'Entregado' },
    { codigo: 'delivered', descripcion: 'Entregado' },
    { codigo: 'Z70', descripcion: 'Carga entregada - responsabilidad transferida' },
  ],
  error: [
    { codigo: 'failure', descripcion: 'Fallo en entrega' },
    { codigo: 'DEL', descripcion: 'Entrega con retraso' },
    { codigo: 'DMG', descripcion: 'Daño reportado en la carga' },
    { codigo: 'MSC', descripcion: 'Carga extraviada temporalmente' },
    { codigo: 'SHD', descripcion: 'Entrega parcial realizada' },
  ],
}

const ERROR_ESTADOS = new Set(ESTADOS_GRUPOS.error.map(e => e.codigo))
const SUCCESS_ESTADOS = new Set(ESTADOS_GRUPOS.llegada.map(e => e.codigo))

function getEstadoColor(estado: string) {
  if (ERROR_ESTADOS.has(estado)) return 'error'
  if (SUCCESS_ESTADOS.has(estado)) return 'success'
  return 'default'
}

function getEstadoDescripcion(estado: string): string {
  for (const items of Object.values(ESTADOS_GRUPOS)) {
    const item = items.find((i) => i.codigo === estado)
    if (item) return item.descripcion
  }
  return estado
}

function SelectEstados({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required
      className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none bg-[#1A1A3A]"
    >
      <option value="" className="text-white/50">Seleccionar estado...</option>
      {Object.entries(ESTADOS_GRUPOS).map(([grupo, items]) => (
        <optgroup key={grupo} label={grupo.toUpperCase()} className="bg-[#1A1A3A] text-[#A29BFE] font-bold">
          {items.map((item) => (
            <option key={item.codigo} value={item.codigo} className="bg-[#1A1A3A] text-white font-normal">
              {item.codigo} — {item.descripcion}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  )
}

export function TrackingDetailPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const pedidoId = searchParams.get('pedidoId')

  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ estado: '', descripcion: '' })
  const [editingTrack, setEditingTrack] = useState<Track | null>(null)
  const [editForm, setEditForm] = useState({ estado: '', descripcion: '' })
  const [apiError, setApiError] = useState('')

  const { data: pedidos = [] } = useQuery<Pedido[]>({
    queryKey: ['pedidos'],
    queryFn: async () => {
      const { data } = await api.get('/pedidos')
      return data.data ?? []
    },
  })

  const currentPedido = pedidos.find(p => String(p.id_pedido) === pedidoId)

  const { data: tracks = [], isLoading, error, refetch } = useQuery<Track[]>({
    queryKey: ['tracking-pedido', pedidoId],
    enabled: !!pedidoId,
    queryFn: async () => {
      const { data } = await api.get(`/tracking/pedido/${pedidoId}`)
      return data.data ?? []
    },
  })

  const sortedTracks = [...tracks].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )

  const isClosed = sortedTracks.length > 0 && SUCCESS_ESTADOS.has(sortedTracks[0].estado)

  const create = useMutation({
    mutationFn: () =>
      api.post('/tracking', {
        id_pedido: Number(pedidoId),
        estado: form.estado,
        descripcion: form.descripcion || null,
      }),
    onSuccess: () => {
      setOpen(false)
      setForm({ estado: '', descripcion: '' })
      setApiError('')
      refetch()
    },
    onError: (e: unknown) =>
      setApiError(
        (e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ??
          'Error al crear tracking'
      ),
  })

  const updateTrack = useMutation({
    mutationFn: ({ id, estado, descripcion }: { id: number; estado: string; descripcion: string | null }) =>
      api.put(`/tracking/${id}`, { estado, descripcion }),
    onSuccess: () => {
      setEditingTrack(null)
      setEditForm({ estado: '', descripcion: '' })
      setApiError('')
      refetch()
    },
    onError: (e: unknown) =>
      setApiError(
        (e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ??
          'Error al actualizar tracking'
      ),
  })

  return (
    <div className="w-full">
      {/* Header */}
      <div className="flex items-center gap-3 mb-10">
        <GlassButton variant="glass" onClick={() => navigate('/tracking')} className="p-2">
          <ArrowLeft size={16} strokeWidth={1.5} />
        </GlassButton>
        <div className="flex-1">
          <PageTitle
            title={`Detalle de Tracking: ${currentPedido?.codigo ?? `Pedido #${pedidoId}`}`}
            subtitle={`Cliente: ${currentPedido ? `${currentPedido.cliente_nombre} ${currentPedido.cliente_apellido}` : 'Cargando...'}`}
          />
        </div>
        {!isClosed && (
          <GlassButton variant="primary" onClick={() => { setOpen(true); setApiError('') }}>
            <Plus size={15} strokeWidth={1.5} /> Añadir estado
          </GlassButton>
        )}
      </div>

      {/* Estados */}
      {isLoading && (
        <p className="text-white/40 text-sm text-center py-16">Cargando historial...</p>
      )}
      {error && (
        <p className="text-red-400 text-sm text-center py-16">Error al cargar historial</p>
      )}
      {!isLoading && !error && sortedTracks.length === 0 && (
        <p className="text-white/40 text-sm text-center py-16">Sin registros de tracking aún.</p>
      )}

      {!isLoading && !error && sortedTracks.length > 0 && (
        /* Contenedor centrado con ancho máximo cómodo */
        <div className="mx-auto w-full max-w-2xl">
          <div className="relative pl-10">
            {/* Línea vertical */}
            <div className="absolute left-[15px] top-4 bottom-4 w-0.5 rounded-full bg-gradient-to-b from-[rgba(162,155,254,0.4)] to-[rgba(162,155,254,0.04)]" />

            {sortedTracks.map((track, index) => {
              const isFirst = index === 0
              const color = getEstadoColor(track.estado)

              const dotBase = 'rounded-full border-2 flex-shrink-0'
              const dotClass = {
                error: isFirst
                  ? `${dotBase} w-3.5 h-3.5 border-red-400 bg-red-400 shadow-[0_0_0_4px_rgba(252,129,129,0.18)]`
                  : `${dotBase} w-2.5 h-2.5 border-red-400 bg-transparent`,
                success: isFirst
                  ? `${dotBase} w-3.5 h-3.5 border-emerald-400 bg-emerald-400 shadow-[0_0_0_4px_rgba(52,211,153,0.18)]`
                  : `${dotBase} w-2.5 h-2.5 border-emerald-400 bg-transparent`,
                default: isFirst
                  ? `${dotBase} w-3.5 h-3.5 border-[#A29BFE] bg-[#A29BFE] shadow-[0_0_0_4px_rgba(162,155,254,0.22)]`
                  : `${dotBase} w-2.5 h-2.5 border-[#A29BFE] bg-transparent`,
              }[color]

              const estadoTextClass = {
                error: 'text-red-400',
                success: 'text-emerald-400',
                default: 'text-[#A29BFE]',
              }[color]

              const cardBorder = {
                error: isFirst ? 'border-red-400/30' : 'border-white/[0.07]',
                success: isFirst ? 'border-emerald-400/30' : 'border-white/[0.07]',
                default: isFirst ? 'border-[#A29BFE]/30' : 'border-white/[0.07]',
              }[color]

              const cardBg = isFirst
                ? 'bg-white/[0.04]'
                : 'bg-white/[0.02]'

              return (
                <div key={track.id_tracking} className="relative mb-4 group">
                  {/* Dot */}
                  <div className="absolute -left-10 top-5 w-8 flex items-center justify-center">
                    <div className={dotClass} />
                  </div>

                  {/* Card */}
                  <div className={`rounded-2xl border ${cardBorder} ${cardBg} px-5 py-4 transition-all group-hover:bg-white/[0.05]`}>
                    {/* Top row: estado + badge + edit */}
                    <div className="flex items-center justify-between gap-3 mb-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`font-bold text-base ${estadoTextClass}`}>
                          {getEstadoDescripcion(track.estado)}
                        </span>
                        <span className="font-mono text-xs px-2 py-0.5 rounded bg-white/10 text-white/70">
                          {track.estado}
                        </span>
                        {isFirst && (
                          <span className="text-[10px] font-semibold tracking-wide px-2 py-0.5 rounded-full bg-[rgba(162,155,254,0.12)] text-[#A29BFE] whitespace-nowrap">
                            más reciente
                          </span>
                        )}
                      </div>
                      {!isClosed && (
                        <button
                          onClick={() => {
                            setEditingTrack(track)
                            setEditForm({ estado: track.estado, descripcion: track.descripcion ?? '' })
                            setApiError('')
                          }}
                          className="glass-btn p-1.5 text-[#A29BFE] opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                          title="Editar registro"
                        >
                          <Pencil size={13} strokeWidth={1.5} />
                        </button>
                      )}
                    </div>

                    {/* Fecha */}
                    <p className="text-white/55 text-sm font-medium mb-2">
                      {new Date(track.created_at).toLocaleString('es-SV', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </p>

                    {/* Descripción */}
                    {track.descripcion && (
                      <p className="text-white/40 text-sm border-t border-white/[0.06] pt-2 mt-1">
                        {track.descripcion}
                      </p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Modal: Añadir */}
      <GlassModal open={open} onClose={() => setOpen(false)} title="Añadir estado de tracking">
        <form onSubmit={(e) => { e.preventDefault(); create.mutate() }} className="space-y-4">
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Estado *</label>
            <SelectEstados value={form.estado} onChange={(v) => setForm((f) => ({ ...f, estado: v }))} />
          </div>
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Descripcion</label>
            <textarea
              value={form.descripcion}
              onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))}
              rows={3}
              className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none resize-none"
            />
          </div>
          {apiError && (
            <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{apiError}</p>
          )}
          <div className="flex gap-3">
            <GlassButton type="button" variant="glass" className="flex-1" onClick={() => setOpen(false)}>Cancelar</GlassButton>
            <GlassButton type="submit" variant="primary" className="flex-1" loading={create.isPending}>Guardar</GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* Modal: Editar */}
      <GlassModal open={!!editingTrack} onClose={() => setEditingTrack(null)} title="Editar registro de tracking">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (editingTrack) {
              updateTrack.mutate({
                id: editingTrack.id_tracking,
                estado: editForm.estado,
                descripcion: editForm.descripcion || null,
              })
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Estado *</label>
            <SelectEstados value={editForm.estado} onChange={(v) => setEditForm((f) => ({ ...f, estado: v }))} />
          </div>
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Descripcion</label>
            <textarea
              value={editForm.descripcion}
              onChange={(e) => setEditForm((f) => ({ ...f, descripcion: e.target.value }))}
              rows={3}
              className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none resize-none"
            />
          </div>
          {apiError && (
            <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{apiError}</p>
          )}
          <div className="flex gap-3">
            <GlassButton type="button" variant="glass" className="flex-1" onClick={() => setEditingTrack(null)}>Cancelar</GlassButton>
            <GlassButton type="submit" variant="primary" className="flex-1" loading={updateTrack.isPending}>Guardar</GlassButton>
          </div>
        </form>
      </GlassModal>
    </div>
  )
}