import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlarmClock, Factory, Target, Timer } from 'lucide-react'
import { useAsync } from '../../hooks/useAsync'
import { analyticsService } from '../../services/analyticsService'
import { productionService } from '../../services/productionService'
import { stockService } from '../../services/stockService'
import { fmtDate, fmtMonth, fmtNumber, fmtPercent, today } from '../../utils/format'
import { PRODUCTION_STATUS } from '../../utils/status'
import Spinner from '../../components/Spinner'
import Badge from '../../components/ui/Badge'
import Card from '../../components/ui/Card'
import ChartCard from '../../components/ui/ChartCard'
import DataTable from '../../components/ui/DataTable'
import ErrorBanner from '../../components/ui/ErrorBanner'
import ProgressBar from '../../components/ui/ProgressBar'
import StatCard from '../../components/ui/StatCard'
import Trend from '../../components/ui/Trend'
import { isLate, ordersInRange, plannedVsProduced, statusCounts } from './metrics'
import { PeriodFilter, usePeriod } from './usePeriod'

const STATUS_COLORS = { PLANNED: '#94a3b8', IN_PROGRESS: '#3b82f6', COMPLETED: '#10b981', CANCELLED: '#ef4444' }

async function loadProductionDashboard({ from, to }) {
  const common = { from: from || undefined, to: to || undefined }
  const [orders, production, consumption, materialStocks] = await Promise.all([
    productionService.list(),
    analyticsService.production(common),
    analyticsService.consumption(common),
    stockService.list({ type: 'RAW_MATERIAL' }),
  ])
  return { orders, production, consumption, materialStocks }
}

/** Tableau de bord orienté production : réalisation, ordres, retards, consommations. */
export default function ProductionDashboard() {
  const periodState = usePeriod('6')
  const { range } = periodState
  const { data, loading, error, reload } = useAsync(() => loadProductionDashboard(range), [range.from, range.to])

  const view = useMemo(() => {
    if (!data) return null
    const todayIso = today()
    const inPeriod = ordersInRange(data.orders, range.from, range.to)
    const open = data.orders.filter((o) => o.status === 'PLANNED' || o.status === 'IN_PROGRESS')
    const late = open.filter((o) => isLate(o, todayIso))
    return {
      inPeriod,
      inProgress: data.orders.filter((o) => o.status === 'IN_PROGRESS').length,
      planned: data.orders.filter((o) => o.status === 'PLANNED').length,
      late,
      watchRows: open
        .map((o) => ({ ...o, late: isLate(o, todayIso) }))
        .sort((a, b) => Number(b.late) - Number(a.late) || b.id - a.id),
      statuses: statusCounts(inPeriod, PRODUCTION_STATUS),
      planVsProduced: plannedVsProduced(inPeriod, 8),
      lowMaterials: data.materialStocks.filter((s) => s.lowStock),
    }
  }, [data, range.from, range.to])

  const prod = data?.production
  const monthly = (prod?.monthly ?? []).map((m) => ({ mois: fmtMonth(m.month), quantite: Number(m.quantity) }))
  const byProduct = (prod?.byProduct ?? []).map((p) => ({ name: p.name, quantite: Number(p.quantity) }))
  const byMaterial = (data?.consumption.byMaterial ?? []).map((m) => ({ name: m.reference, unit: m.unit, quantite: Number(m.quantity) }))
  const lastVariation = prod?.monthly?.length ? prod.monthly[prod.monthly.length - 1].variationPercent : null

  return (
    <>
      <PeriodFilter state={periodState} />
      <ErrorBanner message={error} onRetry={() => reload()} />
      {loading && !data && <Spinner />}

      {data && view && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard title="Quantité produite" value={fmtNumber(prod.totalProduced)} icon={Factory} hint={<Trend value={lastVariation} label="dernier mois" />} />
            <StatCard
              title="Taux de réalisation"
              value={fmtPercent(prod.achievementRate)}
              icon={Target}
              tone="warning"
              hint={`${fmtNumber(prod.producedOnPlannedOrders)} produits sur ${fmtNumber(prod.plannedQuantity)} planifiés`}
            />
            <StatCard title="Ordres en cours" value={view.inProgress} icon={Timer} hint={`${view.planned} planifié(s) en attente`} />
            <StatCard
              title="Ordres en retard"
              value={view.late.length}
              icon={AlarmClock}
              tone={view.late.length > 0 ? 'danger' : 'success'}
              hint="Date de fin prévue dépassée, ordre non terminé"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard title="Production mensuelle" empty={monthly.length === 0}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthly}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="mois" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip formatter={(v) => fmtNumber(v)} />
                  <Bar dataKey="quantite" name="Quantité produite" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
            <ChartCard title="Planifié et produit par ordre" subtitle="8 derniers ordres de la période" empty={view.planVsProduced.length === 0}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={view.planVsProduced}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="ordre" fontSize={11} />
                  <YAxis fontSize={12} />
                  <Tooltip formatter={(v) => fmtNumber(v)} />
                  <Legend />
                  <Bar dataKey="planifie" name="Planifié" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="produit" name="Produit" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
            <ChartCard title="Ordres par statut" subtitle="Ordres démarrés sur la période" empty={view.statuses.length === 0}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={view.statuses} dataKey="count" nameKey="label" innerRadius={45} outerRadius={80} label>
                    {view.statuses.map((s) => (
                      <Cell key={s.status} fill={STATUS_COLORS[s.status]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>
            <ChartCard title="Production par produit" empty={byProduct.length === 0}>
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
          </div>

          <Card
            title="Ordres à surveiller"
            subtitle="Ordres planifiés ou en cours, les retards en premier"
            actions={
              <Link to="/production" className="text-xs font-medium text-indigo-600 hover:underline">
                Ouvrir la production
              </Link>
            }
          >
            <DataTable
              pageSize={6}
              rows={view.watchRows}
              columns={[
                { key: 'orderNumber', header: 'Ordre' },
                { key: 'productName', header: 'Produit' },
                { key: 'achievementRate', header: 'Réalisation', render: (o) => <ProgressBar value={o.achievementRate} /> },
                { key: 'status', header: 'Statut', render: (o) => <Badge color={PRODUCTION_STATUS[o.status].color}>{PRODUCTION_STATUS[o.status].label}</Badge> },
                { key: 'endDate', header: 'Fin prévue', render: (o) => (o.endDate ? fmtDate(o.endDate) : '—') },
                { key: 'late', header: '', sortable: false, render: (o) => (o.late ? <Badge color="red">En retard</Badge> : null) },
              ]}
              emptyMessage="Aucun ordre planifié ou en cours."
            />
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard title="Consommation par matière première" subtitle="Les unités diffèrent selon la matière" empty={byMaterial.length === 0}>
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
            <Card title="Matières premières en alerte" subtitle="Points d'attention pour les prochains lots (consultation)">
              <DataTable
                pageSize={5}
                rows={view.lowMaterials}
                columns={[
                  { key: 'reference', header: 'Référence' },
                  { key: 'name', header: 'Matière' },
                  { key: 'quantity', header: 'Disponible', align: 'right', render: (s) => `${fmtNumber(s.quantity)} ${s.unit}` },
                  { key: 'minimumQuantity', header: 'Seuil', align: 'right', render: (s) => `${fmtNumber(s.minimumQuantity)} ${s.unit}` },
                ]}
                emptyMessage="Aucune matière sous le seuil minimum."
              />
            </Card>
          </div>
        </div>
      )}
    </>
  )
}
