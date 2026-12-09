import { criarApp } from './app'
import { abrirBanco, ARQUIVO_PADRAO } from './db'

const porta = Number(process.env.PORT ?? 3333)
const db = abrirBanco()
const app = criarApp(db, { demo: process.env.SVD_DEMO !== '0' })
app.listen(porta, () => console.log(`SVD API em http://localhost:${porta}/api  (banco: ${ARQUIVO_PADRAO})`))
