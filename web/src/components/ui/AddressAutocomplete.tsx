import { useEffect, useState, type ChangeEvent } from 'react'
import { Loader2, MapPin } from 'lucide-react'
import { useAddressSearch } from '../../hooks/useAddressSearch'
import type { NominatimResult } from '../../services/nominatim.service'

interface AddressAutocompleteProps {
  value: string
  onChange: (value: string) => void
  onSelect?: (result: NominatimResult) => void
  placeholder?: string
  label?: string
  required?: boolean
}

export function AddressAutocomplete({
  value,
  onChange,
  onSelect,
  placeholder = 'Buscar dirección...',
  label,
  required = false,
}: AddressAutocompleteProps) {
  const { query, setQuery, results, loading, error, clearResults } = useAddressSearch(500)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    setQuery(value)
  }, [setQuery, value])

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const nextValue = event.target.value
    onChange(nextValue)
    setQuery(nextValue)
    setOpen(true)
  }

  const handleSelect = (result: NominatimResult) => {
    onChange(result.display_name)
    setQuery(result.display_name)
    clearResults()
    setOpen(false)
    onSelect?.(result)
  }

  return (
    <div className="relative w-full">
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
          onFocus={() => {
            if (query.trim().length >= 3 && results.length > 0) {
              setOpen(true)
            }
          }}
          onBlur={() => {
            window.setTimeout(() => setOpen(false), 150)
          }}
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

      {error && query.trim().length >= 3 && (
        <p className="mt-1 text-xs text-red-400">{error}</p>
      )}

      {open && results.length > 0 && (
        <div className="absolute z-50 mt-1 w-full glass-card-3d p-2 flex flex-col gap-1">
          {results.map((result) => (
            <button
              key={result.place_id}
              type="button"
              onMouseDown={() => handleSelect(result)}
              className="flex items-start gap-2 rounded-xl px-3 py-2 text-left text-sm text-white/80 transition-all hover:bg-white/10"
            >
              <MapPin
                size={14}
                strokeWidth={1.5}
                className="mt-0.5 shrink-0 text-[#A29BFE]"
              />
              <span className="line-clamp-2">{result.display_name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
