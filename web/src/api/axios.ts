import axios from 'axios'
import { useAuthStore, waitForAuthHydration } from '../store/auth.store'
import { useUIStore } from '../store/ui.store'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1',
  headers: { 'Content-Type': 'application/json' },
})

// ── Request interceptor: attach JWT ───────────────────────────────────────
api.interceptors.request.use(
  async (config) => {
    await waitForAuthHydration()
    const token = useAuthStore.getState().token
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error),
)

// ── Response interceptor: handle 401 / silent refresh ────────────────────
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true
      try {
        const refreshToken = useAuthStore.getState().refreshToken
        const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1'
        const { data } = await axios.post(
          `${baseURL}/auth/refresh`,
          { refresh_token: refreshToken },
        )
        useAuthStore.getState().setAuth({
          token: data.data.token,
          refreshToken: data.data.refresh_token || refreshToken,
          usuario: useAuthStore.getState().usuario!,
        })
        original.headers.Authorization = `Bearer ${data.data.token}`
        return api(original)
      } catch {
        useUIStore.getState().setSessionExpired(true)
        useAuthStore.getState().clearAuth()
      }
    }
    return Promise.reject(error)
  },
)

export default api
