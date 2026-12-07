import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import { AI_ROLES, PRODUCTION_ROLES } from './config/roles'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Products from './pages/Products'
import RawMaterials from './pages/RawMaterials'
import Stocks from './pages/Stocks'
import Production from './pages/Production'
import Analytics from './pages/Analytics'
import Assistant from './pages/Assistant'
import NotFound from './pages/NotFound'

export default function App() {
  return (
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

          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  )
}
