/**
 * Fluxo da viagem: cada operação recebe a viagem atual e o contexto (quem age, data, política)
 * e devolve a viagem nova + avisos. Funções puras, usadas pelo servidor (checagem de perfil
 * e de regras no back-end) e pelos testes. Toda operação grava um evento no histórico.
 */
import { dataBR } from './formato'
import { podeCancelarViagem, podeSolicitar } from './permissoes'
import type { Politica } from './politica'
import {
  aplicarGlosasAutomaticas, excessoReserva, bloqueadoPorPrestacao, dataIda, dataVolta, erroDataDespesa, erroDatas, calcularEstimativa, calcularSaldo, decidirDespesa, exigeComprovante,
  exigeJustificativaUrgencia, limiteAdiantamento, podeDevolverParaAjuste, podeEnviarPrestacao, proximoStatusAposGestor,
  statusInicial, totalAceito, type AcaoConferencia,
} from './regras'
import { podeCancelar, podeTransitar, resultadoConferencia, STATUS_INFO } from './status'
import { PERFIS, type CategoriaCfg, type Despesa, type Perfil, type Reserva, type Status, type Trecho, type Viagem } from './tipos'

export interface Ator { id: string; nome: string; perfil: Perfil }
export interface Ctx { ator: Ator; hoje: string; agora: string; politica: Politica; categorias: CategoriaCfg[]; novoId: (prefixo: string) => string }
export interface Aviso { para: string; texto: string; rota: string }
export interface Resultado { viagem: Viagem; avisos: Aviso[]; auditar: boolean; acao: string }
export interface NovaViagem {
  projetoId: string; motivo: string; internacional: boolean; trechos: Trecho[]; noites: number
  comAlimentacao: boolean; comTransporteLocal: boolean; adiantamento: number; justificativaUrgencia?: string
}
export type NovaDespesa = Omit<Despesa, 'id' | 'situacao' | 'aceito' | 'glosa'>

/** Erro de regra ou permissão; `http` é o código que a API devolve. */
export class ErroRegra extends Error {
  constructor(msg: string, public http: 403 | 409 | 422 = 422) { super(msg) }
}
const negar = (msg: string) => { throw new ErroRegra(msg, 403) }
const exigir = (ok: boolean, msg: string, http: 403 | 409 | 422 = 422) => { if (!ok) throw new ErroRegra(msg, http) }
const perfil = (c: Ctx, ...ps: Perfil[]) => { if (!ps.includes(c.ator.perfil)) negar(`Ação não permitida para o perfil ${PERFIS[c.ator.perfil]}.`) }
const dono = (v: Viagem, c: Ctx) => { if (v.viajanteId !== c.ator.id) negar('Somente o próprio viajante pode fazer isso.') }
const emStatus = (v: Viagem, ...ss: Status[]) =>
  exigir(ss.includes(v.status), `Ação indisponível com a viagem em "${STATUS_INFO[v.status].rotulo}".`, 409)

/** Aplica a mudança, valida a transição de status e grava o evento no histórico. */
function mudar(v: Viagem, c: Ctx, patch: Partial<Viagem>, acao: string, comentario?: string, avisos: Aviso[] = [], auditar = true): Resultado {
  if (patch.status && patch.status !== v.status) exigir(podeTransitar(v.status, patch.status), `Transição inválida: ${v.status} → ${patch.status}.`, 409)
  const viagem: Viagem = {
    ...v, ...patch,
    historico: [...v.historico, { quando: c.agora, quem: c.ator.nome, perfil: PERFIS[c.ator.perfil], decisao: acao, comentario }],
  }
  return { viagem, avisos, auditar, acao }
}
const comLimites = (ds: Despesa[], c: Ctx) => aplicarGlosasAutomaticas(ds, c.categorias)

function validarSolicitacao(n: NovaViagem, c: Ctx) {
  exigir(!!n.projetoId, 'Selecione o projeto.')
  exigir(n.motivo.trim().length >= 5, 'Descreva o motivo (mín. 5 caracteres).')
  exigir(n.trechos.length > 0 && n.trechos.every((t) => t.origem && t.destino && t.data), 'Preencha origem, destino e data de todos os trechos.')
  const datas = erroDatas(n.trechos, c.hoje)
  exigir(!datas, datas ?? '')
  exigir(!exigeJustificativaUrgencia(n.trechos, c.hoje, c.politica) || (n.justificativaUrgencia ?? '').trim().length >= 5,
    `RN01: aéreo com menos de ${c.politica.antecedenciaAereo} dias de antecedência exige justificativa de urgência.`)
}

export function criar(n: NovaViagem, c: Ctx, o: { viagens: Viagem[]; id: string; numero: string }): Resultado {
  if (!podeSolicitar(c.ator.perfil)) negar('Seu perfil não solicita viagens.')
  const d = statusInicial(c.ator.perfil)
  if ('bloqueado' in d) negar(d.bloqueado)
  const atrasadas = bloqueadoPorPrestacao(o.viagens, c.ator.id, c.hoje, c.politica)
  exigir(atrasadas.length === 0, `RN05: prestação de contas vencida em ${atrasadas.map((v) => v.numero).join(', ')}.`, 409)
  validarSolicitacao(n, c)
  const status = (d as { status: Status }).status
  const estimativa = calcularEstimativa(n, c.politica)
  const viagem: Viagem = {
    id: o.id, numero: o.numero, viajanteId: c.ator.id, projetoId: n.projetoId, motivo: n.motivo, internacional: n.internacional,
    trechos: n.trechos, noites: n.noites, comAlimentacao: n.comAlimentacao, comTransporteLocal: n.comTransporteLocal, estimativa,
    adiantamentoSolicitado: Math.min(Math.max(0, n.adiantamento), limiteAdiantamento(estimativa, c.politica)), adiantamentoLiberado: 0,
    justificativaUrgencia: n.justificativaUrgencia, status, reservas: [], despesas: [], criadaEm: c.agora,
    historico: [{ quando: c.agora, quem: c.ator.nome, perfil: PERFIS[c.ator.perfil], decisao: 'Solicitação enviada', comentario: n.justificativaUrgencia ? `Urgência: ${n.justificativaUrgencia}` : undefined }],
  }
  const aprovador = status === 'aguardando_diretoria' ? 'DFI' : 'GES'
  return { viagem, acao: 'Solicitação enviada', auditar: true, avisos: [{ para: aprovador, texto: 'aguarda sua aprovação', rota: `/aprovacoes?v=${o.id}` }] }
}

/** Alçada atual: gestor decide o que aguarda gestor; diretor financeiro, o que aguarda diretoria (RN02/RN03). */
function checarAlcada(v: Viagem, c: Ctx) {
  if (v.viajanteId === c.ator.id) negar('RN03: o viajante não aprova a própria viagem.')
  emStatus(v, 'aguardando_gestor', 'aguardando_diretoria')
  perfil(c, v.status === 'aguardando_gestor' ? 'GES' : 'DFI')
}

export function decidir(v: Viagem, c: Ctx, aprovar: boolean, comentario?: string): Resultado {
  checarAlcada(v, c)
  if (!aprovar) {
    exigir((comentario ?? '').trim().length >= 5, 'A justificativa é obrigatória para reprovar.')
    return mudar(v, c, { status: 'cancelada' }, 'Reprovada', comentario, [{ para: v.viajanteId, texto: `foi reprovada (${comentario})`, rota: `/viagens/${v.id}` }])
  }
  const prox: Status = v.status === 'aguardando_gestor' ? proximoStatusAposGestor(v.estimativa.total, v.internacional, c.politica) : 'aprovada'
  const avisos = prox === 'aguardando_diretoria'
    ? [{ para: 'DFI', texto: 'aguarda aprovação da diretoria', rota: `/aprovacoes?v=${v.id}` }]
    : [{ para: 'AGV', texto: 'aprovada: registrar reservas', rota: `/reservas?v=${v.id}` }, { para: v.viajanteId, texto: 'foi aprovada', rota: `/viagens/${v.id}` }]
  const reservas: Reserva[] = prox === 'aprovada'
    ? [
        ...v.trechos.filter((t) => t.transporte !== 'carro').map((t) => ({
          id: c.novoId('r'), tipo: 'Passagem' as const, descricao: `${t.origem} → ${t.destino}`, fornecedor: '', localizador: '', valor: 0,
          estimado: v.internacional && t.transporte === 'aereo' ? c.politica.passagemIntl : c.politica.passagem[t.transporte], emitida: false,
        })),
        ...(v.noites > 0 ? [{ id: c.novoId('r'), tipo: 'Hospedagem' as const, descricao: `${v.noites} noites`, fornecedor: '', localizador: '', valor: 0, estimado: v.estimativa.hospedagem, emitida: false }] : []),
      ]
    : v.reservas
  return mudar(v, c, { status: prox, reservas }, v.status === 'aguardando_gestor' ? 'Aprovada pelo gestor' : 'Aprovada pela diretoria', comentario, avisos)
}

export function devolverParaAjuste(v: Viagem, c: Ctx, comentario: string): Resultado {
  if (!podeDevolverParaAjuste(v, c.ator)) { checarAlcada(v, c); negar('Somente o aprovador da alçada atual devolve para ajuste.') }
  exigir(comentario.trim().length >= 5, 'Explique o que deve ser ajustado.')
  return mudar(v, c, { status: 'devolvida_ajuste' }, 'Devolvida para ajuste', comentario,
    [{ para: v.viajanteId, texto: `devolvida para ajuste: ${comentario}`, rota: `/viagens/nova?editar=${v.id}` }])
}

export function reenviar(v: Viagem, c: Ctx, n: NovaViagem): Resultado {
  dono(v, c)
  emStatus(v, 'devolvida_ajuste')
  const d = statusInicial(c.ator.perfil)
  if ('bloqueado' in d) negar(d.bloqueado)
  validarSolicitacao(n, c)
  const status = (d as { status: Status }).status
  const estimativa = calcularEstimativa(n, c.politica)
  return mudar(v, c, {
    projetoId: n.projetoId, motivo: n.motivo, internacional: n.internacional, trechos: n.trechos, noites: n.noites,
    comAlimentacao: n.comAlimentacao, comTransporteLocal: n.comTransporteLocal, estimativa, justificativaUrgencia: n.justificativaUrgencia,
    adiantamentoSolicitado: Math.min(Math.max(0, n.adiantamento), limiteAdiantamento(estimativa, c.politica)), status,
  }, 'Solicitação corrigida e reenviada', n.justificativaUrgencia ? `Urgência: ${n.justificativaUrgencia}` : undefined,
  [{ para: status === 'aguardando_diretoria' ? 'DFI' : 'GES', texto: 'corrigida: aguarda sua aprovação', rota: `/aprovacoes?v=${v.id}` }])
}

export function cancelar(v: Viagem, c: Ctx, motivo: string): Resultado {
  if (!podeCancelarViagem(c.ator.perfil)) negar('Seu perfil não cancela viagens.')
  if (c.ator.perfil === 'VIA') dono(v, c)
  exigir(podeCancelar(v.status), 'Regra em aberto: cancelamento após a emissão das reservas.', 409)
  exigir(motivo.trim().length >= 5, 'Informe o motivo do cancelamento.')
  return mudar(v, c, { status: 'cancelada' }, 'Cancelada', motivo)
}

export function salvarReserva(v: Viagem, c: Ctx, r: Reserva): Resultado {
  perfil(c, 'AGV')
  emStatus(v, 'aprovada')
  exigir(v.reservas.some((x) => x.id === r.id), 'Reserva não encontrada.')
  exigir(!r.emitida || (!!r.fornecedor && !!r.localizador && r.valor > 0), 'Informe fornecedor, localizador e valor para emitir.')
  const orig = v.reservas.find((x) => x.id === r.id)!
  const reserva: Reserva = { ...r, estimado: orig.estimado, descricao: orig.descricao, tipo: orig.tipo } // estimativa não muda pela tela
  const excesso = excessoReserva(reserva, c.politica)
  if (excesso > 0) {
    exigir((reserva.justificativa ?? '').trim().length >= 5,
      `Reserva ${(excesso).toFixed(2)} acima da estimativa (tolerância ${Math.round(c.politica.toleranciaReserva * 100)}%): informe a justificativa.`)
    return mudar(v, c, { reservas: v.reservas.map((x) => (x.id === r.id ? reserva : x)) }, `Reserva acima da estimativa (${r.descricao}): +R$ ${excesso.toFixed(2)}`, reserva.justificativa,
      [{ para: 'GES', texto: `reserva R$ ${excesso.toFixed(2)} acima da estimativa: ${reserva.justificativa}`, rota: `/viagens/${v.id}` }])
  }
  return mudar(v, c, { reservas: v.reservas.map((x) => (x.id === r.id ? { ...reserva, justificativa: undefined } : x)) }, `Reserva atualizada (${r.descricao})`, undefined, [], false)
}

export function emitirReservas(v: Viagem, c: Ctx): Resultado {
  perfil(c, 'AGV')
  exigir(v.reservas.every((r) => r.emitida), 'Ainda há reservas não emitidas.')
  return mudar(v, c, { status: 'reservas_emitidas' }, 'Reservas emitidas', undefined, [
    { para: v.viajanteId, texto: 'reservas emitidas', rota: `/viagens/${v.id}` },
    ...(v.adiantamentoSolicitado > 0 && v.adiantamentoLiberado === 0 ? [{ para: 'FIN', texto: 'liberar adiantamento', rota: `/reservas?v=${v.id}` }] : []),
  ])
}

/** RN04 – libera o adiantamento solicitado (já limitado a 80% de alimentação + transporte local). */
export function liberarAdiantamento(v: Viagem, c: Ctx): Resultado {
  perfil(c, 'FIN')
  emStatus(v, 'reservas_emitidas')
  exigir(v.adiantamentoLiberado === 0 && v.adiantamentoSolicitado > 0, 'Não há adiantamento a liberar.', 409)
  return mudar(v, c, { adiantamentoLiberado: Math.min(v.adiantamentoSolicitado, limiteAdiantamento(v.estimativa, c.politica)) }, 'Adiantamento liberado', undefined,
    [{ para: v.viajanteId, texto: 'adiantamento liberado', rota: `/viagens/${v.id}` }])
}

export function iniciarViagem(v: Viagem, c: Ctx): Resultado {
  dono(v, c)
  emStatus(v, 'reservas_emitidas')
  exigir(c.hoje >= dataIda(v), `A viagem só pode ser iniciada a partir da data de ida (${dataBR(dataIda(v))}).`, 409)
  return mudar(v, c, { status: 'em_viagem' }, 'Viagem iniciada', undefined, [], false)
}

export function registrarRetorno(v: Viagem, c: Ctx): Resultado {
  dono(v, c)
  emStatus(v, 'em_viagem')
  exigir(c.hoje >= dataVolta(v), `O retorno só pode ser registrado a partir da data de volta (${dataBR(dataVolta(v))}).`, 409)
  return mudar(v, c, { status: 'aguardando_prestacao', dataRetorno: c.hoje }, 'Retorno registrado', undefined,
    [{ para: v.viajanteId, texto: `prestação de contas em até ${c.politica.prazoPrestacaoDiasUteis} dias úteis`, rota: `/despesas?v=${v.id}` }], false)
}

const prestacaoAberta = (v: Viagem, c: Ctx) => { dono(v, c); emStatus(v, 'aguardando_prestacao', 'devolvida') }

export function lancarDespesa(v: Viagem, c: Ctx, d: NovaDespesa): Resultado {
  prestacaoAberta(v, c)
  exigir(d.valor > 0, 'Informe um valor maior que zero.')
  const erroData = erroDataDespesa(d.data, v, c.hoje, c.politica)
  exigir(!erroData, erroData ?? '')
  exigir(!exigeComprovante(d.categoria, c.categorias) || !!d.comprovante, `Critério 6: ${d.categoria} exige comprovante.`)
  const despesa: Despesa = { ...d, id: c.novoId('d'), situacao: 'lancada', aceito: 0, glosa: 0 }
  return mudar(v, c, { despesas: comLimites([...v.despesas, despesa], c) }, `Despesa lançada: ${d.categoria}`, undefined, [], false)
}

export function anexarComprovante(v: Viagem, c: Ctx, despesaId: string, arquivo: string): Resultado {
  prestacaoAberta(v, c)
  return mudar(v, c, { despesas: v.despesas.map((x) => (x.id === despesaId ? { ...x, comprovante: arquivo } : x)) }, 'Comprovante anexado', undefined, [], false)
}

export function removerDespesa(v: Viagem, c: Ctx, despesaId: string): Resultado {
  prestacaoAberta(v, c)
  exigir(v.despesas.find((x) => x.id === despesaId)?.situacao !== 'aceita', 'Despesa já aceita não pode ser removida.', 409)
  return mudar(v, c, { despesas: comLimites(v.despesas.filter((x) => x.id !== despesaId), c) }, 'Despesa removida', undefined, [], false)
}

export function enviarPrestacao(v: Viagem, c: Ctx, nomeViajante: string): Resultado {
  prestacaoAberta(v, c)
  exigir(podeEnviarPrestacao(v, c.categorias), 'Há lançamentos sem comprovante (ou nenhum lançamento).')
  const despesas = comLimites(v.despesas.map((d) => (d.situacao === 'devolvida' ? { ...d, situacao: 'lancada' as const, justificativa: undefined } : d)), c)
  return mudar(v, c, { status: 'prestacao_enviada', despesas }, 'Prestação de contas enviada', undefined,
    [{ para: 'FIN', texto: `prestação de ${nomeViajante} para conferir`, rota: `/conferencia?v=${v.id}` }])
}

export function iniciarConferencia(v: Viagem, c: Ctx): Resultado {
  perfil(c, 'FIN')
  return mudar(v, c, { status: 'em_conferencia', despesas: comLimites(v.despesas, c) }, 'Conferência iniciada', undefined, [], false)
}

export function conferir(v: Viagem, c: Ctx, despesaId: string, acao: AcaoConferencia, glosa: number, justificativa: string): Resultado {
  perfil(c, 'FIN')
  emStatus(v, 'em_conferencia')
  const d = comLimites(v.despesas, c).find((x) => x.id === despesaId)
  exigir(!!d, 'Despesa não encontrada.')
  if (acao === 'glosar') exigir(glosa > 0 && glosa <= d!.valor - (d!.glosaAutomatica ?? 0), 'Glosa deve ficar entre R$ 0,01 e o valor ainda não glosado.')
  if (acao !== 'aceitar') exigir(justificativa.trim().length >= 5, 'A justificativa é obrigatória.')
  return mudar(v, c, { despesas: comLimites(v.despesas, c).map((x) => (x.id === despesaId ? decidirDespesa(x, acao, glosa, justificativa) : x)) },
    acao === 'aceitar' ? 'Despesa aceita' : acao === 'glosar' ? `Despesa glosada (R$ ${glosa.toFixed(2)})` : 'Despesa devolvida ao viajante', justificativa || undefined)
}

/** RN10 – fecha a conferência: devolvida (pendência), aguardando acerto (saldo > 0) ou encerrada. */
export function concluirConferencia(v: Viagem, c: Ctx): Resultado {
  perfil(c, 'FIN')
  emStatus(v, 'em_conferencia')
  exigir(v.despesas.every((d) => d.situacao !== 'lancada'), 'Ainda há despesas sem decisão.')
  const pend = v.despesas.some((d) => d.situacao === 'devolvida')
  const saldo = calcularSaldo(v.adiantamentoLiberado, totalAceito(v))
  const prox = resultadoConferencia(saldo, pend)
  const texto = prox === 'devolvida' ? 'prestação devolvida: corrija os comprovantes' : prox === 'aguardando_acerto' ? `devolva ${saldo.toFixed(2)} ao financeiro` : saldo < 0 ? `reembolso de ${(-saldo).toFixed(2)} a receber` : 'viagem encerrada'
  return mudar(v, c, { status: prox }, 'Conferência concluída', `Saldo ${saldo.toFixed(2)}`,
    [{ para: v.viajanteId, texto, rota: prox === 'devolvida' ? `/despesas?v=${v.id}` : `/viagens/${v.id}` }])
}

export function confirmarDevolucao(v: Viagem, c: Ctx): Resultado {
  perfil(c, 'FIN')
  emStatus(v, 'aguardando_acerto')
  return mudar(v, c, { status: 'encerrada' }, 'Devolução confirmada: viagem encerrada')
}
