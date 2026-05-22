import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface AuthUser {
  id_usuario: number
  nombre: string
  id_rol: number
  id_sucursal: number | null
}

export interface AuthData {
  token: string
  refreshToken: string
  usuario: AuthUser
}

interface AuthStore {
  token: string | null
  refreshToken: string | null
  usuario: AuthUser | null
  setAuth: (data: AuthData) => void
  clearAuth: () => void
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      token: null,
      refreshToken: null,
      usuario: null,
      setAuth: (data) =>
        set({
          token: data.token,
          refreshToken: data.refreshToken,
          usuario: data.usuario,
        }),
      clearAuth: () =>
        set({ token: null, refreshToken: null, usuario: null }),
    }),
    { name: 'auth-storage' },
  ),
)
