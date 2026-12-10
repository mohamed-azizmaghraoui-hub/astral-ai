import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Cell, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, ArrowLeftRight, Boxes, Hourglass } from 'lucide-react'
import { useAsync } from '../../hooks/useAsync'
import { analyticsService } from '../../services/analyticsService'
import { stockService } from '../../services/stockService'
import { fmtMonth, fmtNumber } from '../../utils/format'
import { ITEM_TYPES } from '../../utils/status'
import Spinner from '../../components/Spinner'
import Badge from '../../components/ui/Badge'
import Card from '../../components/ui/Card'
import ChartCard from '../../components/ui/ChartCard'
import DataTable from '../../components/ui/DataTable'
import ErrorBanner from '../../components/ui/ErrorBanner'
import StatCard from '../../components/ui/StatCard'
import { coverageMonths, lowestLevels, movementsByMonth, topMoved } from './metrics'
import { PeriodFilter, usePeriod } from './usePeriod'

const MOVEMENT_LIMIT = 500

async function loadStockDashboard({ from, to }) {
  const common = { from: from || undefined, to: to || undefined }
  const [stocks, movements, consumption, overview] = await Promise.all([
    stockService.list(),
    stockService.movements({ ...common, limit: MOVEMENT_LIMIT }),
    analyticsService.consumption(common),
    analyticsService.stock(),
  ])
  return { stocks, movements, consumption, overview }
}

/** Tableau de bord orienté stocks : niveaux vs seuils, couverture des matières, mouvements. */
export default function StockDashboard() {
  const periodState = usePeriod('6')
  const { range } = periodState
  const { data, loading, error, reload } = useAsync(() => loadStockDashboard(range), [range.from, range.to])

  const view = useMemo(() => {
    if (!data) return null
    const lowStocks = data.stocks.filter((s) => s.lowStock)
    const withCoverage = data.stocks
      .map((s) => ({ ...s, coverage: coverageMonths(s, data.consumption) }))
      .filter((s) => s.coverage !== null)
      .sort((a, b) => a.coverage - b.coverage)
    const entrees = data.movements.filter((m) => m.movementType === 'IN').length
    return {
      lowStocks,
      lowRows: lowStocks.map((s) => ({ ...s, deficit: Number(s.minimumQuantity) - Number(s.quantity), coverage: coverageMonths(s, data.consumption) })),
      levels: lowestLevels(data.stocks, 10).map((s) => ({ name: s.reference, ratio: Math.round(s.ratio * 10) / 10 })),
      monthly: movementsByMonth(data.movements).map((m) => ({ ...m, mois: fmtMonth(m.month) })),
      top: topMoved(data.movements, 5),
      entrees,
      sorties: data.movements.length - entrees,
      leastCovered: withCoverage[0] ?? null,
      products: data.stocks.filter((s) => s.itemType === 'PRODUCT').length,
      materials: data.stocks.filter((s) => s.itemType === 'RAW_MATERIAL').length,
    }
  }, [data])

  const byCategory = (data?.overview.productsByCategory ?? []).map((c) => ({ name: c.category, quantite: Number(c.totalQuantity) }))

  return (
    <>
      <PeriodFilter state={periodState} />
      <ErrorBanner message={error} onRetry={() => reload()} />
      {loading && !data && <Spinner />}

      {data && view && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard title="Articles suivis" value={data.stocks.length} icon={Boxes} hint={`${view.products} produits · ${view.materials} matières premières`} />
            <StatCard
              title="Articles en alerte"
              value={view.lowStocks.length}
              icon={AlertTriangle}
              tone={view.lowStocks.length > 0 ? 'danger' : 'success'}
              hint={data.stocks.length ? `${fmtNumber((view.lowStocks.length / data.stocks.length) * 100, 0)} % des articles sous le seuil` : '—'}
            />
            <StatCard
              title="Mouvements sur la période"
              value={data.movements.length}
              icon={ArrowLeftRight}
              hint={`${view.entrees} entrées · ${view.sorties} sorties${data.movements.length >= MOVEMENT_LIMIT ? ` (${MOVEMENT_LIMIT} derniers)` : ''}`}
            />
            <StatCard
              title="Matière la moins couverte"
              value={view.leastCovered?.name ?? '—'}
              icon={Hourglass}
              tone="warning"
              hint={view.leastCovered ? `≈ ${fmtNumber(view.leastCovered.coverage, 1)} mois de consommation` : 'Pas assez de consommation sur la période'}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard title="Niveau de stock par rapport au seuil" subtitle="En % du seuil minimum, 10 articles les plus critiques (100 % = au seuil)" empty={view.levels.length === 0} height="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={view.levels} layout="vertical" margin={{ left: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" fontSize={12} unit=" %" />
                  <YAxis type="category" dataKey="name" fontSize={11} width={95} />
                  <Tooltip formatter={(v) => `${fmtNumber(v, 1)} % du seuil`} />
                  <ReferenceLine x={100} stroke="#475569" strokeDasharray="4 4" />
                  <Bar dataKey="ratio" name="Niveau" radius={[0, 4, 4, 0]}>
                    {view.levels.map((l) => (
                      <Cell key={l.name} fill={l.ratio <= 100 ? '#ef4444' : '#10b981'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
            <ChartCard title="Mouvements par mois" subtitle="Nombre d'entrées et de sorties" empty={view.monthly.length === 0} height="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={view.monthly}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="mois" fontSize={12} />
                  <YAxis fontSize={12} allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="entrees" name="Entrées" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="sorties" name="Sorties" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          <Card
            title="Articles à réapprovisionner"
            subtitle="Quantité inférieure ou égale au seuil minimum ; couverture estimée d'après la consommation de la période"
            actions={
              <Link to="/stocks" className="text-xs font-medium text-indigo-600 hover:underline">
                Gérer les stocks
              </Link>
            }
          >
            <DataTable
              pageSize={6}
              rows={view.lowRows}
              columns={[
                { key: 'itemType', header: 'Type', render: (s) => <Badge color={s.itemType === 'PRODUCT' ? 'violet' : 'sky'}>{ITEM_TYPES[s.itemType]}</Badge> },
                { key: 'reference', header: 'Référence' },
                { key: 'name', header: 'Désignation' },
                { key: 'quantity', header: 'Quantité', align: 'right', render: (s) => `${fmtNumber(s.quantity)} ${s.unit}` },
                { key: 'minimumQuantity', header: 'Seuil', align: 'right', render: (s) => `${fmtNumber(s.minimumQuantity)} ${s.unit}` },
                { key: 'deficit', header: 'Manque', align: 'right', render: (s) => <span className="font-medium text-red-600">{fmtNumber(Math.max(s.deficit, 0))} {s.unit}</span> },
                { key: 'coverage', header: 'Couverture', align: 'right', render: (s) => (s.coverage === null ? '—' : `${fmtNumber(s.coverage, 1)} mois`) },
              ]}
              emptyMessage="Aucun article sous le seuil minimum."
            />
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Articles les plus mouvementés" subtitle="Nombre de mouvements sur la période">
              <DataTable
                rowKey="stockId"
                pageSize={5}
                rows={view.top}
                columns={[
                  { key: 'reference', header: 'Référence' },
                  { key: 'name', header: 'Désignation' },
                  { key: 'count', header: 'Mouvements', align: 'right' },
                ]}
                emptyMessage="Aucun mouvement sur la période."
              />
            </Card>
            <ChartCard title="Stock de produits finis par catégorie" subtitle="Situation actuelle" empty={byCategory.length === 0} height="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byCategory}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" fontSize={11} />
                  <YAxis fontSize={12} />
                  <Tooltip formatter={(v) => fmtNumber(v)} />
                  <Bar dataKey="quantite" name="Quantité en stock" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>
        </div>
      )}
    </>
  )
}
