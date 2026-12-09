import { NavLink } from 'react-router-dom'
import {
  BarChart3,
  Bot,
  FlaskConical,
  Factory,
  LayoutDashboard,
  Package,
  ShieldCheck,
  Warehouse,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { AI_ROLES, CAN, PRODUCTION_ROLES } from '../config/roles'

// roles = null : visible par tous les utilisateurs connectés.
const NAV_ITEMS = [
  { to: '/', label: 'Tableau de bord', icon: LayoutDashboard, roles: null, end: true },
  { to: '/products', label: 'Produits', icon: Package, roles: null },
  { to: '/raw-materials', label: 'Matières premières', icon: FlaskConical, roles: null },
  { to: '/stocks', label: 'Stocks', icon: Warehouse, roles: null },
  { to: '/production', label: 'Production', icon: Factory, roles: PRODUCTION_ROLES },
  { to: '/analytics', label: 'Analyses', icon: BarChart3, roles: null },
  { to: '/assistant', label: 'Assistant IA', icon: Bot, roles: AI_ROLES },
  { to: '/admin', label: 'Administration', icon: ShieldCheck, roles: CAN.administer },
]

export default function Sidebar({ open, onClose }) {
  const { user } = useAuth()
  const items = NAV_ITEMS.filter((item) => !item.roles || item.roles.includes(user?.role))

  return (
    <>
      {/* Fond sombre sur mobile quand le menu est ouvert */}
      {open && <div className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" onClick={onClose} />}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 transform bg-slate-900 text-slate-200 transition-transform lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <div>
            <p className="text-lg font-semibold text-white">Astral AI</p>
            <p className="text-xs text-slate-400">Stocks &amp; production</p>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-slate-800 lg:hidden" aria-label="Fermer le menu">
            <X size={20} />
          </button>
        </div>

        <nav className="mt-4 space-y-1 px-3">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  )
}
