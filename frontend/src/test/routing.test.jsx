import { describe, expect, it, vi, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
import App from '../App'
import { analyticsService } from '../services/analyticsService'
import { chatbotService } from '../services/chatbotService'
import { productionService } from '../services/productionService'
import { productService } from '../services/productService'
import { rawMaterialService } from '../services/rawMaterialService'
import { stockService } from '../services/stockService'
import { userService } from '../services/userService'
import { USERS, consumptionAnalytics, dashboard, orders, productionAnalytics, products, stocks } from './fixtures'
import { renderWithProviders } from './utils'

vi.mock('../services/authService')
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
  productionService.list.mockResolvedValue(orders)
  productService.list.mockResolvedValue(products)
  rawMaterialService.list.mockResolvedValue([])
  stockService.list.mockResolvedValue(stocks)
  userService.list.mockResolvedValue([])
  userService.audit.mockResolvedValue([])
  chatbotService.conversations.mockResolvedValue([])
  chatbotService.health.mockResolvedValue({ backend: 'UP', aiService: 'DOWN' })
})

const menu = () => screen.getByRole('navigation')
const link = (name) => menu().querySelector(`a[href="${name}"]`)

describe('routes et droits', () => {
  it('redirige un visiteur non connecté vers la page de connexion', async () => {
    renderWithProviders(<App />, { user: null, route: '/stocks' })
    expect(await screen.findByRole('button', { name: /se connecter/i })).toBeInTheDocument()
  })

  it("l'administrateur voit tout le menu, dont Production, Assistant IA et Administration", async () => {
    renderWithProviders(<App />, { user: USERS.admin })
    await screen.findByText(/Bonjour admin/i)
    for (const href of ['/', '/products', '/raw-materials', '/stocks', '/production', '/analytics', '/assistant', '/admin']) {
      expect(link(href), href).not.toBeNull()
    }
  })

  it('le responsable de stock ne voit ni Production, ni Assistant IA, ni Administration', async () => {
    renderWithProviders(<App />, { user: USERS.stock })
    await screen.findByText(/Bonjour stock_manager/i)
    for (const href of ['/production', '/assistant', '/admin']) {
      expect(link(href), href).toBeNull()
    }
    expect(link('/stocks')).not.toBeNull()
  })

  it('le responsable de production voit Production et Assistant IA mais pas Administration', async () => {
    renderWithProviders(<App />, { user: USERS.prod })
    await screen.findByText(/Bonjour production_manager/i)
    expect(link('/production')).not.toBeNull()
    expect(link('/assistant')).not.toBeNull()
    expect(link('/admin')).toBeNull()
  })

  it("affiche « Accès refusé » quand un rôle ouvre directement une page interdite", async () => {
    renderWithProviders(<App />, { user: USERS.stock, route: '/production' })
    expect(await screen.findByText('Accès refusé')).toBeInTheDocument()
    expect(productionService.list).not.toHaveBeenCalled()
  })

  it('refuse /admin à un non-administrateur', async () => {
    renderWithProviders(<App />, { user: USERS.prod, route: '/admin' })
    expect(await screen.findByText('Accès refusé')).toBeInTheDocument()
  })

  it('affiche « Page introuvable » pour une adresse inconnue', async () => {
    renderWithProviders(<App />, { user: USERS.admin, route: '/n-importe-quoi' })
    expect(await screen.findByText('Page introuvable')).toBeInTheDocument()
  })
})
