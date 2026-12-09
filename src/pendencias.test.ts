import { describe, expect, it } from 'vitest'
import { USUARIOS, VIAGENS_SEED } from './domain/seed'
import { pendenciasDe, ROTULO_PRIORIDADE } from './pendencias'

const gestor = USUARIOS.find((u) => u.id === 'u_carlos')!
describe('pendências do aprovador', () => {
  it('viagem parada há 30 dias aparece atrasada e com prioridade alta', () => {
    const p = pendenciasDe(gestor, VIAGENS_SEED, '2026-12-10').find((x) => x.viagem.id === 'v110')!
    expect(p.prazo).toBe('Atrasada: aguardando há 30 dias (prazo era 12/11/2026)')
    expect(p.prioridade).toBe('alta')
  })
  it('dentro do prazo mostra a data limite e prioridade média', () => {
    const p = pendenciasDe(gestor, VIAGENS_SEED, '2026-11-11').find((x) => x.viagem.id === 'v110')!
    expect(p.prazo).toBe('Responder até 12/11/2026')
    expect(p.prioridade).toBe('media')
    expect(ROTULO_PRIORIDADE[p.prioridade]).toBe('Média')
  })
})
