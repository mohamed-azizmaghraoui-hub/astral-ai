import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, FlaskConical, Factory, RefreshCw, Target } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useAsync } from '../hooks/useAsync'
import { analyticsService } from '../services/analyticsService'
import { fmtDateTime, fmtMonth, fmtNumber, fmtPercent, startOfMonthsAgo, today } from '../utils/format'
import { ITEM_TYPES, MOVEMENT_TYPES, PRODUCTION_STATUS } from '../utils/status'
import PageHeader from '../components/PageHeader'
import Spinner from '../components/Spinner'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import ChartCard from '../components/ui/ChartCard'
import DataTable from '../components/ui/DataTable'
import ErrorBanner from '../components/ui/ErrorBanner'
import ProgressBar from '../components/ui/ProgressBar'
import StatCard from '../components/ui/StatCard'
import Trend from '../components/ui/Trend'

async function loadDashboard() {
  const params = { from: startOfMonthsAgo(5), to: today() }
  const [dashboard, production, consumption] = await Promise.all([
    analyticsService.dashboard(),
    analyticsService.production(params),
    analyticsService.consumption(params),
  ])
  return { dashboard, production, consumption }
}

const lowStockColumns = [
  { key: 'reference', header: 'Référence' },
  { key: 'name', header: 'Désignation' },
  { key: 'itemType', header: 'Type', render: (s) => <Badge color={s.itemType === 'PRODUCT' ? 'violet' : 'sky'}>{ITEM_TYPES[s.itemType]}</Badge> },
  { key: 'quantity', header: 'Quantité', align: 'right', render: (s) => `${fmtNumber(s.quantity)} ${s.unit}` },
  { key: 'minimumQuantity', header: 'Seuil', align: 'right', render: (s) => `${fmtNumber(s.minimumQuantity)} ${s.unit}` },
]

const movementColumns = [
  { key: 'movementDate', header: 'Date', render: (m) => fmtDateTime(m.movementDate) },
  { key: 'name', header: 'Article', render: (m) => `${m.reference} · ${m.name}` },
  { key: 'movementType', header: 'Type', render: (m) => <Badge color={MOVEMENT_TYPES[m.movementType].color}>{MOVEMENT_TYPES[m.movementType].label}</Badge> },
  { key: 'quantity', header: 'Quantité', align: 'right', render: (m) => `${fmtNumber(m.quantity)} ${m.unit}` },
]

const orderColumns = [
  { key: 'orderNumber', header: 'Ordre' },
  { key: 'productName', header: 'Produit' },
  { key: 'achievementRate', header: 'Réalisation', render: (o) => <ProgressBar value={o.achievementRate} /> },
  { key: 'status', header: 'Statut', render: (o) => <Badge color={PRODUCTION_STATUS[o.status].color}>{PRODUCTION_STATUS[o.status].label}</Badge> },
]

export default function Dashboard() {
  const { user, hasRole } = useAuth()
  const { data, loading, error, reload } = useAsync(loadDashboard, [])

  const canSeeProduction = hasRole('ADMIN', 'PRODUCTION_MANAGER')
  const d = data?.dashboard
  const monthly = (data?.production.monthly ?? []).map((m) => ({ month: fmtMonth(m.month), quantite: Number(m.quantity) }))
  const byProduct = (data?.production.byProduct ?? []).slice(0, 6).map((p) => ({ name: p.name, quantite: Number(p.quantity) }))
  const byMaterial = (data?.consumption.byMaterial ?? []).slice(0, 8).map((m) => ({ name: m.reference, unit: m.unit, quantite: Number(m.quantity) }))

  return (
    <>
      <PageHeader title={`Bonjour ${user?.username}`} subtitle="Vue d'ensemble des stocks et de la production.">
        <Button variant="secondary" onClick={() => reload()} loading={loading && !!data}>
          <RefreshCw size={14} /> Actualiser
        </Button>
      </PageHeader>

      <ErrorBanner message={error} onRetry={() => reload()} />
      {loading && !data && <Spinner />}

      {d && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Stocks en alerte"
              value={d.stock.lowStockCount}
              icon={AlertTriangle}
              tone={d.stock.lowStockCount > 0 ? 'danger' : 'success'}
              hint="Quantité inférieure ou égale au seuil minimum"
            />
            <StatCard
              title="Production du mois"
              value={fmtNumber(d.productionThisMonth)}
              icon={Factory}
              hint={<Trend value={d.productionVariationPercent} />}
            />
            <StatCard
              title="Taux de réalisation (mois)"
              value={fmtPercent(d.achievementRateThisMonth)}
              icon={Target}
              tone="warning"
              hint="Produit / planifié, ordres démarrés ce mois"
            />
            <StatCard
              title="Matière la plus consommée"
              value={d.topConsumedMaterialThisMonth?.name ?? '—'}
              icon={FlaskConical}
              hint={d.topConsumedMaterialThisMonth ? `${fmtNumber(d.topConsumedMaterialThisMonth.quantity)} ${d.topConsumedMaterialThisMonth.unit} ce mois-ci` : 'Aucune consommation ce mois-ci'}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <ChartCard title="Production mensuelle" subtitle="6 derniers mois, quantités produites" empty={monthly.length === 0}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthly}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="month" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip formatter={(v) => fmtNumber(v)} />
                    <Bar dataKey="quantite" name="Quantité produite" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>
            <Card title="Stock total" subtitle="Regroupé par type et par unité">
              {d.stock.totalsByUnit.length === 0 ? (
                <p className="text-sm text-slate-400">Aucun stock enregistré.</p>
              ) : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {d.stock.totalsByUnit.map((t) => (
                    <li key={`${t.itemType}-${t.unit}`} className="flex items-center justify-between py-2">
                      <span className="text-slate-600">
                        {ITEM_TYPES[t.itemType]} <span className="text-slate-400">({t.itemCount})</span>
                      </span>
                      <span className="font-medium">
                        {fmtNumber(t.totalQuantity)} {t.unit}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard title="Production par produit" subtitle="6 derniers mois" empty={byProduct.length === 0}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byProduct} layout="vertical" margin={{ left: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" fontSize={12} />
                  <YAxis type="category" dataKey="name" fontSize={12} width={110} />
                  <Tooltip formatter={(v) => fmtNumber(v)} />
                  <Bar dataKey="quantite" name="Quantité produite" fill="#0ea5e9" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
            <ChartCard title="Consommation par matière première" subtitle="6 derniers mois (les unités diffèrent selon la matière)" empty={byMaterial.length === 0}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byMaterial}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" fontSize={11} />
                  <YAxis fontSize={12} />
                  <Tooltip formatter={(v, _n, item) => `${fmtNumber(v)} ${item.payload.unit}`} />
                  <Bar dataKey="quantite" name="Quantité consommée" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          <Card
            title="Articles en alerte de stock"
            actions={
              <Link to="/stocks" className="text-xs font-medium text-indigo-600 hover:underline">
                Gérer les stocks
              </Link>
            }
          >
            <DataTable columns={lowStockColumns} rows={d.stock.lowStock} pageSize={5} emptyMessage="Aucun article sous le seuil minimum." />
          </Card>

          <div className={`grid gap-4 ${canSeeProduction ? 'lg:grid-cols-2' : ''}`}>
            <Card title="Dernières opérations de stock">
              <DataTable columns={movementColumns} rows={d.recentMovements} pageSize={5} emptyMessage="Aucun mouvement." />
            </Card>
            {canSeeProduction && (
              <Card
                title="Derniers ordres de fabrication"
                actions={
                  <Link to="/production" className="text-xs font-medium text-indigo-600 hover:underline">
                    Voir la production
                  </Link>
                }
              >
                <DataTable columns={orderColumns} rows={d.recentOrders} pageSize={5} emptyMessage="Aucun ordre." />
              </Card>
            )}
          </div>
        </div>
      )}
    </>
  )
}
