import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Shell } from './components/Shell'
import { useStore } from './store'
import Admin from './pages/Admin'
import Aprovacoes from './pages/Aprovacoes'
import Conferencia from './pages/Conferencia'
import Despesas from './pages/Despesas'
import Lacunas from './pages/Lacunas'
import Login from './pages/Login'
import Pendencias from './pages/Pendencias'
import Reservas from './pages/Reservas'
import SolicitarViagem from './pages/SolicitarViagem'
import { DetalheViagem, ListaViagens } from './pages/Viagens'

const Painel = lazy(() => import('./pages/Painel'))

export default function App() {
  const logado = useStore((s) => !!s.usuarioId && s.usuarios.some((u) => u.id === s.usuarioId))
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      {logado ? (
        <Route element={<Shell />}>
          <Route index element={<Pendencias />} />
          <Route path="viagens" element={<ListaViagens />} />
          <Route path="viagens/nova" element={<SolicitarViagem />} />
          <Route path="viagens/:id" element={<DetalheViagem />} />
          <Route path="aprovacoes" element={<Aprovacoes />} />
          <Route path="reservas" element={<Reservas />} />
          <Route path="despesas" element={<Despesas />} />
          <Route path="conferencia" element={<Conferencia />} />
          <Route path="relatorios" element={<Suspense fallback={<p role="status">Carregando painel…</p>}><Painel /></Suspense>} />
          <Route path="admin" element={<Admin />} />
          <Route path="lacunas" element={<Lacunas />} />
        </Route>
      ) : null}
      <Route path="*" element={<Navigate to={logado ? '/' : '/login'} replace />} />
    </Routes>
  )
}
