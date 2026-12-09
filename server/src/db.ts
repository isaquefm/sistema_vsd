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
  }
  return db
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
