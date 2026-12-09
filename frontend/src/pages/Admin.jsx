import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useAsync } from '../hooks/useAsync'
import { getErrorMessage, getFieldErrors } from '../services/api'
import { userService } from '../services/userService'
import { ROLES, ROLE_LABELS } from '../config/roles'
import { fmtDateTime } from '../utils/format'
import PageHeader from '../components/PageHeader'
import RoleBadge from '../components/RoleBadge'
import Spinner from '../components/Spinner'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import DataTable from '../components/ui/DataTable'
import ErrorBanner from '../components/ui/ErrorBanner'
import FormField, { inputClass } from '../components/ui/FormField'
import Modal from '../components/ui/Modal'
import SearchInput from '../components/ui/SearchInput'
import Tabs from '../components/ui/Tabs'

function UserFormModal({ user, currentUsername, onClose, onSaved }) {
  const toast = useToast()
  const editing = !!user
  const isSelf = editing && user.username === currentUsername
  const [values, setValues] = useState({
    username: user?.username ?? '',
    email: user?.email ?? '',
    password: '',
    role: user?.role ?? ROLES.STOCK_MANAGER,
    active: user?.active ?? true,
  })
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }))

  async function submit(event) {
    event.preventDefault()
    const next = {}
    if (!editing && values.username.trim().length < 3) next.username = "Le nom d'utilisateur doit contenir au moins 3 caractères"
    if (!/^\S+@\S+\.\S+$/.test(values.email)) next.email = 'Email invalide'
    if ((!editing || values.password) && values.password.length < 8) next.password = 'Le mot de passe doit contenir au moins 8 caractères'
    setErrors(next)
    setSubmitError('')
    if (Object.keys(next).length > 0) return
    setSaving(true)
    try {
      if (editing) {
        await userService.update(user.id, {
          email: values.email,
          role: values.role,
          active: values.active,
          ...(values.password ? { password: values.password } : {}),
        })
        toast.success('Utilisateur modifié.')
      } else {
        await userService.create({ username: values.username.trim(), email: values.email, password: values.password, role: values.role })
        toast.success('Utilisateur créé.')
      }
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
      title={editing ? `Modifier ${user.username}` : 'Nouvel utilisateur'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="user-form" loading={saving}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="user-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <FormField label="Nom d'utilisateur" htmlFor="u-username" required error={errors.username}>
          <input id="u-username" className={inputClass} value={values.username} onChange={set('username')} disabled={editing} />
        </FormField>
        <FormField label="Email" htmlFor="u-email" required error={errors.email}>
          <input id="u-email" type="email" className={inputClass} value={values.email} onChange={set('email')} />
        </FormField>
        <FormField label="Rôle" htmlFor="u-role" error={errors.role} hint={isSelf ? 'Vous ne pouvez pas modifier votre propre rôle.' : undefined}>
          <select id="u-role" className={inputClass} value={values.role} onChange={set('role')} disabled={isSelf}>
            {Object.entries(ROLE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </FormField>
        <FormField
          label={editing ? 'Nouveau mot de passe' : 'Mot de passe'}
          htmlFor="u-password"
          required={!editing}
          error={errors.password}
          hint={editing ? 'Laisser vide pour ne pas le changer (8 caractères minimum).' : '8 caractères minimum.'}
        >
          <input id="u-password" type="password" autoComplete="new-password" className={inputClass} value={values.password} onChange={set('password')} />
        </FormField>
        {editing && (
          <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
            <input type="checkbox" checked={values.active} disabled={isSelf} onChange={(e) => setValues((v) => ({ ...v, active: e.target.checked }))} />
            Compte actif {isSelf && <span className="text-xs text-slate-400">(vous ne pouvez pas désactiver votre propre compte)</span>}
          </label>
        )}
        {submitError && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2">
            {submitError}
          </p>
        )}
      </form>
    </Modal>
  )
}

function UsersTab() {
  const { user: me } = useAuth()
  const toast = useToast()
  const users = useAsync(() => userService.list(), [])
  const [form, setForm] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [busy, setBusy] = useState(false)

  async function deactivate() {
    setBusy(true)
    try {
      await userService.deactivate(confirm.id)
      toast.success('Compte désactivé.')
      setConfirm(null)
      users.reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
      setConfirm(null)
    } finally {
      setBusy(false)
    }
  }

  const columns = [
    { key: 'username', header: "Nom d'utilisateur" },
    { key: 'email', header: 'Email' },
    { key: 'role', header: 'Rôle', render: (u) => <RoleBadge role={u.role} /> },
    { key: 'active', header: 'Statut', sortValue: (u) => (u.active ? 0 : 1), render: (u) => (u.active ? <Badge color="green">Actif</Badge> : <Badge color="red">Désactivé</Badge>) },
    { key: 'createdAt', header: 'Créé le', render: (u) => fmtDateTime(u.createdAt) },
    {
      key: 'actions',
      header: '',
      sortable: false,
      align: 'right',
      render: (u) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => setForm({ user: u })}>
            Modifier
          </Button>
          {u.active && u.username !== me?.username && (
            <Button size="sm" variant="ghost" onClick={() => setConfirm(u)}>
              Désactiver
            </Button>
          )}
        </div>
      ),
    },
  ]

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setForm({ user: null })}>
          <Plus size={16} /> Nouvel utilisateur
        </Button>
      </div>
      <ErrorBanner message={users.error} onRetry={() => users.reload()} />
      {users.loading && !users.data ? <Spinner /> : <DataTable columns={columns} rows={users.data ?? []} initialSort={{ key: 'username', dir: 'asc' }} emptyMessage="Aucun utilisateur." />}
      {form && (
        <UserFormModal
          user={form.user}
          currentUsername={me?.username}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null)
            users.reload()
          }}
        />
      )}
      <ConfirmDialog
        open={!!confirm}
        title="Désactiver le compte"
        message={`Désactiver le compte « ${confirm?.username} » ? L'utilisateur ne pourra plus se connecter (son historique est conservé).`}
        confirmLabel="Désactiver"
        danger
        loading={busy}
        onConfirm={deactivate}
        onCancel={() => setConfirm(null)}
      />
    </>
  )
}

function AuditTab() {
  const [limit, setLimit] = useState(100)
  const [search, setSearch] = useState('')
  const audit = useAsync(() => userService.audit(limit), [limit])

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return (audit.data ?? []).filter(
      (a) => !needle || [a.username, a.eventType, a.entityType, a.details].some((v) => v && String(v).toLowerCase().includes(needle)),
    )
  }, [audit.data, search])

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Filtrer (utilisateur, événement, détails…)" className="w-full sm:w-80" />
        <select aria-label="Nombre d'entrées" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={limit} onChange={(e) => setLimit(Number(e.target.value))}>
          {[50, 100, 200, 500].map((n) => (
            <option key={n} value={n}>
              {n} dernières entrées
            </option>
          ))}
        </select>
      </div>
      <ErrorBanner message={audit.error} onRetry={() => audit.reload()} />
      {audit.loading && !audit.data ? (
        <Spinner />
      ) : (
        <DataTable
          pageSize={15}
          rows={rows}
          columns={[
            { key: 'createdAt', header: 'Date', render: (a) => fmtDateTime(a.createdAt) },
            { key: 'username', header: 'Utilisateur' },
            { key: 'eventType', header: 'Événement', render: (a) => <Badge color={a.eventType.includes('FAILED') ? 'red' : 'slate'}>{a.eventType}</Badge> },
            { key: 'entityType', header: 'Objet', render: (a) => (a.entityType ? `${a.entityType}${a.entityId ? ` #${a.entityId}` : ''}` : '—') },
            { key: 'details', header: 'Détails', render: (a) => <span className="text-slate-600">{a.details ?? '—'}</span> },
          ]}
          emptyMessage="Aucune trace enregistrée."
        />
      )}
    </>
  )
}

export default function Admin() {
  const [tab, setTab] = useState('users')
  return (
    <>
      <PageHeader title="Administration" subtitle="Comptes utilisateurs, rôles et traces des opérations importantes." />
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'users', label: 'Utilisateurs' },
          { id: 'audit', label: "Journal d'audit" },
        ]}
      />
      {tab === 'users' ? <UsersTab /> : <AuditTab />}
    </>
  )
}
