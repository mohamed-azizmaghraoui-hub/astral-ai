import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from '../context/AuthContext'
import { authService } from '../services/authService'
import { tokenStorage } from '../services/api'
import Login from '../pages/Login'
import { USERS, apiError } from './fixtures'
import { renderWithProviders } from './utils'

vi.mock('../services/authService')

const b64 = (o) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const jwt = (exp) => `${b64({ alg: 'HS256' })}.${b64({ sub: 'admin', exp })}.sig`
const inOneHour = () => Math.floor(Date.now() / 1000) + 3600

function WhoAmI() {
  const { user, loading, login, logout } = useAuth()
  if (loading) return <p>chargement</p>
  return (
    <div>
      <p>{user ? `connecté : ${user.username}` : 'anonyme'}</p>
      <button onClick={() => login('admin', 'Demo@1234')}>login</button>
      <button onClick={() => logout()}>logout</button>
    </div>
  )
}

const renderProvider = () =>
  render(
    <MemoryRouter>
      <AuthProvider>
        <WhoAmI />
      </AuthProvider>
    </MemoryRouter>,
  )

describe('AuthProvider', () => {
  beforeEach(() => vi.resetAllMocks())

  it('restaure la session avec un jeton valide', async () => {
    tokenStorage.set(jwt(inOneHour()))
    authService.me.mockResolvedValue(USERS.admin)
    renderProvider()
    expect(await screen.findByText('connecté : admin')).toBeInTheDocument()
    expect(authService.me).toHaveBeenCalledTimes(1)
  })

  it('ignore et supprime un jeton expiré sans appeler le serveur', async () => {
    tokenStorage.set(jwt(Math.floor(Date.now() / 1000) - 60))
    renderProvider()
    expect(await screen.findByText('anonyme')).toBeInTheDocument()
    expect(authService.me).not.toHaveBeenCalled()
    expect(tokenStorage.get()).toBeNull()
  })

  it('stocke le jeton à la connexion puis le supprime à la déconnexion', async () => {
    const user = userEvent.setup()
    authService.login.mockResolvedValue({ accessToken: 'jeton-abc', user: USERS.admin })
    authService.logout.mockResolvedValue()
    renderProvider()
    await user.click(await screen.findByText('login'))
    expect(await screen.findByText('connecté : admin')).toBeInTheDocument()
    expect(tokenStorage.get()).toBe('jeton-abc')
    await user.click(screen.getByText('logout'))
    expect(await screen.findByText('anonyme')).toBeInTheDocument()
    expect(tokenStorage.get()).toBeNull()
  })
})

describe('page de connexion', () => {
  function renderLogin(auth) {
    return renderWithProviders(
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<p>tableau de bord</p>} />
      </Routes>,
      { user: null, route: '/login', auth },
    )
  }

  it('refuse un formulaire vide', async () => {
    const user = userEvent.setup()
    const { auth } = renderLogin()
    await user.click(screen.getByRole('button', { name: /se connecter/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/saisir le nom d'utilisateur/i)
    expect(auth.login).not.toHaveBeenCalled()
  })

  it("affiche le message du backend en cas d'identifiants incorrects", async () => {
    const user = userEvent.setup()
    const login = vi.fn().mockRejectedValue(apiError(401, "Nom d'utilisateur ou mot de passe incorrect"))
    renderLogin({ login })
    await user.type(screen.getByLabelText(/nom d'utilisateur/i), 'admin@astral-ai.tn')
    await user.type(screen.getByLabelText(/^mot de passe/i), 'Demo@1234')
    await user.click(screen.getByRole('button', { name: /se connecter/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Nom d\'utilisateur ou mot de passe incorrect')
  })

  it('connecte puis redirige vers le tableau de bord', async () => {
    const user = userEvent.setup()
    const login = vi.fn().mockResolvedValue(USERS.admin)
    renderLogin({ login })
    await user.type(screen.getByLabelText(/nom d'utilisateur/i), 'admin')
    await user.type(screen.getByLabelText(/^mot de passe/i), 'Demo@1234')
    await user.click(screen.getByRole('button', { name: /se connecter/i }))
    await waitFor(() => expect(login).toHaveBeenCalledWith('admin', 'Demo@1234'))
    expect(await screen.findByText('tableau de bord')).toBeInTheDocument()
  })

  it('pré-remplit un compte de démonstration en mode développement', async () => {
    const user = userEvent.setup()
    renderLogin()
    await user.click(screen.getByRole('button', { name: 'Resp. stock' }))
    expect(screen.getByLabelText(/nom d'utilisateur/i)).toHaveValue('stock_manager')
    expect(screen.getByLabelText(/^mot de passe/i)).toHaveValue('Demo@1234')
  })
})
