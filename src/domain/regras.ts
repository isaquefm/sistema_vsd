import { diffDias, somaDias } from './formato'
import { POLITICA, type Politica } from './politica'
import type { Estimativa, Perfil, Status, Trecho, Viagem } from './tipos'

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

/** RN02 – acima do limite ou internacional: gestor e depois diretor financeiro. */
export function exigeDiretoria(total: number, internacional: boolean, pol: Politica = POLITICA): boolean {
  return total > pol.limiteGestor || internacional
}

/** RN03 – viajante não aprova a própria viagem; viajante gestor vai direto à diretoria. */
export type Destino = { status: 'aguardando_gestor' | 'aguardando_diretoria' } | { bloqueado: string }
export function statusInicial(perfilViajante: Perfil): Destino {
  if (perfilViajante === 'DFI')
    return { bloqueado: 'Regra em aberto: a RN03 não cobre o diretor financeiro como viajante.' } // lacuna 3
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
export const despesasSemComprovante = (v: Pick<Viagem, 'despesas'>) =>
  v.despesas.filter((d) => d.categoria !== 'Quilometragem' && !d.comprovante)
export const podeEnviarPrestacao = (v: Pick<Viagem, 'despesas'>) => v.despesas.length > 0 && despesasSemComprovante(v).length === 0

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
