import { useMemo, useState } from 'react'
import { FileText, Plus, Trash2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useAsync } from '../hooks/useAsync'
import { getErrorMessage, getFieldErrors } from '../services/api'
import { productService } from '../services/productService'
import { stockService } from '../services/stockService'
import { CAN } from '../config/roles'
import { fmtNumber } from '../utils/format'
import { DOCUMENT_TYPES } from '../utils/status'
import PageHeader from '../components/PageHeader'
import Spinner from '../components/Spinner'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import DataTable from '../components/ui/DataTable'
import ErrorBanner from '../components/ui/ErrorBanner'
import FormField, { inputClass } from '../components/ui/FormField'
import Modal from '../components/ui/Modal'
import SearchInput from '../components/ui/SearchInput'

const EMPTY_FORM = { reference: '', name: '', category: '', description: '', unit: '' }

function ProductFormModal({ open, product, categories, onClose, onSaved }) {
  const toast = useToast()
  const editing = !!product
  const [values, setValues] = useState(product ? { ...EMPTY_FORM, ...product } : EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [saving, setSaving] = useState(false)

  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }))

  async function submit(event) {
    event.preventDefault()
    const next = {}
    if (!values.reference.trim()) next.reference = 'La référence est obligatoire'
    if (!values.name.trim()) next.name = 'Le nom est obligatoire'
    if (!values.unit.trim()) next.unit = "L'unité est obligatoire"
    setErrors(next)
    setSubmitError('')
    if (Object.keys(next).length > 0) return
    setSaving(true)
    try {
      const body = { reference: values.reference, name: values.name, category: values.category, description: values.description, unit: values.unit }
      const saved = editing ? await productService.update(product.id, body) : await productService.create(body)
      toast.success(editing ? 'Produit modifié.' : 'Produit créé (un stock a été initialisé).')
      onSaved(saved)
    } catch (err) {
      setErrors(getFieldErrors(err))
      setSubmitError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Modifier le produit' : 'Nouveau produit'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="product-form" loading={saving}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="product-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <FormField label="Référence" htmlFor="p-reference" required error={errors.reference}>
          <input id="p-reference" className={inputClass} value={values.reference} onChange={set('reference')} />
        </FormField>
        <FormField label="Unité" htmlFor="p-unit" required error={errors.unit} hint="Ex. seau, L, kg">
          <input id="p-unit" className={inputClass} value={values.unit} onChange={set('unit')} />
        </FormField>
        <FormField label="Nom" htmlFor="p-name" required error={errors.name} className="sm:col-span-2">
          <input id="p-name" className={inputClass} value={values.name} onChange={set('name')} />
        </FormField>
        <FormField label="Catégorie" htmlFor="p-category" error={errors.category} className="sm:col-span-2">
          <input id="p-category" list="product-categories" className={inputClass} value={values.category ?? ''} onChange={set('category')} />
          <datalist id="product-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </FormField>
        <FormField label="Description" htmlFor="p-description" error={errors.description} className="sm:col-span-2">
          <textarea id="p-description" rows={3} className={inputClass} value={values.description ?? ''} onChange={set('description')} />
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

function ProductDetailModal({ product, stock, canEdit, onClose }) {
  const toast = useToast()
  const docs = useAsync(() => productService.documents(product.id), [product.id])
  const [doc, setDoc] = useState({ title: '', filePath: '', documentType: 'DATASHEET' })
  const [docError, setDocError] = useState('')
  const [saving, setSaving] = useState(false)

  async function addDocument(event) {
    event.preventDefault()
    if (!doc.title.trim() || !doc.filePath.trim()) {
      setDocError('Le titre et le chemin du fichier sont obligatoires.')
      return
    }
    setSaving(true)
    setDocError('')
    try {
      await productService.addDocument(product.id, doc)
      setDoc({ title: '', filePath: '', documentType: 'DATASHEET' })
      toast.success('Document ajouté.')
      docs.reload()
    } catch (err) {
      setDocError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function removeDocument(id) {
    try {
      await productService.deleteDocument(product.id, id)
      toast.success('Document supprimé.')
      docs.reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} title={`${product.reference} · ${product.name}`} size="lg">
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-slate-500">Catégorie</dt>
          <dd className="font-medium">{product.category ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Unité</dt>
          <dd className="font-medium">{product.unit}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Statut</dt>
          <dd>{product.active ? <Badge color="green">Actif</Badge> : <Badge color="red">Désactivé</Badge>}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Stock</dt>
          <dd className="font-medium">
            {stock ? (
              <>
                {fmtNumber(stock.quantity)} {stock.unit} <span className="font-normal text-slate-400">(seuil {fmtNumber(stock.minimumQuantity)})</span>{' '}
                {stock.lowStock && <Badge color="red">Stock faible</Badge>}
              </>
            ) : (
              '—'
            )}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-slate-500">Description</dt>
          <dd>{product.description || '—'}</dd>
        </div>
      </dl>

      <h3 className="mb-2 mt-6 text-sm font-semibold text-slate-900">Documents techniques</h3>
      <ErrorBanner message={docs.error} onRetry={() => docs.reload()} />
      {docs.loading && !docs.data && <Spinner label="Chargement des documents…" />}
      {docs.data && docs.data.length === 0 && <p className="text-sm text-slate-400">Aucun document associé.</p>}
      <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
        {(docs.data ?? []).map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
            <div className="flex min-w-0 items-center gap-2">
              <FileText size={16} className="shrink-0 text-slate-400" />
              <div className="min-w-0">
                <p className="truncate font-medium">{d.title}</p>
                <p className="truncate text-xs text-slate-400">{d.filePath}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge color={d.documentType === 'DATASHEET' ? 'blue' : 'slate'}>{DOCUMENT_TYPES[d.documentType]}</Badge>
              {canEdit && (
                <button type="button" onClick={() => removeDocument(d.id)} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={`Supprimer ${d.title}`}>
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      {canEdit && (
        <form onSubmit={addDocument} className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-6" noValidate>
          <FormField label="Titre" htmlFor="d-title" className="sm:col-span-2">
            <input id="d-title" className={inputClass} value={doc.title} onChange={(e) => setDoc({ ...doc, title: e.target.value })} />
          </FormField>
          <FormField label="Chemin du fichier" htmlFor="d-path" className="sm:col-span-2">
            <input id="d-path" className={inputClass} placeholder="documents/fiches/..." value={doc.filePath} onChange={(e) => setDoc({ ...doc, filePath: e.target.value })} />
          </FormField>
          <FormField label="Type" htmlFor="d-type">
            <select id="d-type" className={inputClass} value={doc.documentType} onChange={(e) => setDoc({ ...doc, documentType: e.target.value })}>
              {Object.entries(DOCUMENT_TYPES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </FormField>
          <div className="flex items-end">
            <Button type="submit" size="sm" loading={saving} className="w-full">
              Ajouter
            </Button>
          </div>
          {docError && (
            <p role="alert" className="text-xs text-red-600 sm:col-span-6">
              {docError}
            </p>
          )}
        </form>
      )}
    </Modal>
  )
}

export default function Products() {
  const { hasRole } = useAuth()
  const toast = useToast()
  const canEdit = hasRole(...CAN.editCatalog)

  const products = useAsync(() => productService.list(), [])
  const stocks = useAsync(() => stockService.list({ type: 'PRODUCT' }), [])

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('all')
  const [form, setForm] = useState(null) // { product } : null = fermé, product null = création
  const [detail, setDetail] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [busy, setBusy] = useState(false)

  const all = useMemo(() => products.data ?? [], [products.data])
  const categories = useMemo(() => [...new Set(all.map((p) => p.category).filter(Boolean))].sort(), [all])
  const stockByProduct = useMemo(() => Object.fromEntries((stocks.data ?? []).map((s) => [s.itemId, s])), [stocks.data])

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return all.filter(
      (p) =>
        (!needle || p.reference.toLowerCase().includes(needle) || p.name.toLowerCase().includes(needle)) &&
        (!category || p.category === category) &&
        (status === 'all' || (status === 'active' ? p.active : !p.active)),
    )
  }, [all, search, category, status])

  async function toggleActive() {
    const { product } = confirm
    setBusy(true)
    try {
      if (product.active) {
        await productService.deactivate(product.id)
        toast.success('Produit désactivé.')
      } else {
        await productService.activate(product.id)
        toast.success('Produit réactivé.')
      }
      setConfirm(null)
      products.reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const columns = [
    { key: 'reference', header: 'Référence' },
    { key: 'name', header: 'Nom' },
    { key: 'category', header: 'Catégorie' },
    { key: 'unit', header: 'Unité' },
    {
      key: 'stock',
      header: 'Stock',
      align: 'right',
      sortValue: (p) => stockByProduct[p.id]?.quantity ?? null,
      render: (p) => {
        const s = stockByProduct[p.id]
        if (!s) return '—'
        return (
          <span className={s.lowStock ? 'font-medium text-red-600' : ''}>
            {fmtNumber(s.quantity)} {s.unit}
          </span>
        )
      },
    },
    { key: 'active', header: 'Statut', sortValue: (p) => (p.active ? 0 : 1), render: (p) => (p.active ? <Badge color="green">Actif</Badge> : <Badge color="red">Désactivé</Badge>) },
    {
      key: 'actions',
      header: '',
      sortable: false,
      align: 'right',
      render: (p) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="ghost" onClick={() => setDetail(p)}>
            Détail
          </Button>
          {canEdit && (
            <>
              <Button size="sm" variant="ghost" onClick={() => setForm({ product: p })}>
                Modifier
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirm({ product: p })}>
                {p.active ? 'Désactiver' : 'Réactiver'}
              </Button>
            </>
          )}
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader title="Produits" subtitle="Catalogue des produits finis, avec stock et fiches techniques.">
        {canEdit && (
          <Button onClick={() => setForm({ product: null })}>
            <Plus size={16} /> Nouveau produit
          </Button>
        )}
      </PageHeader>

      <div className="mb-4 flex flex-wrap gap-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Rechercher une référence ou un nom" className="w-full sm:w-72" />
        <select aria-label="Filtrer par catégorie" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Toutes les catégories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select aria-label="Filtrer par statut" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">Tous les statuts</option>
          <option value="active">Actifs</option>
          <option value="inactive">Désactivés</option>
        </select>
      </div>

      <ErrorBanner message={products.error} onRetry={() => products.reload()} />
      {products.loading && !products.data ? <Spinner /> : <DataTable columns={columns} rows={rows} initialSort={{ key: 'reference', dir: 'asc' }} emptyMessage="Aucun produit ne correspond à la recherche." onRowClick={setDetail} />}

      {form && (
        <ProductFormModal
          open
          product={form.product}
          categories={categories}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null)
            products.reload()
            stocks.reload()
          }}
        />
      )}
      {detail && <ProductDetailModal product={detail} stock={stockByProduct[detail.id]} canEdit={canEdit} onClose={() => setDetail(null)} />}
      <ConfirmDialog
        open={!!confirm}
        title={confirm?.product.active ? 'Désactiver le produit' : 'Réactiver le produit'}
        message={
          confirm?.product.active
            ? `Désactiver « ${confirm?.product.name} » ? L'historique de stock et de production est conservé, mais le produit ne pourra plus être planifié.`
            : `Réactiver « ${confirm?.product.name} » ?`
        }
        confirmLabel={confirm?.product.active ? 'Désactiver' : 'Réactiver'}
        danger={confirm?.product.active}
        loading={busy}
        onConfirm={toggleActive}
        onCancel={() => setConfirm(null)}
      />
    </>
  )
}
