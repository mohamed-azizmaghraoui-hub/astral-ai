import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="mx-auto mt-16 max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center">
      <h1 className="text-xl font-semibold">Page introuvable</h1>
      <p className="mt-1 text-sm text-slate-500">L'adresse demandée n'existe pas.</p>
      <Link to="/" className="mt-4 inline-block text-sm font-medium text-indigo-600 hover:underline">
        Retour au tableau de bord
      </Link>
    </div>
  )
}
