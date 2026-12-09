import { dataBR } from './domain/formato'
import { POLITICA, type Politica } from './domain/politica'
import { diasUteisApos, prazoAprovacao, prestacaoVencida } from './domain/regras'
import type { Usuario, Viagem } from './domain/tipos'

export type TipoPend = 'aprovar' | 'reservar' | 'conferir' | 'corrigir' | 'prestar' | 'viajar'
export const TIPO_ROTULO: Record<TipoPend, string> = {
  aprovar: 'Aprovar', reservar: 'Reservar / adiantar', conferir: 'Conferir', corrigir: 'Corrigir', prestar: 'Prestar contas', viajar: 'Acompanhar viagem',
}
export interface Pendencia { id: string; tipo: TipoPend; viagem: Viagem; acao: string; rota: string; prazo: string; prioridade: 'alta' | 'media' | 'baixa' }

export const ROTULO_PRIORIDADE: Record<Pendencia['prioridade'], string> = { alta: 'Alta', media: 'Média', baixa: 'Baixa' }

/** Prazo do aprovador contado da entrada na alçada (política: dias úteis). */
function aprovar(v: Viagem, hoje: string, pol: Politica) {
  const p = prazoAprovacao(v, hoje, pol)
  if (p.atrasada) return { prazo: `Atrasada: aguardando há ${p.aguardando} dias (prazo era ${dataBR(p.limite)})`, prioridade: 'alta' as const }
  return { prazo: p.venceHoje ? 'Responder hoje' : `Responder até ${dataBR(p.limite)}`, prioridade: p.venceHoje ? 'alta' as const : 'media' as const }
}

export function pendenciasDe(u: Usuario, viagens: Viagem[], hoje: string, pol: Politica = POLITICA): Pendencia[] {
  const r: Pendencia[] = []
  const add = (tipo: TipoPend, viagem: Viagem, acao: string, rota: string, prazo: string, prioridade: Pendencia['prioridade']) =>
    r.push({ id: `${tipo}-${viagem.id}`, tipo, viagem, acao, rota, prazo, prioridade })
  for (const v of viagens) {
    if (v.viajanteId !== u.id && ((u.perfil === 'GES' && v.status === 'aguardando_gestor') || (u.perfil === 'DFI' && v.status === 'aguardando_diretoria'))) {
      const a = aprovar(v, hoje, pol)
      add('aprovar', v, 'Analisar', `/aprovacoes?v=${v.id}`, a.prazo, a.prioridade)
    }
    if (u.perfil === 'AGV' && v.status === 'aprovada') add('reservar', v, 'Reservar', `/reservas?v=${v.id}`, 'Antes da data de ida', 'alta')
    if (u.perfil === 'FIN' && v.status === 'reservas_emitidas' && v.adiantamentoSolicitado > 0 && v.adiantamentoLiberado === 0) add('reservar', v, 'Liberar adiantamento', `/reservas?v=${v.id}`, 'Antes da ida', 'media')
    if (u.perfil === 'FIN' && (v.status === 'prestacao_enviada' || v.status === 'em_conferencia')) add('conferir', v, 'Conferir', `/conferencia?v=${v.id}`, 'Conferir em 3 dias', 'media')
    if (u.perfil === 'FIN' && v.status === 'aguardando_acerto') add('conferir', v, 'Confirmar devolução', `/conferencia?v=${v.id}`, 'Aguardando devolução', 'baixa')
    if (v.viajanteId === u.id) {
      if (v.status === 'aguardando_prestacao') {
        const venc = prestacaoVencida(v, hoje, pol)
        add('prestar', v, 'Prestar contas', `/despesas?v=${v.id}`, v.dataRetorno ? `${diasUteisApos(v.dataRetorno, hoje)} de ${pol.prazoPrestacaoDiasUteis} dias úteis${venc ? ' (vencida)' : ''}` : `${pol.prazoPrestacaoDiasUteis} dias úteis`, venc ? 'alta' : 'media')
      }
      if (v.status === 'devolvida_ajuste') add('corrigir', v, 'Corrigir solicitação', `/viagens/nova?editar=${v.id}`, 'Corrigir e reenviar', 'alta')
      if (v.status === 'devolvida') add('corrigir', v, 'Corrigir', `/despesas?v=${v.id}`, 'Reenviar em até 5 dias úteis', 'alta')
      if (v.status === 'reservas_emitidas' || v.status === 'em_viagem') add('viajar', v, 'Abrir', `/viagens/${v.id}`, v.status === 'em_viagem' ? 'Registrar retorno ao voltar' : 'Iniciar na data de ida', 'baixa')
    }
  }
  const peso = { alta: 0, media: 1, baixa: 2 }
  return r.sort((a, b) => peso[a.prioridade] - peso[b.prioridade])
}
