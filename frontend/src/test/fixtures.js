export const USERS = {
  admin: { id: 1, username: 'admin', email: 'admin@astral-ai.tn', role: 'ADMIN', active: true, createdAt: '2026-01-05T09:00:00' },
  stock: { id: 2, username: 'stock_manager', email: 'stock@astral-ai.tn', role: 'STOCK_MANAGER', active: true, createdAt: '2026-01-06T09:00:00' },
  prod: { id: 3, username: 'production_manager', email: 'production@astral-ai.tn', role: 'PRODUCTION_MANAGER', active: true, createdAt: '2026-01-07T09:00:00' },
}

export const products = [
  { id: 1, reference: 'AST-AQU-MAT', name: 'Aquastral Mat', category: 'Peinture intérieure', description: 'Peinture mate', unit: 'seau', active: true },
  { id: 2, reference: 'AST-AQU-SAT', name: 'Aquastral Satin', category: 'Peinture intérieure', description: 'Peinture satinée', unit: 'seau', active: true },
  { id: 3, reference: 'AST-CEL-001', name: 'Celluc', category: 'Peinture laquée', description: 'Laque brillante', unit: 'seau', active: false },
]

export const materials = [
  { id: 1, reference: 'MP-RES-001', name: 'Résine acrylique', description: 'Liant', unit: 'kg' },
  { id: 2, reference: 'MP-PIG-001', name: 'Pigment blanc', description: 'Pigment', unit: 'kg' },
]

export const stocks = [
  { id: 1, itemType: 'PRODUCT', itemId: 1, reference: 'AST-AQU-MAT', name: 'Aquastral Mat', category: 'Peinture intérieure', unit: 'seau', quantity: 450, minimumQuantity: 100, location: 'Entrepôt A', lowStock: false },
  { id: 2, itemType: 'PRODUCT', itemId: 2, reference: 'AST-AQU-SAT', name: 'Aquastral Satin', category: 'Peinture intérieure', unit: 'seau', quantity: 85, minimumQuantity: 100, location: 'Entrepôt A', lowStock: true },
  { id: 7, itemType: 'RAW_MATERIAL', itemId: 1, reference: 'MP-RES-001', name: 'Résine acrylique', category: null, unit: 'kg', quantity: 2500, minimumQuantity: 500, location: 'Magasin', lowStock: false },
  { id: 8, itemType: 'RAW_MATERIAL', itemId: 2, reference: 'MP-PIG-001', name: 'Pigment blanc', category: null, unit: 'kg', quantity: 150, minimumQuantity: 200, location: 'Magasin', lowStock: true },
]

export const movements = [
  { id: 1, stockId: 1, itemType: 'PRODUCT', reference: 'AST-AQU-MAT', name: 'Aquastral Mat', unit: 'seau', movementType: 'IN', quantity: 40, movementDate: '2026-12-07T11:24:52.608635', description: 'Production lot', performedBy: 'admin' },
  { id: 2, stockId: 7, itemType: 'RAW_MATERIAL', reference: 'MP-RES-001', name: 'Résine acrylique', unit: 'kg', movementType: 'OUT', quantity: 20, movementDate: '2026-12-07T11:24:52.700000', description: 'Consommation', performedBy: 'admin' },
]

const batch = {
  id: 6,
  batchNumber: 'AST-LOT-2026-006',
  producedQuantity: 40,
  productionDate: '2026-12-07',
  consumptions: [{ id: 1, rawMaterialId: 1, rawMaterialReference: 'MP-RES-001', rawMaterialName: 'Résine acrylique', unit: 'kg', quantityConsumed: 20 }],
}

const baseOrder = { productId: 1, productReference: 'AST-AQU-MAT', productName: 'Aquastral Mat', unit: 'seau', endDate: null, batches: [] }

export const orders = [
  { ...baseOrder, id: 7, orderNumber: 'AST-ORD-2026-007', plannedQuantity: 100, producedQuantity: 40, achievementRate: 40, status: 'IN_PROGRESS', startDate: '2026-12-07', batchCount: 1 },
  { ...baseOrder, id: 8, orderNumber: 'AST-ORD-2026-008', plannedQuantity: 300, producedQuantity: 0, achievementRate: 0, status: 'PLANNED', startDate: '2026-12-10', batchCount: 0 },
  { ...baseOrder, id: 1, orderNumber: 'AST-ORD-2026-001', plannedQuantity: 500, producedQuantity: 500, achievementRate: 100, status: 'COMPLETED', startDate: '2026-10-01', endDate: '2026-10-08', batchCount: 2 },
]

export const orderDetails = {
  7: { ...orders[0], batches: [batch] },
  8: { ...orders[1] },
  1: { ...orders[2], batches: [{ ...batch, id: 1, batchNumber: 'AST-LOT-2026-001', producedQuantity: 500 }] },
}

export const dashboard = {
  stock: {
    totalsByUnit: [
      { itemType: 'PRODUCT', unit: 'seau', totalQuantity: 535, itemCount: 2 },
      { itemType: 'RAW_MATERIAL', unit: 'kg', totalQuantity: 2650, itemCount: 2 },
    ],
    productsByCategory: [{ category: 'Peinture intérieure', unit: 'seau', totalQuantity: 535, itemCount: 2 }],
    lowStockCount: 2,
    lowStock: [stocks[1], stocks[3]],
  },
  productionThisMonth: 40,
  productionPreviousMonth: 0,
  productionVariationPercent: null,
  achievementRateThisMonth: 40,
  topConsumedMaterialThisMonth: { materialId: 1, reference: 'MP-RES-001', name: 'Résine acrylique', unit: 'kg', quantity: 20 },
  recentMovements: movements,
  recentOrders: [orders[0]],
  generatedAt: '2026-12-07T12:00:00',
}

export const productionAnalytics = {
  from: '2026-07-01',
  to: '2026-12-07',
  totalProduced: 1100,
  byProduct: [{ productId: 1, reference: 'AST-AQU-MAT', name: 'Aquastral Mat', category: 'Peinture intérieure', unit: 'seau', quantity: 700 }],
  monthly: [
    { month: '2026-10', quantity: 500, variationPercent: null },
    { month: '2026-11', quantity: 600, variationPercent: 20 },
  ],
  plannedQuantity: 1200,
  producedOnPlannedOrders: 1000,
  achievementRate: 83.33,
}

export const consumptionAnalytics = {
  from: '2026-07-01',
  to: '2026-12-07',
  byMaterial: [{ materialId: 1, reference: 'MP-RES-001', name: 'Résine acrylique', unit: 'kg', quantity: 600 }],
  monthly: [{ month: '2026-11', materialId: 1, reference: 'MP-RES-001', name: 'Résine acrylique', unit: 'kg', quantity: 600 }],
  topMaterial: { materialId: 1, reference: 'MP-RES-001', name: 'Résine acrylique', unit: 'kg', quantity: 600 },
}

export const users = [USERS.admin, USERS.stock, USERS.prod]

export const audit = [
  { id: 3, username: 'admin', eventType: 'PRODUCTION_BATCH_CREATED', entityType: 'ProductionBatch', entityId: '6', details: 'AST-LOT-2026-006 : 40.000 seau', createdAt: '2026-12-07T11:24:52.608635' },
  { id: 2, username: 'admin', eventType: 'LOGIN', entityType: 'User', entityId: '1', details: 'Connexion réussie', createdAt: '2026-12-07T11:23:51.079412' },
]

export const conversations = [{ id: 3, title: 'Quels sont les mouvements de stock les plus récents ?', createdAt: '2026-11-22T14:00:00' }]

/** Erreur de type Axios renvoyee par le backend (format ApiError). */
export function apiError(status, message, fieldErrors = null) {
  return Object.assign(new Error(message), { response: { status, data: { status, message, fieldErrors } } })
}
