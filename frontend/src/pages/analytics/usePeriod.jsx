import { useMemo, useState } from 'react'
import { startOfMonthsAgo, today } from '../../utils/format'
import Button from '../../components/ui/Button'

export const PERIODS = [
  { id: '1', label: 'Ce mois-ci', months: 0 },
  { id: '3', label: '3 mois', months: 2 },
  { id: '6', label: '6 mois', months: 5 },
  { id: '12', label: '12 mois', months: 11 },
  { id: 'all', label: 'Tout', months: null },
  { id: 'custom', label: 'Personnalisée', months: null },
]

/** Etat du filtre de période : { period, range: { from, to } } (chaînes vides = pas de borne). */
export function usePeriod(initial = '6') {
  const [period, setPeriod] = useState(initial)
  const [customFrom, setCustomFrom] = useState(startOfMonthsAgo(5))
  const [customTo, setCustomTo] = useState(today())

  const range = useMemo(() => {
    if (period === 'all') return { from: '', to: '' }
    if (period === 'custom') return { from: customFrom, to: customTo }
    return { from: startOfMonthsAgo(PERIODS.find((p) => p.id === period).months), to: today() }
  }, [period, customFrom, customTo])

  return { period, setPeriod, customFrom, setCustomFrom, customTo, setCustomTo, range }
}

export function PeriodFilter({ state, children }) {
  const showSecondRow = state.period === 'custom' || children
  return (
    <div className="mb-5 space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Période">
        {PERIODS.map((p) => (
          <Button key={p.id} size="sm" variant={state.period === p.id ? 'primary' : 'secondary'} onClick={() => state.setPeriod(p.id)}>
            {p.label}
          </Button>
        ))}
      </div>
      {showSecondRow && (
        <div className="flex flex-wrap items-end gap-3">
          {state.period === 'custom' && (
            <>
              <label className="text-xs text-slate-500">
                Du
                <input type="date" className="ml-2 rounded-lg border border-slate-300 px-2 py-1.5 text-sm" value={state.customFrom} onChange={(e) => state.setCustomFrom(e.target.value)} />
              </label>
              <label className="text-xs text-slate-500">
                Au
                <input type="date" className="ml-2 rounded-lg border border-slate-300 px-2 py-1.5 text-sm" value={state.customTo} onChange={(e) => state.setCustomTo(e.target.value)} />
              </label>
            </>
          )}
          {children}
        </div>
      )}
    </div>
  )
}
