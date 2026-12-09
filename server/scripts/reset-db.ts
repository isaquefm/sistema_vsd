/** Apaga e recria o banco a partir de database/schema.sql + seed.sql.  Uso: npm run db:reset */
import fs from 'node:fs'
import { abrirBanco, ARQUIVO_PADRAO } from '../src/db'

for (const sufixo of ['', '-wal', '-shm']) fs.rmSync(ARQUIVO_PADRAO + sufixo, { force: true })
abrirBanco(ARQUIVO_PADRAO).close()
console.log(`Banco recriado em ${ARQUIVO_PADRAO}`)
