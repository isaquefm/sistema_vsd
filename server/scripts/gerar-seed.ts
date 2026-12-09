/**
 * Gera database/seed.sql a partir dos dados de demonstração do front (src/domain/seed.ts),
 * para o banco e o protótipo terem exatamente os mesmos dados.
 * Uso: npm run db:seed   (senha de todos os usuários: SENHA_DEMO, documentada no README)
 */
import fs from 'node:fs'
import path from 'node:path'
import bcrypt from 'bcryptjs'
import { POLITICA } from '@dominio/politica'
import { CATEGORIAS, HOJE_DEMO, NOTIFICACOES_SEED, PROJETOS, SETORES, USUARIOS, VIAGENS_SEED } from '@dominio/seed'
import { RAIZ, v, type DB } from '../src/db'
import { salvarViagem } from '../src/repo'
import { SENHA_DEMO } from './senha-demo'

const q = (x: unknown) => {
  const y = v(x)
  return y === null ? 'NULL' : typeof y === 'number' ? String(y) : `'${y.replace(/'/g, "''")}'`
}
const linhas: string[] = []
const ins = (tabela: string, o: Record<string, unknown>) =>
  linhas.push(`INSERT INTO ${tabela} (${Object.keys(o).join(', ')}) VALUES (${Object.values(o).map(q).join(', ')});`)

/** "Banco" que só registra os comandos, para reaproveitar salvarViagem do repositório. */
const gravador = {
  prepare: (sql: string) => ({
    run: (...p: unknown[]) => { let i = 0; linhas.push(sql.replace(/\s+/g, ' ').replace(/ON CONFLICT.*$/, '').trim().replace(/\?/g, () => q(p[i++])) + ';') },
    get: () => ({ c: 0 }),
    all: () => [],
  }),
} as unknown as DB

linhas.push('-- Gerado por server/scripts/gerar-seed.ts a partir de src/domain/seed.ts. Não editar à mão.')
linhas.push(`-- Usuários de teste (um por perfil, e mais viajantes): senha "${SENHA_DEMO}" para todos.`)
linhas.push('PRAGMA foreign_keys = ON;', 'BEGIN;', 'PRAGMA defer_foreign_keys = ON; -- usuários e setores se referenciam', '')

linhas.push('-- setores (o gestor é preenchido depois dos usuários)')
for (const s of SETORES) ins('setores', { id: s.id, nome: s.nome })
linhas.push('', '-- usuários')
const hash = bcrypt.hashSync(SENHA_DEMO, 10)
const setorId = (nome: string) => SETORES.find((s) => s.nome === nome)!.id
for (const u of USUARIOS)
  ins('usuarios', { id: u.id, nome: u.nome, email: u.email, senha_hash: hash, perfil: u.perfil, setor_id: setorId(u.setor), gestor_id: u.gestorId, ativo: u.ativo })
for (const s of SETORES) if (s.gestorId) linhas.push(`UPDATE setores SET gestor_id = ${q(s.gestorId)} WHERE id = ${q(s.id)};`)

linhas.push('', '-- projetos, categorias e política')
for (const p of PROJETOS) ins('projetos', { id: p.id, codigo: p.codigo, nome: p.nome, cliente: p.cliente, ativo: p.ativo })
for (const c of CATEGORIAS) ins('categorias', { nome: c.nome, exige_comprovante: c.exigeComprovante, limite_diario: c.limiteDiario })
const P = POLITICA
ins('politica', {
  id: 1, valor_km: P.valorKm, limite_gestor: P.limiteGestor, antecedencia_aereo: P.antecedenciaAereo, prazo_prestacao_dias_uteis: P.prazoPrestacaoDiasUteis,
  perc_adiantamento: P.percAdiantamento, diaria: P.diaria, diaria_intl: P.diariaIntl, alimentacao_dia: P.alimentacaoDia, alimentacao_dia_intl: P.alimentacaoDiaIntl,
  transporte_local_dia: P.transporteLocalDia, passagem_aereo: P.passagem.aereo, passagem_rodoviario: P.passagem.rodoviario, passagem_carro: P.passagem.carro, passagem_intl: P.passagemIntl,
})
const seq = Math.max(...VIAGENS_SEED.map((x) => Number(x.id.slice(1)))) + 1
ins('parametros', { chave: 'seq', valor: String(seq) })
ins('parametros', { chave: 'hoje', valor: HOJE_DEMO })

linhas.push('', '-- viagens de demonstração (uma em cada status)')
const nomes = Object.fromEntries(USUARIOS.map((u) => [u.id, u.nome]))
for (const viagem of VIAGENS_SEED) {
  linhas.push(`-- ${viagem.numero} (${viagem.status})`)
  salvarViagem(gravador, { ...viagem, historico: viagem.historico.map((h) => ({ ...h, quem: nomes[viagem.viajanteId] ?? h.quem })) })
}
linhas.push('', '-- notificações')
for (const x of NOTIFICACOES_SEED) ins('notificacoes', { id: x.id, para: x.para, texto: x.texto, viagem_id: x.viagemId, rota: x.rota, quando: x.quando, lida: x.lida })
linhas.push('', 'COMMIT;', '')

const destino = path.join(RAIZ, 'database', 'seed.sql')
fs.writeFileSync(destino, linhas.join('\n'))
console.log(`seed gravado em ${destino}`)
