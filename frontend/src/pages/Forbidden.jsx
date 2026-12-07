import { Link } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'

export default function Forbidden() {
  return (
    <div className="mx-auto mt-16 max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center">
      <ShieldAlert className="mx-auto text-amber-500" size={40} />
      <h1 className="mt-3 text-xl font-semibold">Accès refusé</h1>
      <p className="mt-1 text-sm text-slate-500">Votre rôle ne permet pas d'accéder à cette page.</p>
      <Link to="/" className="mt-4 inline-block text-sm font-medium text-indigo-600 hover:underline">
        Retour au tableau de bord
      </Link>
    </div>
  )
}
