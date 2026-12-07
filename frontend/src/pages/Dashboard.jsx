import { useEffect, useState } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { authService } from '../services/authService'
import PageHeader from '../components/PageHeader'
import RoleBadge from '../components/RoleBadge'

/** Version initiale (J13-J14) : confirme la session et la connexion à l'API. Les indicateurs arrivent au J15. */
export default function Dashboard() {
  const { user } = useAuth()
  const [apiStatus, setApiStatus] = useState('checking') // checking | up | down

  useEffect(() => {
    authService
      .health()
      .then((data) => setApiStatus(data.status === 'UP' ? 'up' : 'down'))
      .catch(() => setApiStatus('down'))
  }, [])

  return (
    <>
      <PageHeader title={`Bonjour ${user?.username}`} subtitle="Bienvenue sur la plateforme Astral AI." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Utilisateur connecté</p>
          <p className="mt-1 text-lg font-semibold">{user?.username}</p>
          <p className="text-sm text-slate-500">{user?.email}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Rôle</p>
          <div className="mt-2">
            <RoleBadge role={user?.role} />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Connexion à l'API</p>
          <div className="mt-2 flex items-center gap-2 text-sm font-medium">
            {apiStatus === 'checking' && <span className="text-slate-500">Vérification…</span>}
            {apiStatus === 'up' && (
              <>
                <CheckCircle2 size={18} className="text-emerald-600" />
                <span className="text-emerald-700">Backend joignable</span>
              </>
            )}
            {apiStatus === 'down' && (
              <>
                <XCircle size={18} className="text-red-600" />
                <span className="text-red-700">Backend injoignable</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">
        Les indicateurs de synthèse (stock, alertes, production, dernières opérations) seront ajoutés au jour J15.
      </div>
    </>
  )
}
