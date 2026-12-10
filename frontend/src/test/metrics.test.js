import { describe, expect, it } from 'vitest'
import {
  coverageMonths, isLate, levelRatio, lowestLevels, movementsByMonth, ordersInRange, plannedVsProduced, statusCounts, topMoved,
} from '../pages/analytics/metrics'
import { PRODUCTION_STATUS } from '../utils/status'

const stock = (over) => ({ id: 1, itemType: 'PRODUCT', itemId: 1, reference: 'R1', quantity: 50, minimumQuantity: 100, ...over })

describe('niveaux de stock', () => {
  it('exprime la quantité en % du seuil minimum', () => {
    expect(levelRatio(stock({ quantity: 50, minimumQuantity: 100 }))).toBe(50)
    expect(levelRatio(stock({ quantity: 250, minimumQuantity: 100 }))).toBe(250)
    expect(levelRatio(stock({ minimumQuantity: 0 }))).toBeNull()
  })
  it('classe les articles du plus critique au moins critique et ignore ceux sans seuil', () => {
    const rows = lowestLevels([
      stock({ id: 1, reference: 'A', quantity: 300, minimumQuantity: 100 }),
      stock({ id: 2, reference: 'B', quantity: 10, minimumQuantity: 100 }),
      stock({ id: 3, reference: 'C', quantity: 5, minimumQuantity: 0 }),
      stock({ id: 4, reference: 'D', quantity: 100, minimumQuantity: 100 }),
    ], 3)
    expect(rows.map((r) => r.reference)).toEqual(['B', 'D', 'A'])
  })
})

describe('mouvements', () => {
  const movements = [
    { stockId: 1, reference: 'R1', name: 'Un', unit: 'kg', movementType: 'IN', movementDate: '2026-10-05T10:00:00' },
    { stockId: 1, reference: 'R1', name: 'Un', unit: 'kg', movementType: 'OUT', movementDate: '2026-10-20T10:00:00' },
    { stockId: 2, reference: 'R2', name: 'Deux', unit: 'L', movementType: 'OUT', movementDate: '2026-11-02T10:00:00' },
    { stockId: 1, reference: 'R1', name: 'Un', unit: 'kg', movementType: 'OUT', movementDate: '2026-11-03T10:00:00' },
  ]
  it('compte entrées et sorties par mois', () => {
    expect(movementsByMonth(movements)).toEqual([
      { month: '2026-10', entrees: 1, sorties: 1 },
      { month: '2026-11', entrees: 0, sorties: 2 },
    ])
  })
  it('trouve les articles les plus mouvementés', () => {
    const top = topMoved(movements, 1)
    expect(top).toHaveLength(1)
    expect(top[0]).toMatchObject({ reference: 'R1', count: 3 })
  })
})

describe('couverture des matières premières', () => {
  const consumption = {
    monthly: [
      { month: '2026-10', materialId: 1, quantity: 100 },
      { month: '2026-11', materialId: 1, quantity: 300 },
      { month: '2026-11', materialId: 2, quantity: 50 },
    ],
  }
  it('divise le stock par la consommation mensuelle moyenne', () => {
    // moyenne = (100 + 300) / 2 = 200 par mois ; stock 500 -> 2,5 mois
    expect(coverageMonths(stock({ itemType: 'RAW_MATERIAL', itemId: 1, quantity: 500 }), consumption)).toBe(2.5)
  })
  it('renvoie null sans consommation connue ou pour un produit fini', () => {
    expect(coverageMonths(stock({ itemType: 'RAW_MATERIAL', itemId: 9 }), consumption)).toBeNull()
    expect(coverageMonths(stock({ itemType: 'PRODUCT', itemId: 1 }), consumption)).toBeNull()
    expect(coverageMonths(stock({ itemType: 'RAW_MATERIAL', itemId: 1 }), null)).toBeNull()
  })
})

describe('ordres de fabrication', () => {
  const orders = [
    { id: 1, orderNumber: 'AST-ORD-2026-001', status: 'COMPLETED', startDate: '2026-10-01', endDate: '2026-10-08', plannedQuantity: 500, producedQuantity: 500 },
    { id: 2, orderNumber: 'AST-ORD-2026-002', status: 'IN_PROGRESS', startDate: '2026-11-01', endDate: '2026-11-15', plannedQuantity: 300, producedQuantity: 85 },
    { id: 3, orderNumber: 'AST-ORD-2026-003', status: 'PLANNED', startDate: null, endDate: null, plannedQuantity: 400, producedQuantity: 0 },
    { id: 4, orderNumber: 'AST-ORD-2026-004', status: 'CANCELLED', startDate: '2026-11-10', endDate: null, plannedQuantity: 100, producedQuantity: 0 },
  ]
  it('détecte les retards uniquement pour les ordres ouverts', () => {
    expect(isLate(orders[1], '2026-12-07')).toBe(true)
    expect(isLate(orders[1], '2026-11-10')).toBe(false)
    expect(isLate(orders[0], '2026-12-07')).toBe(false) // terminé
    expect(isLate(orders[2], '2026-12-07')).toBe(false) // pas de date de fin
  })
  it('compte les ordres par statut', () => {
    expect(statusCounts(orders, PRODUCTION_STATUS).map((s) => [s.status, s.count])).toEqual([
      ['PLANNED', 1], ['IN_PROGRESS', 1], ['COMPLETED', 1], ['CANCELLED', 1],
    ])
  })
  it('filtre les ordres par date de début', () => {
    expect(ordersInRange(orders, '', '').length).toBe(4)
    expect(ordersInRange(orders, '2026-11-01', '2026-11-30').map((o) => o.id)).toEqual([2, 4])
    expect(ordersInRange(orders, '2026-10-01', '').map((o) => o.id)).toEqual([1, 2, 4]) // sans date de début : exclu
  })
  it('compare planifié et produit sans les ordres annulés', () => {
    const rows = plannedVsProduced(orders, 8)
    expect(rows.map((r) => r.ordre)).toEqual(['2026-001', '2026-002', '2026-003'])
    expect(rows[1]).toEqual({ ordre: '2026-002', planifie: 300, produit: 85 })
  })
})
