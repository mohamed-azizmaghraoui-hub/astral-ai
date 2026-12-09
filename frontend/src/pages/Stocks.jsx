import { useMemo, useState } from 'react'
import { ArrowDownToLine, ArrowUpFromLine, Plus } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useAsync } from '../hooks/useAsync'
import { getErrorMessage, getFieldErrors } from '../services/api'
import { stockService } from '../services/stockService'
import { CAN } from '../config/roles'
import { fmtDateTime, fmtNumber } from '../utils/format'
import { ITEM_TYPES, MOVEMENT_TYPES } from '../utils/status'
import PageHeader from '../components/PageHeader'
import Spinner from '../components/Spinner'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import DataTable from '../components/ui/DataTable'
import ErrorBanner from '../components/ui/ErrorBanner'
import FormField, { inputClass } from '../components/ui/FormField'
import Modal from '../components/ui/Modal'
import SearchInput from '../components/ui/SearchInput'
import Tabs from '../components/ui/Tabs'

const typeBadge = (s) => <Badge color={s.itemType === 'PRODUCT' ? 'violet' : 'sky'}>{ITEM_TYPES[s.itemType]}</Badge>
const movementBadge = (type) => <Badge color={MOVEMENT_TYPES[type].color}>{MOVEMENT_TYPES[type].label}</Badge>

function MovementModal({ stocks, stock, defaultType = 'IN', onClose, onDone }) {
  const toast = useToast()
  const [stockId, setStockId] = useState(stock ? String(stock.id) : '')
  const [type, setType] = useState(defaultType)
  const [quantity, setQuantity] = useState('')
  const [description, setDescription] = useState('')
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [saving, setSaving] = useState(false)

  const selected = stocks.find((s) => String(s.id) === stockId)
  const qty = Number(quantity)
  const after = selected && qty > 0 ? Number(selected.quantity) + (type === 'IN' ? qty : -qty) : null

  async function submit(event) {
    event.preventDefault()
    const next = {}
    if (!stockId) next.stockId = 'Choisissez un article'
    if (!(qty > 0)) next.quantity = 'La quantité doit être strictement positive'
    setErrors(next)
    setSubmitError('')
    if (Object.keys(next).length > 0) return
    setSaving(true)
    try {
      const result = await stockService.recordMovement({ stockId: Number(stockId), movementType: type, quantity: qty, description })
      toast.success(`${MOVEMENT_TYPES[type].label} enregistrée : nouveau stock ${fmtNumber(result.stock.quantity)} ${result.stock.unit}.`)
      onDone()
    } catch (err) {
      setErrors(getFieldErrors(err))
      setSubmitError(getErrorMessage(err)) // ex. « Stock insuffisant pour ... »
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Enregistrer un mouvement de stock"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="movement-form" loading={saving}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="movement-form" onSubmit={submit} className="space-y-4" noValidate>
        <FormField label="Article" htmlFor="mv-stock" required error={errors.stockId}>
          <select id="mv-stock" className={inputClass} value={stockId} onChange={(e) => setStockId(e.target.value)}>
            <option value="">Choisir un article…</option>
            {[...stocks]
              .sort((a, b) => a.itemType.localeCompare(b.itemType) || a.reference.localeCompare(b.reference))
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {ITEM_TYPES[s.itemType]} · {s.reference} · {s.name}
                </option>
              ))}
          </select>
          {selected && (
            <p className="mt-1 text-xs text-slate-500">
              Stock actuel : {fmtNumber(selected.quantity)} {selected.unit}
            </p>
          )}
        </FormField>

        <fieldset>
          <legend className="mb-1 text-sm font-medium text-slate-700">Type de mouvement</legend>
          <div className="flex gap-3">
            {['IN', 'OUT'].map((t) => (
              <label key={t} className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm ${type === t ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-300'}`}>
                <input type="radio" name="movementType" value={t} checked={type === t} onChange={() => setType(t)} className="sr-only" />
                {t === 'IN' ? <ArrowDownToLine size={16} /> : <ArrowUpFromLine size={16} />}
                {MOVEMENT_TYPES[t].label}
              </label>
            ))}
          </div>
        </fieldset>

        <FormField label={`Quantité${selected ? ` (${selected.unit})` : ''}`} htmlFor="mv-qty" required error={errors.quantity}>
          <input id="mv-qty" type="number" min="0" step="any" className={inputClass} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          {after !== null && (
            <p className={`mt-1 text-xs ${after < 0 ? 'text-red-600' : 'text-slate-500'}`}>
              Stock après mouvement : {fmtNumber(after)} {selected.unit}
              {after < 0 && ' — stock insuffisant'}
            </p>
          )}
        </FormField>

        <FormField label="Description" htmlFor="mv-desc" error={errors.description}>
          <input id="mv-desc" className={inputClass} placeholder="Ex. Réception fournisseur, expédition client…" value={description} onChange={(e) => setDescription(e.target.value)} />
        </FormField>

        {submitError && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {submitError}
          </p>
        )}
      </form>
    </Modal>
  )
}

function SettingsModal({ stock, onClose, onSaved }) {
  const toast = useToast()
  const [minimum, setMinimum] = useState(String(stock.minimumQuantity))
  const [location, setLocation] = useState(stock.location ?? '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (minimum === '' || Number(minimum) < 0) {
      setError('Le seuil minimum doit être positif ou nul.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await stockService.updateSettings(stock.id, { minimumQuantity: Number(minimum), location })
      toast.success('Seuil et emplacement mis à jour.')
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
      title={`Seuil minimum · ${stock.reference}`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="settings-form" loading={saving}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="settings-form" onSubmit={submit} className="space-y-4" noValidate>
        <FormField label={`Seuil minimum (${stock.unit})`} htmlFor="st-min" required>
          <input id="st-min" type="number" min="0" step="any" className={inputClass} value={minimum} onChange={(e) => setMinimum(e.target.value)} />
        </FormField>
        <FormField label="Emplacement" htmlFor="st-loc">
          <input id="st-loc" className={inputClass} value={location} onChange={(e) => setLocation(e.target.value)} />
        </FormField>
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
      </form>
    </Modal>
  )
}

const movementColumns = (withItem = true) => [
  { key: 'movementDate', header: 'Date', render: (m) => fmtDateTime(m.movementDate) },
  ...(withItem ? [{ key: 'name', header: 'Article', render: (m) => `${m.reference} · ${m.name}` }] : []),
  { key: 'movementType', header: 'Type', render: (m) => movementBadge(m.movementType) },
  { key: 'quantity', header: 'Quantité', align: 'right', render: (m) => `${fmtNumber(m.quantity)} ${m.unit}` },
  { key: 'description', header: 'Description', render: (m) => m.description ?? '—' },
  { key: 'performedBy', header: 'Utilisateur', render: (m) => m.performedBy ?? '—' },
]

function HistoryModal({ stock, onClose }) {
  const history = useAsync(() => stockService.movements({ stockId: stock.id, limit: 200 }), [stock.id])
  return (
    <Modal open onClose={onClose} title={`Historique · ${stock.reference} ${stock.name}`} size="xl">
      <ErrorBanner message={history.error} onRetry={() => history.reload()} />
      {history.loading && !history.data ? <Spinner /> : <DataTable columns={movementColumns(false)} rows={history.data ?? []} pageSize={8} emptyMessage="Aucun mouvement pour cet article." />}
    </Modal>
  )
}

export default function Stocks() {
  const { hasRole } = useAuth()
  const canMove = hasRole(...CAN.moveStock)
  const stocks = useAsync(() => stockService.list(), [])

  const [tab, setTab] = useState('stocks')
  const [type, setType] = useState('')
  const [lowOnly, setLowOnly] = useState(false)
  const [search, setSearch] = useState('')
  const [movement, setMovement] = useState(null) // { stock, type }
  const [settings, setSettings] = useState(null)
  const [history, setHistory] = useState(null)

  // Onglet « Mouvements »
  const [mvType, setMvType] = useState('')
  const [mvFrom, setMvFrom] = useState('')
  const [mvTo, setMvTo] = useState('')
  const movements = useAsync(
    () => stockService.movements({ type: mvType || undefined, from: mvFrom || undefined, to: mvTo || undefined, limit: 200 }),
    [mvType, mvFrom, mvTo, tab],
  )

  const all = useMemo(() => stocks.data ?? [], [stocks.data])
  const lowStocks = useMemo(() => all.filter((s) => s.lowStock), [all])
  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return all.filter(
      (s) =>
        (!type || s.itemType === type) &&
        (!lowOnly || s.lowStock) &&
        (!needle || s.reference.toLowerCase().includes(needle) || s.name.toLowerCase().includes(needle)),
    )
  }, [all, type, lowOnly, search])

  function refresh() {
    stocks.reload()
    movements.reload()
  }

  const actionsColumn = (restock) => ({
    key: 'actions',
    header: '',
    sortable: false,
    align: 'right',
    render: (s) => (
      <div className="flex flex-wrap justify-end gap-1">
        {canMove && (
          <Button size="sm" variant="ghost" onClick={() => setMovement({ stock: s, type: 'IN' })}>
            {restock ? 'Réapprovisionner' : 'Mouvement'}
          </Button>
        )}
        {canMove && !restock && (
          <Button size="sm" variant="ghost" onClick={() => setSettings(s)}>
            Seuil
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => setHistory(s)}>
          Historique
        </Button>
      </div>
    ),
  })

  const stockColumns = (restock = false) => [
    { key: 'itemType', header: 'Type', render: typeBadge },
    { key: 'reference', header: 'Référence' },
    { key: 'name', header: 'Désignation' },
    { key: 'quantity', header: 'Quantité', align: 'right', render: (s) => <span className={s.lowStock ? 'font-semibold text-red-600' : 'font-medium'}>{fmtNumber(s.quantity)} {s.unit}</span> },
    { key: 'minimumQuantity', header: 'Seuil min.', align: 'right', render: (s) => `${fmtNumber(s.minimumQuantity)} ${s.unit}` },
    { key: 'location', header: 'Emplacement', render: (s) => s.location ?? '—' },
    { key: 'lowStock', header: 'État', sortValue: (s) => (s.lowStock ? 1 : 0), render: (s) => (s.lowStock ? <Badge color="red">Stock faible</Badge> : <Badge color="green">Normal</Badge>) },
    actionsColumn(restock),
  ]

  return (
    <>
      <PageHeader title="Stocks" subtitle="Niveaux de stock, mouvements et alertes de seuil.">
        {canMove && (
          <Button onClick={() => setMovement({ stock: null, type: 'IN' })}>
            <Plus size={16} /> Nouveau mouvement
          </Button>
        )}
      </PageHeader>

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'stocks', label: 'Stocks', badge: all.length },
          { id: 'alerts', label: 'Alertes', badge: lowStocks.length },
          { id: 'movements', label: 'Mouvements' },
        ]}
      />

      <ErrorBanner message={stocks.error} onRetry={() => stocks.reload()} />

      {tab === 'stocks' && (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <SearchInput value={search} onChange={setSearch} placeholder="Rechercher une référence ou un nom" className="w-full sm:w-72" />
            <select aria-label="Filtrer par type" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">Produits et matières</option>
              <option value="PRODUCT">Produits finis</option>
              <option value="RAW_MATERIAL">Matières premières</option>
            </select>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
              Stock faible uniquement
            </label>
          </div>
          {stocks.loading && !stocks.data ? <Spinner /> : <DataTable columns={stockColumns()} rows={rows} initialSort={{ key: 'reference', dir: 'asc' }} emptyMessage="Aucun stock ne correspond aux filtres." />}
        </>
      )}

      {tab === 'alerts' && (
        <>
          <p className="mb-3 text-sm text-slate-500">Articles dont la quantité est inférieure ou égale au seuil minimum.</p>
          {stocks.loading && !stocks.data ? <Spinner /> : <DataTable columns={stockColumns(true)} rows={lowStocks} emptyMessage="Aucun article sous le seuil minimum 🎉" />}
        </>
      )}

      {tab === 'movements' && (
        <>
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <select aria-label="Type de mouvement" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={mvType} onChange={(e) => setMvType(e.target.value)}>
              <option value="">Entrées et sorties</option>
              <option value="IN">Entrées</option>
              <option value="OUT">Sorties</option>
            </select>
            <label className="text-xs text-slate-500">
              Du
              <input type="date" className="ml-2 rounded-lg border border-slate-300 px-2 py-1.5 text-sm" value={mvFrom} onChange={(e) => setMvFrom(e.target.value)} />
            </label>
            <label className="text-xs text-slate-500">
              Au
              <input type="date" className="ml-2 rounded-lg border border-slate-300 px-2 py-1.5 text-sm" value={mvTo} onChange={(e) => setMvTo(e.target.value)} />
            </label>
            {(mvType || mvFrom || mvTo) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setMvType('')
                  setMvFrom('')
                  setMvTo('')
                }}
              >
                Réinitialiser
              </Button>
            )}
          </div>
          <ErrorBanner message={movements.error} onRetry={() => movements.reload()} />
          {movements.loading && !movements.data ? <Spinner /> : <DataTable columns={movementColumns()} rows={movements.data ?? []} emptyMessage="Aucun mouvement sur cette période." />}
        </>
      )}

      {movement && (
        <MovementModal
          stocks={all}
          stock={movement.stock}
          defaultType={movement.type}
          onClose={() => setMovement(null)}
          onDone={() => {
            setMovement(null)
            refresh()
          }}
        />
      )}
      {settings && (
        <SettingsModal
          stock={settings}
          onClose={() => setSettings(null)}
          onSaved={() => {
            setSettings(null)
            refresh()
          }}
        />
      )}
      {history && <HistoryModal stock={history} onClose={() => setHistory(null)} />}
    </>
  )
}
