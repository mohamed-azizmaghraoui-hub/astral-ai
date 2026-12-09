import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import Spinner from './components/Spinner'
import { AI_ROLES, CAN, PRODUCTION_ROLES } from './config/roles'
import Login from './pages/Login'
import NotFound from './pages/NotFound'

// Les pages sont chargées à la demande : le premier affichage reste léger.
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Products = lazy(() => import('./pages/Products'))
const RawMaterials = lazy(() => import('./pages/RawMaterials'))
const Stocks = lazy(() => import('./pages/Stocks'))
const Production = lazy(() => import('./pages/Production'))
const Analytics = lazy(() => import('./pages/Analytics'))
const Assistant = lazy(() => import('./pages/Assistant'))
const Admin = lazy(() => import('./pages/Admin'))

export default function App() {
  return (
    <Suspense fallback={<Spinner fullScreen />}>
      <Routes>
        <Route path="/login" element={<Login />} />

        {/* Tout ce qui suit exige un utilisateur connecté */}
        <Route element={<ProtectedRoute />}>
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="products" element={<Products />} />
            <Route path="raw-materials" element={<RawMaterials />} />
            <Route path="stocks" element={<Stocks />} />
            <Route path="analytics" element={<Analytics />} />

            {/* Pages réservées à certains rôles */}
            <Route element={<ProtectedRoute roles={PRODUCTION_ROLES} />}>
              <Route path="production" element={<Production />} />
            </Route>
            <Route element={<ProtectedRoute roles={AI_ROLES} />}>
              <Route path="assistant" element={<Assistant />} />
            </Route>
            <Route element={<ProtectedRoute roles={CAN.administer} />}>
              <Route path="admin" element={<Admin />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  )
}
