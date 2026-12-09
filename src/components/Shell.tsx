import {
  Bell, ChartNoAxesCombined, ClipboardCheck, ClipboardList, FileCheck, LayoutDashboard, LogOut, Menu, Plane, ScanSearch, Search,
  Settings, Ticket, Wallet, X,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { dataBR } from '../domain/formato'
import { MENU, podeAcessar, ROTAS, ROTULOS, type ItemMenu } from '../domain/permissoes'
import { PERFIS } from '../domain/tipos'
import { useStore, useUsuario } from '../store'
import { Button, cn } from './ui'

const ICONES: Record<ItemMenu, typeof Plane> = {
  pendencias: LayoutDashboard, viagens: Plane, aprovacoes: ClipboardCheck, reservas: Ticket, despesas: Wallet,
  conferencia: ScanSearch, admin: Settings, relatorios: ChartNoAxesCombined,
}
const TITULOS: Record<string, string> = {
  '/': 'Minhas pendências', '/viagens': 'Viagens', '/viagens/nova': 'Solicitar viagem', '/aprovacoes': 'Aprovar viagem', '/reservas': 'Reservas e adiantamento',
  '/despesas': 'Prestação de contas', '/conferencia': 'Conferência e acerto', '/admin': 'Administração', '/relatorios': 'Painel de custos', '/lacunas': 'Regras em aberto', '/perfil': 'Meu perfil',
}

export function Shell(): ReactNode {
  const u = useUsuario()!
  const { hoje, avancarDia, notificacoes, marcarLidas, sair, erro, limparErro, demo } = useStore()
  const nav = useNavigate()
  const loc = useLocation()
  const [aberto, setAberto] = useState(false)
  const [recolhido, setRecolhido] = useState(false)
  const [sino, setSino] = useState(false)
  const [busca, setBusca] = useState('')
  const minhas = notificacoes.filter((n) => n.para === u.id || n.para === u.perfil)
  const naoLidas = minhas.filter((n) => !n.lida).length
  const titulo = TITULOS[loc.pathname] ?? (loc.pathname.startsWith('/viagens/') ? 'Detalhe da viagem' : 'SVD')

  const menu = (
    <nav aria-label="Menu principal" className="flex flex-col gap-1 px-3">
      {MENU[u.perfil].map((m) => {
        const Icon = ICONES[m.item]
        return (
          <NavLink key={m.item + m.rotulo} to={ROTAS[m.item]} end={m.item === 'pendencias'} onClick={() => setAberto(false)}
            className={({ isActive }) => cn('flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-[#D6E2EC] hover:bg-navy-800', isActive && 'bg-navy-800 text-white shadow-[inset_3px_0_0_var(--color-teal-500)]')}>
            <Icon size={20} aria-hidden /> {!recolhido && (m.rotulo ?? ROTULOS[m.item])}
          </NavLink>
        )
      })}
      <NavLink to="/lacunas" onClick={() => setAberto(false)} className={({ isActive }) => cn('mt-4 flex h-11 items-center gap-3 rounded-lg px-3 text-sm text-[#9FB6C9] hover:bg-navy-800', isActive && 'bg-navy-800 text-white')}>
        <ShieldIcon /> {!recolhido && 'Regras em aberto'}
      </NavLink>
    </nav>
  )

  return (
    <div className="flex min-h-full">
      <aside className={cn('fixed inset-y-0 left-0 z-30 flex flex-col bg-navy-900 py-4 transition-transform md:static md:translate-x-0', recolhido ? 'w-[72px]' : 'w-[248px]', aberto ? 'translate-x-0' : '-translate-x-full')}>
        <div className="mb-6 flex items-center justify-between px-5">
          <Link to="/" className="flex items-center gap-2 text-white"><Plane size={22} className="text-teal-500" aria-hidden />{!recolhido && <span className="text-lg font-bold">SVD <span className="text-xs font-normal text-[#9FB6C9]">Nexa</span></span>}</Link>
          <button aria-label="Fechar menu" className="text-white md:hidden" onClick={() => setAberto(false)}><X /></button>
        </div>
        {menu}
        <button onClick={() => setRecolhido(!recolhido)} className="mx-3 mt-auto hidden h-9 items-center gap-2 rounded-lg px-3 text-xs text-[#9FB6C9] hover:bg-navy-800 md:flex">
          <Menu size={16} aria-hidden /> {!recolhido && 'Recolher menu'}
        </button>
      </aside>
      {aberto && <div className="fixed inset-0 z-20 bg-navy-900/40 md:hidden" onClick={() => setAberto(false)} />}

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 flex h-16 items-center gap-3 border-b border-linha bg-white px-4 md:px-8">
          <button aria-label="Abrir menu" className="md:hidden" onClick={() => setAberto(true)}><Menu /></button>
          <h2 className="hidden text-base font-semibold sm:block">{titulo}</h2>
          <form className="relative ml-auto hidden max-w-xs flex-1 md:block" onSubmit={(e) => { e.preventDefault(); nav(`/viagens?q=${encodeURIComponent(busca)}`) }}>
            <Search size={16} className="absolute top-3 left-3 text-muted" aria-hidden />
            <input aria-label="Buscar viagens" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar viagem, destino ou viajante" className="h-10 w-full rounded-lg border border-[#C9D3DD] pl-9 text-sm" />
          </form>
          <span className="num ml-auto hidden text-xs text-muted lg:block md:ml-0" title={demo ? 'Data simulada da demonstração' : 'Data do servidor'}>Hoje{demo ? ' (demo)' : ''}: {dataBR(hoje)}</span>
          {demo && <Button variante="fantasma" className="hidden h-8 px-2 text-xs lg:inline-flex" onClick={() => void avancarDia()}>+1 dia</Button>}
          <div className="relative">
            <button aria-label={`Notificações (${naoLidas} não lidas)`} onClick={() => { setSino(!sino) }} className="relative rounded-lg p-2 hover:bg-ice-100">
              <Bell size={20} />
              {naoLidas > 0 && <span className="num absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-reprovado px-1 text-[11px] font-bold text-white">{naoLidas}</span>}
            </button>
            {sino && (
              <div className="absolute right-0 mt-2 w-80 rounded-xl border border-linha bg-white p-3 shadow-xl">
                <div className="mb-2 flex items-center justify-between"><p className="text-sm font-semibold">Notificações</p>
                  <button className="text-xs font-semibold text-teal-700" onClick={() => void marcarLidas()}>Marcar como lidas</button></div>
                {minhas.length === 0 && <p className="py-4 text-center text-sm text-muted">Nada por aqui.</p>}
                <ul className="max-h-80 space-y-1 overflow-y-auto">
                  {minhas.slice(0, 12).map((n) => (
                    <li key={n.id}><button onClick={() => { setSino(false); nav(n.rota) }} className={cn('w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-ice-100', !n.lida && 'bg-[#F3F9FA] font-medium')}>{n.texto}
                      <span className="num block text-xs font-normal text-muted">{dataBR(n.quando)}</span></button></li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Link to="/perfil" className="hidden max-w-[160px] truncate font-medium text-teal-700 underline-offset-2 hover:underline sm:block" title="Meu perfil">{u.nome}</Link>
            <Button variante="secundario" className="h-9 px-3 text-xs" onClick={() => { sair(); nav('/login') }}><LogOut size={14} /> Sair</Button>
          </div>
        </header>
        <main className="p-4 md:p-8">
          <p className="mb-4 hidden text-xs text-muted md:block">Perfil atual: <strong>{PERFIS[u.perfil]}</strong> · {u.setor}</p>
          {erro && (
            <div role="alert" className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-[#E2B4B4] bg-[#F8E5E5] px-4 py-3 text-sm font-medium text-[#A33B3B]">
              <span>{erro}</span><button aria-label="Fechar aviso" onClick={limparErro}><X size={16} /></button>
            </div>
          )}
          {podeAcessar(u.perfil, loc.pathname) ? <Outlet key={u.id} /> : <Navigate to="/" replace />}
          <footer className="mt-10 flex flex-wrap items-center gap-3 border-t border-linha pt-4 text-xs text-muted">
            SVD · dados no servidor (API + SQLite). Para voltar aos dados de demonstração: <code>npm run db:reset</code>.
          </footer>
        </main>
      </div>
    </div>
  )
}
const ShieldIcon = () => <ClipboardList size={20} aria-hidden />
export { FileCheck }
