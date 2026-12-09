const numberFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 })

export function fmtNumber(value, digits) {
  if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) return '—'
  if (digits !== undefined) {
    return new Intl.NumberFormat('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(Number(value))
  }
  return numberFormat.format(Number(value))
}

export function fmtPercent(value) {
  if (value === null || value === undefined) return '—'
  return `${fmtNumber(value, 1)} %`
}

// Les LocalDateTime Java ont des microsecondes ("2026-12-07T11:24:52.378694") : on garde 3 decimales pour tous les navigateurs.
function toDate(value) {
  if (!value) return null
  const text = String(value).replace(/(\.\d{3})\d+/, '$1')
  return new Date(text.length === 10 ? `${text}T00:00:00` : text)
}

export function fmtDate(value) {
  const d = toDate(value)
  return d ? new Intl.DateTimeFormat('fr-FR').format(d) : '—'
}

export function fmtDateTime(value) {
  const d = toDate(value)
  return d ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(d) : '—'
}

/** "2026-11" -> "nov. 2026" */
export function fmtMonth(month) {
  if (!month) return '—'
  return new Intl.DateTimeFormat('fr-FR', { month: 'short', year: 'numeric' }).format(new Date(`${month}-01T00:00:00`))
}

export function toIsoDate(date) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export const today = () => toIsoDate(new Date())

/** Premier jour du mois, "monthsBack" mois avant le mois courant. */
export function startOfMonthsAgo(monthsBack) {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() - monthsBack)
  return toIsoDate(d)
}
