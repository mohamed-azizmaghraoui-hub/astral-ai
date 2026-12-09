import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import { AuthContext } from '../context/AuthContext'
import { ToastProvider } from '../context/ToastContext'
import { USERS } from './fixtures'

/** Affiche un composant avec routeur, notifications et un utilisateur connecte factice. */
export function renderWithProviders(ui, { user = USERS.admin, route = '/', auth = {} } = {}) {
  const value = {
    user,
    loading: false,
    isAuthenticated: !!user,
    login: vi.fn(),
    logout: vi.fn(),
    hasRole: (...roles) => !!user && roles.includes(user.role),
    ...auth,
  }
  return {
    ...render(
      <MemoryRouter initialEntries={[route]}>
        <AuthContext.Provider value={value}>
          <ToastProvider>{ui}</ToastProvider>
        </AuthContext.Provider>
      </MemoryRouter>,
    ),
    auth: value,
  }
}
