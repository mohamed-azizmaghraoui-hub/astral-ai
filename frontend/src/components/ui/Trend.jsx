import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { fmtPercent } from '../../utils/format'

/** Variation en % entre deux periodes (null si la periode de reference est vide). */
export default function Trend({ value, label = 'vs mois précédent' }) {
  if (value === null || value === undefined) return <span className="text-slate-400">— {label}</span>
  const positive = Number(value) >= 0
  const Icon = positive ? ArrowUpRight : ArrowDownRight
  return (
    <span className={`inline-flex items-center gap-1 ${positive ? 'text-emerald-600' : 'text-red-600'}`}>
      <Icon size={14} />
      {positive ? '+' : ''}
      {fmtPercent(value)} <span className="text-slate-400">{label}</span>
    </span>
  )
}
