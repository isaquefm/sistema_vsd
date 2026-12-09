/**
 * Testes de aceite: um por critério do cliente, passando pelo fluxo completo (fluxo.ts)
 * sempre que o critério envolve uma ação de usuário. A API tem testes próprios em server/test.
 */
import { describe, expect, it } from 'vitest'
import * as F from './fluxo'
import { POLITICA } from './politica'
import { calcularKm, custoPorProjeto, resumoAcerto } from './regras'
import { CATEGORIAS, HOJE_DEMO, PROJETOS, USUARIOS, VIAGENS_SEED } from './seed'
import type { Viagem } from './tipos'

let seq = 0
const ctx = (id: string): F.Ctx => {
  const u = USUARIOS.find((x) => x.id === id)!
  return { ator: { id: u.id, nome: u.nome, perfil: u.perfil }, hoje: HOJE_DEMO, agora: `${HOJE_DEMO}T09:00`, politica: POLITICA, categorias: CATEGORIAS, novoId: (p) => `${p}${seq++}` }
}
const viagem = (id: string) => structuredClone(VIAGENS_SEED.find((v) => v.id === id)!) as Viagem
const pedido = (data: string, noites = 2): F.NovaViagem => ({
  projetoId: 'p30', motivo: 'Implantação em campo', internacional: false, noites, comAlimentacao: true, comTransporteLocal: true, adiantamento: 0,
  trechos: [{ id: 'a', origem: 'São Paulo/SP', destino: 'Cuiabá/MT', data, transporte: 'aereo' }, { id: 'b', origem: 'Cuiabá/MT', destino: 'São Paulo/SP', data, transporte: 'aereo' }],
})
const nova = (n: F.NovaViagem, quem = 'u_renata') => F.criar(n, ctx(quem), { viagens: VIAGENS_SEED, id: `v${seq++}`, numero: 'VG-TESTE' }).viagem

describe('Critérios de aceite do cliente', () => {
  it('1. viagem aérea com 6 dias de antecedência exige justificativa de urgência (RN01)', () => {
    const daqui6 = '2026-12-16' // hoje = 10/12/2026
    expect(() => nova(pedido(daqui6))).toThrow(/RN01/)
    expect(nova({ ...pedido(daqui6), justificativaUrgencia: 'Cliente antecipou a reunião' }).status).toBe('aguardando_gestor')
  })

  it('2. viagem de R$ 8.000 passa pelo gestor e depois pela diretoria (RN02)', () => {
    const comTotal = (total: number): Viagem => { const v = nova(pedido('2027-01-15')); return { ...v, estimativa: { ...v.estimativa, total } } }
    const gestor = F.decidir(comTotal(8000), ctx('u_carlos'), true).viagem
    expect(gestor.status).toBe('aguardando_diretoria')
    expect(() => F.decidir(gestor, ctx('u_carlos'), true)).toThrow() // a 2ª alçada não é do gestor
    expect(F.decidir(gestor, ctx('u_helena'), true).viagem.status).toBe('aprovada')
    expect(F.decidir(comTotal(6000), ctx('u_carlos'), true).viagem.status).toBe('aprovada') // no limite: só o gestor
  })

  it('3. prestação de contas atrasada bloqueia nova solicitação (RN05)', () => {
    // João retornou em 20/11/2026 e não prestou contas da VG-2026-00115
    expect(() => nova(pedido('2027-01-15'), 'u_joao')).toThrow(/RN05.*VG-2026-00115/)
    expect(nova(pedido('2027-01-15'), 'u_renata').status).toBe('aguardando_gestor')
  })

  it('4. alimentação acima do limite diário tem o excedente glosado', () => {
    const c = ctx('u_joao')
    let v = viagem('v115')
    v = F.lancarDespesa(v, c, { categoria: 'Alimentação', data: '2026-11-18', valor: 120, descricao: 'Almoço', comprovante: 'a.pdf' }).viagem
    v = F.lancarDespesa(v, c, { categoria: 'Alimentação', data: '2026-11-18', valor: 90, descricao: 'Jantar', comprovante: 'j.pdf' }).viagem
    expect(v.despesas.map((d) => d.glosaAutomatica)).toEqual([0, 60]) // limite R$ 150/dia: 210 − 150
    v = F.enviarPrestacao(v, c, 'João Pires').viagem
    const fin = ctx('u_marcos')
    v = F.iniciarConferencia(v, fin).viagem
    for (const d of v.despesas) v = F.conferir(v, fin, d.id, 'aceitar', 0, '').viagem
    expect(v.despesas.map((d) => d.aceito)).toEqual([120, 30])
  })

  it('5. 120 km são calculados pela política (R$ 1,10/km = R$ 132,00) (RN09)', () => {
    expect(calcularKm(120)).toBe(132)
    expect(calcularKm(120, { ...POLITICA, valorKm: 1.5 })).toBe(180) // valor configurável
  })

  it('6. despesa sem anexo é recusada', () => {
    const c = ctx('u_joao')
    expect(() => F.lancarDespesa(viagem('v115'), c, { categoria: 'Hospedagem', data: '2026-11-18', valor: 300, descricao: 'Hotel' })).toThrow(/comprovante/)
    const v = { ...viagem('v115'), despesas: [{ id: 'x', categoria: 'Outros' as const, data: '2026-11-18', valor: 50, descricao: 'Táxi', situacao: 'lancada' as const, aceito: 0, glosa: 0 }] }
    expect(() => F.enviarPrestacao(v, c, 'João Pires')).toThrow(/sem comprovante/)
  })

  it('7. adiantamento de R$ 800 e despesas aprovadas de R$ 650: devolver R$ 150 (RN10)', () => {
    const v = viagem('v119') // seed: adiantamento 800, aprovado 500 + 150
    expect(resumoAcerto(v)).toMatchObject({ adiantamento: 800, aprovado: 650, saldo: 150 })
    expect(v.status).toBe('aguardando_acerto')
    expect(F.confirmarDevolucao(v, ctx('u_marcos')).viagem.status).toBe('encerrada')
  })

  it('8. custo total por projeto: reservas emitidas + despesas aceitas, sem canceladas', () => {
    const r = Object.fromEntries(custoPorProjeto(VIAGENS_SEED, PROJETOS).map((p) => [p.codigo, p.realizado]))
    // PRJ-014: VG-114 (2.900 + 1.520) + VG-119 (2.900 + 1.140 + 650) + VG-120 (760 + 240)
    expect(r['PRJ-014']).toBe(10110)
    // PRJ-033: VG-113 (2.900 + 760) + VG-116 (920 + 310 + 132); VG-121 cancelada fica de fora
    expect(r['PRJ-033']).toBe(5022)
  })
})
