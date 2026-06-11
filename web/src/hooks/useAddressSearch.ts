import { useEffect, useRef, useState } from 'react'
import { searchAddress, type NominatimResult } from '../services/nominatim.service'

export const useAddressSearch = (debounceMs = 500) => {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<NominatimResult[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (query.trim().length < 3) {
      setResults([])
      setError(null)
      setLoading(false)
      if (timerRef.current) {
        clearTimeout(timerRef.current)
      }
      return
    }

    if (timerRef.current) {
      clearTimeout(timerRef.current)
    }

    timerRef.current = setTimeout(async () => {
      setLoading(true)
      setError(null)

      try {
        const data = await searchAddress(query)
        setResults(data)
      } catch {
        setError('No se pudo buscar la dirección')
        setResults([])
      } finally {
        setLoading(false)
      }
    }, debounceMs)

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
      }
    }
  }, [debounceMs, query])

  const clearResults = () => setResults([])

  return { query, setQuery, results, loading, error, clearResults }
}

