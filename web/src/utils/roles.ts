export const ROLE_IDS = {
  admin: 1,
  vendedor: 2,
  bodeguero: 3,
  repartidor: 4,
} as const

export const ROLE_LABELS: Record<number, string> = {
  [ROLE_IDS.admin]: 'Admin',
  [ROLE_IDS.vendedor]: 'Vendedor',
  [ROLE_IDS.bodeguero]: 'Bodeguero',
  [ROLE_IDS.repartidor]: 'Repartidor',
}

export const HOME_PATH_BY_ROLE: Record<number, string> = {
  [ROLE_IDS.admin]: '/dashboard',
  [ROLE_IDS.vendedor]: '/productos',
  [ROLE_IDS.bodeguero]: '/vehiculos',
  [ROLE_IDS.repartidor]: '/mapa',
}

export const canViewCosts = (idRol?: number | null) => idRol === ROLE_IDS.admin
