const TONES = {
  default: 'bg-indigo-50 text-indigo-600',
  danger: 'bg-red-50 text-red-600',
  success: 'bg-emerald-50 text-emerald-600',
  warning: 'bg-amber-50 text-amber-600',
}

export default function StatCard({ title, value, hint, icon: Icon, tone = 'default' }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-slate-500">{title}</p>
          <p className="mt-1 truncate text-2xl font-semibold text-slate-900">{value}</p>
          {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
        </div>
        {Icon && (
          <div className={`rounded-lg p-2 ${TONES[tone]}`}>
            <Icon size={20} />
          </div>
        )}
      </div>
    </div>
  )
}
