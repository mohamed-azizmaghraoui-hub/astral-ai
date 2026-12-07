import { LogOut, Menu } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import RoleBadge from './RoleBadge'

export default function Navbar({ onMenuClick }) {
  const { user, logout } = useAuth()

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
      <button type="button" onClick={onMenuClick} className="rounded p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Ouvrir le menu">
        <Menu size={22} />
      </button>
      <div className="hidden text-sm text-slate-500 lg:block">Société Tunisienne des Peintures ASTRAL</div>

      <div className="flex items-center gap-4">
        <div className="text-right">
          <p className="text-sm font-medium text-slate-800">{user?.username}</p>
          <RoleBadge role={user?.role} />
        </div>
        <button
          type="button"
          onClick={logout}
          className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
        >
          <LogOut size={16} />
          <span className="hidden sm:inline">Déconnexion</span>
        </button>
      </div>
    </header>
  )
}
