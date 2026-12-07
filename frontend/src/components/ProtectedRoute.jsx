import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Spinner from './Spinner'
import Forbidden from '../pages/Forbidden'

/**
 * Protège un groupe de routes :
 *  - utilisateur non connecté -> redirection vers /login (on mémorise la page demandée)
 *  - rôle non autorisé (prop "roles") -> page « Accès refusé »
 */
export default function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <Spinner fullScreen label="Chargement de la session…" />
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  if (roles && !roles.includes(user.role)) return <Forbidden />
  return <Outlet />
}
