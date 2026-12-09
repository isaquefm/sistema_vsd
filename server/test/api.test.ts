import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { abrirBanco, criarApp } from '../src/app'
import { SENHA_DEMO } from '../scripts/senha-demo'
import { solicitarRedefinicao } from '../src/auth'

let app: ReturnType<typeof criarApp>
let db: ReturnType<typeof abrirBanco>
const tokens: Record<string, string> = {}
const EMAILS = { renata: 'renata.alves@nexa.com.br', joao: 'joao.pires@nexa.com.br', carlos: 'carlos.menezes@nexa.com.br', helena: 'helena.duarte@nexa.com.br', marcos: 'marcos.lima@nexa.com.br', paula: 'paula.rocha@nexa.com.br', admin: 'admin@nexa.com.br' }
type Quem = keyof typeof EMAILS

async function entrar(quem: Quem) {
  const r = await request(app).post('/api/auth/login').send({ email: EMAILS[quem], senha: SENHA_DEMO })
  expect(r.status).toBe(200)
  tokens[quem] = r.body.token
}
const como = (quem: Quem) => ({
  get: (url: string) => request(app).get(url).set('Authorization', `Bearer ${tokens[quem]}`),
  post: (url: string, body?: object) => request(app).post(url).set('Authorization', `Bearer ${tokens[quem]}`).send(body),
  put: (url: string, body?: object) => request(app).put(url).set('Authorization', `Bearer ${tokens[quem]}`).send(body),
})

const solicitacao = (noites: number) => ({
  projetoId: 'p14', motivo: 'Reunião de diretoria no cliente', internacional: false, noites, comAlimentacao: true, comTransporteLocal: true, adiantamento: 300,
  trechos: [{ id: 't1', origem: 'São Paulo/SP', destino: 'Manaus/AM', data: '2027-01-20', transporte: 'aereo' }, { id: 't2', origem: 'Manaus/AM', destino: 'São Paulo/SP', data: '2027-01-30', transporte: 'aereo' }],
})

beforeEach(async () => {
  const uploads = fs.mkdtempSync(path.join(os.tmpdir(), 'svd-up-'))
  db = abrirBanco(':memory:')
  app = criarApp(db, { pastaUploads: uploads })
  await Promise.all((Object.keys(EMAILS) as Quem[]).map(entrar))
})

describe('autenticação e perfil', () => {
  it('sem token: 401; senha errada: 401 com mensagem genérica', async () => {
    expect((await request(app).get('/api/viagens')).status).toBe(401)
    const r = await request(app).post('/api/auth/login').send({ email: EMAILS.renata, senha: 'errada123' })
    expect(r.status).toBe(401)
    expect(r.body.erro).toBe('E-mail ou senha inválidos.')
  })
  it('viajante só vê as próprias viagens; perfil sem permissão recebe 403', async () => {
    const r = await como('renata').get('/api/viagens')
    expect(r.body.every((v: { viajanteId: string }) => v.viajanteId === 'u_renata')).toBe(true)
    expect((await como('renata').put('/api/politica', { valorKm: 2 })).status).toBe(403)
    expect((await como('admin').put('/api/politica', { valorKm: 1.2 })).status).toBe(200)
  })
  it('recuperação de senha com token de uso único', async () => {
    const r = await request(app).post('/api/auth/esqueci').send({ email: 'ninguem@nexa.com.br' })
    expect(r.status).toBe(200) // não revela se o e-mail existe
    const token = solicitarRedefinicao(db, EMAILS.renata, 'http://front')! // o link vai para o console (e-mail simulado)
    expect((await request(app).post('/api/auth/redefinir').send({ token, senha: 'curta' })).status).toBe(400)
    expect((await request(app).post('/api/auth/redefinir').send({ token, senha: 'NovaSenha123' })).status).toBe(200)
    expect((await request(app).post('/api/auth/login').send({ email: EMAILS.renata, senha: 'NovaSenha123' })).status).toBe(200)
    expect((await request(app).post('/api/auth/login').send({ email: EMAILS.renata, senha: SENHA_DEMO })).status).toBe(401)
    expect((await request(app).post('/api/auth/redefinir').send({ token, senha: 'OutraSenha123' })).status).toBe(400) // uso único
  })
})

describe('Perfil do usuário', () => {
  it('troca a própria senha conferindo a senha atual', async () => {
    expect((await como('renata').post('/api/eu/senha', { atual: 'errada123', nova: 'NovaSenha123' })).status).toBe(400)
    expect((await como('renata').post('/api/eu/senha', { atual: SENHA_DEMO, nova: 'curta' })).status).toBe(400)
    expect((await como('renata').post('/api/eu/senha', { atual: SENHA_DEMO, nova: 'NovaSenha123' })).status).toBe(200)
    expect((await request(app).post('/api/auth/login').send({ email: EMAILS.renata, senha: 'NovaSenha123' })).status).toBe(200)
  })
})

describe('RN02 – alçadas de aprovação', () => {
  it('R$ 8.000 passa pelo gestor e depois pela diretoria; gestor não decide a 2ª alçada', async () => {
    const criada = await como('renata').post('/api/viagens', solicitacao(10))
    expect(criada.status).toBe(201)
    expect(criada.body.estimativa.total).toBeGreaterThan(6000)
    expect(criada.body.status).toBe('aguardando_gestor')
    const id = criada.body.id

    expect((await como('renata').post(`/api/viagens/${id}/decisao`, { aprovar: true })).status).toBe(403) // RN03
    const g = await como('carlos').post(`/api/viagens/${id}/decisao`, { aprovar: true })
    expect(g.body.status).toBe('aguardando_diretoria')
    expect((await como('carlos').post(`/api/viagens/${id}/decisao`, { aprovar: true })).status).toBe(403)
    const d = await como('helena').post(`/api/viagens/${id}/decisao`, { aprovar: true })
    expect(d.status).toBe(200)
    expect(d.body.status).toBe('aprovada')
    expect(d.body.historico.map((h: { decisao: string }) => h.decisao)).toEqual(['Solicitação enviada', 'Aprovada pelo gestor', 'Aprovada pela diretoria'])

    const notif = await como('paula').get('/api/notificacoes')
    expect(notif.body.some((n: { texto: string }) => n.texto.includes('registrar reservas'))).toBe(true)
  })
  it('até R$ 6.000 o gestor aprova sozinho', async () => {
    const criada = await como('renata').post('/api/viagens', solicitacao(1))
    expect(criada.body.estimativa.total).toBeLessThanOrEqual(6000)
    const g = await como('carlos').post(`/api/viagens/${criada.body.id}/decisao`, { aprovar: true })
    expect(g.body.status).toBe('aprovada')
  })
})

describe('RN05 – prestação atrasada bloqueia nova solicitação', () => {
  it('João tem a VG-2026-00115 vencida: 409 e nada é criado', async () => {
    const antes = (await como('joao').get('/api/viagens')).body.length
    const r = await como('joao').post('/api/viagens', solicitacao(1))
    expect(r.status).toBe(409)
    expect(r.body.erro).toMatch(/RN05.*VG-2026-00115/)
    expect((await como('joao').get('/api/viagens')).body.length).toBe(antes)
  })
})

describe('Prestação de contas, conferência e acerto', () => {
  it('despesa sem anexo é recusada; com anexo entra (upload em disco)', async () => {
    const semAnexo = await como('joao').post('/api/viagens/v115/despesas', { categoria: 'Hospedagem', data: '2026-11-18', valor: '300', descricao: 'Hotel' })
    expect(semAnexo.status).toBe(422)
    const comAnexo = await request(app).post('/api/viagens/v115/despesas').set('Authorization', `Bearer ${tokens.joao}`)
      .field('categoria', 'Alimentação').field('data', '2026-11-18').field('valor', '200').field('descricao', 'Jantar')
      .attach('comprovante', Buffer.from('%PDF-1.4 teste'), 'nota.pdf')
    expect(comAnexo.status).toBe(200)
    const d = comAnexo.body.despesas.at(-1)
    expect(d.comprovante).toMatch(/nota\.pdf$/)
    expect(d.glosaAutomatica).toBe(50) // critério 4: limite diário de alimentação R$ 150
    expect((await como('joao').get(`/api/comprovantes/${d.comprovante}`)).status).toBe(200)
    expect((await como('renata').get(`/api/comprovantes/${d.comprovante}`)).status).toBe(404)
  })
  it('acerto: adiantamento 800, aprovado 650 → aguardando devolução de 150; FIN confirma e encerra', async () => {
    const v = (await como('marcos').get('/api/viagens/v119')).body
    expect(v.status).toBe('aguardando_acerto')
    expect(v.adiantamentoLiberado - v.despesas.reduce((s: number, d: { aceito: number }) => s + d.aceito, 0)).toBe(150)
    expect((await como('joao').post('/api/viagens/v119/acerto')).status).toBe(404) // viajante nem enxerga viagem de outro
    const r = await como('marcos').post('/api/viagens/v119/acerto')
    expect(r.body.status).toBe('encerrada')
    const aud = await como('admin').get('/api/auditoria')
    expect(aud.body[0]).toMatchObject({ acao: 'Devolução confirmada: viagem encerrada', viagem: 'VG-2026-00119' })
  })
  it('conferência completa da VG-2026-00117 com glosa e saldo', async () => {
    const fin = como('marcos')
    let v = (await fin.get('/api/viagens/v117')).body
    for (const d of v.despesas) v = (await fin.post(`/api/viagens/v117/despesas/${d.id}/conferencia`, { acao: 'aceitar' })).body
    const r = await fin.post('/api/viagens/v117/conferencia/conclusao')
    expect(r.status).toBe(200)
    // aceito: hotel 920 − glosa automática (limite 450/dia) 470 = 450; alimentação 310 − 160 = 150; km 132 → 732; adiantamento 400
    expect(r.body.status).toBe('encerrada')
    expect(r.body.historico.at(-1).comentario).toBe('Saldo -332.00')
  })
})

describe('fase 2 – reserva acima da estimativa e banco antigo', () => {
  beforeEach(async () => {
    db = abrirBanco(':memory:')
    app = criarApp(db, { pastaUploads: fs.mkdtempSync(path.join(os.tmpdir(), 'svd-')) })
    for (const q of ['carlos', 'paula'] as Quem[]) await entrar(q)
  })
  it('a justificativa do excesso fica gravada e o gestor é avisado', async () => {
    const v = (await como('paula').get('/api/viagens/v112')).body
    const r = v.reservas[0]
    const emitir = (body: object) => como('paula').put(`/api/viagens/v112/reservas/${r.id}`, { ...r, fornecedor: 'LATAM', localizador: 'AB1', valor: r.estimado + 440, emitida: true, ...body })
    expect((await emitir({})).status).toBe(422)
    const ok = await emitir({ justificativa: 'Só restava tarifa flexível' })
    expect(ok.status).toBe(200)
    expect((await como('paula').get('/api/viagens/v112')).body.reservas[0].justificativa).toBe('Só restava tarifa flexível')
    expect((await como('carlos').get('/api/notificacoes')).body.some((n: { texto: string }) => n.texto.includes('acima da estimativa'))).toBe(true)
  })
  it('banco criado antes das colunas novas é migrado ao abrir', () => {
    const arq = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'svd-db-')), 'antigo.db')
    const antigo = abrirBanco(arq)
    antigo.exec('ALTER TABLE reservas DROP COLUMN justificativa; ALTER TABLE politica DROP COLUMN tolerancia_reserva')
    antigo.close()
    const novo = abrirBanco(arq)
    const cols = (t: string) => (novo.prepare(`PRAGMA table_info(${t})`).all() as { name: string }[]).map((c) => c.name)
    expect(cols('reservas')).toContain('justificativa')
    expect(cols('politica')).toContain('tolerancia_reserva')
    novo.close()
  })
})

describe('fase 4 – gestor restrito à própria equipe', () => {
  beforeEach(async () => {
    db = abrirBanco(':memory:')
    app = criarApp(db, { pastaUploads: fs.mkdtempSync(path.join(os.tmpdir(), 'svd-')) })
    for (const q of ['carlos', 'admin', 'marcos'] as Quem[]) await entrar(q)
    // João passa a ter outro gestor direto (u_helena só para o teste)
    const joao = (await como('admin').get('/api/usuarios')).body.find((u: { id: string }) => u.id === 'u_joao')
    expect((await como('admin').put('/api/usuarios/u_joao', { ...joao, gestorId: 'u_helena' })).status).toBe(200)
  })
  it('não vê nem decide viagem de quem não é da equipe', async () => {
    const estado = (await como('carlos').get('/api/estado')).body
    expect(estado.viagens.some((v: { viajanteId: string }) => v.viajanteId === 'u_joao')).toBe(false)
    expect(estado.viagens.some((v: { viajanteId: string }) => v.viajanteId === 'u_lucas')).toBe(true)
    expect((await como('carlos').get('/api/viagens/v110')).status).toBe(404)
    expect((await como('carlos').post('/api/viagens/v110/decisao', { aprovar: true })).status).toBe(404)
  })
  it('o financeiro continua vendo todas', async () => {
    expect((await como('marcos').get('/api/viagens/v110')).status).toBe(200)
  })
})
