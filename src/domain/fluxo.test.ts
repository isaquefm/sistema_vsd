import { describe, expect, it } from 'vitest'
import * as F from './fluxo'
import { POLITICA } from './politica'
import { CATEGORIAS, HOJE_DEMO, USUARIOS, VIAGENS_SEED } from './seed'
import type { Viagem } from './tipos'

const ator = (id: string) => {
  const u = USUARIOS.find((x) => x.id === id)!
  return { id: u.id, nome: u.nome, perfil: u.perfil }
}
let n = 0
const ctx = (id: string, hoje = HOJE_DEMO): F.Ctx => ({ ator: ator(id), hoje, agora: `${hoje}T10:00`, politica: POLITICA, categorias: CATEGORIAS, novoId: (p) => `${p}${n++}` })
const viagem = (id: string) => structuredClone(VIAGENS_SEED.find((v) => v.id === id)!) as Viagem

const nova: F.NovaViagem = {
  projetoId: 'p14', motivo: 'Visita ao cliente', internacional: false, noites: 4, comAlimentacao: true, comTransporteLocal: true, adiantamento: 400,
  trechos: [{ id: 't1', origem: 'São Paulo/SP', destino: 'Recife/PE', data: '2027-01-10', transporte: 'aereo' }, { id: 't2', origem: 'Recife/PE', destino: 'São Paulo/SP', data: '2027-01-14', transporte: 'aereo' }],
}

describe('fluxo – solicitação e aprovação', () => {
  it('cria a viagem aguardando gestor, com histórico e aviso ao gestor', () => {
    const r = F.criar(nova, ctx('u_renata'), { viagens: [], id: 'v900', numero: 'VG-2026-00900' })
    expect(r.viagem.status).toBe('aguardando_gestor')
    expect(r.viagem.historico).toHaveLength(1)
    expect(r.avisos[0].para).toBe('GES')
  })
  it('RN05: quem tem prestação vencida não solicita', () => {
    expect(() => F.criar(nova, ctx('u_joao'), { viagens: VIAGENS_SEED, id: 'v901', numero: 'x' })).toThrow(/RN05/)
  })
  it('RN01: aéreo com menos de 10 dias exige justificativa', () => {
    const urg = { ...nova, trechos: nova.trechos.map((t) => ({ ...t, data: '2026-12-16' })) }
    expect(() => F.criar(urg, ctx('u_renata'), { viagens: [], id: 'v902', numero: 'x' })).toThrow(/RN01/)
    expect(F.criar({ ...urg, justificativaUrgencia: 'Cliente antecipou o go-live' }, ctx('u_renata'), { viagens: [], id: 'v902', numero: 'x' }).viagem.status).toBe('aguardando_gestor')
  })
  it('RN02: R$ 8.000 passa pelo gestor e depois pela diretoria', () => {
    const cara = F.criar({ ...nova, noites: 12 }, ctx('u_renata'), { viagens: [], id: 'v903', numero: 'x' }).viagem
    expect(cara.estimativa.total).toBeGreaterThan(6000)
    const g = F.decidir(cara, ctx('u_carlos'), true)
    expect(g.viagem.status).toBe('aguardando_diretoria')
    expect(() => F.decidir(g.viagem, ctx('u_carlos'), true)).toThrow() // gestor não decide a 2ª alçada
    const d = F.decidir(g.viagem, ctx('u_helena'), true)
    expect(d.viagem.status).toBe('aprovada')
    expect(d.viagem.reservas.length).toBeGreaterThan(0)
  })
  it('RN03: viajante não aprova a própria viagem e perfis errados são recusados', () => {
    const v = { ...viagem('v110'), viajanteId: 'u_carlos' }
    expect(() => F.decidir(v, ctx('u_carlos'), true)).toThrow(/RN03/)
    expect(() => F.decidir(viagem('v110'), ctx('u_renata'), true)).toThrow()
  })
  it('datas: trecho no passado é recusado também no servidor', () => {
    const passado = { ...nova, trechos: nova.trechos.map((t) => ({ ...t, data: '2026-12-01' })) }
    expect(() => F.criar(passado, ctx('u_renata'), { viagens: [], id: 'v904', numero: 'x' })).toThrow(/passado/)
  })
  it('transição inválida é recusada', () => {
    expect(() => F.iniciarConferencia(viagem('v110'), ctx('u_marcos'))).toThrow()
  })
})

describe('fluxo – prestação, conferência e acerto', () => {
  it('lançar sem anexo é recusado quando a categoria exige (critério 6)', () => {
    expect(() => F.lancarDespesa(viagem('v115'), ctx('u_joao'), { categoria: 'Hospedagem', data: '2026-11-18', valor: 300, descricao: 'Hotel' })).toThrow(/comprovante/)
  })
  it('adiantamento 800 e aprovado 650: devolver 150 e encerrar após confirmação', () => {
    let v = viagem('v117')
    v = { ...v, adiantamentoLiberado: 800, despesas: [
      { id: 'a', categoria: 'Passagem aérea', data: '2026-11-25', valor: 500, descricao: 'Ônibus extra', comprovante: 'p.pdf', situacao: 'lancada', aceito: 0, glosa: 0 },
      { id: 'b', categoria: 'Alimentação', data: '2026-11-25', valor: 150, descricao: 'Refeições', comprovante: 'r.pdf', situacao: 'lancada', aceito: 0, glosa: 0 },
    ] }
    const c = ctx('u_marcos')
    v = F.conferir(v, c, 'a', 'aceitar', 0, '').viagem
    v = F.conferir(v, c, 'b', 'aceitar', 0, '').viagem
    const r = F.concluirConferencia(v, c)
    expect(r.viagem.status).toBe('aguardando_acerto')
    expect(r.avisos[0].texto).toContain('150.00')
    expect(F.confirmarDevolucao(r.viagem, c).viagem.status).toBe('encerrada')
  })
})

describe('fase 1 – datas da viagem', () => {
  it('só inicia a viagem a partir da data de ida (VG-113 sai em 14/12)', () => {
    expect(() => F.iniciarViagem(viagem('v113'), ctx('u_ana', '2026-12-10'))).toThrow(/data de ida \(14\/12\/2026\)/)
    expect(F.iniciarViagem(viagem('v113'), ctx('u_ana', '2026-12-14')).viagem.status).toBe('em_viagem')
  })
  it('só registra o retorno a partir da data de volta (VG-114 volta em 12/12)', () => {
    expect(() => F.registrarRetorno(viagem('v114'), ctx('u_lucas', '2026-12-10'))).toThrow(/data de volta \(12\/12\/2026\)/)
    expect(F.registrarRetorno(viagem('v114'), ctx('u_lucas', '2026-12-12')).viagem.status).toBe('aguardando_prestacao')
  })
  it('despesa só dentro do período da viagem, com 1 dia de folga (VG-115: 17 a 20/11)', () => {
    const lanca = (data: string) => F.lancarDespesa(viagem('v115'), ctx('u_joao'), { categoria: 'Outros', data, valor: 10, descricao: 'Táxi', comprovante: 'x.pdf' })
    expect(() => lanca('2026-11-15')).toThrow(/período da viagem/)
    expect(() => lanca('2026-11-22')).toThrow(/período da viagem/)
    expect(() => lanca('2026-12-11')).toThrow(/futura/)
    expect(lanca('2026-11-16').viagem.despesas.at(-1)!.data).toBe('2026-11-16') // folga: aceita, mas marcada
    expect(lanca('2026-11-20').viagem.despesas).toHaveLength(1)
  })
})

describe('fase 2 – reserva acima da estimativa', () => {
  const r0 = () => viagem('v112').reservas.length ? viagem('v112') : F.decidir({ ...viagem('v112'), status: 'aguardando_gestor' }, ctx('u_carlos'), true).viagem
  it('até 10% acima passa; mais que isso exige justificativa e avisa o gestor', () => {
    const v = r0()
    const r = v.reservas[0]
    const emitir = (valor: number, justificativa?: string) => F.salvarReserva(v, ctx('u_paula'), { ...r, fornecedor: 'LATAM', localizador: 'AB1', valor, emitida: true, justificativa })
    expect(emitir(r.estimado * 1.1).avisos).toHaveLength(0)
    expect(() => emitir(r.estimado + 440)).toThrow(/justificativa/i)
    const ok = emitir(r.estimado + 440, 'Tarifa subiu: só restava classe flexível')
    expect(ok.viagem.reservas[0].justificativa).toContain('Tarifa')
    expect(ok.avisos[0]).toMatchObject({ para: 'GES' })
    expect(ok.auditar).toBe(true)
  })
})
