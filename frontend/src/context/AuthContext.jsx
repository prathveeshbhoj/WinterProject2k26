
import { createContext, useContext, useEffect, useState } from 'react'
import { apiGet, apiPost, setCsrfToken } from '../api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  async function refreshUser() {
    try {
      const data = await apiGet('/api/me')

      if (data.csrf) setCsrfToken(data.csrf)

      if (data.logged_in) {
        setUser({
          user_id: data.user_id,
          username: data.username,
        })
      } else {
        setUser(null)
        setCsrfToken(null)
      }
    } catch (error) {
      console.error('Could not restore login session:', error)
      setUser(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refreshUser()
  }, [])

  async function login(email, password) {
    const data = await apiPost('/api/login', { email, password })
    if (data.csrf) setCsrfToken(data.csrf)
    setUser({ username: data.username })
    return data
  }

  async function logout() {
    await apiPost('/api/logout', {})
    setUser(null)
    setCsrfToken(null)
  }

  return (
    <AuthContext.Provider value={{
      user, loading, isAuthenticated: Boolean(user),
      login, logout, refreshUser,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
