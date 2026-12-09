import { describe, expect, it } from 'vitest'
import {
  aplicarGlosasAutomaticas, erroDatas, filtrarHistorico, podeDevolverParaAjuste, csvCustosPorCliente, custoPorCliente, custoPorProjeto, aplicarLimiteDiario, resumoAcerto, bloqueadoPorPrestacao, decidirDespesa, despesasSemComprovante, exigeComprovante, calcularEstimativa, calcularKm, calcularSaldo, diasUteisApos, exigeDiretoria,
  exigeJustificativaUrgencia, excessoReserva, rotuloSituacao, foraDoPeriodo, noitesDaViagem, prazoAprovacao, limiteAdiantamento, podeEnviarPrestacao, quemAprova, statusInicial,
} from './regras'
import { agoraDemo } from './formato'
import { podeAcessar, veViagem } from './permissoes'
import { ETAPAS, etapaDaViagem, ORDEM, podeCancelar, podeTransitar, resultadoConferencia, STATUS_INFO, TRANSICOES, TRANSPORTE } from './status'
import { CATEGORIAS, PROJETOS, VIAGENS_SEED } from './seed'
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
  it('tem exatamente 13 status', () => expect(ORDEM).toHaveLength(13))
  it('T06: gestor ou diretor devolve para ajuste antes da aprovação e o viajante reenvia', () => {
    expect(podeTransitar('aguardando_gestor', 'devolvida_ajuste')).toBe(true)
    expect(podeTransitar('aguardando_diretoria', 'devolvida_ajuste')).toBe(true)
    expect(podeTransitar('aprovada', 'devolvida_ajuste')).toBe(false)
    expect(TRANSICOES.devolvida_ajuste).toEqual(['aguardando_gestor', 'aguardando_diretoria', 'cancelada'])
    expect(ORDEM.indexOf('devolvida_ajuste')).toBeLessThan(ORDEM.indexOf('aprovada'))
    expect(podeCancelar('devolvida_ajuste')).toBe(true)
    expect(STATUS_INFO.devolvida_ajuste.rotulo).toBe('Devolvida para ajuste')
  })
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
      adiantamento: 800, lancadoReembolsavel: 650, aprovado: 650, glosado: 0, pessoal: 100, saldo: 150, provisorio: false,
    })
  })
})

describe('Custo total por projeto (critério 8)', () => {
  it('soma reservas emitidas + despesas aceitas (ou lançadas), sem canceladas — dados do seed', () => {
    const r = custoPorProjeto(VIAGENS_SEED, PROJETOS)
    const real = Object.fromEntries(r.map((p) => [p.codigo, p.realizado]))
    expect(real).toEqual({ 'PRJ-014': 10110, 'PRJ-021': 1362, 'PRJ-030': 5420, 'PRJ-033': 5022, 'PRJ-009': 4040 })
    expect(r.find((p) => p.codigo === 'PRJ-033')?.viagens).toBe(3) // a VG-00121 cancelada fica de fora
  })
  it('despesa pessoal e reserva não emitida não entram no custo', () => {
    const v = { ...VIAGENS_SEED[0], status: 'aprovada' as const, projetoId: 'p14',
      reservas: [{ id: 'r', tipo: 'Passagem' as const, descricao: '', fornecedor: '', localizador: '', valor: 999, estimado: 0, emitida: false }],
      despesas: [desp({ categoria: 'Despesa pessoal', valor: 50 }), desp({ valor: 30 })] }
    expect(custoPorProjeto([v], PROJETOS).find((p) => p.id === 'p14')?.realizado).toBe(30)
  })
  it('agrupa por cliente e exporta CSV', () => {
    const projs = [...PROJETOS, { id: 'px', codigo: 'PRJ-099', nome: 'Extra', cliente: 'Grupo Aurora', ativo: true }]
    const vs = [...VIAGENS_SEED, { ...VIAGENS_SEED[9], id: 'vx', projetoId: 'px' }]
    const c = custoPorCliente(vs, projs)
    expect(c.find((x) => x.cliente === 'Grupo Aurora')).toMatchObject({ projetos: 2, realizado: 10110 + 4690 })
    const csv = csvCustosPorCliente(c)
    expect(csv.split('\n')[0]).toBe('Cliente;Projetos;Viagens;Estimado;Realizado')
    expect(csv).toContain('Grupo Aurora;2;4;')
    expect(csv).toContain(';14800,00')
  })
})

describe('T06 – devolver solicitação para ajuste', () => {
  const v = (status: Viagem['status']) => ({ ...VIAGENS_SEED[0], viajanteId: 'u_joao', status })
  it('gestor devolve o que aguarda gestor; diretor o que aguarda diretoria', () => {
    expect(podeDevolverParaAjuste(v('aguardando_gestor'), { id: 'u_carlos', perfil: 'GES' })).toBe(true)
    expect(podeDevolverParaAjuste(v('aguardando_diretoria'), { id: 'u_helena', perfil: 'DFI' })).toBe(true)
    expect(podeDevolverParaAjuste(v('aguardando_diretoria'), { id: 'u_carlos', perfil: 'GES' })).toBe(false)
  })
  it('não devolve depois de aprovada nem a própria viagem (RN03)', () => {
    expect(podeDevolverParaAjuste(v('aprovada'), { id: 'u_carlos', perfil: 'GES' })).toBe(false)
    expect(podeDevolverParaAjuste({ ...v('aguardando_gestor'), viajanteId: 'u_carlos' }, { id: 'u_carlos', perfil: 'GES' })).toBe(false)
  })
})

describe('Histórico da viagem – filtro', () => {
  const h = [
    { quando: '2026-12-01T09:00', quem: 'Renata Alves', perfil: 'Viajante', decisao: 'Solicitação enviada' },
    { quando: '2026-12-02T10:00', quem: 'Carlos Menezes', perfil: 'Gestor', decisao: 'Devolvida para ajuste', comentario: 'Ajustar as datas' },
    { quando: '2026-12-03T11:00', quem: 'Marcos Lima', perfil: 'Financeiro', decisao: 'Despesa glosada (R$ 20.00)', comentario: 'Bebida alcoólica' },
  ]
  it('filtra por texto em decisão, comentário ou autor, sem diferenciar acento e maiúscula', () => {
    expect(filtrarHistorico(h, { texto: 'ALCOOLICA' }).map((e) => e.quem)).toEqual(['Marcos Lima'])
    expect(filtrarHistorico(h, { texto: 'carlos' })).toHaveLength(1)
    expect(filtrarHistorico(h, { texto: 'solicitação' })).toHaveLength(1)
  })
  it('filtra por perfil e devolve tudo sem filtro', () => {
    expect(filtrarHistorico(h, { perfil: 'Gestor' }).map((e) => e.decisao)).toEqual(['Devolvida para ajuste'])
    expect(filtrarHistorico(h, {})).toHaveLength(3)
  })
})

describe('Datas e acesso por perfil', () => {
  it('recusa trecho no passado ou fora de ordem', () => {
    expect(erroDatas([trecho('2026-12-09')], '2026-12-10')).toMatch(/passado/)
    expect(erroDatas([trecho('2026-12-20'), trecho('2026-12-18')], '2026-12-10')).toMatch(/ordem/)
    expect(erroDatas([trecho('2026-12-18'), trecho('2026-12-18')], '2026-12-10')).toBeNull()
  })
  it('bloqueia telas fora do perfil', () => {
    expect(podeAcessar('VIA', '/admin')).toBe(false)
    expect(podeAcessar('VIA', '/conferencia')).toBe(false)
    expect(podeAcessar('FIN', '/viagens/nova')).toBe(false)
    expect(podeAcessar('GES', '/despesas')).toBe(true)
    expect(podeAcessar('ADM', '/admin')).toBe(true)
    expect(podeAcessar('AGV', '/perfil')).toBe(true) // todo usuário tem a tela de perfil
  })
})

describe('fase 1 – resumo, noites, horário e prazo', () => {
  const base = { adiantamentoLiberado: 608 }
  const d = (p: Partial<Despesa>): Despesa => ({ id: 'x', categoria: 'Alimentação', data: '2026-12-16', valor: 190, descricao: '', situacao: 'lancada', aceito: 0, glosa: 0, ...p })
  it('resumo já desconta a glosa automática antes da conferência', () => {
    const r = resumoAcerto({ ...base, despesas: [d({ glosaAutomatica: 40 })] })
    expect(r).toMatchObject({ glosado: 40, aprovado: 150, saldo: 458, provisorio: true })
  })
  it('resumo depois da conferência usa o que o financeiro decidiu', () => {
    const r = resumoAcerto({ ...base, despesas: [d({ situacao: 'glosada', glosaAutomatica: 40, glosa: 60, aceito: 130 })] })
    expect(r).toMatchObject({ glosado: 60, aprovado: 130, saldo: 478, provisorio: false })
  })
  it('despesa fora do período: só a folga é marcada', () => {
    const v = { trechos: [trecho('2026-11-17'), trecho('2026-11-20')] }
    expect(foraDoPeriodo('2026-11-16', v)).toBe(true)
    expect(foraDoPeriodo('2026-11-18', v)).toBe(false)
  })
  it('noites vêm das datas: 15 a 18/12 são 3 noites', () => {
    expect(noitesDaViagem([trecho('2026-12-15'), trecho('2026-12-18')])).toBe(3)
    expect(noitesDaViagem([trecho('2026-12-15')])).toBeNull() // só ida: não dá para calcular
  })
  it('horário do histórico: data da demonstração e hora de Brasília', () => {
    expect(agoraDemo('2026-12-10', new Date('2026-12-09T12:15:00Z'))).toBe('2026-12-10T09:15')
  })
  it('prazo de aprovação conta da entrada na alçada, em dias úteis', () => {
    const v = { historico: [{ quando: '2026-11-10T09:00', quem: '', perfil: '', decisao: '' }] }
    expect(prazoAprovacao(v, '2026-12-10')).toMatchObject({ aguardando: 30, limite: '2026-11-12', atrasada: true })
    expect(prazoAprovacao(v, '2026-11-11')).toMatchObject({ aguardando: 1, atrasada: false })
  })
})

describe('textos da conferência', () => {
  const d = (p: Partial<Despesa>): Despesa => ({ id: 'x', categoria: 'Alimentação', data: '', valor: 100, descricao: '', situacao: 'lancada', aceito: 0, glosa: 0, ...p })
  it('glosa parcial aparece como aceita com glosa', () => {
    expect(rotuloSituacao(d({}))).toBe('a conferir')
    expect(rotuloSituacao(d({ situacao: 'glosada', aceito: 60, glosa: 40 }))).toBe('aceita com glosa parcial')
    expect(rotuloSituacao(d({ situacao: 'glosada', aceito: 0, glosa: 100 }))).toBe('glosada (100%)')
  })
})

describe('fase 2 – adiantamento e excesso de reserva', () => {
  it('reserva acima da tolerância da política', () => {
    expect(excessoReserva({ valor: 1595, estimado: 1450 })).toBe(0) // 10%: dentro
    expect(excessoReserva({ valor: 1890, estimado: 1450 })).toBe(440)
  })
})

describe('fase 3 – linha do tempo principal', () => {
  it('as duas alçadas e a devolução para ajuste ficam na etapa Aprovação, com o desvio à parte', () => {
    expect(etapaDaViagem('aguardando_diretoria')).toEqual({ indice: 0 })
    expect(etapaDaViagem('devolvida_ajuste')).toEqual({ indice: 0, desvio: 'Devolvida para ajuste' })
    expect(etapaDaViagem('devolvida')).toEqual({ indice: 3, desvio: 'Devolvida ao viajante' })
  })
  it('encerrada conclui todas as etapas; cancelada sai da linha', () => {
    expect(etapaDaViagem('encerrada')).toEqual({ indice: ETAPAS.length })
    expect(etapaDaViagem('cancelada')).toEqual({ indice: -1, desvio: 'Reprovada/Cancelada' })
    expect(ETAPAS).toHaveLength(6)
  })
  it('transporte em texto', () => expect(TRANSPORTE.aereo).toBe('Aéreo'))
})

describe('fase 4 – segurança', () => {
  const us = [
    { id: 'g1', perfil: 'GES' }, { id: 'g2', perfil: 'GES' }, { id: 'f1', perfil: 'FIN' },
    { id: 'a', perfil: 'VIA', gestorId: 'g1' }, { id: 'b', perfil: 'VIA', gestorId: 'g2' }, { id: 'c', perfil: 'VIA' },
  ] as { id: string; perfil: 'GES' | 'FIN' | 'VIA'; gestorId?: string }[]
  const de = (viajanteId: string) => ({ viajanteId })
  it('gestor vê só a própria equipe (e as próprias viagens)', () => {
    expect(veViagem(us[0], de('a'), us)).toBe(true)
    expect(veViagem(us[0], de('b'), us)).toBe(false)
    expect(veViagem(us[0], de('g1'), us)).toBe(true)
  })
  it('viajante sem gestor direto fica visível a todos os gestores, para não travar a aprovação', () => {
    expect(veViagem(us[1], de('c'), us)).toBe(true)
  })
  it('viajante vê só as suas; financeiro vê todas', () => {
    expect(veViagem(us[3], de('b'), us)).toBe(false)
    expect(veViagem(us[2], de('b'), us)).toBe(true)
  })
  it('"Regras em aberto" só para o administrador', () => {
    expect(podeAcessar('ADM', '/lacunas')).toBe(true)
    expect(podeAcessar('VIA', '/lacunas')).toBe(false)
  })
})
