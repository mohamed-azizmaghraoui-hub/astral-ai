// Calculs purs des tableaux de bord par rôle (testés unitairement).

/** Niveau de stock en % du seuil minimum (null si aucun seuil défini). 100 % = exactement au seuil. */
export function levelRatio(stock) {
  const min = Number(stock.minimumQuantity)
  if (!(min > 0)) return null
  return (Number(stock.quantity) / min) * 100
}

/** Les n articles les plus proches (ou sous) de leur seuil, du plus critique au moins critique. */
export function lowestLevels(stocks, n = 10) {
  return stocks
    .map((s) => ({ ...s, ratio: levelRatio(s) }))
    .filter((s) => s.ratio !== null)
    .sort((a, b) => a.ratio - b.ratio)
    .slice(0, n)
}

/** Nombre d'entrées / sorties par mois, trié par mois croissant. */
export function movementsByMonth(movements) {
  const map = new Map()
  for (const m of movements) {
    const month = String(m.movementDate).slice(0, 7)
    const entry = map.get(month) ?? { month, entrees: 0, sorties: 0 }
    if (m.movementType === 'IN') entry.entrees += 1
    else entry.sorties += 1
    map.set(month, entry)
  }
  return [...map.values()].sort((a, b) => a.month.localeCompare(b.month))
}

/** Articles ayant fait l'objet du plus grand nombre de mouvements. */
export function topMoved(movements, n = 5) {
  const map = new Map()
  for (const m of movements) {
    const entry = map.get(m.stockId) ?? { stockId: m.stockId, reference: m.reference, name: m.name, unit: m.unit, count: 0 }
    entry.count += 1
    map.set(m.stockId, entry)
  }
  return [...map.values()].sort((a, b) => b.count - a.count).slice(0, n)
}

/**
 * Couverture estimée d'une matière première en mois : stock / consommation mensuelle moyenne.
 * La moyenne porte sur les mois où la matière a été consommée. null si aucune consommation connue.
 */
export function coverageMonths(stock, consumption) {
  if (stock.itemType !== 'RAW_MATERIAL' || !consumption) return null
  const rows = (consumption.monthly ?? []).filter((m) => m.materialId === stock.itemId)
  const total = rows.reduce((sum, m) => sum + Number(m.quantity), 0)
  if (rows.length === 0 || total <= 0) return null
  return Number(stock.quantity) / (total / rows.length)
}

/** Répartition des ordres par statut (statuts absents ignorés). */
export function statusCounts(orders, labels) {
  const counts = {}
  orders.forEach((o) => {
    counts[o.status] = (counts[o.status] ?? 0) + 1
  })
  return Object.keys(labels)
    .filter((status) => counts[status])
    .map((status) => ({ status, label: labels[status].label, count: counts[status] }))
}

/** Un ordre planifié ou en cours dont la date de fin prévue est dépassée. */
export function isLate(order, todayIso) {
  return (order.status === 'PLANNED' || order.status === 'IN_PROGRESS') && !!order.endDate && order.endDate < todayIso
}

/** Ordres dont la date de début est dans la période (bornes vides = ouvertes). */
export function ordersInRange(orders, from, to) {
  return orders.filter((o) => {
    if (!from && !to) return true
    if (!o.startDate) return false
    return (!from || o.startDate >= from) && (!to || o.startDate <= to)
  })
}

/** Planifié vs produit pour les n derniers ordres non annulés (du plus ancien au plus récent). */
export function plannedVsProduced(orders, n = 8) {
  return orders
    .filter((o) => o.status !== 'CANCELLED')
    .sort((a, b) => b.id - a.id)
    .slice(0, n)
    .reverse()
    .map((o) => ({ ordre: o.orderNumber.replace(/^AST-ORD-/, ''), planifie: Number(o.plannedQuantity), produit: Number(o.producedQuantity) }))
}
