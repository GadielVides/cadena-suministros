# Nominatim + Leaflet — Contexto de Integración
# Sistema de Cadena de Suministros (React Web)

> Servicio de geocodificación gratuito de OpenStreetMap.
> Reemplaza Google Places API sin costo ni API key.
> Solo aplica al frontend React (/web).

---

## 1. Qué hace Nominatim en este proyecto

| Uso | Dónde | Descripción |
|---|---|---|
| **Autocompletar dirección** | VentasPage, POSPage | Al escribir `direccion_entrega`, sugiere direcciones reales |
| **Geocodificación inversa** | MapaGPSPage | Coordenadas GPS → texto legible ("Calle X, Ciudad") |
| **Dirección legible en mapa** | MapaGPSPage info window | Mostrar ubicación del repartidor en texto |
| **Validar dirección de entrega** | PedidosPage | Confirmar que la dirección existe antes de crear pedido |

---

## 2. Endpoints de Nominatim

Base URL: `https://nominatim.openstreetmap.org`

### Search (texto → coordenadas + sugerencias)
```
GET /search?q={texto}&format=json&addressdetails=1&limit=5&countrycodes=sv
```

### Reverse (coordenadas → dirección)
```
GET /reverse?lat={lat}&lon={lon}&format=json&addressdetails=1
```

### Parámetros importantes

| Parámetro | Valor | Descripción |
|---|---|---|
| `format` | `json` | Respuesta en JSON |
| `addressdetails` | `1` | Incluye desglose de dirección |
| `limit` | `5` | Máximo resultados (autocompletar) |
| `countrycodes` | `sv` | Filtrar por El Salvador |
| `accept-language` | `es` | Respuestas en español |

---

## 3. Regla de Uso Justo (IMPORTANTE)

Nominatim es gratuito pero tiene límites:

```
✅ Máximo 1 request por segundo
✅ Siempre incluir User-Agent con nombre del proyecto
✅ No hacer scraping masivo
❌ No llamar en cada keystroke (usar debounce 500ms)
❌ No llamar sin User-Agent
```

---

## 4. Servicio React — `src/services/nominatim.service.ts`

```typescript
const BASE_URL = 'https://nominatim.openstreetmap.org';
const USER_AGENT = 'CadenaSuministros/1.0 (contacto@cadena.com)';

export interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address: {
    road?: string;
    suburb?: string;
    city?: string;
    state?: string;
    country?: string;
    postcode?: string;
  };
}

export interface NominatimReverseResult {
  display_name: string;
  address: NominatimResult['address'];
}

// Buscar dirección por texto (autocompletar)
export const searchAddress = async (
  query: string,
  countryCode = 'sv'
): Promise<NominatimResult[]> => {
  if (!query || query.trim().length < 3) return [];

  const params = new URLSearchParams({
    q: query,
    format: 'json',
    addressdetails: '1',
    limit: '5',
    countrycodes: countryCode,
    'accept-language': 'es',
  });

  const res = await fetch(`${BASE_URL}/search?${params}`, {
    headers: { 'User-Agent': USER_AGENT },
  });

  if (!res.ok) throw new Error('Error en búsqueda de dirección');
  return res.json();
};

// Coordenadas → dirección legible
export const reverseGeocode = async (
  lat: number,
  lon: number
): Promise<NominatimReverseResult | null> => {
  const params = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
    format: 'json',
    addressdetails: '1',
    'accept-language': 'es',
  });

  const res = await fetch(`${BASE_URL}/reverse?${params}`, {
    headers: { 'User-Agent': USER_AGENT },
  });

  if (!res.ok) return null;
  return res.json();
};
```

---

## 5. Hook — `src/hooks/useAddressSearch.ts`

```typescript
import { useState, useEffect, useRef } from 'react';
import { searchAddress, NominatimResult } from '../services/nominatim.service';

export const useAddressSearch = (debounceMs = 500) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<NominatimResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (query.trim().length < 3) {
      setResults([]);
      return;
    }

    // Debounce: esperar 500ms antes de llamar a Nominatim
    if (timerRef.current) clearTimeout(timerRef.current);

    timerRef.current = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await searchAddress(query);
        setResults(data);
      } catch {
        setError('No se pudo buscar la dirección');
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, debounceMs);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [query, debounceMs]);

  const clearResults = () => setResults([]);

  return { query, setQuery, results, loading, error, clearResults };
};
```

---

## 6. Componente — `src/components/ui/AddressAutocomplete.tsx`

```tsx
import { useRef, useState } from 'react';
import { MapPin, Loader2 } from 'lucide-react';
import { useAddressSearch } from '../../hooks/useAddressSearch';
import { NominatimResult } from '../../services/nominatim.service';

interface AddressAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onSelect?: (result: NominatimResult) => void;
  placeholder?: string;
  label?: string;
  required?: boolean;
}

export const AddressAutocomplete: React.FC<AddressAutocompleteProps> = ({
  value,
  onChange,
  onSelect,
  placeholder = 'Buscar dirección...',
  label,
  required = false,
}) => {
  const { query, setQuery, results, loading, clearResults } = useAddressSearch(500);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    onChange(val);
    setQuery(val);
    setOpen(true);
  };

  const handleSelect = (result: NominatimResult) => {
    onChange(result.display_name);
    setQuery(result.display_name);
    clearResults();
    setOpen(false);
    onSelect?.(result);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      {label && (
        <label className="block text-sm font-medium text-white/70 mb-1.5">
          {label} {required && <span className="text-red-400">*</span>}
        </label>
      )}

      <div className="relative">
        <MapPin
          className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A29BFE]"
          size={16}
          strokeWidth={1.5}
        />
        <input
          type="text"
          value={value}
          onChange={handleInputChange}
          onFocus={() => results.length > 0 && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder={placeholder}
          className="input-neumorphic pl-9 pr-9"
        />
        {loading && (
          <Loader2
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A29BFE] animate-spin"
            size={16}
          />
        )}
      </div>

      {/* Dropdown de sugerencias */}
      {open && results.length > 0 && (
        <div className="absolute z-50 w-full mt-1 glass-card-3d p-2 flex flex-col gap-1">
          {results.map((result) => (
            <button
              key={result.place_id}
              type="button"
              onMouseDown={() => handleSelect(result)}
              className="flex items-start gap-2 px-3 py-2 rounded-xl text-left
                         text-white/80 text-sm hover:bg-white/10 transition-all"
            >
              <MapPin
                size={14}
                strokeWidth={1.5}
                className="text-[#A29BFE] mt-0.5 shrink-0"
              />
              <span className="line-clamp-2">{result.display_name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
```

---

## 7. Hook — `src/hooks/useReverseGeocode.ts`

```typescript
import { useState, useCallback } from 'react';
import { reverseGeocode } from '../services/nominatim.service';

export const useReverseGeocode = () => {
  const [address, setAddress] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const decode = useCallback(async (lat: number, lon: number) => {
    setLoading(true);
    try {
      const result = await reverseGeocode(lat, lon);
      if (result) setAddress(result.display_name);
    } finally {
      setLoading(false);
    }
  }, []);

  return { address, loading, decode };
};
```

---

## 8. Uso en MapaGPSPage — Dirección legible del repartidor

```tsx
import { useReverseGeocode } from '../../hooks/useReverseGeocode';

// Cuando llega nueva posición de un repartidor:
const { address, decode } = useReverseGeocode();

useEffect(() => {
  if (selectedRepartidor?.latitud && selectedRepartidor?.longitud) {
    decode(
      Number(selectedRepartidor.latitud),
      Number(selectedRepartidor.longitud)
    );
  }
}, [selectedRepartidor]);

// En el popup del marcador:
<Popup>
  <div className="text-sm">
    <p className="font-semibold">{repartidor.nombre}</p>
    <p className="text-white/60 text-xs">{address ?? 'Obteniendo dirección...'}</p>
    <p className="text-white/40 text-xs">
      Velocidad: {repartidor.velocidad ?? 0} km/h
    </p>
  </div>
</Popup>
```

---

## 9. Uso en VentasPage / POSPage — Autocompletar dirección de entrega

```tsx
import { AddressAutocomplete } from '../../components/ui/AddressAutocomplete';
import { NominatimResult } from '../../services/nominatim.service';

// En el modal de crear venta / checkout POS:
const [direccionEntrega, setDireccionEntrega] = useState('');
const [coords, setCoords] = useState<{ lat: string; lon: string } | null>(null);

const handleAddressSelect = (result: NominatimResult) => {
  // Guardar coordenadas seleccionadas para mostrar en mapa si se necesita
  setCoords({ lat: result.lat, lon: result.lon });
};

// En el JSX del modal:
<AddressAutocomplete
  label="Dirección de entrega"
  value={direccionEntrega}
  onChange={setDireccionEntrega}
  onSelect={handleAddressSelect}
  placeholder="Ej: Calle Principal, San Salvador"
  required
/>
```

---

## 10. Caché de Reverse Geocoding (optimización)

Para no llamar a Nominatim en cada actualización GPS del mapa:

```typescript
// src/services/nominatim.service.ts — agregar al final

const reverseCache = new Map<string, string>();

export const reverseGeocodeWithCache = async (
  lat: number,
  lon: number
): Promise<string> => {
  // Redondear a 4 decimales (~11m de precisión) para cachear
  const key = `${lat.toFixed(4)},${lon.toFixed(4)}`;

  if (reverseCache.has(key)) {
    return reverseCache.get(key)!;
  }

  const result = await reverseGeocode(lat, lon);
  const address = result?.display_name ?? `${lat.toFixed(5)}, ${lon.toFixed(5)}`;

  reverseCache.set(key, address);
  return address;
};
```

---

## 11. Orden de Implementación

```
1. Crear src/services/nominatim.service.ts
2. Crear src/hooks/useAddressSearch.ts
3. Crear src/hooks/useReverseGeocode.ts
4. Crear src/components/ui/AddressAutocomplete.tsx
5. Reemplazar input de direccion_entrega en VentasPage
6. Reemplazar input de direccion_entrega en POSPage (checkout modal)
7. Agregar dirección legible en popup de MapaGPSPage
8. Agregar caché de reverse geocoding en nominatim.service.ts
```

---

## 12. Instrucción para el Agente

```
Read DesignSystem.md and this Nominatim.md before implementing.

Implement Nominatim geocoding integration in /web:

1. Create src/services/nominatim.service.ts (section 4)
2. Create src/hooks/useAddressSearch.ts (section 5)
3. Create src/hooks/useReverseGeocode.ts (section 7)
4. Create src/components/ui/AddressAutocomplete.tsx (section 6)
   - Style with Aurora Glass (input-neumorphic, glass-card-3d)
   - lucide-react MapPin icon strokeWidth={1.5}
   - Dropdown results with glass style

5. Replace direccion_entrega input in:
   - VentasPage create modal → use AddressAutocomplete
   - POSPage checkout modal → use AddressAutocomplete

6. In MapaGPSPage:
   - Use reverseGeocodeWithCache() on marker click/selection
   - Show readable address in Leaflet Popup

RULES:
- Always debounce 500ms before calling Nominatim
- Always include User-Agent header
- Never call on every keystroke
- Use cache for reverse geocoding

Run npx tsc --noEmit → 0 errors.
```

---

*Nominatim.md v1.0 — Geocodificación gratuita para React Web*
