import type { Perfil } from './tipos'

export type ItemMenu = 'pendencias' | 'viagens' | 'aprovacoes' | 'reservas' | 'despesas' | 'conferencia' | 'admin' | 'relatorios'

// CONFIRMAR NA MATRIZ: a matriz oficial (C/V/E/A/I/*) estava ilegível; esta é a melhor interpretação.
export const MENU: Record<Perfil, { item: ItemMenu; rotulo?: string }[]> = {
  VIA: [{ item: 'pendencias' }, { item: 'viagens', rotulo: 'Minhas viagens' }, { item: 'despesas' }],
  GES: [{ item: 'pendencias' }, { item: 'viagens', rotulo: 'Viagens da equipe' }, { item: 'aprovacoes' }, { item: 'relatorios', rotulo: 'Relatórios do setor' }],
  AGV: [{ item: 'pendencias' }, { item: 'reservas' }, { item: 'viagens', rotulo: 'Viagens (consulta)' }], // CONFIRMAR NA MATRIZ: quem registra reservas
  FIN: [{ item: 'pendencias' }, { item: 'reservas', rotulo: 'Reservas (adiantamento)' }, { item: 'conferencia' }, { item: 'relatorios' }], // CONFIRMAR NA MATRIZ: FIN vê ou cria prestação
  DFI: [{ item: 'pendencias' }, { item: 'aprovacoes' }, { item: 'relatorios' }],
  ADM: [{ item: 'admin', rotulo: 'Administração' }, { item: 'viagens', rotulo: 'Viagens (consulta)' }],
}
export const ROTULOS: Record<ItemMenu, string> = {
  pendencias: 'Minhas pendências', viagens: 'Viagens', aprovacoes: 'Aprovações', reservas: 'Reservas',
  despesas: 'Despesas', conferencia: 'Conferência', admin: 'Administração', relatorios: 'Relatórios',
}
export const ROTAS: Record<ItemMenu, string> = {
  pendencias: '/', viagens: '/viagens', aprovacoes: '/aprovacoes', reservas: '/reservas',
  despesas: '/despesas', conferencia: '/conferencia', admin: '/admin', relatorios: '/relatorios',
}

/** Rotas liberadas por perfil: os itens do menu, mais as telas de quem também viaja. */
export function podeAcessar(p: Perfil, rota: string): boolean {
  if (rota === '/' || rota === '/perfil') return true
  if (rota === '/lacunas') return p === 'ADM' // pontos em aberto com o cliente: só o administrador
  if (rota === '/viagens/nova') return p === 'VIA' || p === 'GES' || p === 'DFI'
  if (rota === '/despesas' && (p === 'VIA' || p === 'GES' || p === 'DFI')) return true
  if (rota.startsWith('/viagens')) return true
  return MENU[p].some((m) => ROTAS[m.item] === rota)
}

export const podeSolicitar = (p: Perfil) => p === 'VIA' || p === 'GES' || p === 'DFI' // CONFIRMAR NA MATRIZ: quem solicita (DFI: ver Lacunas)
export const podeCancelarViagem = (p: Perfil) => p === 'VIA' || p === 'GES' || p === 'ADM' // CONFIRMAR NA MATRIZ: quem cancela e quando
export const podeVerPainel = (p: Perfil) => p === 'DFI' || p === 'GES' || p === 'FIN'

/** T02–T04: nomes deduzidos, centralizados para renomear depois. */
export const NOMES_TELAS = {
  T02: 'Usuários e perfis',
  T03: 'Setores e projetos',
  T04: 'Categorias de despesa e políticas',
}

/**
 * Quem vê (e portanto pode agir sobre) a viagem: o viajante, só as dele; o gestor, as próprias e as da
 * equipe (viajantes com ele como gestor direto). Viajante sem gestor direto fica visível a todos os gestores,
 * para a aprovação não travar. Os demais perfis veem todas.
 */
export function veViagem(u: { id: string; perfil: Perfil }, v: { viajanteId: string }, usuarios: { id: string; gestorId?: string }[]): boolean {
  if (v.viajanteId === u.id) return true
  if (u.perfil === 'VIA') return false
  if (u.perfil !== 'GES') return true
  const gestor = usuarios.find((x) => x.id === v.viajanteId)?.gestorId
  return !gestor || gestor === u.id
}
