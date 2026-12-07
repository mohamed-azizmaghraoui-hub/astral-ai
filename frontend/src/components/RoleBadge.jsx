import { ROLE_BADGE_CLASSES, ROLE_LABELS } from '../config/roles'

export default function RoleBadge({ role }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
        ROLE_BADGE_CLASSES[role] ?? 'bg-slate-100 text-slate-700'
      }`}
    >
      {ROLE_LABELS[role] ?? role}
    </span>
  )
}
