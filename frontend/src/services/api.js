import axios from 'axios'

const TOKEN_KEY = 'astral_token'

/** Stockage du jeton JWT (localStorage : simple pour un projet pedagogique ; voir README pour les limites). */
export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8081',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
})

// Ajoute automatiquement "Authorization: Bearer <jeton>" a chaque requete.
api.interceptors.request.use((config) => {
  const token = tokenStorage.get()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Si le backend repond 401 (jeton expire ou invalide), on deconnecte l'utilisateur.
let onUnauthorized = null
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const isLoginCall = error.config?.url?.includes('/api/auth/login')
    if (status === 401 && !isLoginCall && onUnauthorized) {
      onUnauthorized()
    }
    return Promise.reject(error)
  },
)

/** Transforme une erreur Axios en message lisible (format ApiError du backend). */
export function getErrorMessage(error) {
  if (error.code === 'ERR_NETWORK' || !error.response) {
    return "Impossible de joindre le serveur. Vérifiez que le backend est démarré (port 8081)."
  }
  const data = error.response.data
  if (data?.fieldErrors && Object.keys(data.fieldErrors).length > 0) {
    return Object.values(data.fieldErrors).join(' ; ')
  }
  if (data?.message) {
    return data.message
  }
  if (error.response.status === 403) {
    return "Accès refusé : droits insuffisants."
  }
  return `Erreur ${error.response.status}`
}

/** Erreurs de validation par champ renvoyees par le backend ({ champ: message }). */
export function getFieldErrors(error) {
  return error?.response?.data?.fieldErrors ?? {}
}

export default api
