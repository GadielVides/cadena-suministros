# Design System — Aurora Neumorphic Glass v3.0

> Reemplaza completamente el DesignSystem.md v2.0.
> Stack: React 18+ · Vite · TypeScript · Tailwind CSS v3+ · Framer Motion
> Objetivo: Erradicar el look "plano/genérico de Tailwind" e implementar
> una interfaz táctil, orgánica, con volumen 3D extruido y esculpido.

---

## Instrucción base para el agente

**PROHIBIDO:**
- Usar clases nativas de Tailwind `shadow-sm`, `shadow-md`, `shadow-lg`, `shadow-xl`
- Fondos blancos puros o negros puros
- Bordes sólidos de color plano
- Glassmorphism sin volumen (solo backdrop-filter sin sombras direccionales)

**OBLIGATORIO:**
- Usar clases semánticas `.glass-card-3d`, `.glass-card-inset-3d`, `.btn-neumorphic-tactile`
- Respetar la fuente de luz a 45° esquina superior izquierda
- Aplicar doble sombra (luz arriba-izquierda + oclusión abajo-derecha)
- Fondo Aurora animado con manchas orgánicas

---

## 1. Principio Físico — Teoría de la Luz

Fuente de luz imaginaria a **45° en la esquina superior izquierda**.

### Elementos Extruidos (tarjetas, botones en reposo)
- **Superior izquierda:** resplandor brillante (luz directa)
- **Inferior derecha:** sombra profunda difusa (oclusión)

### Elementos Hundidos (inputs, estados activos, iconos)
- **Superior izquierda interna:** sombra oscura (bloquea luz)
- **Inferior derecha interna:** resplandor de rebote

---

## 2. Paleta de Colores

| Modo | Token | Valor | Uso |
|---|---|---|---|
| Dark | `bg-dark-base` | `#0F0C29` | Fondo general |
| Dark | `bg-dark-surface` | `#141136` | Superficie base de tarjetas |
| Dark | `shadow-light` | `rgba(255,255,255,0.03)` | Resplandor superior izquierdo |
| Dark | `shadow-dark` | `rgba(0,0,0,0.65)` | Sombra inferior derecha |
| Light | `bg-light-base` | `#EFEFFF` | Fondo general |
| Light | `bg-light-surface` | `#E6E6FA` | Superficie base |
| Light | `shadow-light` | `rgba(255,255,255,1)` | Resplandor blanco puro |
| Light | `shadow-dark` | `rgba(163,177,198,0.55)` | Sombra gris-lavanda |
| Both | `accent-start` | `#6A11CB` | Gradiente primario inicio |
| Both | `accent-end` | `#2575FC` | Gradiente primario fin |
| Both | `lavender` | `#A29BFE` | Iconos y texto secundario |
| Both | `aurora-1` | `#4A00E0` | Mancha aurora 1 |
| Both | `aurora-2` | `#8E2DE2` | Mancha aurora 2 |
| Both | `aurora-3` | `#12C2E9` | Mancha aurora 3 |

---

## 3. `tailwind.config.js` — Configuración completa

```javascript
/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Poppins', 'sans-serif'],
      },
      colors: {
        aurora: {
          midnight:     '#0F0C29',
          surfaceDark:  '#141136',
          lavenderBase: '#EFEFFF',
          surfaceLight: '#E6E6FA',
          accentStart:  '#6A11CB',
          accentEnd:    '#2575FC',
          lavender:     '#A29BFE',
          blob1:        '#4A00E0',
          blob2:        '#8E2DE2',
          blob3:        '#12C2E9',
        }
      },
      boxShadow: {
        'neu-out-dark':
          '-6px -6px 16px rgba(255,255,255,0.025), 6px 6px 18px rgba(0,0,0,0.65)',
        'neu-in-dark':
          'inset 4px 4px 10px rgba(0,0,0,0.7), inset -4px -4px 10px rgba(255,255,255,0.025)',
        'neu-out-light':
          '-8px -8px 20px rgba(255,255,255,1), 8px 8px 20px rgba(163,177,198,0.55)',
        'neu-in-light':
          'inset 6px 6px 12px rgba(163,177,198,0.6), inset -6px -6px 12px rgba(255,255,255,1)',
        'border-glow-dark':  '0 0 0 1px rgba(255,255,255,0.05)',
        'border-glow-light': '0 0 0 1px rgba(106,17,203,0.08)',
      },
      backdropBlur: {
        'glass-premium': '30px',
      },
      borderRadius: {
        glass: '28px',
        'glass-sm': '20px',
        'glass-lg': '32px',
      }
    },
  },
  plugins: [],
}
```

---

## 4. `src/index.css` — Clases semánticas completas

```css
@import url('https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap');
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer components {

  /* ============================================================
     FONDO AURORA ANIMADO
     ============================================================ */
  .aurora-bg-mesh {
    @apply min-h-screen w-full relative overflow-hidden transition-colors duration-500;
    background-color: #0F0C29;
  }
  .light .aurora-bg-mesh {
    background-color: #EFEFFF;
  }

  .aurora-blob {
    @apply absolute rounded-full mix-blend-screen filter blur-[120px] opacity-35 pointer-events-none;
  }
  .light .aurora-blob {
    @apply mix-blend-multiply opacity-[0.12] blur-[100px];
  }

  /* ============================================================
     GLASS CARD 3D — EXTRUIDO (Tarjetas principales)
     ============================================================ */
  .glass-card-3d {
    @apply rounded-[28px] p-6 transition-all duration-300 relative border border-white/5;
    background: rgba(20, 17, 54, 0.45);
    backdrop-filter: blur(30px);
    -webkit-backdrop-filter: blur(30px);
    box-shadow:
      -6px -6px 16px rgba(255, 255, 255, 0.025),
      6px 6px 18px rgba(0, 0, 0, 0.65),
      inset 1px 1px 0px rgba(255, 255, 255, 0.05);
  }
  .glass-card-3d:hover {
    transform: translateY(-2px);
    box-shadow:
      -8px -8px 20px rgba(255, 255, 255, 0.035),
      8px 8px 22px rgba(0, 0, 0, 0.7),
      inset 1px 1px 0px rgba(255, 255, 255, 0.07);
  }

  .light .glass-card-3d {
    @apply border border-purple-100/20;
    background: rgba(255, 255, 255, 0.55);
    backdrop-filter: blur(30px);
    -webkit-backdrop-filter: blur(30px);
    box-shadow:
      -8px -8px 20px rgba(255, 255, 255, 1),
      8px 8px 20px rgba(163, 177, 198, 0.55),
      inset 1px 1px 0px rgba(255, 255, 255, 0.9);
  }

  /* ============================================================
     GLASS CARD INSET 3D — HUNDIDO (Sub-paneles, tablas, listas)
     ============================================================ */
  .glass-card-inset-3d {
    @apply rounded-[24px] p-6 transition-all duration-300 relative border border-black/10;
    background: rgba(14, 11, 41, 0.6);
    box-shadow:
      inset 5px 5px 12px rgba(0, 0, 0, 0.75),
      inset -4px -4px 12px rgba(255, 255, 255, 0.025);
  }

  .light .glass-card-inset-3d {
    @apply border border-transparent;
    background: rgba(235, 235, 245, 0.7);
    box-shadow:
      inset 6px 6px 12px rgba(163, 177, 198, 0.65),
      inset -6px -6px 12px rgba(255, 255, 255, 1);
  }

  /* ============================================================
     BOTÓN NEUMÓRFICO TÁCTIL
     ============================================================ */
  .btn-neumorphic-tactile {
    @apply px-5 py-3 rounded-xl font-medium text-sm transition-all duration-200
           flex items-center justify-center gap-2 select-none outline-none border border-white/5;
    background: rgba(26, 22, 66, 0.6);
    box-shadow:
      -4px -4px 10px rgba(255, 255, 255, 0.03),
      4px 4px 10px rgba(0, 0, 0, 0.5),
      inset 1px 1px 0px rgba(255, 255, 255, 0.05);
    color: rgba(255, 255, 255, 0.9);
  }
  .btn-neumorphic-tactile:hover {
    @apply scale-[1.01];
    background: rgba(32, 27, 82, 0.7);
    box-shadow:
      -5px -5px 12px rgba(255, 255, 255, 0.05),
      5px 5px 12px rgba(0, 0, 0, 0.6);
  }
  .btn-neumorphic-tactile:active {
    @apply scale-[0.99] border-transparent;
    background: rgba(13, 10, 38, 0.8);
    box-shadow:
      inset 4px 4px 8px rgba(0, 0, 0, 0.7),
      inset -4px -4px 8px rgba(255, 255, 255, 0.02);
    color: rgba(255, 255, 255, 0.6);
  }

  .light .btn-neumorphic-tactile {
    background: rgba(230, 230, 250, 0.8);
    color: rgba(15, 12, 41, 0.85);
    border-color: rgba(255, 255, 255, 0.6);
    box-shadow:
      -4px -4px 10px rgba(255, 255, 255, 1),
      4px 4px 10px rgba(163, 177, 198, 0.5);
  }
  .light .btn-neumorphic-tactile:active {
    box-shadow:
      inset 4px 4px 8px rgba(163, 177, 198, 0.6),
      inset -4px -4px 8px rgba(255, 255, 255, 1);
  }

  /* ============================================================
     BOTÓN PRIMARIO GRADIENTE
     ============================================================ */
  .btn-primary-gradient {
    @apply px-5 py-3 rounded-xl font-semibold text-sm text-white
           flex items-center justify-center gap-2 select-none
           transition-all duration-200;
    background: linear-gradient(135deg, #6A11CB 0%, #2575FC 100%);
    box-shadow:
      0 4px 15px rgba(106, 17, 203, 0.4),
      0 1px 0px rgba(255, 255, 255, 0.1) inset;
  }
  .btn-primary-gradient:hover {
    @apply scale-[1.02];
    box-shadow:
      0 6px 20px rgba(106, 17, 203, 0.5),
      0 1px 0px rgba(255, 255, 255, 0.15) inset;
  }
  .btn-primary-gradient:active {
    @apply scale-[0.98];
  }

  /* ============================================================
     INPUT NEUMÓRFICO HUNDIDO
     ============================================================ */
  .input-neumorphic {
    @apply w-full px-4 py-3 rounded-xl text-sm outline-none transition-all duration-200
           border border-white/5 text-white/90 placeholder-white/30;
    background: rgba(10, 8, 30, 0.6);
    box-shadow:
      inset 3px 3px 8px rgba(0, 0, 0, 0.6),
      inset -2px -2px 6px rgba(255, 255, 255, 0.02);
  }
  .input-neumorphic:focus {
    border-color: rgba(106, 17, 203, 0.5);
    box-shadow:
      inset 3px 3px 8px rgba(0, 0, 0, 0.6),
      inset -2px -2px 6px rgba(255, 255, 255, 0.02),
      0 0 0 2px rgba(106, 17, 203, 0.25);
  }

  .light .input-neumorphic {
    background: rgba(235, 235, 245, 0.8);
    color: rgba(15, 12, 41, 0.9);
    border-color: rgba(255, 255, 255, 0.6);
    box-shadow:
      inset 3px 3px 7px rgba(163, 177, 198, 0.5),
      inset -3px -3px 7px rgba(255, 255, 255, 1);
  }

  /* ============================================================
     SIDEBAR ITEM
     ============================================================ */
  .sidebar-item {
    @apply flex items-center gap-3 px-4 py-3 rounded-2xl text-white/60
           transition-all duration-200 cursor-pointer select-none;
  }
  .sidebar-item:hover {
    @apply text-white/90;
    background: rgba(255, 255, 255, 0.05);
    box-shadow:
      -2px -2px 6px rgba(255, 255, 255, 0.02),
      2px 2px 6px rgba(0, 0, 0, 0.3);
  }
  .sidebar-item.active {
    @apply text-white font-semibold;
    background: linear-gradient(135deg, rgba(106,17,203,0.35), rgba(37,117,252,0.35));
    border: 1px solid rgba(255, 255, 255, 0.1);
    box-shadow:
      -3px -3px 8px rgba(255, 255, 255, 0.03),
      3px 3px 10px rgba(0, 0, 0, 0.4),
      inset 1px 1px 0px rgba(255, 255, 255, 0.07);
  }

  .light .sidebar-item { @apply text-[#0F0C29]/60; }
  .light .sidebar-item:hover {
    @apply text-[#0F0C29]/90;
    background: rgba(106, 17, 203, 0.06);
  }
  .light .sidebar-item.active {
    @apply text-[#6A11CB] font-semibold;
    background: linear-gradient(135deg, rgba(106,17,203,0.12), rgba(37,117,252,0.12));
    border: 1px solid rgba(106, 17, 203, 0.15);
  }

  /* ============================================================
     ICON CONTAINER HUNDIDO (para iconos en KPI cards)
     ============================================================ */
  .icon-inset {
    @apply w-12 h-12 rounded-2xl flex items-center justify-center;
    background: rgba(0, 0, 0, 0.2);
    box-shadow:
      inset 3px 3px 7px rgba(0, 0, 0, 0.4),
      inset -3px -3px 7px rgba(255, 255, 255, 0.02);
  }
  .light .icon-inset {
    background: rgba(230, 230, 250, 0.8);
    box-shadow:
      inset 3px 3px 7px rgba(163, 177, 198, 0.5),
      inset -3px -3px 7px rgba(255, 255, 255, 1);
  }

  /* ============================================================
     MODAL OVERLAY
     ============================================================ */
  .modal-overlay {
    @apply fixed inset-0 z-50 flex items-center justify-center p-4;
    background: rgba(0, 0, 0, 0.6);
    backdrop-filter: blur(8px);
  }

  /* ============================================================
     TABLE ROW
     ============================================================ */
  .table-row-glass {
    @apply border-b border-white/5 transition-all duration-150;
  }
  .table-row-glass:hover {
    background: rgba(255, 255, 255, 0.03);
  }
  .light .table-row-glass { @apply border-[#0F0C29]/8; }
  .light .table-row-glass:hover { background: rgba(106, 17, 203, 0.04); }
}
```

---

## 5. Componentes Base React

### AuroraBg.tsx

```tsx
import { motion } from 'framer-motion';

export const AuroraBg: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="aurora-bg-mesh">
    <motion.div
      animate={{ x: [0, 40, -20, 0], y: [0, -30, 50, 0] }}
      transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
      className="aurora-blob w-[500px] h-[500px] bg-[#4A00E0] -top-20 -left-20"
    />
    <motion.div
      animate={{ x: [0, -50, 30, 0], y: [0, 40, -30, 0] }}
      transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
      className="aurora-blob w-[600px] h-[600px] bg-[#8E2DE2] -bottom-32 -right-20"
    />
    <motion.div
      animate={{ x: [0, 30, -40, 0], y: [0, 60, -20, 0] }}
      transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
      className="aurora-blob w-[450px] h-[450px] bg-[#12C2E9] top-1/3 -left-40"
    />
    <div className="relative z-10 w-full min-h-screen">
      {children}
    </div>
  </div>
);
```

### GlassCard.tsx

```tsx
interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  inset?: boolean; // true = hundido, false = extruido (default)
}

export const GlassCard: React.FC<GlassCardProps> = ({ 
  children, className = '', inset = false, ...props 
}) => (
  <div
    className={`${inset ? 'glass-card-inset-3d' : 'glass-card-3d'} ${className}`}
    {...props}
  >
    {children}
  </div>
);
```

### GlassButton.tsx

```tsx
interface GlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'glass' | 'primary';
  loading?: boolean;
  children: React.ReactNode;
}

export const GlassButton: React.FC<GlassButtonProps> = ({
  variant = 'glass', loading = false, children, className = '', ...props
}) => (
  <button
    className={`
      ${variant === 'primary' ? 'btn-primary-gradient' : 'btn-neumorphic-tactile'}
      ${loading ? 'opacity-60 cursor-not-allowed' : ''}
      ${className}
    `}
    disabled={loading || props.disabled}
    {...props}
  >
    {loading ? <span className="animate-spin">⟳</span> : children}
  </button>
);
```

### IconInset.tsx

```tsx
export const IconInset: React.FC<{ 
  children: React.ReactNode; 
  className?: string 
}> = ({ children, className = '' }) => (
  <div className={`icon-inset ${className}`}>
    {children}
  </div>
);
```

---

## 6. Uso en Dashboard KPI Card

```tsx
<GlassCard className="flex items-center gap-5">
  <IconInset>
    <TrendingUp className="text-[#A29BFE]" strokeWidth={1.5} size={22} />
  </IconInset>
  <div className="flex flex-col gap-0.5">
    <span className="text-xs font-medium uppercase tracking-wider text-white/40">
      Ventas del mes
    </span>
    <span className="text-2xl font-semibold text-white">
      $1,240.00
    </span>
    <span className="text-[11px] text-white/30 italic">
      Actualizado ahora
    </span>
  </div>
</GlassCard>
```

---

## 7. Uso en Modal

```tsx
<div className="modal-overlay">
  <GlassCard className="w-full max-w-lg">
    <h2 className="text-lg font-semibold text-white mb-4">Título del Modal</h2>
    <input className="input-neumorphic mb-4" placeholder="Campo..." />
    <div className="flex gap-3 justify-end">
      <GlassButton variant="glass">Cancelar</GlassButton>
      <GlassButton variant="primary">Guardar</GlassButton>
    </div>
  </GlassCard>
</div>
```

---

## 8. Cómo usar con el agente

**Iniciar sesión con Codex/Copilot:**
```

```

---

*Aurora Neumorphic Glass v3.0 — Sistema de diseño unificado React + Flutter*
