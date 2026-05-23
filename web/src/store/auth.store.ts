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
  hasHydrated: boolean
  setHasHydrated: (value: boolean) => void
  setAuth: (data: AuthData) => void
  clearAuth: () => void
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      token: null,
      refreshToken: null,
      usuario: null,
      hasHydrated: false,
      setHasHydrated: (value) => set({ hasHydrated: value }),
      setAuth: (data) =>
        set({
          token: data.token,
          refreshToken: data.refreshToken,
          usuario: data.usuario,
        }),
      clearAuth: () =>
        set({ token: null, refreshToken: null, usuario: null }),
    }),
    {
      name: 'auth-storage',
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true)
      },
    },
  ),
)

export const waitForAuthHydration = async (): Promise<void> => {
  if (useAuthStore.getState().hasHydrated) return

  await new Promise<void>((resolve) => {
    const unsub = useAuthStore.subscribe((s) => {
      if (s.hasHydrated) {
        unsub()
        resolve()
      }
    })
  })
}
