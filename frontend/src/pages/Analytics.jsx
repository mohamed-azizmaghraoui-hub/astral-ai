import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Download } from 'lucide-react'
import { useAsync } from '../hooks/useAsync'
import { analyticsService } from '../services/analyticsService'
import { productService } from '../services/productService'
import { fmtMonth, fmtNumber, fmtPercent, startOfMonthsAgo, today } from '../utils/format'
import { exportCsv } from '../utils/csv'
import { ITEM_TYPES } from '../utils/status'
import PageHeader from '../components/PageHeader'
import Spinner from '../components/Spinner'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import ChartCard from '../components/ui/ChartCard'
import DataTable from '../components/ui/DataTable'
import ErrorBanner from '../components/ui/ErrorBanner'
import StatCard from '../components/ui/StatCard'
import Trend from '../components/ui/Trend'

const PERIODS = [
  { id: '1', label: 'Ce mois-ci', months: 0 },
  { id: '3', label: '3 mois', months: 2 },
  { id: '6', label: '6 mois', months: 5 },
  { id: '12', label: '12 mois', months: 11 },
  { id: 'all', label: 'Tout', months: null },
  { id: 'custom', label: 'Personnalisée', months: null },
]

async function loadAnalytics({ from, to, category, productId }) {
  const common = { from: from || undefined, to: to || undefined }
  const [production, consumption, stock] = await Promise.all([
    analyticsService.production({ ...common, category: category || undefined, productId: productId || undefined }),
    analyticsService.consumption(common),
    analyticsService.stock(),
  ])
  return { production, consumption, stock }
}

export default function Analytics() {
  const [period, setPeriod] = useState('6')
  const [customFrom, setCustomFrom] = useState(startOfMonthsAgo(5))
  const [customTo, setCustomTo] = useState(today())
  const [category, setCategory] = useState('')
  const [productId, setProductId] = useState('')

  const products = useAsync(() => productService.list(), [])
  const categories = useMemo(() => [...new Set((products.data ?? []).map((p) => p.category).filter(Boolean))].sort(), [products.data])

  const range = useMemo(() => {
    if (period === 'all') return { from: '', to: '' }
    if (period === 'custom') return { from: customFrom, to: customTo }
    return { from: startOfMonthsAgo(PERIODS.find((p) => p.id === period).months), to: today() }
  }, [period, customFrom, customTo])

  const analytics = useAsync(() => loadAnalytics({ ...range, category, productId }), [range.from, range.to, category, productId])
  const data = analytics.data
  const prod = data?.production

  const monthly = (prod?.monthly ?? []).map((m) => ({ month: fmtMonth(m.month), quantite: Number(m.quantity), variation: m.variationPercent }))
  const byProduct = (prod?.byProduct ?? []).map((p) => ({ name: p.name, quantite: Number(p.quantity) }))
  const byMaterial = (data?.consumption.byMaterial ?? []).map((m) => ({ name: m.reference, unit: m.unit, quantite: Number(m.quantity) }))
  const byCategory = (data?.stock.productsByCategory ?? []).map((c) => ({ name: c.category, quantite: Number(c.totalQuantity) }))
  const lastVariation = prod?.monthly?.length ? prod.monthly[prod.monthly.length - 1].variationPercent : null

  return (
    <>
      <PageHeader title="Analyses" subtitle="Indicateurs de production, de consommation et de stock sur la période choisie." />

      <div className="mb-5 space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          {PERIODS.map((p) => (
            <Button key={p.id} size="sm" variant={period === p.id ? 'primary' : 'secondary'} onClick={() => setPeriod(p.id)}>
              {p.label}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          {period === 'custom' && (
            <>
              <label className="text-xs text-slate-500">
                Du
                <input type="date" className="ml-2 rounded-lg border border-slate-300 px-2 py-1.5 text-sm" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} />
              </label>
              <label className="text-xs text-slate-500">
                Au
                <input type="date" className="ml-2 rounded-lg border border-slate-300 px-2 py-1.5 text-sm" value={customTo} onChange={(e) => setCustomTo(e.target.value)} />
              </label>
            </>
          )}
          <select aria-label="Catégorie de produit" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Toutes les catégories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select aria-label="Produit" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={productId} onChange={(e) => setProductId(e.target.value)}>
            <option value="">Tous les produits</option>
            {(products.data ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.reference} · {p.name}
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-400">Le filtre catégorie / produit s'applique à la production et au taux de réalisation.</p>
        </div>
      </div>

      <ErrorBanner message={analytics.error} onRetry={() => analytics.reload()} />
      {analytics.loading && !data && <Spinner />}

      {data && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard title="Quantité produite" value={fmtNumber(prod.totalProduced)} hint={<Trend value={lastVariation} label="dernier mois" />} />
            <StatCard title="Quantité planifiée" value={fmtNumber(prod.plannedQuantity)} hint="Ordres non annulés de la période" />
            <StatCard title="Produit sur ordres planifiés" value={fmtNumber(prod.producedOnPlannedOrders)} />
            <StatCard title="Taux de réalisation" value={fmtPercent(prod.achievementRate)} tone="warning" hint="Produit / planifié × 100" />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard title="Évolution mensuelle de la production" empty={monthly.length === 0}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthly}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip formatter={(v) => fmtNumber(v)} />
                  <Line type="monotone" dataKey="quantite" name="Quantité produite" stroke="#4f46e5" strokeWidth={2} dot />
                </LineChart>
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
            <ChartCard title="Stock de produits finis par catégorie" subtitle="Situation actuelle" empty={byCategory.length === 0}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byCategory}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" fontSize={11} />
                  <YAxis fontSize={12} />
                  <Tooltip formatter={(v) => fmtNumber(v)} />
                  <Legend />
                  <Bar dataKey="quantite" name="Quantité en stock" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card
              title="Production mensuelle"
              actions={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    exportCsv('production-mensuelle.csv', [
                      { header: 'Mois', value: (m) => m.month },
                      { header: 'Quantité', value: (m) => m.quantity },
                      { header: 'Variation (%)', value: (m) => m.variationPercent },
                    ], prod.monthly)
                  }
                >
                  <Download size={14} /> CSV
                </Button>
              }
            >
              <DataTable
                rowKey="month"
                pageSize={6}
                rows={prod.monthly}
                columns={[
                  { key: 'month', header: 'Mois', render: (m) => fmtMonth(m.month) },
                  { key: 'quantity', header: 'Quantité', align: 'right', render: (m) => fmtNumber(m.quantity) },
                  { key: 'variationPercent', header: 'Variation', align: 'right', render: (m) => <Trend value={m.variationPercent} label="" /> },
                ]}
                emptyMessage="Aucune production sur la période."
              />
            </Card>
            <Card
              title="Consommation par matière"
              actions={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    exportCsv('consommation-matieres.csv', [
                      { header: 'Référence', value: (m) => m.reference },
                      { header: 'Matière', value: (m) => m.name },
                      { header: 'Unité', value: (m) => m.unit },
                      { header: 'Quantité', value: (m) => m.quantity },
                    ], data.consumption.byMaterial)
                  }
                >
                  <Download size={14} /> CSV
                </Button>
              }
            >
              <DataTable
                rowKey="materialId"
                pageSize={6}
                rows={data.consumption.byMaterial}
                columns={[
                  { key: 'reference', header: 'Référence' },
                  { key: 'name', header: 'Matière' },
                  { key: 'quantity', header: 'Quantité', align: 'right', render: (m) => `${fmtNumber(m.quantity)} ${m.unit}` },
                ]}
                emptyMessage="Aucune consommation sur la période."
              />
            </Card>
          </div>

          <Card title="Stock actuel par type et unité">
            <DataTable
              rowKey="key"
              rows={data.stock.totalsByUnit.map((t) => ({ ...t, key: `${t.itemType}-${t.unit}` }))}
              columns={[
                { key: 'itemType', header: 'Type', render: (t) => ITEM_TYPES[t.itemType] },
                { key: 'unit', header: 'Unité' },
                { key: 'itemCount', header: 'Articles', align: 'right' },
                { key: 'totalQuantity', header: 'Quantité totale', align: 'right', render: (t) => `${fmtNumber(t.totalQuantity)} ${t.unit}` },
              ]}
              emptyMessage="Aucun stock."
            />
          </Card>
        </div>
      )}
    </>
  )
}
