import { lazy, Suspense, useEffect } from 'react'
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
import Perfil from './pages/Perfil'
import Reservas from './pages/Reservas'
import SolicitarViagem from './pages/SolicitarViagem'
import { DetalheViagem, ListaViagens } from './pages/Viagens'

const Painel = lazy(() => import('./pages/Painel')) // o painel (Recharts) só carrega quando aberto

export default function App() {
  const token = useStore((s) => s.token)
  const carregado = useStore((s) => s.carregado)
  const carregar = useStore((s) => s.carregar)
  const logado = useStore((s) => !!s.token && s.usuarios.some((u) => u.id === s.usuarioId))
  // Sessão salva (token) após recarregar a página: busca os dados na API.
  useEffect(() => { if (token && !carregado) void carregar() }, [token, carregado, carregar])
  const erro = useStore((s) => s.erro)
  const sair = useStore((s) => s.sair)
  if (token && !carregado)
    return erro ? (
      <div className="space-y-3 p-8 text-sm" role="alert"><p className="font-medium text-[#A33B3B]">{erro}</p>
        <div className="flex gap-2"><button className="rounded-lg border px-3 py-1.5" onClick={() => void carregar()}>Tentar de novo</button><button className="rounded-lg border px-3 py-1.5" onClick={() => sair()}>Sair</button></div></div>
    ) : <p className="p-8 text-sm text-muted">Carregando…</p>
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
          <Route path="perfil" element={<Perfil />} />
        </Route>
      ) : null}
      <Route path="*" element={<Navigate to={logado ? '/' : '/login'} replace />} />
    </Routes>
  )
}
