import { fmtPercent } from '../../utils/format'

export default function ProgressBar({ value }) {
  if (value === null || value === undefined) return <span className="text-slate-400">—</span>
  const pct = Math.max(0, Math.min(Number(value), 100))
  const color = Number(value) >= 90 ? 'bg-emerald-500' : Number(value) >= 50 ? 'bg-amber-500' : 'bg-red-400'
  return (
    <div className="flex min-w-24 items-center gap-2">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-14 text-right text-xs text-slate-600">{fmtPercent(value)}</span>
    </div>
  )
}
