import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { authService } from '../services/authService'
import { setUnauthorizedHandler, tokenStorage } from '../services/api'
import { isTokenExpired, parseJwt } from '../utils/jwt'

export const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true) // true tant que la session n'est pas restauree

  const clearSession = useCallback(() => {
    tokenStorage.clear()
    setUser(null)
  }, [])

  // Un 401 renvoye par l'API deconnecte l'utilisateur.
  useEffect(() => {
    setUnauthorizedHandler(clearSession)
  }, [clearSession])

  // Restauration de la session au chargement de la page (F5).
  useEffect(() => {
    const token = tokenStorage.get()
    if (!token || isTokenExpired(token)) {
      tokenStorage.clear()
      setLoading(false)
      return
    }
    authService
      .me()
      .then(setUser)
      .catch(() => tokenStorage.clear())
      .finally(() => setLoading(false))
  }, [])

  // Deconnexion automatique a l'expiration du jeton.
  useEffect(() => {
    if (!user) return undefined
    const payload = parseJwt(tokenStorage.get())
    if (!payload?.exp) return undefined
    const delay = Math.max(payload.exp * 1000 - Date.now(), 0)
    const timer = setTimeout(clearSession, delay)
    return () => clearTimeout(timer)
  }, [user, clearSession])

  const login = useCallback(async (username, password) => {
    const data = await authService.login(username.trim(), password)
    tokenStorage.set(data.accessToken)
    setUser(data.user)
    return data.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await authService.logout() // trace de deconnexion cote backend
    } catch {
      // meme si l'appel echoue, on termine la session locale
    }
    clearSession()
  }, [clearSession])

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: !!user,
      login,
      logout,
      hasRole: (...roles) => !!user && roles.includes(user.role),
    }),
    [user, loading, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth doit etre utilise dans un <AuthProvider>')
  }
  return context
}
