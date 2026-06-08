export const toNullableNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') {
    return null
  }

  const next = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(next) ? next : null
}

