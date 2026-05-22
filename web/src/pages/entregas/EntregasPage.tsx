import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Truck, Play, CheckCircle2, Eye } from 'lucide-react'
import { PageTitle } from '../../components/ui/PageTitle'
import { DataTable, Column } from '../../components/ui/DataTable'
import { GlassModal } from '../../components/ui/GlassModal'
import { GlassButton } from '../../components/ui/GlassButton'
import api from '../../api/axios'

interface Entrega {
  id_entrega: number
  id_logistica: number
  fecha_inicio_ruta: string | null
  fecha_entrega: string | null
  nombre_receptor: string | null
  observaciones: string | null
  fotos: Array<{ id_foto: number; url: string }>
}

interface LogisticaRef { id_logistica: number }

export function EntregasPage() {
  const qc = useQueryClient()
  const [detail, setDetail] = useState<Entrega | null>(null)
  const [completing, setCompleting] = useState<Entrega | null>(null)
  const [form, setForm] = useState({ nombre_receptor: '', observaciones: '' })
  const [apiError, setApiError] = useState('')

  const { data: entregas = [], isLoading, error } = useQuery<Entrega[]>({
    queryKey: ['entregas'],
    queryFn: async () => {
      const { data: logData } = await api.get('/logistica')
      const refs: LogisticaRef[] = logData.data ?? []
      const detalles = await Promise.all(
        refs.map(async (r) => {
          try {
            const { data } = await api.get(`/entregas/${r.id_logistica}`)
            return data.data as Entrega
          } catch {
            return null
          }
        }),
      )
      return detalles.filter((x): x is Entrega => x !== null)
    },
  })

  const iniciar = useMutation({
    mutationFn: (id: number) => api.put(`/entregas/${id}/iniciar`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['entregas'] }),
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al iniciar entrega'),
  })

  const completar = useMutation({
    mutationFn: ({ id, nombre_receptor, observaciones }: { id: number; nombre_receptor: string; observaciones: string }) =>
      api.put(`/entregas/${id}/completar`, { nombre_receptor, observaciones }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['entregas'] })
      setCompleting(null)
      setForm({ nombre_receptor: '', observaciones: '' })
      setApiError('')
    },
    onError: (e: unknown) => setApiError((e as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ?? 'Error al completar entrega'),
  })

  const columns: Column<Entrega>[] = [
    { key: 'id_entrega', label: 'ID', className: 'w-16 text-white/40' },
    { key: 'id_logistica', label: 'Logistica', render: (r) => (
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#4A00E0]/30 to-[#12C2E9]/30 flex items-center justify-center">
          <Truck size={13} strokeWidth={1.5} className="text-[#A29BFE]" />
        </div>
        <span className="text-white">#{r.id_logistica}</span>
      </div>
    )},
    { key: 'fecha_inicio_ruta', label: 'Inicio ruta', render: (r) => <span className="text-white/70">{r.fecha_inicio_ruta ? new Date(r.fecha_inicio_ruta).toLocaleString() : '—'}</span> },
    { key: 'fecha_entrega', label: 'Fecha entrega', render: (r) => <span className="text-white/70">{r.fecha_entrega ? new Date(r.fecha_entrega).toLocaleString() : '—'}</span> },
    { key: 'nombre_receptor', label: 'Receptor', render: (r) => <span className="text-white/70">{r.nombre_receptor ?? '—'}</span> },
  ]

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <PageTitle title="Entregas" subtitle="Ejecucion y cierre de entregas" />
      </div>

      <DataTable
        columns={columns}
        data={entregas}
        isLoading={isLoading}
        error={error ? 'Error al cargar entregas' : null}
        keyExtractor={(r) => r.id_entrega}
        actions={(r) => (
          <div className="flex items-center justify-end gap-2">
            <button onClick={() => setDetail(r)} className="glass-btn p-1.5 text-[#A29BFE]" title="Ver detalle">
              <Eye size={14} strokeWidth={1.5} />
            </button>
            {!r.fecha_inicio_ruta && (
              <button onClick={() => iniciar.mutate(r.id_entrega)} className="glass-btn p-1.5 text-blue-300 border-blue-400/20 hover:bg-blue-500/10" title="Iniciar">
                <Play size={14} strokeWidth={1.5} />
              </button>
            )}
            {!r.fecha_entrega && (
              <button onClick={() => { setCompleting(r); setForm({ nombre_receptor: '', observaciones: '' }); setApiError('') }} className="glass-btn p-1.5 text-green-400 border-green-500/20 hover:bg-green-500/10" title="Completar">
                <CheckCircle2 size={14} strokeWidth={1.5} />
              </button>
            )}
          </div>
        )}
      />

      <GlassModal open={!!detail} onClose={() => setDetail(null)} title={`Entrega #${detail?.id_entrega ?? ''}`}>
        {detail && (
          <div className="space-y-3 text-sm">
            <p className="text-white/70">Logistica: <span className="text-white">#{detail.id_logistica}</span></p>
            <p className="text-white/70">Inicio: <span className="text-white">{detail.fecha_inicio_ruta ? new Date(detail.fecha_inicio_ruta).toLocaleString() : '—'}</span></p>
            <p className="text-white/70">Entrega: <span className="text-white">{detail.fecha_entrega ? new Date(detail.fecha_entrega).toLocaleString() : '—'}</span></p>
            <p className="text-white/70">Receptor: <span className="text-white">{detail.nombre_receptor ?? '—'}</span></p>
            <p className="text-white/70">Observaciones: <span className="text-white">{detail.observaciones ?? '—'}</span></p>
            <div>
              <p className="text-white/70 mb-1">Fotos:</p>
              {detail.fotos?.length ? (
                <div className="space-y-1">
                  {detail.fotos.map((f) => <a key={f.id_foto} href={f.url} target="_blank" rel="noreferrer" className="text-[#A29BFE] underline break-all">{f.url}</a>)}
                </div>
              ) : <p className="text-white/50">Sin fotos</p>}
            </div>
          </div>
        )}
      </GlassModal>

      <GlassModal open={!!completing} onClose={() => setCompleting(null)} title={`Completar entrega #${completing?.id_entrega ?? ''}`}>
        <form onSubmit={(e) => { e.preventDefault(); completing && completar.mutate({ id: completing.id_entrega, ...form }) }} className="space-y-4">
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Nombre receptor *</label>
            <input value={form.nombre_receptor} onChange={(e) => setForm((f) => ({ ...f, nombre_receptor: e.target.value }))} required className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none" />
          </div>
          <div>
            <label className="text-white/70 text-sm font-medium block mb-1.5">Observaciones</label>
            <textarea value={form.observaciones} onChange={(e) => setForm((f) => ({ ...f, observaciones: e.target.value }))} rows={3} className="w-full glass-btn text-white px-3 py-2.5 text-sm outline-none resize-none" />
          </div>
          {apiError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{apiError}</p>}
          <div className="flex gap-3">
            <GlassButton type="button" variant="glass" className="flex-1" onClick={() => setCompleting(null)}>Cancelar</GlassButton>
            <GlassButton type="submit" variant="primary" className="flex-1" loading={completar.isPending}>Completar</GlassButton>
          </div>
        </form>
      </GlassModal>
    </div>
  )
}
