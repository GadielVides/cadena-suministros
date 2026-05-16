# Agent Instructions — Frontend Web (React + Vite)
# Sistema de Cadena de Suministros

> Lee SIEMPRE estos archivos antes de generar cualquier código:
> - `DesignSystem.md` → estilos Aurora Glass
> - `Arquitectura.md` → endpoints y roles del backend
> - `API.md` → contratos de datos

---

## 1. Setup Inicial

### Inicializar proyecto en `/web`

```bash
cd web
npm create vite@latest . -- --template react-ts
npm install
```

### Instalar dependencias base

```bash
npm install \
  react-router-dom \
  axios \
  zustand \
  framer-motion \
  lucide-react \
  @tanstack/react-query

npm install -D \
  tailwindcss \
  postcss \
  autoprefixer \
  @types/react \
  @types/react-dom

npx tailwindcss init -p
```

### Configurar Tailwind (`tailwind.config.js`)

```js
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        aurora: {
          bg:      '#0F0C29',
          bgLight: '#F0EFFF',
          primary: '#6A11CB',
          secondary: '#2575FC',
          lavender: '#A29BFE',
          blob1:   '#4A00E0',
          blob2:   '#8E2DE2',
          blob3:   '#12C2E9',
        }
      },
      fontFamily: {
        sans: ['Poppins', 'sans-serif'],
      },
      borderRadius: {
        glass: '24px',
        'glass-lg': '32px',
      },
      backdropBlur: {
        glass: '25px',
      }
    },
  },
  plugins: [],
}
```

### CSS base (`src/index.css`)

```css
@import url('https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap');
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer components {
  /* === DARK MODE === */
  .aurora-bg {
    @apply bg-[#0F0C29] min-h-screen relative overflow-hidden;
  }

  .glass-card {
    background: rgba(255, 255, 255, 0.05);
    backdrop-filter: blur(25px);
    -webkit-backdrop-filter: blur(25px);
    border: 1px solid rgba(255, 255, 255, 0.10);
    border-radius: 24px;
    box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.40);
    padding: 24px;
  }

  .glass-card-hover {
    @apply glass-card transition-all duration-300;
  }
  .glass-card-hover:hover {
    background: rgba(255, 255, 255, 0.08);
    border-color: rgba(255, 255, 255, 0.18);
  }

  .glass-btn {
    background: rgba(255, 255, 255, 0.10);
    backdrop-filter: blur(10px);
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 14px;
    color: #FFFFFF;
    transition: all 0.2s ease;
  }
  .glass-btn:hover {
    background: rgba(255, 255, 255, 0.18);
  }

  .btn-primary {
    background: linear-gradient(135deg, #6A11CB 0%, #2575FC 100%);
    border: none;
    border-radius: 14px;
    color: #FFFFFF;
    font-weight: 600;
    transition: opacity 0.2s ease;
  }
  .btn-primary:hover { opacity: 0.88; }

  .sidebar-item {
    @apply flex items-center gap-3 px-4 py-3 rounded-2xl text-white/70 
           transition-all duration-200 cursor-pointer;
  }
  .sidebar-item:hover {
    background: rgba(255,255,255,0.08);
    @apply text-white;
  }
  .sidebar-item.active {
    background: linear-gradient(135deg, rgba(106,17,203,0.4), rgba(37,117,252,0.4));
    border: 1px solid rgba(255,255,255,0.15);
    @apply text-white font-semibold;
  }

  /* === LIGHT MODE === */
  .light .aurora-bg {
    background-color: #F0EFFF;
    background-image:
      radial-gradient(ellipse at 20% 50%, rgba(74,0,224,0.12) 0%, transparent 60%),
      radial-gradient(ellipse at 80% 20%, rgba(142,45,226,0.12) 0%, transparent 60%),
      radial-gradient(ellipse at 60% 80%, rgba(18,194,233,0.12) 0%, transparent 60%);
  }

  .light .glass-card {
    background: rgba(255, 255, 255, 0.55);
    border-color: rgba(106, 17, 203, 0.15);
    box-shadow: 0 8px 32px 0 rgba(106, 17, 203, 0.10);
  }

  .light .glass-btn {
    background: rgba(255, 255, 255, 0.70);
    border-color: rgba(106, 17, 203, 0.20);
    color: #0F0C29;
  }

  .light .sidebar-item {
    @apply text-[#0F0C29]/70;
  }
  .light .sidebar-item:hover {
    background: rgba(106,17,203,0.08);
    @apply text-[#0F0C29];
  }
  .light .sidebar-item.active {
    background: linear-gradient(135deg, rgba(106,17,203,0.15), rgba(37,117,252,0.15));
    border-color: rgba(106,17,203,0.25);
    @apply text-[#6A11CB] font-semibold;
  }
}
```

---

## 2. Estructura de Carpetas

```
web/src/
├── main.tsx
├── App.tsx                    # Router principal + providers
├── index.css
│
├── api/
│   └── axios.ts               # Instancia axios con baseURL y JWT interceptor
│
├── store/
│   ├── auth.store.ts          # Zustand: usuario, token, rol, tema
│   └── ui.store.ts            # Zustand: sidebar open/close, notificaciones
│
├── hooks/
│   ├── useAuth.ts             # Hook de autenticación
│   └── useTheme.ts            # Hook dark/light mode
│
├── components/
│   ├── layout/
│   │   ├── AppLayout.tsx      # Layout principal con sidebar + topbar
│   │   ├── Sidebar.tsx        # Sidebar con hamburger menu
│   │   └── Topbar.tsx         # Barra superior derecha
│   ├── ui/
│   │   ├── GlassCard.tsx      # Contenedor glass reutilizable
│   │   ├── GlassButton.tsx    # Botón glass reutilizable
│   │   ├── AuroraBg.tsx       # Fondo animado con manchas
│   │   └── PageTitle.tsx      # Título de página estándar
│   └── pos/
│       └── POSLayout.tsx      # Layout especial para POS (pantalla completa)
│
└── pages/
    ├── auth/
    │   ├── LoginPage.tsx
    │   └── RegisterPage.tsx
    │
    ├── dashboard/
    │   └── DashboardPage.tsx
    │
    ├── pos/
    │   └── POSPage.tsx
    │
    ├── admin/
    │   ├── usuarios/
    │   │   └── UsuariosPage.tsx
    │   ├── roles/
    │   │   └── RolesPage.tsx
    │   ├── sucursales/
    │   │   └── SucursalesPage.tsx
    │   ├── vehiculos/
    │   │   └── VehiculosPage.tsx
    │   └── mapa/
    │       └── MapaGPSPage.tsx
    │
    ├── productos/
    │   └── ProductosPage.tsx
    ├── categorias/
    │   └── CategoriasPage.tsx
    ├── bodegas/
    │   └── BodegasPage.tsx
    ├── inventario/
    │   └── InventarioPage.tsx
    ├── kardex/
    │   └── KardexPage.tsx
    ├── proveedores/
    │   └── ProveedoresPage.tsx
    ├── compras/
    │   └── ComprasPage.tsx
    ├── clientes/
    │   └── ClientesPage.tsx
    ├── ventas/
    │   └── VentasPage.tsx
    ├── pedidos/
    │   └── PedidosPage.tsx
    ├── logistica/
    │   └── LogisticaPage.tsx
    ├── tracking/
    │   └── TrackingPage.tsx
    ├── reclamos/
    │   └── ReclamosPage.tsx
    └── configuracion/
        └── ConfiguracionPage.tsx
```

---

## 3. Roles y Permisos

```typescript
// Roles del sistema
// 1 = admin
// 2 = vendedor
// 3 = bodeguero
// 4 = repartidor (solo Flutter, no tiene acceso web)

const MENU_POR_ROL = {
  1: ['dashboard','usuarios','roles','sucursales','vehiculos',
      'productos','categorias','bodegas','inventario','kardex',
      'proveedores','compras','clientes','ventas','pedidos',
      'logistica','mapa','tracking','reclamos','configuracion'],

  2: ['dashboard','productos','kardex','clientes',
      'ventas','pedidos','reclamos'],

  3: ['dashboard','productos','categorias','bodegas',
      'inventario','kardex','proveedores','compras','logistica'],
}

// Botón POS visible solo para rol 1 y 2
const ROLES_CON_POS = [1, 2]
```

---

## 4. Rutas (React Router v6)

```tsx
// App.tsx — estructura de rutas completa

<Routes>
  {/* Rutas públicas */}
  <Route path="/login" element={<LoginPage />} />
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
    <Route index element={<Navigate to="/dashboard" />} />
    <Route path="dashboard" element={<DashboardPage />} />

    {/* Admin only */}
    <Route path="usuarios"    element={<RoleGuard roles={[1]}><UsuariosPage /></RoleGuard>} />
    <Route path="roles"       element={<RoleGuard roles={[1]}><RolesPage /></RoleGuard>} />
    <Route path="sucursales"  element={<RoleGuard roles={[1]}><SucursalesPage /></RoleGuard>} />
    <Route path="vehiculos"   element={<RoleGuard roles={[1]}><VehiculosPage /></RoleGuard>} />
    <Route path="mapa"        element={<RoleGuard roles={[1]}><MapaGPSPage /></RoleGuard>} />

    {/* Admin + Vendedor + Bodeguero */}
    <Route path="productos"   element={<RoleGuard roles={[1,2,3]}><ProductosPage /></RoleGuard>} />
    <Route path="kardex"      element={<RoleGuard roles={[1,2,3]}><KardexPage /></RoleGuard>} />

    {/* Admin + Bodeguero */}
    <Route path="categorias"  element={<RoleGuard roles={[1,3]}><CategoriasPage /></RoleGuard>} />
    <Route path="bodegas"     element={<RoleGuard roles={[1,3]}><BodegasPage /></RoleGuard>} />
    <Route path="inventario"  element={<RoleGuard roles={[1,3]}><InventarioPage /></RoleGuard>} />
    <Route path="proveedores" element={<RoleGuard roles={[1,3]}><ProveedoresPage /></RoleGuard>} />
    <Route path="compras"     element={<RoleGuard roles={[1,3]}><ComprasPage /></RoleGuard>} />
    <Route path="logistica"   element={<RoleGuard roles={[1,3]}><LogisticaPage /></RoleGuard>} />

    {/* Admin + Vendedor */}
    <Route path="clientes"    element={<RoleGuard roles={[1,2]}><ClientesPage /></RoleGuard>} />
    <Route path="ventas"      element={<RoleGuard roles={[1,2]}><VentasPage /></RoleGuard>} />
    <Route path="pedidos"     element={<RoleGuard roles={[1,2]}><PedidosPage /></RoleGuard>} />
    <Route path="reclamos"    element={<RoleGuard roles={[1,2]}><ReclamosPage /></RoleGuard>} />

    {/* Admin */}
    <Route path="tracking"      element={<RoleGuard roles={[1]}><TrackingPage /></RoleGuard>} />
    <Route path="configuracion" element={<RoleGuard roles={[1]}><ConfiguracionPage /></RoleGuard>} />

    {/* 404 dentro del app */}
    <Route path="*" element={<Navigate to="/dashboard" />} />
  </Route>
</Routes>
```

---

## 5. Especificaciones de Componentes

### AppLayout

- `Sidebar` a la izquierda (colapsable con hamburger menu)
- `Topbar` en la parte superior derecha
- `<Outlet />` para el contenido de cada página
- Fondo: `AuroraBg` siempre presente

### Sidebar

- Logo del sistema arriba
- Hamburger menu button (colapsa a solo iconos)
- Menú generado dinámicamente según `MENU_POR_ROL[rol]`
- Íconos de `lucide-react` para cada módulo
- Item activo resaltado con gradiente primario
- Estilo: `glass-card` vertical

### Topbar (parte superior derecha)

Contiene en orden:
1. **Botón POS** → `<Link to="/pos">` — visible solo para roles 1 y 2, estilo `btn-primary`
2. **Notificaciones** → ícono `Bell` con badge de número
3. **Dark/Light toggle** → ícono `Sun` / `Moon`, cambia clase `dark` en `<html>`
4. **Configuración** → ícono `Settings`, navega a `/configuracion`
5. **Cerrar sesión** → ícono `LogOut`, limpia store y redirige a `/login`

### Páginas (contenido inicial)

Cada página por ahora solo muestra:
```tsx
<PageTitle title="Nombre del Módulo" />
<p className="text-white/60">Módulo en construcción.</p>
```

Excepto:
- `DashboardPage` → muestra "Bienvenido, {nombre}" con una glass card
- `LoginPage` → formulario completo con Aurora Glass
- `RegisterPage` → formulario completo con Aurora Glass
- `POSPage` → pantalla completa sin sidebar (ver sección 6)

### ProtectedRoute

```tsx
// Redirige a /login si no hay token
// Redirige a /dashboard si el rol no tiene acceso
```

---

## 6. POS — Especificaciones

Pantalla **completamente separada** del layout principal (sin sidebar ni topbar).

### Layout POS

```
┌─────────────────────────────────────────────┐
│  [← Volver]        POS - Punto de Venta     │
├──────────────────────┬──────────────────────┤
│                      │                      │
│  Buscador productos  │   Carrito            │
│  + Grid de productos │   Lista de items     │
│                      │   Subtotal           │
│                      │   Total              │
│                      │   [Cobrar]           │
└──────────────────────┴──────────────────────┘
```

### Comportamiento POS

1. Buscador filtra productos en tiempo real
2. Clic en producto → se agrega al carrito
3. En carrito: cambiar cantidad, eliminar ítem
4. Botón **Cobrar** → llama `POST /api/v1/ventas`
5. Al completar → muestra resumen y limpia carrito

---

## 7. Estado Global (Zustand)

### `auth.store.ts`

```typescript
interface AuthStore {
  token: string | null
  refreshToken: string | null
  usuario: {
    id_usuario: number
    nombre: string
    id_rol: number
    id_sucursal: number | null
  } | null
  setAuth: (data: AuthData) => void
  clearAuth: () => void
}
// Persistir en localStorage
```

### `ui.store.ts`

```typescript
interface UIStore {
  sidebarOpen: boolean
  theme: 'dark' | 'light'
  toggleSidebar: () => void
  toggleTheme: () => void
}
// toggleTheme agrega/quita clase 'light' en document.documentElement
```

---

## 8. API Client (`api/axios.ts`)

```typescript
// Base URL desde variable de entorno
// VITE_API_URL=http://localhost:3000/api/v1

// Interceptor request: agrega Authorization: Bearer <token>
// Interceptor response: si 401 → intenta refresh token
//                       si refresh falla → clearAuth() + redirect /login
```

### Variables de entorno (`web/.env`)

```env
VITE_API_URL=http://localhost:3000/api/v1
```

---

## 9. Íconos por Módulo (lucide-react)

| Módulo | Ícono |
|---|---|
| Dashboard | `LayoutDashboard` |
| Usuarios | `Users` |
| Roles | `Shield` |
| Sucursales | `Building2` |
| Vehículos | `Truck` |
| Productos | `Package` |
| Categorías | `Tag` |
| Bodegas | `Warehouse` |
| Inventario | `ClipboardList` |
| Kardex | `BookOpen` |
| Proveedores | `Factory` |
| Compras | `ShoppingCart` |
| Clientes | `UserCheck` |
| Ventas | `Receipt` |
| Pedidos | `PackageCheck` |
| Logística | `Route` |
| Mapa GPS | `MapPin` |
| Tracking | `Activity` |
| Reclamos | `AlertCircle` |
| Configuración | `Settings` |
| POS | `CreditCard` |

---

## 10. Instrucción para el Agente

Al iniciar el desarrollo del frontend, decirle al agente:

```
Lee los archivos DesignSystem.md, Arquitectura.md y este AgentWeb.md.

Sigue EXACTAMENTE:
1. La estructura de carpetas de la sección 2
2. Las rutas de la sección 4
3. Los roles y permisos de la sección 3
4. Los estilos Aurora Glass del DesignSystem.md
5. framer-motion para todas las animaciones
6. lucide-react con strokeWidth={1.5} para todos los íconos
7. Zustand para estado global
8. axios con interceptores para JWT

Empieza con:
1. Setup del proyecto (sección 1)
2. Archivos base: main.tsx, App.tsx, index.css, tailwind.config.js
3. Store: auth.store.ts, ui.store.ts
4. API client: api/axios.ts
5. Componentes UI base: AuroraBg, GlassCard, GlassButton, PageTitle
6. Layout: AppLayout, Sidebar, Topbar
7. Auth: LoginPage, RegisterPage
8. Dashboard: DashboardPage
9. Resto de páginas (solo estructura + título)
10. POSPage
```

---

*AgentWeb.md v1.0 — Frontend React + Vite para Cadena de Suministros*
