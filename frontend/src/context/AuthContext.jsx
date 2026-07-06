import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { loginUser, registerUser, logoutUser, getMe } from '../api/auth.api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const navigate = useNavigate()
  const [user, setUser]       = useState(null)
  const [token, setToken]     = useState(null)
  const [loading, setLoading] = useState(true)

  const isAuthenticated = Boolean(token && user)

  const storeToken = (t) => {
    localStorage.setItem('cc_token', t)
    setToken(t)
  }

  const clearAuth = useCallback(() => {
    localStorage.removeItem('cc_token')
    setToken(null)
    setUser(null)
  }, [])

  // Run once on mount — restore session if token exists
  const checkAuth = useCallback(async () => {
    const saved = localStorage.getItem('cc_token')
    if (!saved) { setLoading(false); return }
    setToken(saved)
    try {
      const res = await getMe()
      setUser(res.data.data.user)
    } catch {
      clearAuth()
    } finally {
      setLoading(false)
    }
  }, [clearAuth])

  useEffect(() => { checkAuth() }, [checkAuth])

  const login = async (email, password) => {
    try {
      const res = await loginUser({ email, password })
      const { token: t, user: u } = res.data.data
      storeToken(t)
      setUser(u)
      return { success: true }
    } catch (err) {
      return { success: false, message: err.message || 'Login failed.' }
    }
  }

  const register = async (name, email, password) => {
    try {
      const res = await registerUser({ name, email, password })
      const { token: t, user: u } = res.data.data
      storeToken(t)
      setUser(u)
      return { success: true }
    } catch (err) {
      return { success: false, message: err.message || 'Registration failed.' }
    }
  }

  const logout = async () => {
    try { await logoutUser() } catch { /* ignore */ }
    clearAuth()
    navigate('/login')
  }

  // Called after OAuth callback stores a token externally
  const loadUser = async () => {
    try {
      const res = await getMe()
      setUser(res.data.data.user)
    } catch {
      clearAuth()
    }
  }

  return (
    <AuthContext.Provider value={{ user, token, loading, isAuthenticated, login, register, logout, loadUser, setUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
