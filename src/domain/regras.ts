import { dataBR, diffDias, somaDias, somaDiasUteis } from './formato'
import { POLITICA, type Politica } from './politica'
import type { Categoria, CategoriaCfg, Despesa, Reserva, Estimativa, Evento, Perfil, Projeto, Status, Trecho, Viagem } from './tipos'

/** RN01 – dias de antecedência da primeira viagem aérea (null se não há trecho aéreo). */
export function antecedenciaAerea(trechos: Trecho[], hoje: string): number | null {
  const aereos = trechos.filter((t) => t.transporte === 'aereo' && t.data).map((t) => t.data).sort()
  return aereos.length ? diffDias(hoje, aereos[0]) : null
}
export function exigeJustificativaUrgencia(trechos: Trecho[], hoje: string, pol: Politica = POLITICA): boolean {
  const a = antecedenciaAerea(trechos, hoje)
  return a !== null && a < pol.antecedenciaAereo
}

/** Datas dos trechos: nada no passado e cada trecho não pode ser anterior ao anterior. */
export function erroDatas(trechos: Trecho[], hoje: string): string | null {
  const datas = trechos.map((t) => t.data).filter(Boolean)
  if (datas.some((d) => d < hoje)) return 'Há trecho com data no passado.'
  if (datas.some((d, i) => i > 0 && d < datas[i - 1])) return 'As datas dos trechos precisam estar em ordem.'
  return null
}

/** Ida e volta da viagem: data do primeiro e do último trecho. */
export const dataIda = (v: Pick<Viagem, 'trechos'>) => v.trechos[0]?.data ?? ''
export const dataVolta = (v: Pick<Viagem, 'trechos'>) => v.trechos[v.trechos.length - 1]?.data ?? ''

/** Noites de hospedagem pelas datas (ida até volta). Só um trecho: não há como saber (null). */
export function noitesDaViagem(trechos: Trecho[]): number | null {
  const datas = trechos.map((t) => t.data).filter(Boolean)
  if (trechos.length < 2 || datas.length < trechos.length) return null
  return Math.max(0, diffDias(datas[0], datas[datas.length - 1]))
}

/** Data de despesa: não pode ser futura nem sair do período da viagem (com a folga da política). */
export function erroDataDespesa(data: string, v: Pick<Viagem, 'trechos'>, hoje: string, pol: Politica = POLITICA): string | null {
  if (!data) return 'Informe a data da despesa.'
  if (data > hoje) return 'A data da despesa não pode ser futura.'
  const de = somaDias(dataIda(v), -pol.folgaDespesaDias)
  const ate = somaDias(dataVolta(v), pol.folgaDespesaDias)
  if (data < de || data > ate) return `Data fora do período da viagem (aceitas de ${dataBR(de)} a ${dataBR(ate)}).`
  return null
}
/** Despesa na folga (antes da ida ou depois da volta): aceita, mas sinalizada ao financeiro. */
export const foraDoPeriodo = (data: string, v: Pick<Viagem, 'trechos'>) => data < dataIda(v) || data > dataVolta(v)

/** Prazo do aprovador: conta da entrada na alçada atual (último evento do histórico), em dias úteis. */
export function prazoAprovacao(v: Pick<Viagem, 'historico'>, hoje: string, pol: Politica = POLITICA) {
  const entrada = (v.historico[v.historico.length - 1]?.quando ?? hoje).slice(0, 10)
  const limite = somaDiasUteis(entrada, pol.prazoAprovacaoDiasUteis)
  return { entrada, limite, aguardando: Math.max(0, diffDias(entrada, hoje)), atrasada: hoje > limite, venceHoje: hoje === limite }
}

/** RN02 – acima do limite ou internacional: gestor e depois diretor financeiro. */
export function exigeDiretoria(total: number, internacional: boolean, pol: Politica = POLITICA): boolean {
  return total > pol.limiteGestor || internacional
}

/** RN03 – viajante não aprova a própria viagem; viajante gestor vai direto à diretoria. */
export type Destino = { status: 'aguardando_gestor' | 'aguardando_diretoria' } | { bloqueado: string }
export function statusInicial(perfilViajante: Perfil): Destino {
  if (perfilViajante === 'DFI')
    return { bloqueado: 'Regra em aberto: a RN03 não cobre o diretor financeiro como viajante.' } // ver Lacunas: diretor financeiro como viajante
  if (perfilViajante === 'GES') return { status: 'aguardando_diretoria' }
  return { status: 'aguardando_gestor' }
}
export function quemAprova(perfilViajante: Perfil, total: number, internacional: boolean, pol: Politica = POLITICA): string[] {
  const d = statusInicial(perfilViajante)
  if ('bloqueado' in d) return []
  if (d.status === 'aguardando_diretoria') return ['Diretor financeiro']
  return exigeDiretoria(total, internacional, pol) ? ['Gestor', 'Diretor financeiro'] : ['Gestor']
}
export function proximoStatusAposGestor(total: number, internacional: boolean, pol: Politica = POLITICA): Status {
  return exigeDiretoria(total, internacional, pol) ? 'aguardando_diretoria' : 'aprovada'
}

/** RN04 – adiantamento máximo = 80% de (alimentação + transporte local). */
export const limiteAdiantamento = (e: Pick<Estimativa, 'alimentacao' | 'transporteLocal'>, pol: Politica = POLITICA) =>
  Math.round((e.alimentacao + e.transporteLocal) * pol.percAdiantamento * 100) / 100

/** RN09 – quilometragem. */
export const calcularKm = (km: number, pol: Politica = POLITICA) => Math.round(km * pol.valorKm * 100) / 100

/** RN10 – saldo > 0: viajante devolve; < 0: empresa reembolsa. */
export const calcularSaldo = (adiantamento: number, aprovado: number) => Math.round((adiantamento - aprovado) * 100) / 100

/** RN05 – dias úteis (seg-sex) após a data de retorno, até hoje. */
export function diasUteisApos(retorno: string, hoje: string): number {
  let n = 0
  for (let d = 1; d <= diffDias(retorno, hoje); d++) {
    const dow = new Date(somaDias(retorno, d) + 'T12:00:00Z').getUTCDay()
    if (dow !== 0 && dow !== 6) n++
  }
  return n
}
export const prestacaoVencida = (v: Pick<Viagem, 'status' | 'dataRetorno'>, hoje: string, pol: Politica = POLITICA) =>
  (v.status === 'aguardando_prestacao' || v.status === 'devolvida') && !!v.dataRetorno &&
  diasUteisApos(v.dataRetorno, hoje) > pol.prazoPrestacaoDiasUteis
export const bloqueadoPorPrestacao = (viagens: Viagem[], viajanteId: string, hoje: string, pol: Politica = POLITICA) =>
  viagens.filter((v) => v.viajanteId === viajanteId && prestacaoVencida(v, hoje, pol))

/** Despesa sem comprovante não pode ser enviada (exceto quilometragem, que é calculada). */
/** Critério 6 – a exigência de comprovante vem da configuração da categoria (T04). Sem configuração: exige. */
export const exigeComprovante = (categoria: Categoria, categorias: CategoriaCfg[]) =>
  categorias.find((c) => c.nome === categoria)?.exigeComprovante ?? true
export const despesasSemComprovante = (v: Pick<Viagem, 'despesas'>, categorias: CategoriaCfg[]) =>
  v.despesas.filter((d) => exigeComprovante(d.categoria, categorias) && !d.comprovante)
export const podeEnviarPrestacao = (v: Pick<Viagem, 'despesas'>, categorias: CategoriaCfg[]) =>
  v.despesas.length > 0 && despesasSemComprovante(v, categorias).length === 0

/** Estimativa automática (valores de referência da política mockada). */
export function calcularEstimativa(
  i: { trechos: Trecho[]; noites: number; internacional: boolean; comAlimentacao: boolean; comTransporteLocal: boolean },
  pol: Politica = POLITICA,
): Estimativa {
  const passagem = i.trechos.reduce((s, t) => s + (i.internacional && t.transporte === 'aereo' ? pol.passagemIntl : pol.passagem[t.transporte]), 0)
  const dias = i.noites + 1
  const hospedagem = i.noites * (i.internacional ? pol.diariaIntl : pol.diaria)
  const alimentacao = i.comAlimentacao ? dias * (i.internacional ? pol.alimentacaoDiaIntl : pol.alimentacaoDia) : 0
  const transporteLocal = i.comTransporteLocal ? dias * pol.transporteLocalDia : 0
  return { passagem, hospedagem, alimentacao, transporteLocal, total: passagem + hospedagem + alimentacao + transporteLocal }
}

export const totalAceito = (v: Pick<Viagem, 'despesas'>) => v.despesas.reduce((s, d) => s + d.aceito, 0)
export const totalLancado = (v: Pick<Viagem, 'despesas'>) => v.despesas.reduce((s, d) => s + d.valor, 0)
export const totalGlosado = (v: Pick<Viagem, 'despesas'>) => v.despesas.reduce((s, d) => s + d.glosa, 0)

// TODO RN06: texto original indisponível – não implementado.
// TODO RN07: texto original indisponível – não implementado.
// TODO RN08: texto original indisponível – não implementado.
// TODO RN11: texto original indisponível – não implementado.

export const JUSTIFICATIVA_LIMITE = 'Excedente ao limite diário'
/**
 * Critério 4 – glosa automática: soma os lançamentos do mesmo dia e categoria (na ordem de lançamento)
 * e marca em `glosaAutomatica` o que passar do `limiteDiario` da categoria.
 */
export function aplicarLimiteDiario(despesas: Despesa[], categorias: CategoriaCfg[]): Despesa[] {
  const acumulado: Record<string, number> = {}
  return despesas.map((d) => {
    const limite = categorias.find((c) => c.nome === d.categoria)?.limiteDiario
    let excedente = 0
    if (limite !== undefined) {
      const chave = `${d.categoria}|${d.data}`
      const antes = acumulado[chave] ?? 0
      acumulado[chave] = antes + d.valor
      excedente = Math.round((Math.max(0, acumulado[chave] - limite) - Math.max(0, antes - limite)) * 100) / 100
    }
    const justificativa = excedente > 0 ? (d.justificativa ?? JUSTIFICATIVA_LIMITE) : d.justificativa === JUSTIFICATIVA_LIMITE ? undefined : d.justificativa
    return { ...d, glosaAutomatica: excedente, justificativa }
  })
}

export type AcaoConferencia = 'aceitar' | 'glosar' | 'devolver'
/** T09 – decisão do financeiro sobre uma despesa. A glosa automática (limite diário) sempre permanece. */
export function decidirDespesa(d: Despesa, acao: AcaoConferencia, glosaManual: number, justificativa: string): Despesa {
  const auto = d.glosaAutomatica ?? 0
  if (acao === 'devolver') return { ...d, situacao: 'devolvida', aceito: 0, glosa: 0, comprovante: undefined, justificativa }
  const glosa = Math.min(d.valor, Math.round((auto + (acao === 'glosar' ? glosaManual : 0)) * 100) / 100)
  return {
    ...d, situacao: glosa > 0 ? 'glosada' : 'aceita', glosa, aceito: Math.round((d.valor - glosa) * 100) / 100,
    justificativa: acao === 'glosar' ? justificativa : auto > 0 ? d.justificativa : undefined,
  }
}

/** RN – despesa pessoal: registrada para transparência, nunca reembolsada. */
export const CATEGORIA_PESSOAL: Categoria = 'Despesa pessoal'
export const JUSTIFICATIVA_PESSOAL = 'Despesa pessoal não reembolsável'
const ehPessoal = (d: Pick<Despesa, 'categoria'>) => d.categoria === CATEGORIA_PESSOAL

/** Todas as glosas automáticas: despesa pessoal (100%) e excedente ao limite diário (critério 4). */
export function aplicarGlosasAutomaticas(despesas: Despesa[], categorias: CategoriaCfg[]): Despesa[] {
  return aplicarLimiteDiario(despesas, categorias).map((d) =>
    ehPessoal(d) ? { ...d, glosaAutomatica: d.valor, justificativa: d.justificativa ?? JUSTIFICATIVA_PESSOAL } : d)
}

/**
 * RN10 + despesas pessoais: totais do acerto, com as pessoais separadas. Despesa ainda não conferida entra
 * pela mesma conta da conferência (aceita com a glosa automática), e o resumo fica marcado como provisório.
 */
export function resumoAcerto(v: Pick<Viagem, 'adiantamentoLiberado' | 'despesas'>) {
  const projetar = (d: Despesa) => (d.situacao === 'lancada' ? decidirDespesa(d, 'aceitar', 0, '') : d)
  const reemb = v.despesas.filter((d) => !ehPessoal(d)).map(projetar)
  const soma = (ds: Despesa[], f: (d: Despesa) => number) => Math.round(ds.reduce((s, d) => s + f(d), 0) * 100) / 100
  const aprovado = soma(reemb, (d) => d.aceito)
  return {
    adiantamento: v.adiantamentoLiberado, lancadoReembolsavel: soma(reemb, (d) => d.valor), aprovado,
    glosado: soma(reemb, (d) => d.glosa), pessoal: soma(v.despesas.filter(ehPessoal), (d) => d.valor),
    saldo: calcularSaldo(v.adiantamentoLiberado, aprovado), provisorio: v.despesas.some((d) => d.situacao === 'lancada'),
  }
}

const r2 = (n: number) => Math.round(n * 100) / 100
/** Critério 8 – custo real de uma viagem: reservas emitidas + despesas (aceito se conferida, valor se ainda não). Pessoais não entram. */
export function custoViagem(v: Pick<Viagem, 'reservas' | 'despesas'>): number {
  const reservas = v.reservas.filter((r) => r.emitida).reduce((s, r) => s + r.valor, 0)
  const despesas = v.despesas.filter((d) => !ehPessoal(d))
    .reduce((s, d) => s + (d.situacao === 'aceita' || d.situacao === 'glosada' ? d.aceito : d.valor), 0)
  return r2(reservas + despesas)
}

export interface CustoProjeto { id: string; codigo: string; nome: string; cliente: string; viagens: number; estimado: number; realizado: number }
/** Critério 8 – custo total por projeto, ignorando viagens canceladas. */
export function custoPorProjeto(viagens: Viagem[], projetos: Projeto[]): CustoProjeto[] {
  return projetos.map((p) => {
    const vs = viagens.filter((v) => v.projetoId === p.id && v.status !== 'cancelada')
    return {
      id: p.id, codigo: p.codigo, nome: p.nome, cliente: p.cliente, viagens: vs.length,
      estimado: r2(vs.reduce((s, v) => s + v.estimativa.total, 0)), realizado: r2(vs.reduce((s, v) => s + custoViagem(v), 0)),
    }
  })
}

export interface CustoCliente { cliente: string; projetos: number; viagens: number; estimado: number; realizado: number }
/** Desafio opcional – custos reembolsáveis agrupados por cliente. */
export function custoPorCliente(viagens: Viagem[], projetos: Projeto[]): CustoCliente[] {
  const m = new Map<string, CustoCliente>()
  for (const p of custoPorProjeto(viagens, projetos)) {
    const c = m.get(p.cliente) ?? { cliente: p.cliente, projetos: 0, viagens: 0, estimado: 0, realizado: 0 }
    m.set(p.cliente, { ...c, projetos: c.projetos + 1, viagens: c.viagens + p.viagens, estimado: r2(c.estimado + p.estimado), realizado: r2(c.realizado + p.realizado) })
  }
  return [...m.values()].sort((a, b) => b.realizado - a.realizado)
}
const dec = (n: number) => n.toFixed(2).replace('.', ',')
const celula = (s: string) => (/[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)
/** CSV no padrão do Excel brasileiro (separador ";" e vírgula decimal). */
export const csvCustosPorCliente = (linhas: CustoCliente[]) =>
  ['Cliente;Projetos;Viagens;Estimado;Realizado', ...linhas.map((l) => [celula(l.cliente), l.projetos, l.viagens, dec(l.estimado), dec(l.realizado)].join(';'))].join('\n')

/** T06 – quem pode devolver a solicitação para ajuste: o aprovador da alçada atual, nunca o próprio viajante (RN03). */
export function podeDevolverParaAjuste(v: Pick<Viagem, 'status' | 'viajanteId'>, u: { id: string; perfil: Perfil }): boolean {
  if (v.viajanteId === u.id) return false
  return (v.status === 'aguardando_gestor' && u.perfil === 'GES') || (v.status === 'aguardando_diretoria' && u.perfil === 'DFI')
}

const normalizar = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
/** Filtro do histórico de atividades da viagem: texto (decisão, comentário, autor) e perfil. */
export function filtrarHistorico(eventos: Evento[], filtro: { texto?: string; perfil?: string }): Evento[] {
  const t = normalizar(filtro.texto?.trim() ?? '')
  return eventos.filter((e) =>
    (!filtro.perfil || e.perfil === filtro.perfil) && (!t || normalizar(`${e.decisao} ${e.comentario ?? ''} ${e.quem}`).includes(t)))
}

/** Situação da despesa em texto: a glosa parcial é uma aceitação com desconto, não uma recusa. */
export function rotuloSituacao(d: Pick<Despesa, 'situacao' | 'aceito'>): string {
  if (d.situacao === 'lancada') return 'a conferir'
  if (d.situacao === 'glosada') return d.aceito > 0 ? 'aceita com glosa parcial' : 'glosada (100%)'
  return d.situacao
}

/** Reserva acima da estimativa além da tolerância da política: devolve o excesso total (0 se dentro). */
export function excessoReserva(r: Pick<Reserva, 'valor' | 'estimado'>, pol: Politica = POLITICA): number {
  const teto = r.estimado * (1 + pol.toleranciaReserva)
  return r.valor - teto > 0.005 ? r2(r.valor - r.estimado) : 0
}
