const BASE_URL = 'https://nominatim.openstreetmap.org'
const USER_AGENT = 'CadenaSuministros/1.0 (contacto@cadena.com)'

export interface NominatimResult {
  place_id: number
  display_name: string
  lat: string
  lon: string
  address: {
    road?: string
    suburb?: string
    city?: string
    town?: string
    municipality?: string
    county?: string
    state?: string
    country?: string
    postcode?: string
  }
}

export interface NominatimReverseResult {
  display_name: string
  address: NominatimResult['address']
}

const reverseCache = new Map<string, string | null>()

const buildHeaders = () => ({
  'User-Agent': USER_AGENT,
  'Accept-Language': 'es',
})

const buildReverseKey = (lat: number, lon: number) => `${lat.toFixed(5)}:${lon.toFixed(5)}`

export const searchAddress = async (
  query: string,
  countryCode = 'sv',
): Promise<NominatimResult[]> => {
  if (!query || query.trim().length < 3) {
    return []
  }

  const params = new URLSearchParams({
    q: query,
    format: 'json',
    addressdetails: '1',
    limit: '5',
    countrycodes: countryCode,
    'accept-language': 'es',
  })

  const response = await fetch(`${BASE_URL}/search?${params.toString()}`, {
    headers: buildHeaders(),
  })

  if (!response.ok) {
    throw new Error('Error en búsqueda de dirección')
  }

  return response.json() as Promise<NominatimResult[]>
}

export const reverseGeocode = async (
  lat: number,
  lon: number,
): Promise<NominatimReverseResult | null> => {
  const params = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
    format: 'json',
    addressdetails: '1',
    'accept-language': 'es',
  })

  const response = await fetch(`${BASE_URL}/reverse?${params.toString()}`, {
    headers: buildHeaders(),
  })

  if (!response.ok) {
    return null
  }

  return response.json() as Promise<NominatimReverseResult>
}

export const reverseGeocodeWithCache = async (
  lat: number,
  lon: number,
  cache = reverseCache,
): Promise<string | null> => {
  const key = buildReverseKey(lat, lon)

  if (cache.has(key)) {
    return cache.get(key) ?? null
  }

  try {
    const result = await reverseGeocode(lat, lon)
    const address = result?.display_name ?? null
    cache.set(key, address)
    return address
  } catch {
    cache.set(key, null)
    return null
  }
}

