import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Truck, Building2 } from 'lucide-react'
import { PageTitle } from '../../components/ui/PageTitle'
import { GlassButton } from '../../components/ui/GlassButton'

export function NuevaCompraSelectorPage() {
  const navigate = useNavigate()

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <PageTitle title="Nueva compra" subtitle="Selecciona el tipo de ingreso" />
        <GlassButton variant="glass" onClick={() => navigate('/compras')}>
          <ArrowLeft size={15} strokeWidth={1.5} /> Volver
        </GlassButton>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => navigate('/compras/nueva/local')}
          className="glass-card !p-6 text-left hover:ring-1 hover:ring-[#A29BFE] transition"
        >
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#4A00E0]/30 to-[#8E2DE2]/30 flex items-center justify-center mb-4">
            <Building2 size={18} strokeWidth={1.5} className="text-[#A29BFE]" />
          </div>
          <p className="text-white font-semibold text-lg">Compra Local</p>
          <p className="text-white/60 text-sm mt-2">
            Crea una compra nacional con DTE, fecha editable y recepción posterior.
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/compras/nueva/importacion')}
          className="glass-card !p-6 text-left hover:ring-1 hover:ring-[#A29BFE] transition"
        >
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#4A00E0]/30 to-[#8E2DE2]/30 flex items-center justify-center mb-4">
            <Truck size={18} strokeWidth={1.5} className="text-[#A29BFE]" />
          </div>
          <p className="text-white font-semibold text-lg">Compra de Importación</p>
          <p className="text-white/60 text-sm mt-2">
            Define aérea o marítima dentro de la compra y usa el correlativo compartido.
          </p>
        </button>
      </div>
    </div>
  )
}

