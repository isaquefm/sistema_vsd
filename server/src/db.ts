import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export type DB = DatabaseSync
export const RAIZ = path.resolve(import.meta.dirname, '../..')
export const ARQUIVO_PADRAO = process.env.SVD_DB ?? path.join(RAIZ, 'server', 'dados', 'svd.db')

const sql = (arquivo: string) => fs.readFileSync(path.join(RAIZ, 'database', arquivo), 'utf8')

/** Cria o banco com database/schema.sql (+ seed.sql) se ainda não existir. ':memory:' serve para os testes. */
export function abrirBanco(arquivo = ARQUIVO_PADRAO, opcoes: { semente?: boolean } = {}): DB {
  const novo = arquivo === ':memory:' || !fs.existsSync(arquivo)
  if (arquivo !== ':memory:') fs.mkdirSync(path.dirname(arquivo), { recursive: true })
  const db = new DatabaseSync(arquivo)
  db.exec('PRAGMA foreign_keys = ON')
  if (novo) {
    db.exec(sql('schema.sql'))
    if (opcoes.semente ?? true) db.exec(sql('seed.sql'))
  } else migrar(db)
  return db
}

/** Colunas acrescentadas depois da primeira versão: bancos antigos ganham com o valor padrão. */
const COLUNAS_NOVAS: [tabela: string, coluna: string, definicao: string][] = [
  ['politica', 'folga_despesa_dias', 'INTEGER NOT NULL DEFAULT 1'],
  ['politica', 'prazo_aprovacao_dias_uteis', 'INTEGER NOT NULL DEFAULT 2'],
  ['politica', 'tolerancia_reserva', 'REAL NOT NULL DEFAULT 0.1'],
  ['reservas', 'justificativa', 'TEXT'],
]
function migrar(db: DB) {
  for (const [t, c, def] of COLUNAS_NOVAS) {
    const existe = (db.prepare(`PRAGMA table_info(${t})`).all() as { name: string }[]).some((x) => x.name === c)
    if (!existe) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${def}`)
  }
}

/** Executa em transação; se já houver uma aberta, participa dela. */
export function transacao<T>(db: DB, fn: () => T): T {
  if (db.isTransaction) return fn()
  db.exec('BEGIN')
  try {
    const r = fn()
    db.exec('COMMIT')
    return r
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}

/** node:sqlite não aceita boolean nem undefined: converte para 0/1 e NULL. */
export const v = (x: unknown): string | number | null => (x === undefined || x === null ? null : typeof x === 'boolean' ? (x ? 1 : 0) : (x as string | number))
