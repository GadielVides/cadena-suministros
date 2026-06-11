import { useCallback, useRef } from 'react'
import { reverseGeocodeWithCache } from '../services/nominatim.service'

export const useReverseGeocode = () => {
  const cacheRef = useRef<Map<string, string | null>>(new Map())

  const decode = useCallback(async (lat: number, lon: number) => {
    return reverseGeocodeWithCache(lat, lon, cacheRef.current)
  }, [])

  return { reverseGeocodeWithCache: decode }
}

