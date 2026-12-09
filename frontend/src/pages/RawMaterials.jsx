import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useAsync } from '../hooks/useAsync'
import { getErrorMessage, getFieldErrors } from '../services/api'
import { rawMaterialService } from '../services/rawMaterialService'
import { stockService } from '../services/stockService'
import { CAN } from '../config/roles'
import { fmtNumber } from '../utils/format'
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

const EMPTY_FORM = { reference: '', name: '', description: '', unit: '' }

function MaterialFormModal({ material, onClose, onSaved }) {
  const toast = useToast()
  const editing = !!material
  const [values, setValues] = useState(material ? { ...EMPTY_FORM, ...material } : EMPTY_FORM)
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
      const body = { reference: values.reference, name: values.name, description: values.description, unit: values.unit }
      if (editing) await rawMaterialService.update(material.id, body)
      else await rawMaterialService.create(body)
      toast.success(editing ? 'Matière première modifiée.' : 'Matière première créée (un stock a été initialisé).')
      onSaved()
    } catch (err) {
      setErrors(getFieldErrors(err))
      setSubmitError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? 'Modifier la matière première' : 'Nouvelle matière première'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="material-form" loading={saving}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="material-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <FormField label="Référence" htmlFor="m-reference" required error={errors.reference}>
          <input id="m-reference" className={inputClass} value={values.reference} onChange={set('reference')} />
        </FormField>
        <FormField label="Unité" htmlFor="m-unit" required error={errors.unit} hint="Ex. kg, litre, unite">
          <input id="m-unit" className={inputClass} value={values.unit} onChange={set('unit')} />
        </FormField>
        <FormField label="Nom" htmlFor="m-name" required error={errors.name} className="sm:col-span-2">
          <input id="m-name" className={inputClass} value={values.name} onChange={set('name')} />
        </FormField>
        <FormField label="Description" htmlFor="m-description" error={errors.description} className="sm:col-span-2">
          <textarea id="m-description" rows={3} className={inputClass} value={values.description ?? ''} onChange={set('description')} />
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

export default function RawMaterials() {
  const { hasRole } = useAuth()
  const toast = useToast()
  const canEdit = hasRole(...CAN.editCatalog)

  const materials = useAsync(() => rawMaterialService.list(), [])
  const stocks = useAsync(() => stockService.list({ type: 'RAW_MATERIAL' }), [])

  const [search, setSearch] = useState('')
  const [form, setForm] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [busy, setBusy] = useState(false)

  const stockByMaterial = useMemo(() => Object.fromEntries((stocks.data ?? []).map((s) => [s.itemId, s])), [stocks.data])
  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return (materials.data ?? []).filter((m) => !needle || m.reference.toLowerCase().includes(needle) || m.name.toLowerCase().includes(needle))
  }, [materials.data, search])

  async function remove() {
    setBusy(true)
    try {
      await rawMaterialService.remove(confirm.material.id)
      toast.success('Matière première supprimée.')
      setConfirm(null)
      materials.reload()
      stocks.reload()
    } catch (err) {
      // 409 : la matière possède un historique (consommations ou mouvements) : le backend explique pourquoi.
      toast.error(getErrorMessage(err))
      setConfirm(null)
    } finally {
      setBusy(false)
    }
  }

  const columns = [
    { key: 'reference', header: 'Référence' },
    { key: 'name', header: 'Nom' },
    { key: 'description', header: 'Description', render: (m) => <span className="line-clamp-1 text-slate-500">{m.description ?? '—'}</span> },
    { key: 'unit', header: 'Unité' },
    {
      key: 'stock',
      header: 'Stock disponible',
      align: 'right',
      sortValue: (m) => stockByMaterial[m.id]?.quantity ?? null,
      render: (m) => {
        const s = stockByMaterial[m.id]
        if (!s) return '—'
        return (
          <span className={s.lowStock ? 'font-medium text-red-600' : ''}>
            {fmtNumber(s.quantity)} {s.unit}
          </span>
        )
      },
    },
    {
      key: 'state',
      header: 'Niveau',
      sortValue: (m) => (stockByMaterial[m.id]?.lowStock ? 1 : 0),
      render: (m) => (stockByMaterial[m.id]?.lowStock ? <Badge color="red">Stock faible</Badge> : <Badge color="green">Normal</Badge>),
    },
    ...(canEdit
      ? [
          {
            key: 'actions',
            header: '',
            sortable: false,
            align: 'right',
            render: (m) => (
              <div className="flex justify-end gap-1">
                <Button size="sm" variant="ghost" onClick={() => setForm({ material: m })}>
                  Modifier
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirm({ material: m })}>
                  Supprimer
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ]

  return (
    <>
      <PageHeader title="Matières premières" subtitle="Références, unités et niveaux de stock des matières premières.">
        {canEdit && (
          <Button onClick={() => setForm({ material: null })}>
            <Plus size={16} /> Nouvelle matière
          </Button>
        )}
      </PageHeader>

      <div className="mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Rechercher une référence ou un nom" className="w-full sm:w-72" />
      </div>

      <ErrorBanner message={materials.error} onRetry={() => materials.reload()} />
      {materials.loading && !materials.data ? <Spinner /> : <DataTable columns={columns} rows={rows} initialSort={{ key: 'reference', dir: 'asc' }} emptyMessage="Aucune matière première trouvée." />}

      {form && (
        <MaterialFormModal
          material={form.material}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null)
            materials.reload()
            stocks.reload()
          }}
        />
      )}
      <ConfirmDialog
        open={!!confirm}
        title="Supprimer la matière première"
        message={`Supprimer « ${confirm?.material.name} » ? La suppression est refusée si la matière a un historique de consommation ou de mouvements.`}
        confirmLabel="Supprimer"
        danger
        loading={busy}
        onConfirm={remove}
        onCancel={() => setConfirm(null)}
      />
    </>
  )
}
