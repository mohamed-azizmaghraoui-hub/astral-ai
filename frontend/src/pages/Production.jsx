import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Plus } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useAsync } from '../hooks/useAsync'
import { getErrorMessage, getFieldErrors } from '../services/api'
import { analyticsService } from '../services/analyticsService'
import { productService } from '../services/productService'
import { productionService } from '../services/productionService'
import { rawMaterialService } from '../services/rawMaterialService'
import { stockService } from '../services/stockService'
import { CAN } from '../config/roles'
import { fmtDate, fmtMonth, fmtNumber, startOfMonthsAgo, today } from '../utils/format'
import { PRODUCTION_STATUS, STATUS_TRANSITIONS, TRANSITION_LABELS } from '../utils/status'
import ConsumptionLines, { normalizeLines } from '../components/ConsumptionLines'
import PageHeader from '../components/PageHeader'
import Spinner from '../components/Spinner'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import ChartCard from '../components/ui/ChartCard'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import DataTable from '../components/ui/DataTable'
import ErrorBanner from '../components/ui/ErrorBanner'
import FormField, { inputClass } from '../components/ui/FormField'
import Modal from '../components/ui/Modal'
import ProgressBar from '../components/ui/ProgressBar'
import SearchInput from '../components/ui/SearchInput'
import Tabs from '../components/ui/Tabs'

const statusBadge = (status) => <Badge color={PRODUCTION_STATUS[status].color}>{PRODUCTION_STATUS[status].label}</Badge>

// ------------------------------------------------------------------ création / modification d'un ordre
function OrderFormModal({ order, products, onClose, onSaved }) {
  const toast = useToast()
  const editing = !!order
  const [productId, setProductId] = useState(order ? String(order.productId) : '')
  const [planned, setPlanned] = useState(order ? String(order.plannedQuantity) : '')
  const [startDate, setStartDate] = useState(order?.startDate ?? today())
  const [endDate, setEndDate] = useState(order?.endDate ?? '')
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const next = {}
    if (!editing && !productId) next.productId = 'Choisissez un produit'
    if (!(Number(planned) > 0)) next.plannedQuantity = 'La quantité planifiée doit être strictement positive'
    if (startDate && endDate && endDate < startDate) next.endDate = 'La date de fin ne peut pas précéder la date de début'
    setErrors(next)
    setSubmitError('')
    if (Object.keys(next).length > 0) return
    setSaving(true)
    try {
      const body = { plannedQuantity: Number(planned), startDate: startDate || null, endDate: endDate || null }
      const saved = editing ? await productionService.update(order.id, body) : await productionService.create({ ...body, productId: Number(productId) })
      toast.success(editing ? 'Ordre modifié.' : `Ordre ${saved.orderNumber} créé.`)
      onSaved(saved)
    } catch (err) {
      setErrors(getFieldErrors(err))
      setSubmitError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const selectedProduct = products.find((p) => String(p.id) === productId)

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? `Modifier l'ordre ${order.orderNumber}` : 'Nouvel ordre de fabrication'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="order-form" loading={saving}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="order-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <FormField label="Produit" htmlFor="o-product" required error={errors.productId} className="sm:col-span-2">
          <select id="o-product" className={inputClass} value={productId} onChange={(e) => setProductId(e.target.value)} disabled={editing}>
            <option value="">Choisir un produit…</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.reference} · {p.name}
              </option>
            ))}
            {editing && !products.some((p) => p.id === order.productId) && (
              <option value={order.productId}>
                {order.productReference} · {order.productName}
              </option>
            )}
          </select>
        </FormField>
        <FormField label={`Quantité planifiée${selectedProduct ? ` (${selectedProduct.unit})` : order ? ` (${order.unit})` : ''}`} htmlFor="o-planned" required error={errors.plannedQuantity} className="sm:col-span-2">
          <input id="o-planned" type="number" min="0" step="any" className={inputClass} value={planned} onChange={(e) => setPlanned(e.target.value)} />
        </FormField>
        <FormField label="Date de début" htmlFor="o-start" error={errors.startDate}>
          <input id="o-start" type="date" className={inputClass} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </FormField>
        <FormField label="Date de fin prévue" htmlFor="o-end" error={errors.endDate}>
          <input id="o-end" type="date" className={inputClass} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </FormField>
        {submitError && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2">
            {submitError}
          </p>
        )}
      </form>
    </Modal>
  )
}

// ------------------------------------------------------------------ enregistrement d'un lot
function BatchFormModal({ order, materials, stockByMaterial, onClose, onSaved }) {
  const toast = useToast()
  const [produced, setProduced] = useState('')
  const [date, setDate] = useState(today())
  const [batchNumber, setBatchNumber] = useState('')
  const [lines, setLines] = useState([])
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const next = {}
    if (!(Number(produced) > 0)) next.producedQuantity = 'La quantité produite doit être strictement positive'
    if (date > today()) next.productionDate = 'La date de production ne peut pas être dans le futur'
    const normalized = normalizeLines(lines)
    if (normalized.error) next.consumptions = normalized.error
    setErrors(next)
    setSubmitError('')
    if (Object.keys(next).length > 0) return
    setSaving(true)
    try {
      await productionService.addBatch(order.id, {
        batchNumber: batchNumber.trim() || null,
        producedQuantity: Number(produced),
        productionDate: date,
        consumptions: normalized.lines,
      })
      toast.success('Lot enregistré : stock du produit et des matières mis à jour.')
      onSaved()
    } catch (err) {
      setErrors(getFieldErrors(err))
      setSubmitError(getErrorMessage(err)) // ex. stock de matière insuffisant : rien n'est enregistré
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Enregistrer un lot · ${order.orderNumber}`}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="batch-form" loading={saving}>
            Enregistrer le lot
          </Button>
        </>
      }
    >
      <form id="batch-form" onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label={`Quantité produite (${order.unit})`} htmlFor="b-produced" required error={errors.producedQuantity}>
            <input id="b-produced" type="number" min="0" step="any" className={inputClass} value={produced} onChange={(e) => setProduced(e.target.value)} />
          </FormField>
          <FormField label="Date de production" htmlFor="b-date" error={errors.productionDate}>
            <input id="b-date" type="date" max={today()} className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
          </FormField>
          <FormField label="N° de lot" htmlFor="b-number" hint="Laisser vide pour une numérotation automatique" error={errors.batchNumber}>
            <input id="b-number" maxLength={30} className={inputClass} value={batchNumber} onChange={(e) => setBatchNumber(e.target.value)} />
          </FormField>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold text-slate-900">Matières premières consommées</h3>
          <ConsumptionLines lines={lines} onChange={setLines} materials={materials} stockByMaterial={stockByMaterial} />
          {errors.consumptions && (
            <p role="alert" className="mt-2 text-xs text-red-600">
              {errors.consumptions}
            </p>
          )}
        </div>
        <p className="text-xs text-slate-500">
          Le lot augmente le stock du produit fini et chaque consommation diminue le stock de la matière. Si une matière est insuffisante, rien n'est enregistré.
        </p>
        {submitError && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {submitError}
          </p>
        )}
      </form>
    </Modal>
  )
}

function ConsumptionFormModal({ batch, materials, stockByMaterial, onClose, onSaved }) {
  const toast = useToast()
  const [lines, setLines] = useState([{ rawMaterialId: '', quantityConsumed: '' }])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const normalized = normalizeLines(lines)
    if (normalized.error || normalized.lines.length === 0) {
      setError(normalized.error ?? 'Saisissez au moins une consommation.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await productionService.addConsumptions(batch.id, normalized.lines)
      toast.success('Consommations enregistrées : stock des matières mis à jour.')
      onSaved()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Consommations · lot ${batch.batchNumber}`}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="consumption-form" loading={saving}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="consumption-form" onSubmit={submit} className="space-y-3" noValidate>
        <ConsumptionLines lines={lines} onChange={setLines} materials={materials} stockByMaterial={stockByMaterial} />
        <p className="text-xs text-slate-500">Une matière déjà enregistrée pour ce lot voit sa quantité cumulée.</p>
        {error && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
      </form>
    </Modal>
  )
}

// ------------------------------------------------------------------ détail d'un ordre
function OrderDetailModal({ orderId, products, materials, stockByMaterial, canProduce, onClose, onChanged }) {
  const toast = useToast()
  const detail = useAsync(() => productionService.get(orderId), [orderId])
  const [statusTarget, setStatusTarget] = useState(null)
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(false)
  const [batchOpen, setBatchOpen] = useState(false)
  const [consumptionBatch, setConsumptionBatch] = useState(null)

  const order = detail.data

  async function applyStatus() {
    setBusy(true)
    try {
      await productionService.changeStatus(orderId, statusTarget)
      toast.success(`Statut mis à jour : ${PRODUCTION_STATUS[statusTarget].label}.`)
      setStatusTarget(null)
      detail.reload()
      onChanged()
    } catch (err) {
      toast.error(getErrorMessage(err)) // ex. « Impossible de terminer un ordre sans lot produit »
      setStatusTarget(null)
    } finally {
      setBusy(false)
    }
  }

  const reloadAll = () => {
    detail.reload()
    onChanged()
  }

  return (
    <Modal open onClose={onClose} title={order ? `Ordre ${order.orderNumber}` : 'Ordre de fabrication'} size="xl">
      <ErrorBanner message={detail.error} onRetry={() => detail.reload()} />
      {detail.loading && !order && <Spinner />}
      {order && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs text-slate-500">Produit</p>
              <p className="font-medium">
                {order.productReference} · {order.productName}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Statut</p>
              <div className="mt-0.5">{statusBadge(order.status)}</div>
            </div>
            <div>
              <p className="text-xs text-slate-500">Période</p>
              <p className="font-medium">
                {fmtDate(order.startDate)} → {fmtDate(order.endDate)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Réalisation</p>
              <ProgressBar value={order.achievementRate} />
            </div>
            <div>
              <p className="text-xs text-slate-500">Quantité planifiée</p>
              <p className="font-medium">
                {fmtNumber(order.plannedQuantity)} {order.unit}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Quantité produite</p>
              <p className="font-medium">
                {fmtNumber(order.producedQuantity)} {order.unit}
              </p>
            </div>
          </div>

          {canProduce && (
            <div className="flex flex-wrap gap-2 border-y border-slate-100 py-3">
              {order.status === 'PLANNED' && (
                <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
                  Modifier l'ordre
                </Button>
              )}
              {order.status === 'IN_PROGRESS' && (
                <Button size="sm" onClick={() => setBatchOpen(true)}>
                  <Plus size={14} /> Enregistrer un lot
                </Button>
              )}
              {STATUS_TRANSITIONS[order.status].map((target) => (
                <Button key={target} size="sm" variant={target === 'CANCELLED' ? 'danger' : 'secondary'} onClick={() => setStatusTarget(target)}>
                  {TRANSITION_LABELS[target]}
                </Button>
              ))}
              {STATUS_TRANSITIONS[order.status].length === 0 && <span className="text-sm text-slate-400">Cet ordre est clos : aucune action possible.</span>}
            </div>
          )}

          <div>
            <h3 className="mb-2 text-sm font-semibold text-slate-900">Lots produits ({order.batches.length})</h3>
            {order.batches.length === 0 && <p className="text-sm text-slate-400">Aucun lot enregistré.</p>}
            <div className="space-y-3">
              {order.batches.map((batch) => (
                <div key={batch.id} className="rounded-lg border border-slate-200 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium">{batch.batchNumber}</p>
                      <p className="text-xs text-slate-500">
                        {fmtDate(batch.productionDate)} · {fmtNumber(batch.producedQuantity)} {order.unit} produits
                      </p>
                    </div>
                    {canProduce && (order.status === 'IN_PROGRESS' || order.status === 'COMPLETED') && (
                      <Button size="sm" variant="ghost" onClick={() => setConsumptionBatch(batch)}>
                        Ajouter des consommations
                      </Button>
                    )}
                  </div>
                  {batch.consumptions.length > 0 ? (
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {batch.consumptions.map((c) => (
                        <li key={c.id} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">
                          {c.rawMaterialName} · {fmtNumber(c.quantityConsumed)} {c.unit}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-slate-400">Aucune consommation enregistrée pour ce lot.</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {editing && order && (
        <OrderFormModal
          order={order}
          products={products}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false)
            reloadAll()
          }}
        />
      )}
      {batchOpen && order && (
        <BatchFormModal
          order={order}
          materials={materials}
          stockByMaterial={stockByMaterial}
          onClose={() => setBatchOpen(false)}
          onSaved={() => {
            setBatchOpen(false)
            reloadAll()
          }}
        />
      )}
      {consumptionBatch && (
        <ConsumptionFormModal
          batch={consumptionBatch}
          materials={materials}
          stockByMaterial={stockByMaterial}
          onClose={() => setConsumptionBatch(null)}
          onSaved={() => {
            setConsumptionBatch(null)
            reloadAll()
          }}
        />
      )}
      <ConfirmDialog
        open={!!statusTarget}
        title={statusTarget ? TRANSITION_LABELS[statusTarget] : ''}
        message={
          statusTarget === 'CANCELLED'
            ? "L'annulation est définitive. Les mouvements de stock déjà enregistrés par les lots restent dans l'historique."
            : statusTarget === 'COMPLETED'
              ? "Terminer l'ordre ? Il ne sera plus possible d'enregistrer de nouveau lot."
              : "Démarrer la production de cet ordre ?"
        }
        confirmLabel="Confirmer"
        danger={statusTarget === 'CANCELLED'}
        loading={busy}
        onConfirm={applyStatus}
        onCancel={() => setStatusTarget(null)}
      />
    </Modal>
  )
}

// ------------------------------------------------------------------ onglet « Consommations » (J20)
const PERIODS = [
  { id: '1', label: 'Ce mois-ci', months: 0 },
  { id: '3', label: '3 mois', months: 2 },
  { id: '6', label: '6 mois', months: 5 },
  { id: '12', label: '12 mois', months: 11 },
]

function ConsumptionTab() {
  const [period, setPeriod] = useState('3')
  const months = PERIODS.find((p) => p.id === period).months
  const consumption = useAsync(() => analyticsService.consumption({ from: startOfMonthsAgo(months), to: today() }), [period])
  const data = consumption.data
  const chart = (data?.byMaterial ?? []).map((m) => ({ name: m.reference, unit: m.unit, quantite: Number(m.quantity) }))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {PERIODS.map((p) => (
          <Button key={p.id} size="sm" variant={period === p.id ? 'primary' : 'secondary'} onClick={() => setPeriod(p.id)}>
            {p.label}
          </Button>
        ))}
      </div>
      <ErrorBanner message={consumption.error} onRetry={() => consumption.reload()} />
      {consumption.loading && !data && <Spinner />}
      {data && (
        <div className="grid gap-4 lg:grid-cols-2">
          <ChartCard title="Consommation par matière première" subtitle="Les unités diffèrent selon la matière" empty={chart.length === 0}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" fontSize={11} />
                <YAxis fontSize={12} />
                <Tooltip formatter={(v, _n, item) => `${fmtNumber(v)} ${item.payload.unit}`} />
                <Bar dataKey="quantite" name="Quantité consommée" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
          <Card title="Détail par matière">
            <DataTable
              pageSize={6}
              rows={data.byMaterial}
              rowKey="materialId"
              columns={[
                { key: 'reference', header: 'Référence' },
                { key: 'name', header: 'Matière' },
                { key: 'quantity', header: 'Consommé', align: 'right', render: (m) => `${fmtNumber(m.quantity)} ${m.unit}` },
              ]}
              emptyMessage="Aucune consommation sur la période."
            />
          </Card>
          <div className="lg:col-span-2">
            <Card title="Consommation mensuelle">
              <DataTable
                pageSize={8}
                rows={data.monthly.map((m, i) => ({ ...m, id: `${m.month}-${m.materialId}-${i}` }))}
                columns={[
                  { key: 'month', header: 'Mois', render: (m) => fmtMonth(m.month) },
                  { key: 'reference', header: 'Référence' },
                  { key: 'name', header: 'Matière' },
                  { key: 'quantity', header: 'Quantité', align: 'right', render: (m) => `${fmtNumber(m.quantity)} ${m.unit}` },
                ]}
                emptyMessage="Aucune consommation sur la période."
              />
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}

// ------------------------------------------------------------------ page
export default function Production() {
  const { hasRole } = useAuth()
  const canProduce = hasRole(...CAN.produce)

  const orders = useAsync(() => productionService.list(), [])
  const products = useAsync(() => productService.list({ active: true }), [])
  const materials = useAsync(() => rawMaterialService.list(), [])
  const materialStocks = useAsync(() => stockService.list({ type: 'RAW_MATERIAL' }), [])

  const [tab, setTab] = useState('orders')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)
  const [openId, setOpenId] = useState(null)

  const all = useMemo(() => orders.data ?? [], [orders.data])
  const stockByMaterial = useMemo(() => Object.fromEntries((materialStocks.data ?? []).map((s) => [s.itemId, s])), [materialStocks.data])
  const counts = useMemo(() => {
    const c = { ALL: all.length }
    all.forEach((o) => {
      c[o.status] = (c[o.status] ?? 0) + 1
    })
    return c
  }, [all])
  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return all.filter(
      (o) =>
        (statusFilter === 'ALL' || o.status === statusFilter) &&
        (!needle || o.orderNumber.toLowerCase().includes(needle) || o.productName.toLowerCase().includes(needle) || o.productReference.toLowerCase().includes(needle)),
    )
  }, [all, statusFilter, search])

  const columns = [
    { key: 'orderNumber', header: 'Ordre' },
    { key: 'productName', header: 'Produit', render: (o) => `${o.productReference} · ${o.productName}` },
    { key: 'plannedQuantity', header: 'Planifié', align: 'right', render: (o) => `${fmtNumber(o.plannedQuantity)} ${o.unit}` },
    { key: 'producedQuantity', header: 'Produit', align: 'right', render: (o) => `${fmtNumber(o.producedQuantity)} ${o.unit}` },
    { key: 'achievementRate', header: 'Réalisation', render: (o) => <ProgressBar value={o.achievementRate} /> },
    { key: 'status', header: 'Statut', render: (o) => statusBadge(o.status) },
    { key: 'startDate', header: 'Début', render: (o) => fmtDate(o.startDate) },
    { key: 'endDate', header: 'Fin', render: (o) => fmtDate(o.endDate) },
    {
      key: 'actions',
      header: '',
      sortable: false,
      align: 'right',
      render: (o) => (
        <Button size="sm" variant="ghost" onClick={() => setOpenId(o.id)}>
          Détail
        </Button>
      ),
    },
  ]

  function refreshAll() {
    orders.reload()
    materialStocks.reload()
  }

  return (
    <>
      <PageHeader title="Production" subtitle="Ordres de fabrication, lots produits et consommations de matières premières.">
        {canProduce && tab === 'orders' && (
          <Button onClick={() => setCreating(true)}>
            <Plus size={16} /> Nouvel ordre
          </Button>
        )}
      </PageHeader>

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'orders', label: 'Ordres de fabrication', badge: all.length },
          { id: 'consumptions', label: 'Consommations' },
        ]}
      />

      {tab === 'orders' && (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <SearchInput value={search} onChange={setSearch} placeholder="Rechercher un ordre ou un produit" className="w-full sm:w-72" />
            <div className="flex flex-wrap gap-2">
              {['ALL', 'PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${statusFilter === s ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'}`}
                >
                  {s === 'ALL' ? 'Tous' : PRODUCTION_STATUS[s].label} ({counts[s] ?? 0})
                </button>
              ))}
            </div>
          </div>
          <ErrorBanner message={orders.error} onRetry={() => orders.reload()} />
          {orders.loading && !orders.data ? <Spinner /> : <DataTable columns={columns} rows={rows} initialSort={{ key: 'orderNumber', dir: 'desc' }} emptyMessage="Aucun ordre de fabrication." onRowClick={(o) => setOpenId(o.id)} />}
        </>
      )}

      {tab === 'consumptions' && <ConsumptionTab />}

      {creating && (
        <OrderFormModal
          products={products.data ?? []}
          onClose={() => setCreating(false)}
          onSaved={(saved) => {
            setCreating(false)
            orders.reload()
            setOpenId(saved.id)
          }}
        />
      )}
      {openId && (
        <OrderDetailModal
          orderId={openId}
          products={products.data ?? []}
          materials={materials.data ?? []}
          stockByMaterial={stockByMaterial}
          canProduce={canProduce}
          onClose={() => setOpenId(null)}
          onChanged={refreshAll}
        />
      )}
    </>
  )
}
