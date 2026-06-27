import { Routes, Route, Navigate } from 'react-router-dom'
import { ProtectedRoute } from './components/auth/ProtectedRoute'
import { RoleGuard } from './components/auth/RoleGuard'
import { AppLayout } from './components/layout/AppLayout'

import { LoginPage }       from './pages/auth/LoginPage'
import { RegisterPage }    from './pages/auth/RegisterPage'
import { POSPage }         from './pages/pos/POSPage'
import { DashboardPage }   from './pages/dashboard/DashboardPage'

import { UsuariosPage }    from './pages/admin/usuarios/UsuariosPage'
import { RolesPage }       from './pages/admin/roles/RolesPage'
import { SucursalesPage }  from './pages/admin/sucursales/SucursalesPage'
import { VehiculosPage }   from './pages/admin/vehiculos/VehiculosPage'
import { MapaGPSPage }     from './pages/admin/mapa/MapaGPSPage'

import { ProductosPage }   from './pages/productos/ProductosPage'
import { CategoriasPage }  from './pages/categorias/CategoriasPage'
import { BodegasPage }     from './pages/bodegas/BodegasPage'
import { InventarioPage }  from './pages/inventario/InventarioPage'
import { KardexPage }      from './pages/kardex/KardexPage'
import { ProveedoresPage } from './pages/proveedores/ProveedoresPage'
import { ComprasPage }     from './pages/compras/ComprasPage'
import { NuevaCompraSelectorPage } from './pages/compras/NuevaCompraSelectorPage'
import { NuevaCompraPage } from './pages/compras/NuevaCompraPage'
import EditCompraPage from './pages/compras/EditCompraPage'
import { ClientesPage }    from './pages/clientes/ClientesPage'
import { VentasPage }      from './pages/ventas/VentasPage'
import { PedidosPage }     from './pages/pedidos/PedidosPage'
import { LogisticaPage }   from './pages/logistica/LogisticaPage'
import { EntregasPage }    from './pages/entregas/EntregasPage'
import { TrackingPage }    from './pages/tracking/TrackingPage'
import { TrackingDetailPage } from './pages/tracking/TrackingDetailPage'
import { ReclamosPage }    from './pages/reclamos/ReclamosPage'
import { ConfiguracionPage } from './pages/configuracion/ConfiguracionPage'

export default function App() {
  return (
    <Routes>
      {/* Rutas públicas */}
      <Route path="/login"    element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* POS — pantalla separada sin sidebar */}
      <Route path="/pos" element={
        <ProtectedRoute roles={[1, 2]}>
          <POSPage />
        </ProtectedRoute>
      } />

      {/* App principal con layout */}
      <Route path="/" element={
        <ProtectedRoute>
          <AppLayout />
        </ProtectedRoute>
      }>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />

        {/* Admin only */}
        <Route path="usuarios"    element={<RoleGuard roles={[1]}><UsuariosPage /></RoleGuard>} />
        <Route path="roles"       element={<RoleGuard roles={[1]}><RolesPage /></RoleGuard>} />
        <Route path="sucursales"  element={<RoleGuard roles={[1]}><SucursalesPage /></RoleGuard>} />
        <Route path="vehiculos"   element={<RoleGuard roles={[1,3]}><VehiculosPage /></RoleGuard>} />
        <Route path="mapa"        element={<RoleGuard roles={[1]}><MapaGPSPage /></RoleGuard>} />

        {/* Admin + Vendedor + Bodeguero */}
        <Route path="productos"   element={<RoleGuard roles={[1,2,3]}><ProductosPage /></RoleGuard>} />
        <Route path="kardex"      element={<RoleGuard roles={[1,2,3]}><KardexPage /></RoleGuard>} />

        {/* Admin + Bodeguero */}
        <Route path="categorias"  element={<RoleGuard roles={[1,2,3]}><CategoriasPage /></RoleGuard>} />
        <Route path="bodegas"     element={<RoleGuard roles={[1,3]}><BodegasPage /></RoleGuard>} />
        <Route path="inventario"  element={<RoleGuard roles={[1,2,3]}><InventarioPage /></RoleGuard>} />
        <Route path="proveedores" element={<RoleGuard roles={[1,3]}><ProveedoresPage /></RoleGuard>} />
        <Route path="compras"     element={<RoleGuard roles={[1,3]}><ComprasPage /></RoleGuard>} />
        <Route path="compras/nueva" element={<RoleGuard roles={[1,3]}><NuevaCompraSelectorPage /></RoleGuard>} />
        <Route path="compras/nueva/:tipo" element={<RoleGuard roles={[1,3]}><NuevaCompraPage /></RoleGuard>} />
        <Route path="compras/editar/:id" element={<RoleGuard roles={[1,3]}><EditCompraPage /></RoleGuard>} />
        <Route path="logistica"   element={<RoleGuard roles={[1,3]}><LogisticaPage /></RoleGuard>} />
        <Route path="entregas"    element={<RoleGuard roles={[1]}><EntregasPage /></RoleGuard>} />

        {/* Admin + Vendedor */}
        <Route path="clientes"    element={<RoleGuard roles={[1,2]}><ClientesPage /></RoleGuard>} />
        <Route path="ventas"      element={<RoleGuard roles={[1,2]}><VentasPage /></RoleGuard>} />
        <Route path="pedidos"     element={<RoleGuard roles={[1,2]}><PedidosPage /></RoleGuard>} />
        <Route path="reclamos"    element={<RoleGuard roles={[1,2]}><ReclamosPage /></RoleGuard>} />

        {/* Admin */}
        <Route path="tracking"      element={<RoleGuard roles={[1]}><TrackingPage /></RoleGuard>} />
        <Route path="tracking/detalle" element={<RoleGuard roles={[1]}><TrackingDetailPage /></RoleGuard>} />
        <Route path="configuracion" element={<RoleGuard roles={[1]}><ConfiguracionPage /></RoleGuard>} />

        {/* 404 dentro del app */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  )
}
