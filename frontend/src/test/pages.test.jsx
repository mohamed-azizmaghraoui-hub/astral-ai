import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Dashboard from '../pages/Dashboard'
import Products from '../pages/Products'
import RawMaterials from '../pages/RawMaterials'
import Stocks from '../pages/Stocks'
import Production from '../pages/Production'
import Analytics from '../pages/Analytics'
import Assistant from '../pages/Assistant'
import Admin from '../pages/Admin'
import { analyticsService } from '../services/analyticsService'
import { chatbotService } from '../services/chatbotService'
import { productionService } from '../services/productionService'
import { productService } from '../services/productService'
import { rawMaterialService } from '../services/rawMaterialService'
import { stockService } from '../services/stockService'
import { userService } from '../services/userService'
import {
  USERS, apiError, audit, consumptionAnalytics, conversations, dashboard, materials, movements, orderDetails, orders,
  productionAnalytics, products, stocks, users,
} from './fixtures'
import { renderWithProviders } from './utils'

vi.mock('../services/analyticsService')
vi.mock('../services/chatbotService')
vi.mock('../services/productionService')
vi.mock('../services/productService')
vi.mock('../services/rawMaterialService')
vi.mock('../services/stockService')
vi.mock('../services/userService')

beforeEach(() => {
  vi.resetAllMocks()
  analyticsService.dashboard.mockResolvedValue(dashboard)
  analyticsService.production.mockResolvedValue(productionAnalytics)
  analyticsService.consumption.mockResolvedValue(consumptionAnalytics)
  analyticsService.stock.mockResolvedValue(dashboard.stock)
  productService.list.mockResolvedValue(products)
  productService.documents.mockResolvedValue([])
  rawMaterialService.list.mockResolvedValue(materials)
  stockService.list.mockImplementation(async (params) => (params?.type ? stocks.filter((s) => s.itemType === params.type) : stocks))
  stockService.movements.mockResolvedValue(movements)
  productionService.list.mockResolvedValue(orders)
  productionService.get.mockImplementation(async (id) => orderDetails[id])
  userService.list.mockResolvedValue(users)
  userService.audit.mockResolvedValue(audit)
  chatbotService.conversations.mockResolvedValue(conversations)
  chatbotService.health.mockResolvedValue({ backend: 'UP', aiService: 'UP' })
})

// ------------------------------------------------------------------------------------------------
describe('Tableau de bord (J15)', () => {
  it('affiche les indicateurs, les alertes, les mouvements et les ordres récents', async () => {
    renderWithProviders(<Dashboard />)
    expect(await screen.findByText('Stocks en alerte')).toBeInTheDocument()
    expect(screen.getByText('Production du mois')).toBeInTheDocument()
    expect(screen.getAllByText('Résine acrylique').length).toBeGreaterThan(0) // matière la plus consommée
    expect(screen.getByText('AST-AQU-SAT')).toBeInTheDocument() // article en alerte
    expect(screen.getByText('AST-ORD-2026-007')).toBeInTheDocument() // ordre récent
    expect(screen.getByText(/Dernières opérations de stock/i)).toBeInTheDocument()
  })

  it('masque les ordres de fabrication au responsable de stock', async () => {
    renderWithProviders(<Dashboard />, { user: USERS.stock })
    await screen.findByText('Stocks en alerte')
    expect(screen.queryByText(/Derniers ordres de fabrication/i)).not.toBeInTheDocument()
  })

  it("affiche l'erreur et permet de réessayer", async () => {
    const user = userEvent.setup()
    analyticsService.dashboard.mockRejectedValueOnce(apiError(500, 'Erreur interne du serveur'))
    renderWithProviders(<Dashboard />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Erreur interne du serveur')
    await user.click(screen.getByRole('button', { name: /réessayer/i }))
    expect(await screen.findByText('Stocks en alerte')).toBeInTheDocument()
  })
})

// ------------------------------------------------------------------------------------------------
describe('Produits (J16)', () => {
  it("liste les produits et filtre par recherche et par statut", async () => {
    const user = userEvent.setup()
    renderWithProviders(<Products />)
    expect(await screen.findByText('Aquastral Mat')).toBeInTheDocument()
    expect(screen.getByText('Celluc')).toBeInTheDocument()
    await user.type(screen.getByLabelText(/rechercher/i), 'satin')
    expect(screen.queryByText('Aquastral Mat')).not.toBeInTheDocument()
    expect(screen.getByText('Aquastral Satin')).toBeInTheDocument()
    await user.clear(screen.getByLabelText(/rechercher/i))
    await user.selectOptions(screen.getByLabelText(/filtrer par statut/i), 'inactive')
    expect(screen.getByText('Celluc')).toBeInTheDocument()
    expect(screen.queryByText('Aquastral Mat')).not.toBeInTheDocument()
  })

  it('administrateur : crée un produit après validation du formulaire', async () => {
    const user = userEvent.setup()
    productService.create.mockResolvedValue({ ...products[0], id: 9 })
    renderWithProviders(<Products />)
    await screen.findByText('Aquastral Mat')
    await user.click(screen.getByRole('button', { name: /nouveau produit/i }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: /enregistrer/i }))
    expect(await within(dialog).findByText('La référence est obligatoire')).toBeInTheDocument()
    expect(productService.create).not.toHaveBeenCalled()

    await user.type(within(dialog).getByLabelText(/^référence/i), 'AST-VER-001')
    await user.type(within(dialog).getByLabelText(/^nom/i), 'Vernis')
    await user.type(within(dialog).getByLabelText(/^unité/i), 'seau')
    await user.click(within(dialog).getByRole('button', { name: /enregistrer/i }))
    await waitFor(() =>
      expect(productService.create).toHaveBeenCalledWith({ reference: 'AST-VER-001', name: 'Vernis', category: '', description: '', unit: 'seau' }),
    )
  })

  it("affiche l'erreur 409 du backend quand la référence existe déjà", async () => {
    const user = userEvent.setup()
    productService.create.mockRejectedValue(apiError(409, 'La référence produit AST-AQU-MAT existe déjà'))
    renderWithProviders(<Products />)
    await screen.findByText('Aquastral Mat')
    await user.click(screen.getByRole('button', { name: /nouveau produit/i }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText(/^référence/i), 'AST-AQU-MAT')
    await user.type(within(dialog).getByLabelText(/^nom/i), 'Doublon')
    await user.type(within(dialog).getByLabelText(/^unité/i), 'seau')
    await user.click(within(dialog).getByRole('button', { name: /enregistrer/i }))
    expect(await within(dialog).findByText(/existe déjà/i)).toBeInTheDocument()
  })

  it("responsable de stock : aucune action d'écriture", async () => {
    renderWithProviders(<Products />, { user: USERS.stock })
    await screen.findByText('Aquastral Mat')
    expect(screen.queryByRole('button', { name: /nouveau produit/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /modifier/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /désactiver/i })).not.toBeInTheDocument()
  })

  it('désactive un produit après confirmation', async () => {
    const user = userEvent.setup()
    productService.deactivate.mockResolvedValue()
    renderWithProviders(<Products />)
    await screen.findByText('Aquastral Mat')
    const row = screen.getByText('Aquastral Mat').closest('tr')
    await user.click(within(row).getByRole('button', { name: /désactiver/i }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /désactiver/i }))
    await waitFor(() => expect(productService.deactivate).toHaveBeenCalledWith(1))
  })

  it("montre le détail : stock et documents techniques", async () => {
    const user = userEvent.setup()
    productService.documents.mockResolvedValue([{ id: 1, productId: 1, title: 'Fiche technique Aquastral Mat', filePath: 'documents/fiches/Aquastral_Mat.pdf', documentType: 'DATASHEET' }])
    renderWithProviders(<Products />)
    await screen.findByText('Aquastral Mat')
    const row = screen.getByText('Aquastral Mat').closest('tr')
    await user.click(within(row).getByRole('button', { name: /détail/i }))
    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText('Fiche technique Aquastral Mat')).toBeInTheDocument()
    expect(within(dialog).getByText(/450/)).toBeInTheDocument()
  })
})

// ------------------------------------------------------------------------------------------------
describe('Matières premières (J17)', () => {
  it('liste les matières avec leur niveau de stock', async () => {
    renderWithProviders(<RawMaterials />)
    expect(await screen.findByText('Résine acrylique')).toBeInTheDocument()
    expect(screen.getByText('Pigment blanc')).toBeInTheDocument()
    expect(screen.getAllByText('Stock faible').length).toBe(1) // pigment : 150 <= 200
  })

  it("affiche l'explication du backend quand la suppression est refusée (409)", async () => {
    const user = userEvent.setup()
    rawMaterialService.remove.mockRejectedValue(apiError(409, 'Suppression impossible : la matière MP-RES-001 est utilisée dans des consommations de production'))
    renderWithProviders(<RawMaterials />)
    const row = (await screen.findByText('Résine acrylique')).closest('tr')
    await user.click(within(row).getByRole('button', { name: /supprimer/i }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /supprimer/i }))
    expect(await screen.findByText(/Suppression impossible/i)).toBeInTheDocument()
  })

  it('le responsable de production ne peut ni créer ni supprimer', async () => {
    renderWithProviders(<RawMaterials />, { user: USERS.prod })
    await screen.findByText('Résine acrylique')
    expect(screen.queryByRole('button', { name: /nouvelle matière/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /supprimer/i })).not.toBeInTheDocument()
  })
})

// ------------------------------------------------------------------------------------------------
describe('Stocks (J18)', () => {
  it('affiche les stocks, les alertes et filtre sur le stock faible', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Stocks />, { user: USERS.stock })
    expect(await screen.findByText('AST-AQU-MAT')).toBeInTheDocument()
    await user.click(screen.getByLabelText(/stock faible uniquement/i))
    expect(screen.queryByText('AST-AQU-MAT')).not.toBeInTheDocument()
    expect(screen.getByText('AST-AQU-SAT')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: /alertes/i }))
    expect(screen.getByText('MP-PIG-001')).toBeInTheDocument()
  })

  it("enregistre une entrée de stock avec l'aperçu du nouveau stock", async () => {
    const user = userEvent.setup()
    stockService.recordMovement.mockResolvedValue({ movement: movements[0], stock: { ...stocks[0], quantity: 500 } })
    renderWithProviders(<Stocks />, { user: USERS.stock })
    await screen.findByText('AST-AQU-MAT')
    await user.click(screen.getByRole('button', { name: /nouveau mouvement/i }))
    await user.selectOptions(screen.getByLabelText(/^article/i), '1')
    await user.type(screen.getByLabelText(/^quantité/i), '50')
    expect(screen.getByText(/Stock après mouvement : 500/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /enregistrer/i }))
    await waitFor(() => expect(stockService.recordMovement).toHaveBeenCalledWith({ stockId: 1, movementType: 'IN', quantity: 50, description: '' }))
  })

  it('signale une sortie supérieure au stock et affiche le refus 409 du backend', async () => {
    const user = userEvent.setup()
    stockService.recordMovement.mockRejectedValue(apiError(409, 'Stock insuffisant pour AST-AQU-SAT : disponible 85 seau, demandé 999 seau'))
    renderWithProviders(<Stocks />, { user: USERS.stock })
    await screen.findByText('AST-AQU-MAT')
    await user.click(screen.getByRole('button', { name: /nouveau mouvement/i }))
    await user.selectOptions(screen.getByLabelText(/^article/i), '2')
    await user.click(screen.getByText('Sortie'))
    await user.type(screen.getByLabelText(/^quantité/i), '999')
    expect(screen.getByText(/stock insuffisant$/i)).toBeInTheDocument() // alerte avant envoi
    await user.click(screen.getByRole('button', { name: /enregistrer/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Stock insuffisant pour AST-AQU-SAT')
  })

  it("le responsable de production peut consulter mais pas modifier les stocks", async () => {
    renderWithProviders(<Stocks />, { user: USERS.prod })
    await screen.findByText('AST-AQU-MAT')
    expect(screen.queryByRole('button', { name: /nouveau mouvement/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^seuil$/i })).not.toBeInTheDocument()
  })

  it("modifie le seuil minimum d'un stock", async () => {
    const user = userEvent.setup()
    stockService.updateSettings.mockResolvedValue({ ...stocks[0], minimumQuantity: 120 })
    renderWithProviders(<Stocks />)
    const row = (await screen.findByText('AST-AQU-MAT')).closest('tr')
    await user.click(within(row).getByRole('button', { name: /^seuil$/i }))
    const dialog = screen.getByRole('dialog')
    const input = within(dialog).getByLabelText(/^seuil minimum \(/i)
    await user.clear(input)
    await user.type(input, '120')
    await user.click(within(dialog).getByRole('button', { name: /enregistrer/i }))
    await waitFor(() => expect(stockService.updateSettings).toHaveBeenCalledWith(1, { minimumQuantity: 120, location: 'Entrepôt A' }))
  })

  it("onglet Mouvements : applique le filtre de type", async () => {
    const user = userEvent.setup()
    renderWithProviders(<Stocks />)
    await screen.findByText('AST-AQU-MAT')
    await user.click(screen.getByRole('tab', { name: /mouvements/i }))
    await user.selectOptions(screen.getByLabelText(/type de mouvement/i), 'OUT')
    await waitFor(() => expect(stockService.movements).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'OUT' })))
  })
})

// ------------------------------------------------------------------------------------------------
describe('Production (J19-J20)', () => {
  it('liste les ordres et filtre par statut', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Production />, { user: USERS.prod })
    expect(await screen.findByText('AST-ORD-2026-007')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^planifié \(\d+\)/i }))
    expect(screen.queryByText('AST-ORD-2026-007')).not.toBeInTheDocument()
    expect(screen.getByText('AST-ORD-2026-008')).toBeInTheDocument()
  })

  it("crée un ordre de fabrication", async () => {
    const user = userEvent.setup()
    productionService.create.mockResolvedValue(orderDetails[8])
    renderWithProviders(<Production />, { user: USERS.prod })
    await screen.findByText('AST-ORD-2026-007')
    await user.click(screen.getByRole('button', { name: /nouvel ordre/i }))
    await user.selectOptions(screen.getByLabelText(/^produit/i), '1')
    await user.type(screen.getByLabelText(/quantité planifiée/i), '300')
    await user.click(screen.getByRole('button', { name: /enregistrer/i }))
    await waitFor(() => expect(productionService.create).toHaveBeenCalledWith(expect.objectContaining({ productId: 1, plannedQuantity: 300 })))
  })

  it("propose uniquement les actions autorisées selon le statut (en cours : lot, terminer, annuler)", async () => {
    const user = userEvent.setup()
    renderWithProviders(<Production />, { user: USERS.prod })
    const row = (await screen.findByText('AST-ORD-2026-007')).closest('tr')
    await user.click(within(row).getByRole('button', { name: /détail/i }))
    const dialog = await screen.findByRole('dialog', { name: /ordre ast-ord-2026-007/i })
    expect(await within(dialog).findByText('AST-LOT-2026-006')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: /enregistrer un lot/i })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: /terminer l'ordre/i })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: /annuler l'ordre/i })).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: /démarrer/i })).not.toBeInTheDocument()
  })

  it("un ordre terminé est clos : plus aucune action", async () => {
    const user = userEvent.setup()
    renderWithProviders(<Production />)
    const row = (await screen.findByText('AST-ORD-2026-001')).closest('tr')
    await user.click(within(row).getByRole('button', { name: /détail/i }))
    const dialog = await screen.findByRole('dialog', { name: /ordre ast-ord-2026-001/i })
    expect(await within(dialog).findByText(/ordre est clos/i)).toBeInTheDocument()
  })

  it("démarre un ordre planifié après confirmation", async () => {
    const user = userEvent.setup()
    productionService.changeStatus.mockResolvedValue({ ...orderDetails[8], status: 'IN_PROGRESS' })
    renderWithProviders(<Production />, { user: USERS.prod })
    const row = (await screen.findByText('AST-ORD-2026-008')).closest('tr')
    await user.click(within(row).getByRole('button', { name: /détail/i }))
    const dialog = await screen.findByRole('dialog', { name: /ordre ast-ord-2026-008/i })
    await user.click(await within(dialog).findByRole('button', { name: /démarrer la production/i }))
    await user.click(within(screen.getByRole('dialog', { name: /démarrer la production/i })).getByRole('button', { name: /confirmer/i }))
    await waitFor(() => expect(productionService.changeStatus).toHaveBeenCalledWith(8, 'IN_PROGRESS'))
  })

  it("enregistre un lot avec ses consommations", async () => {
    const user = userEvent.setup()
    productionService.addBatch.mockResolvedValue(orderDetails[7])
    renderWithProviders(<Production />, { user: USERS.prod })
    const row = (await screen.findByText('AST-ORD-2026-007')).closest('tr')
    await user.click(within(row).getByRole('button', { name: /détail/i }))
    const detail = await screen.findByRole('dialog', { name: /ordre ast-ord-2026-007/i })
    await user.click(await within(detail).findByRole('button', { name: /enregistrer un lot/i }))

    const batch = await screen.findByRole('dialog', { name: /enregistrer un lot/i })
    await user.type(within(batch).getByLabelText(/quantité produite/i), '40')
    await user.click(within(batch).getByRole('button', { name: /ajouter une matière/i }))
    await user.selectOptions(within(batch).getByLabelText('Matière première 1'), '1')
    await user.type(within(batch).getByLabelText('Quantité consommée 1'), '20')
    await user.click(within(batch).getByRole('button', { name: /enregistrer le lot/i }))
    await waitFor(() =>
      expect(productionService.addBatch).toHaveBeenCalledWith(7, expect.objectContaining({
        producedQuantity: 40,
        consumptions: [{ rawMaterialId: 1, quantityConsumed: 20 }],
      })),
    )
  })

  it("affiche le refus du backend si le stock d'une matière est insuffisant", async () => {
    const user = userEvent.setup()
    productionService.addBatch.mockRejectedValue(apiError(409, 'Stock insuffisant pour MP-PIG-001 : disponible 150 kg, demandé 900 kg'))
    renderWithProviders(<Production />, { user: USERS.prod })
    const row = (await screen.findByText('AST-ORD-2026-007')).closest('tr')
    await user.click(within(row).getByRole('button', { name: /détail/i }))
    const detail = await screen.findByRole('dialog', { name: /ordre ast-ord-2026-007/i })
    await user.click(await within(detail).findByRole('button', { name: /enregistrer un lot/i }))
    const batch = await screen.findByRole('dialog', { name: /enregistrer un lot/i })
    await user.type(within(batch).getByLabelText(/quantité produite/i), '40')
    await user.click(within(batch).getByRole('button', { name: /enregistrer le lot/i }))
    expect(await within(batch).findByText(/Stock insuffisant pour MP-PIG-001/)).toBeInTheDocument()
  })

  it("onglet Consommations : interroge l'analyse de consommation", async () => {
    const user = userEvent.setup()
    renderWithProviders(<Production />, { user: USERS.prod })
    await screen.findByText('AST-ORD-2026-007')
    await user.click(screen.getByRole('tab', { name: /consommations/i }))
    expect((await screen.findAllByText('MP-RES-001')).length).toBeGreaterThan(0)
    expect(analyticsService.consumption).toHaveBeenCalled()
  })
})

// ------------------------------------------------------------------------------------------------
describe('Analyses par rôle', () => {
  const card = (title) => screen.getByText(title).closest('.rounded-xl')

  it("responsable de stock : tableau de bord centré sur les stocks (sans données de production)", async () => {
    renderWithProviders(<Analytics />, { user: USERS.stock })
    expect(await screen.findByRole('heading', { name: 'Analyses des stocks' })).toBeInTheDocument()
    expect(await screen.findByText('Articles suivis')).toBeInTheDocument()
    expect(card('Articles suivis')).toHaveTextContent('4')
    expect(card('Articles en alerte')).toHaveTextContent('2')
    expect(card('Mouvements sur la période')).toHaveTextContent('2')
    // articles à réapprovisionner : AST-AQU-SAT (85/100) et MP-PIG-001 (150/200)
    const table = screen.getByText('Articles à réapprovisionner').closest('section')
    expect(within(table).getByText('AST-AQU-SAT')).toBeInTheDocument()
    expect(within(table).getByText('MP-PIG-001')).toBeInTheDocument()
    expect(within(table).queryByText('AST-AQU-MAT')).not.toBeInTheDocument()
    // pas d'indicateurs de production, aucun appel aux données de production
    expect(screen.queryByText('Ordres en retard')).not.toBeInTheDocument()
    expect(productionService.list).not.toHaveBeenCalled()
    expect(analyticsService.production).not.toHaveBeenCalled()
  })

  it("responsable de production : tableau de bord centré sur la production (sans mouvements de stock)", async () => {
    renderWithProviders(<Analytics />, { user: USERS.prod })
    expect(await screen.findByRole('heading', { name: 'Analyses de production' })).toBeInTheDocument()
    expect(await screen.findByText('Ordres en cours')).toBeInTheDocument()
    expect(card('Ordres en cours')).toHaveTextContent('1')
    expect(card('Ordres en retard')).toHaveTextContent('0')
    expect(card('Taux de réalisation')).toHaveTextContent('83,3 %')
    const watch = screen.getByText('Ordres à surveiller').closest('section')
    expect(within(watch).getByText('AST-ORD-2026-007')).toBeInTheDocument()
    expect(within(watch).getByText('AST-ORD-2026-008')).toBeInTheDocument()
    expect(within(watch).queryByText('AST-ORD-2026-001')).not.toBeInTheDocument() // terminé : pas à surveiller
    expect(within(screen.getByText('Matières premières en alerte').closest('section')).getByText('MP-PIG-001')).toBeInTheDocument()
    expect(screen.queryByText('Articles à réapprovisionner')).not.toBeInTheDocument()
    expect(stockService.movements).not.toHaveBeenCalled()
  })

  it('signale les ordres en retard', async () => {
    productionService.list.mockResolvedValue([{ ...orders[0], endDate: '2026-01-01' }, orders[1]])
    renderWithProviders(<Analytics />, { user: USERS.prod })
    await screen.findByText('Ordres en retard')
    expect(card('Ordres en retard')).toHaveTextContent('1')
    expect(await screen.findByText('En retard')).toBeInTheDocument()
  })

  it('un changement de période relance les calculs avec les nouvelles dates', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Analytics />, { user: USERS.prod })
    await screen.findByText('Ordres en cours')
    const first = analyticsService.production.mock.calls.at(-1)[0]
    await user.click(screen.getByRole('button', { name: '12 mois' }))
    await waitFor(() => expect(analyticsService.production.mock.calls.at(-1)[0].from < first.from).toBe(true))
  })

  it("administrateur : trois onglets (vue d'ensemble, stocks, production)", async () => {
    const user = userEvent.setup()
    renderWithProviders(<Analytics />, { user: USERS.admin })
    expect(await screen.findByRole('heading', { name: 'Analyses' })).toBeInTheDocument()
    expect(await screen.findByText('Taux de réalisation')).toBeInTheDocument() // vue d'ensemble
    await user.click(screen.getByRole('tab', { name: 'Stocks' }))
    expect(await screen.findByText('Articles à réapprovisionner')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Production' }))
    expect(await screen.findByText('Ordres à surveiller')).toBeInTheDocument()
  })

  it("vue d'ensemble de l'administrateur : le filtre de catégorie relance la requête", async () => {
    const user = userEvent.setup()
    renderWithProviders(<Analytics />, { user: USERS.admin })
    await screen.findByText('Taux de réalisation')
    await user.selectOptions(screen.getByLabelText(/catégorie de produit/i), 'Peinture intérieure')
    await waitFor(() => expect(analyticsService.production).toHaveBeenLastCalledWith(expect.objectContaining({ category: 'Peinture intérieure' })))
  })
})

// ------------------------------------------------------------------------------------------------
describe('Assistant IA (J35)', () => {
  it("envoie une question et affiche la réponse avec ses sources", async () => {
    const user = userEvent.setup()
    chatbotService.ask.mockResolvedValue({ conversationId: 5, messageId: 11, answer: 'Aquastral Satin est sous son seuil.', intent: 'LOW_STOCK', sources: ['Aquastral_Satin.pdf'], answeredAt: '2026-12-07T12:00:00' })
    renderWithProviders(<Assistant />, { user: USERS.prod })
    expect(await screen.findByText('En ligne')).toBeInTheDocument()
    await user.type(screen.getByLabelText(/votre question/i), 'Quels produits sont sous le seuil ?')
    await user.click(screen.getByRole('button', { name: /envoyer/i }))
    expect(await screen.findByText('Aquastral Satin est sous son seuil.')).toBeInTheDocument()
    expect(screen.getByText(/Aquastral_Satin\.pdf/)).toBeInTheDocument()
    expect(chatbotService.ask).toHaveBeenCalledWith('Quels produits sont sous le seuil ?', null)
  })

  it("poursuit la même conversation pour la question suivante", async () => {
    const user = userEvent.setup()
    chatbotService.ask
      .mockResolvedValueOnce({ conversationId: 5, messageId: 11, answer: 'Réponse 1', intent: null, sources: [], answeredAt: '2026-12-07T12:00:00' })
      .mockResolvedValueOnce({ conversationId: 5, messageId: 12, answer: 'Réponse 2', intent: null, sources: [], answeredAt: '2026-12-07T12:01:00' })
    renderWithProviders(<Assistant />, { user: USERS.prod })
    const box = await screen.findByLabelText(/votre question/i)
    await user.type(box, 'Question 1')
    await user.click(screen.getByRole('button', { name: /envoyer/i }))
    await screen.findByText('Réponse 1')
    await user.type(screen.getByLabelText(/votre question/i), 'Question 2')
    await user.click(screen.getByRole('button', { name: /envoyer/i }))
    await screen.findByText('Réponse 2')
    expect(chatbotService.ask).toHaveBeenLastCalledWith('Question 2', 5)
  })

  it("explique clairement l'indisponibilité du service IA (503) et permet de réessayer", async () => {
    const user = userEvent.setup()
    chatbotService.ask
      .mockRejectedValueOnce(apiError(503, "Le service d'assistance IA est momentanément indisponible"))
      .mockResolvedValueOnce({ conversationId: 5, messageId: 11, answer: 'Enfin une réponse', intent: null, sources: [], answeredAt: '2026-12-07T12:00:00' })
    renderWithProviders(<Assistant />, { user: USERS.prod })
    await user.type(await screen.findByLabelText(/votre question/i), 'Quelle est la production de novembre ?')
    await user.click(screen.getByRole('button', { name: /envoyer/i }))
    expect(await screen.findByText(/n'est pas disponible pour le moment/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /réessayer/i }))
    expect(await screen.findByText('Enfin une réponse')).toBeInTheDocument()
    expect(screen.queryByText(/n'est pas disponible pour le moment/i)).not.toBeInTheDocument()
    expect(chatbotService.ask).toHaveBeenCalledTimes(2)
  })

  it("affiche le message de bienvenue et les suggestions au début d'une conversation", async () => {
    renderWithProviders(<Assistant />, { user: USERS.prod })
    expect(await screen.findByText(/Je suis l'assistant Astral AI/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Que peux-tu faire ?' })).toBeInTheDocument()
    expect(screen.getAllByText('Réponse automatique').length).toBeGreaterThan(0)
  })

  it("répond « Bonjour » par un message statique, sans appeler le service IA", async () => {
    const user = userEvent.setup()
    renderWithProviders(<Assistant />, { user: USERS.prod })
    await user.type(await screen.findByLabelText(/votre question/i), 'Bonjour !')
    await user.click(screen.getByRole('button', { name: /envoyer/i }))
    const messages = screen.getByTestId('chat-messages')
    expect(await within(messages).findByText(/Bonjour production_manager/)).toBeInTheDocument()
    expect(within(messages).getAllByText('Réponse automatique').length).toBeGreaterThan(0)
    expect(chatbotService.ask).not.toHaveBeenCalled()
  })

  it("une suggestion statique (« Que peux-tu faire ? ») répond immédiatement", async () => {
    const user = userEvent.setup()
    renderWithProviders(<Assistant />, { user: USERS.admin })
    await user.click(await screen.findByRole('button', { name: 'Que peux-tu faire ?' }))
    expect(await screen.findByText(/Je peux répondre à des questions comme/)).toBeInTheDocument()
    expect(chatbotService.ask).not.toHaveBeenCalled()
  })

  it("« comment enregistrer un mouvement » : réponse par rôle avec un lien vers la page", async () => {
    const user = userEvent.setup()
    renderWithProviders(<Assistant />, { user: USERS.admin })
    await user.type(await screen.findByLabelText(/votre question/i), 'Comment enregistrer un mouvement de stock ?')
    await user.click(screen.getByRole('button', { name: /envoyer/i }))
    expect(await screen.findByText(/Nouveau mouvement/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ouvrir les stocks' })).toHaveAttribute('href', '/stocks')
    expect(chatbotService.ask).not.toHaveBeenCalled()
  })

  it("une vraie question de données est toujours envoyée au service IA", async () => {
    const user = userEvent.setup()
    chatbotService.ask.mockResolvedValue({ conversationId: 5, messageId: 1, answer: 'Réponse IA', intent: null, sources: [], answeredAt: '2026-12-07T12:00:00' })
    renderWithProviders(<Assistant />, { user: USERS.prod })
    await user.type(await screen.findByLabelText(/votre question/i), 'Quels produits sont sous le seuil minimum ?')
    await user.click(screen.getByRole('button', { name: /envoyer/i }))
    expect(await screen.findByText('Réponse IA')).toBeInTheDocument()
    expect(chatbotService.ask).toHaveBeenCalledTimes(1)
  })

  it("service IA indisponible : le message de repli propose des liens vers les pages", async () => {
    const user = userEvent.setup()
    chatbotService.ask.mockRejectedValue(apiError(503, 'indisponible'))
    renderWithProviders(<Assistant />, { user: USERS.prod })
    await user.type(await screen.findByLabelText(/votre question/i), 'Quels produits sont sous le seuil ?')
    await user.click(screen.getByRole('button', { name: /envoyer/i }))
    expect(await screen.findByText(/n'est pas disponible pour le moment/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Stocks' })).toHaveAttribute('href', '/stocks')
    expect(screen.getByRole('link', { name: 'Production' })).toHaveAttribute('href', '/production')
  })

  it("signale un service IA hors ligne et recharge l'historique d'une conversation", async () => {
    const user = userEvent.setup()
    chatbotService.health.mockResolvedValue({ backend: 'UP', aiService: 'DOWN' })
    chatbotService.conversation.mockResolvedValue({
      id: 3, title: 'Mouvements', createdAt: '2026-11-22T14:00:00',
      messages: [{ id: 1, sender: 'USER', content: 'Quels sont les mouvements ?', sentAt: '2026-11-22T14:00:00' }, { id: 2, sender: 'ASSISTANT', content: 'Voir stock_movements', sentAt: '2026-11-22T14:00:10' }],
    })
    renderWithProviders(<Assistant />, { user: USERS.admin })
    expect(await screen.findByText('Hors ligne')).toBeInTheDocument()
    await user.click(await screen.findByText(/Quels sont les mouvements de stock les plus récents/i))
    expect(await screen.findByText('Voir stock_movements')).toBeInTheDocument()
  })
})

// ------------------------------------------------------------------------------------------------
describe('Administration', () => {
  it('liste les utilisateurs et empêche de se désactiver soi-même', async () => {
    renderWithProviders(<Admin />, { user: USERS.admin })
    expect(await screen.findByText('production_manager')).toBeInTheDocument()
    const own = screen.getByText('admin', { selector: 'td' }).closest('tr')
    expect(within(own).queryByRole('button', { name: /désactiver/i })).not.toBeInTheDocument()
    const other = screen.getByText('stock_manager', { selector: 'td' }).closest('tr')
    expect(within(other).getByRole('button', { name: /désactiver/i })).toBeInTheDocument()
  })

  it('valide le formulaire de création (mot de passe de 8 caractères minimum)', async () => {
    const user = userEvent.setup()
    userService.create.mockResolvedValue({ ...USERS.stock, id: 9 })
    renderWithProviders(<Admin />)
    await screen.findByText('production_manager')
    await user.click(screen.getByRole('button', { name: /nouvel utilisateur/i }))
    await user.type(screen.getByLabelText(/nom d'utilisateur/i), 'nouveau')
    await user.type(screen.getByLabelText(/email/i), 'nouveau@astral.local')
    await user.type(screen.getByLabelText(/mot de passe/i), 'court')
    await user.click(screen.getByRole('button', { name: /enregistrer/i }))
    expect(await screen.findByText(/au moins 8 caractères/i)).toBeInTheDocument()
    expect(userService.create).not.toHaveBeenCalled()
    await user.clear(screen.getByLabelText(/mot de passe/i))
    await user.type(screen.getByLabelText(/mot de passe/i), 'MotDePasse1')
    await user.click(screen.getByRole('button', { name: /enregistrer/i }))
    await waitFor(() => expect(userService.create).toHaveBeenCalledWith({ username: 'nouveau', email: 'nouveau@astral.local', password: 'MotDePasse1', role: 'STOCK_MANAGER' }))
  })

  it("affiche le journal d'audit", async () => {
    const user = userEvent.setup()
    renderWithProviders(<Admin />)
    await screen.findByText('production_manager')
    await user.click(screen.getByRole('tab', { name: /journal d'audit/i }))
    expect(await screen.findByText('PRODUCTION_BATCH_CREATED')).toBeInTheDocument()
    expect(screen.getByText('LOGIN')).toBeInTheDocument()
  })
})
