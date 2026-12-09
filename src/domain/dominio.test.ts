import { describe, expect, it } from 'vitest'
import {
  aplicarGlosasAutomaticas, aplicarLimiteDiario, resumoAcerto, bloqueadoPorPrestacao, decidirDespesa, despesasSemComprovante, exigeComprovante, calcularEstimativa, calcularKm, calcularSaldo, diasUteisApos, exigeDiretoria,
  exigeJustificativaUrgencia, limiteAdiantamento, podeEnviarPrestacao, quemAprova, statusInicial,
} from './regras'
import { ORDEM, podeCancelar, podeTransitar, resultadoConferencia, TRANSICOES } from './status'
import { CATEGORIAS } from './seed'
import type { CategoriaCfg, Despesa, Trecho, Viagem } from './tipos'

const trecho = (data: string, transporte: Trecho['transporte'] = 'aereo'): Trecho => ({ id: 'x', origem: 'A', destino: 'B', data, transporte })
const desp = (o: Partial<Despesa>): Despesa => ({ id: 'd', categoria: 'Outros', data: '2026-12-01', valor: 10, descricao: '', situacao: 'lancada', aceito: 0, glosa: 0, ...o })

describe('Cenários de aceite', () => {
  it('1. aéreo com 6 dias de antecedência exige justificativa (RN01)', () => {
    expect(exigeJustificativaUrgencia([trecho('2026-12-16')], '2026-12-10')).toBe(true)
    expect(exigeJustificativaUrgencia([trecho('2026-12-20')], '2026-12-10')).toBe(false)
    expect(exigeJustificativaUrgencia([trecho('2026-12-12', 'rodoviario')], '2026-12-10')).toBe(false)
  })
  it('2. R$ 8.000 vai ao gestor e depois ao diretor (RN02)', () => {
    expect(exigeDiretoria(8000, false)).toBe(true)
    expect(exigeDiretoria(6000, false)).toBe(false)
    expect(exigeDiretoria(1000, true)).toBe(true)
    expect(quemAprova('VIA', 8000, false)).toEqual(['Gestor', 'Diretor financeiro'])
  })
  it('3. 120 km = R$ 132,00 (RN09)', () => expect(calcularKm(120)).toBe(132))
  it('4. adiantamento 800 e aprovado 650 => 150 a devolver (RN10)', () => expect(calcularSaldo(800, 650)).toBe(150))
  it('5. prestação vencida bloqueia nova solicitação (RN05)', () => {
    const v = { viajanteId: 'u1', status: 'aguardando_prestacao', dataRetorno: '2026-11-20' } as Viagem
    expect(bloqueadoPorPrestacao([v], 'u1', '2026-12-10')).toHaveLength(1)
    expect(bloqueadoPorPrestacao([v], 'u2', '2026-12-10')).toHaveLength(0)
    expect(diasUteisApos('2026-12-04', '2026-12-10')).toBe(4)
  })
  it('6. viajante gestor vai à diretoria (RN03)', () => {
    expect(statusInicial('GES')).toEqual({ status: 'aguardando_diretoria' })
    expect(statusInicial('VIA')).toEqual({ status: 'aguardando_gestor' })
    expect('bloqueado' in statusInicial('DFI')).toBe(true)
  })
  it('7. despesa sem comprovante impede envio; km não exige', () => {
    expect(podeEnviarPrestacao({ despesas: [desp({})] }, CATEGORIAS)).toBe(false)
    expect(podeEnviarPrestacao({ despesas: [desp({ comprovante: 'a.pdf' }), desp({ categoria: 'Quilometragem', km: 10 })] }, CATEGORIAS)).toBe(true)
  })
  it('7b. a política de comprovante vem da configuração das categorias (critério 6)', () => {
    const cfg: CategoriaCfg[] = [{ nome: 'Outros', exigeComprovante: false }, { nome: 'Quilometragem', exigeComprovante: true }]
    expect(despesasSemComprovante({ despesas: [desp({ categoria: 'Outros' })] }, cfg)).toHaveLength(0)
    expect(despesasSemComprovante({ despesas: [desp({ categoria: 'Quilometragem', km: 10 })] }, cfg)).toHaveLength(1)
    expect(exigeComprovante('Outros', cfg)).toBe(false)
    expect(exigeComprovante('Quilometragem', cfg)).toBe(true)
    expect(exigeComprovante('Hospedagem', cfg)).toBe(true) // categoria sem configuração: exige por segurança
  })
  it('8. cancelar só antes da emissão', () => {
    expect(podeCancelar('aprovada')).toBe(true)
    expect(podeCancelar('reservas_emitidas')).toBe(false)
    expect(podeTransitar('aguardando_gestor', 'cancelada')).toBe(true)
  })
})

describe('Glosa automática por limite diário (critério 4)', () => {
  const cats: CategoriaCfg[] = [{ nome: 'Alimentação', exigeComprovante: true, limiteDiario: 150 }, { nome: 'Outros', exigeComprovante: true }]
  it('soma o mesmo dia e categoria e glosa só o excedente', () => {
    const r = aplicarLimiteDiario([
      desp({ id: 'a', categoria: 'Alimentação', data: '2026-12-01', valor: 100 }),
      desp({ id: 'b', categoria: 'Alimentação', data: '2026-12-01', valor: 80 }),
      desp({ id: 'c', categoria: 'Alimentação', data: '2026-12-02', valor: 120 }),
      desp({ id: 'd', categoria: 'Outros', data: '2026-12-01', valor: 900 }),
    ], cats)
    expect(r.map((d) => d.glosaAutomatica ?? 0)).toEqual([0, 30, 0, 0])
    expect(r[1].justificativa).toBe('Excedente ao limite diário')
    expect(r[0].justificativa).toBeUndefined()
  })
  it('alimentação de R$ 200 num dia com limite de R$ 150 glosa R$ 50', () => {
    const [d] = aplicarLimiteDiario([desp({ categoria: 'Alimentação', valor: 200 })], cats)
    expect(d.glosaAutomatica).toBe(50)
  })
  it('na conferência, aceitar mantém a glosa automática e glosar soma a ela', () => {
    const d = desp({ categoria: 'Alimentação', valor: 200, glosaAutomatica: 50 })
    expect(decidirDespesa(d, 'aceitar', 0, '')).toMatchObject({ situacao: 'glosada', aceito: 150, glosa: 50 })
    expect(decidirDespesa(d, 'glosar', 20, 'Bebida')).toMatchObject({ situacao: 'glosada', aceito: 130, glosa: 70, justificativa: 'Bebida' })
    expect(decidirDespesa(desp({ valor: 90 }), 'aceitar', 0, '')).toMatchObject({ situacao: 'aceita', aceito: 90, glosa: 0 })
    expect(decidirDespesa(d, 'devolver', 0, 'Ilegível')).toMatchObject({ situacao: 'devolvida', aceito: 0, glosa: 0, comprovante: undefined })
  })
})

describe('RN04 e estimativa', () => {
  it('limite de adiantamento = 80% de alimentação + transporte local', () => {
    expect(limiteAdiantamento({ alimentacao: 600, transporteLocal: 350 })).toBe(760)
  })
  it('estimativa da VG-2026-00123', () => {
    const e = calcularEstimativa({ trechos: [trecho('2026-12-18'), trecho('2026-12-22')], noites: 4, internacional: false, comAlimentacao: true, comTransporteLocal: true })
    expect(e.total).toBe(5370)
  })
})

describe('Máquina de estados', () => {
  it('tem exatamente 12 status', () => expect(ORDEM).toHaveLength(12))
  it('estados finais não têm saída', () => {
    expect(TRANSICOES.encerrada).toEqual([])
    expect(TRANSICOES.cancelada).toEqual([])
  })
  it('conferência: devolvida, a acertar ou encerrada', () => {
    expect(resultadoConferencia(150, false)).toBe('aguardando_acerto')
    expect(resultadoConferencia(0, false)).toBe('encerrada')
    expect(resultadoConferencia(-50, false)).toBe('encerrada')
    expect(resultadoConferencia(150, true)).toBe('devolvida')
  })
  it('devolvida só volta para prestação enviada', () => expect(TRANSICOES.devolvida).toEqual(['prestacao_enviada']))
})

describe('Despesa pessoal não reembolsável', () => {
  it('entra sempre glosada em 100%, mesmo se o financeiro aceitar', () => {
    const [d] = aplicarGlosasAutomaticas([desp({ categoria: 'Despesa pessoal', valor: 85 })], CATEGORIAS)
    expect(d.glosaAutomatica).toBe(85)
    expect(d.justificativa).toBe('Despesa pessoal não reembolsável')
    expect(decidirDespesa(d, 'aceitar', 0, '')).toMatchObject({ situacao: 'glosada', aceito: 0, glosa: 85 })
  })
  it('não exige comprovante e não entra no limite diário de outra categoria', () => {
    expect(exigeComprovante('Despesa pessoal', CATEGORIAS)).toBe(false)
    const r = aplicarGlosasAutomaticas([desp({ categoria: 'Alimentação', valor: 140 }), desp({ categoria: 'Despesa pessoal', valor: 60 })], CATEGORIAS)
    expect(r.map((d) => d.glosaAutomatica)).toEqual([0, 60])
  })
  it('aparece separada no acerto: 800 − 650 = 150, pessoal de 100 à parte', () => {
    const despesas = [
      desp({ categoria: 'Hospedagem', valor: 500, situacao: 'aceita', aceito: 500 }),
      desp({ categoria: 'Alimentação', valor: 150, situacao: 'aceita', aceito: 150 }),
      desp({ categoria: 'Despesa pessoal', valor: 100, situacao: 'glosada', aceito: 0, glosa: 100, glosaAutomatica: 100 }),
    ]
    expect(resumoAcerto({ adiantamentoLiberado: 800, despesas })).toEqual({
      adiantamento: 800, lancadoReembolsavel: 650, aprovado: 650, glosado: 0, pessoal: 100, saldo: 150,
    })
  })
})
