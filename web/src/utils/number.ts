export const toNullableNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') {
    return null
  }

  const next = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(next) ? next : null
}

export const formatCoordinate = (value: unknown, digits = 6): string | null => {
  const next = toNullableNumber(value)
  return next === null ? null : next.toFixed(digits)
}

