# Design System — Aurora Glass v2.0

> Archivo de contexto para agentes de desarrollo.
> Aplica este sistema en TODA pantalla o componente que se genere,
> tanto en React + Vite como en Flutter.

---

## Instrucción base para el agente

Cuando se pida diseñar cualquier pantalla o componente, aplicar
siempre el efecto **Aurora Glass**:
- Las tarjetas deben ser translúcidas (glassmorphism)
- Los bordes deben ser extremadamente finos y brillantes
- El fondo debe tener formas orgánicas degradadas en tonos púrpura y azul profundo
- Evitar colores sólidos y sombras negras pesadas
- Nunca usar fondos blancos o grises planos

---

## 1. Paleta de Colores

| Token | Valor | Uso |
|---|---|---|
| `color-bg` | `#0F0C29` | Fondo base (Deep Midnight) |
| `color-primary-start` | `#6A11CB` | Gradiente primario inicio (Vibrant Violet) |
| `color-primary-end` | `#2575FC` | Gradiente primario fin (Electric Blue) |
| `color-secondary` | `#A29BFE` | Iconos y texto secundario (Soft Lavender) |
| `color-aurora-1` | `#4A00E0` | Mancha aurora 1 |
| `color-aurora-2` | `#8E2DE2` | Mancha aurora 2 |
| `color-aurora-3` | `#12C2E9` | Mancha aurora 3 |
| `color-surface` | `rgba(255,255,255,0.05–0.10)` | Superficie de vidrio |
| `color-border` | `rgba(255,255,255,0.12)` | Borde de vidrio |

---

## 2. Parámetros de Glassmorphism

Aplicar en todo contenedor, tarjeta o panel:

```
backdrop-filter:  blur(20px – 30px)
background:       rgba(255, 255, 255, 0.05) – rgba(255, 255, 255, 0.10)
border:           1px solid rgba(255, 255, 255, 0.12)
border-radius:    24px – 32px  (esquinas muy redondeadas, estilo iOS)
box-shadow:       0 8px 32px 0 rgba(0, 0, 0, 0.37)
padding interno:  mínimo 24px
```

---

## 3. Fondo Aurora (Mesh Gradient Animado)

El fondo **nunca es estático**. Simula fluidos orgánicos:

- Mínimo 3 manchas de color con opacidad al 40%
- Layer blur de 80px – 120px sobre cada mancha
- Animación lenta en ejes X e Y (movimiento de "líquido bajo el cristal")
- Colores: `#4A00E0`, `#8E2DE2`, `#12C2E9`

---

## 4. Tipografía

| Elemento | Fuente | Peso | Opacidad |
|---|---|---|---|
| Títulos | Poppins / Montserrat / SF Pro | Semi-Bold (600) | 100% |
| Subtítulos | Poppins / Montserrat / SF Pro | Regular (400) | 60% |
| Cuerpo | Poppins / Montserrat / SF Pro | Regular (400) | 80% |
| Labels | Poppins / Montserrat / SF Pro | Medium (500) | 70% |

Texto sobre vidrio: agregar `text-shadow: 0 2px 4px rgba(0,0,0,0.5)` si el fondo es claro.

---

## 5. Botones (Neumorphic Glass)

```
background:    rgba(255, 255, 255, 0.15)
border:        1px solid rgba(255, 255, 255, 0.20)
border-radius: 16px
color:         #FFFFFF
icons:         blancos puros o con glow sutil
```

---

## 6. Implementación React + Vite

### CSS base (`index.css` o `globals.css`)

```css
/* Aurora Background */
.aurora-bg {
  background-color: #0F0C29;
  background-image:
    radial-gradient(ellipse at 20% 50%, rgba(74, 0, 224, 0.4) 0%, transparent 60%),
    radial-gradient(ellipse at 80% 20%, rgba(142, 45, 226, 0.4) 0%, transparent 60%),
    radial-gradient(ellipse at 60% 80%, rgba(18, 194, 233, 0.4) 0%, transparent 60%);
  min-height: 100vh;
}

/* Glass Card */
.glass-card {
  background: rgba(255, 255, 255, 0.05);
  backdrop-filter: blur(25px);
  -webkit-backdrop-filter: blur(25px);
  border: 1px solid rgba(255, 255, 255, 0.10);
  border-radius: 24px;
  box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.40);
  padding: 24px;
}

/* Glass Button */
.glass-btn {
  background: rgba(255, 255, 255, 0.15);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.20);
  border-radius: 16px;
  color: #FFFFFF;
  cursor: pointer;
}

/* Primary Gradient Button */
.btn-primary {
  background: linear-gradient(135deg, #6A11CB 0%, #2575FC 100%);
  border: none;
  border-radius: 16px;
  color: #FFFFFF;
  font-weight: 600;
}
```

### Tailwind equivalentes

```
Fondo base:      bg-[#0F0C29]
Glass card:      bg-white/5 backdrop-blur-2xl border border-white/10 rounded-3xl shadow-2xl
Glass button:    bg-white/15 backdrop-blur-md border border-white/20 rounded-2xl
Primary button:  bg-gradient-to-r from-[#6A11CB] to-[#2575FC] rounded-2xl
Texto primario:  text-white font-semibold
Texto secundario: text-[#A29BFE] opacity-60
```

### Stack de dependencias React

```bash
npm install framer-motion lucide-react
```

| Librería | Uso |
|---|---|
| `framer-motion` | Animaciones de opacidad, escala y entrada |
| `lucide-react` | Iconos con `strokeWidth={1.5}` |
| `tailwindcss` | Utilidades de estilo |

### Animación aurora (framer-motion)

```tsx
// Mancha de aurora animada
<motion.div
  animate={{ x: [0, 30, 0], y: [0, -20, 0] }}
  transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
  className="absolute w-96 h-96 rounded-full bg-[#4A00E0]/40 blur-[100px]"
/>
```

---

## 7. Implementación Flutter

### Fondo Aurora

```dart
// Usar Stack como base con manchas posicionadas
Stack(
  children: [
    // Fondo base
    Container(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF0F0C29), Color(0xFF1A1A4E)],
        ),
      ),
    ),
    // Manchas aurora
    Positioned(
      top: -100, left: -100,
      child: _AuroraBlob(color: Color(0xFF4A00E0)),
    ),
    Positioned(
      bottom: 100, right: -50,
      child: _AuroraBlob(color: Color(0xFF8E2DE2)),
    ),
    Positioned(
      top: 300, right: 100,
      child: _AuroraBlob(color: Color(0xFF12C2E9)),
    ),
  ],
)

// Widget de mancha aurora
class _AuroraBlob extends StatelessWidget {
  final Color color;
  const _AuroraBlob({required this.color});

  @override
  Widget build(BuildContext context) {
    return ImageFiltered(
      imageFilter: ImageFilter.blur(sigmaX: 100, sigmaY: 100),
      child: Container(
        width: 300, height: 300,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: color.withOpacity(0.4),
        ),
      ),
    );
  }
}
```

### Glass Container

```dart
ClipRRect(
  borderRadius: BorderRadius.circular(30),
  child: BackdropFilter(
    filter: ImageFilter.blur(sigmaX: 25, sigmaY: 25),
    child: Container(
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: Colors.white.withOpacity(0.05),
        borderRadius: BorderRadius.circular(30),
        border: Border.all(
          color: Colors.white.withOpacity(0.12),
          width: 0.5,
        ),
      ),
      child: child,
    ),
  ),
)
```

### Gradiente primario (botón o acento)

```dart
decoration: BoxDecoration(
  gradient: LinearGradient(
    colors: [Color(0xFF6A11CB), Color(0xFF2575FC)],
    begin: Alignment.centerLeft,
    end: Alignment.centerRight,
  ),
  borderRadius: BorderRadius.circular(16),
)
```

### Tipografía Flutter

```dart
// Título
TextStyle(
  fontFamily: 'Poppins',
  fontWeight: FontWeight.w600,
  fontSize: 24,
  color: Colors.white,
)

// Subtítulo
TextStyle(
  fontFamily: 'Poppins',
  fontWeight: FontWeight.w400,
  fontSize: 14,
  color: Colors.white.withOpacity(0.6),
)
```

---

## 8. Cómo usar este archivo con el agente

Al iniciar cualquier sesión de desarrollo escribe:

**Para React:**
```
Actúa según las reglas de DesignSystem.md (Aurora Glass v2.0).
Necesito el componente [nombre] siguiendo el estilo Aurora Glass para React + Vite + Tailwind.
```

**Para Flutter:**
```
Actúa según las reglas de DesignSystem.md (Aurora Glass v2.0).
Necesito la pantalla [nombre] siguiendo el estilo Aurora Glass para Flutter.
```

---

*Aurora Glass v2.0 — Sistema de diseño unificado para React y Flutter*
