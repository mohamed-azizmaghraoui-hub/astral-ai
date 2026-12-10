import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { ROLES } from '../config/roles'
import PageHeader from '../components/PageHeader'
import Tabs from '../components/ui/Tabs'
import Overview from './analytics/Overview'
import ProductionDashboard from './analytics/ProductionDashboard'
import StockDashboard from './analytics/StockDashboard'

const HEADERS = {
  [ROLES.STOCK_MANAGER]: { title: 'Analyses des stocks', subtitle: 'Niveaux de stock, alertes, couverture des matières et mouvements.' },
  [ROLES.PRODUCTION_MANAGER]: { title: 'Analyses de production', subtitle: 'Réalisation, ordres en cours et en retard, consommations de matières.' },
  [ROLES.ADMIN]: { title: 'Analyses', subtitle: "Vue d'ensemble, stocks et production de l'entreprise." },
}

/** Chaque rôle voit le tableau de bord d'analyse correspondant à son métier ; l'administrateur voit les trois. */
export default function Analytics() {
  const { user } = useAuth()
  const [tab, setTab] = useState('overview')
  const header = HEADERS[user?.role] ?? HEADERS[ROLES.ADMIN]

  return (
    <>
      <PageHeader title={header.title} subtitle={header.subtitle} />

      {user?.role === ROLES.STOCK_MANAGER && <StockDashboard />}
      {user?.role === ROLES.PRODUCTION_MANAGER && <ProductionDashboard />}
      {user?.role === ROLES.ADMIN && (
        <>
          <Tabs
            active={tab}
            onChange={setTab}
            tabs={[
              { id: 'overview', label: "Vue d'ensemble" },
              { id: 'stocks', label: 'Stocks' },
              { id: 'production', label: 'Production' },
            ]}
          />
          {tab === 'overview' && <Overview />}
          {tab === 'stocks' && <StockDashboard />}
          {tab === 'production' && <ProductionDashboard />}
        </>
      )}
    </>
  )
}
