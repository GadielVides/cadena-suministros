import { useNavigate } from 'react-router-dom'
import api from '../api/axios'
import { useAuthStore } from '../store/auth.store'

export function useAuth() {
  const { token, usuario, setAuth, clearAuth } = useAuthStore()
  const navigate = useNavigate()

  const login = async (email: string, password: string) => {
    const { data } = await api.post('/auth/login', { email, password })
    setAuth({
      token: data.data.token,
      refreshToken: data.data.refresh_token,
      usuario: data.data.usuario,
    })
    navigate('/dashboard')
  }

  const logout = async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      // ignore errors on logout
    } finally {
      clearAuth()
      navigate('/login')
    }
  }

  return {
    isAuthenticated: !!token,
    usuario,
    login,
    logout,
  }
}
