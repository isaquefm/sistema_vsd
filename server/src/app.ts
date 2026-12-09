import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import cors from 'cors'
import express, { type NextFunction, type Request, type Response } from 'express'
import multer from 'multer'
import * as F from '@dominio/fluxo'
import { podeVerPainel, veViagem } from '@dominio/permissoes'
import { agoraDemo } from '@dominio/formato'
import { csvCustosPorCliente, custoPorCliente, type AcaoConferencia } from '@dominio/regras'
import type { CategoriaCfg, Perfil, Projeto, Reserva, Setor, Usuario, Viagem } from '@dominio/tipos'
import { autenticar, exigirPerfil, hashSenha, login, REGRA_SENHA, redefinirSenha, senhaValida, solicitarRedefinicao } from './auth'
import { abrirBanco, transacao, type DB } from './db'
import * as repo from './repo'

export interface Opcoes { pastaUploads?: string; urlFront?: string; demo?: boolean }

const PERFIS_VALIDOS: Perfil[] = ['VIA', 'GES', 'AGV', 'FIN', 'DFI', 'ADM']
const EXTENSOES = ['.pdf', '.png', '.jpg', '.jpeg', '.webp']

export function criarApp(db: DB, op: Opcoes = {}) {
  const pastaUploads = op.pastaUploads ?? path.resolve(import.meta.dirname, '..', 'uploads')
  const urlFront = op.urlFront ?? process.env.SVD_URL_FRONT ?? 'http://localhost:5173'
  fs.mkdirSync(pastaUploads, { recursive: true })
  const upload = multer({
    storage: multer.diskStorage({
      destination: pastaUploads,
      filename: (_req, f, cb) => cb(null, `${randomUUID().slice(0, 8)}-${f.originalname.replace(/[^\w.-]+/g, '_').slice(-60)}`),
    }),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_req, f, cb) => cb(null, EXTENSOES.includes(path.extname(f.originalname).toLowerCase())),
  })

  const app = express()
  app.use(cors({ origin: urlFront }))
  app.use(express.json({ limit: '1mb' }))
  const auth = autenticar(db)
  const agora = () => agoraDemo(repo.hoje(db)) // data da demonstração + hora de Brasília

  // ------------------------------------------------------------ autenticação
  app.post('/api/auth/login', (req, res) => {
    const r = login(db, req.body?.email, req.body?.senha)
    if ('erro' in r) return res.status(401).json(r)
    repo.auditar(db, agora(), r.usuario, 'Login')
    res.json(r)
  })
  app.post('/api/auth/esqueci', (req, res) => {
    solicitarRedefinicao(db, req.body?.email, urlFront)
    res.json({ ok: true, mensagem: 'Se o e-mail estiver cadastrado, enviamos um link de redefinição.' })
  })
  app.post('/api/auth/redefinir', (req, res) => {
    const erro = redefinirSenha(db, req.body?.token, req.body?.senha)
    if (erro) return res.status(400).json({ erro })
    res.json({ ok: true })
  })

  app.use('/api', auth)
  app.get('/api/eu', (req, res) => res.json(req.usuario))
  app.post('/api/eu/senha', (req, res) => {
    const u = req.usuario!
    const r = login(db, u.email, String(req.body?.atual ?? ''))
    if ('erro' in r) return res.status(400).json({ erro: 'Senha atual incorreta.' })
    if (!senhaValida(req.body?.nova)) return res.status(400).json({ erro: REGRA_SENHA })
    repo.trocarSenha(db, u.id, hashSenha(req.body.nova))
    repo.auditar(db, agora(), u, 'Senha alterada pelo próprio usuário')
    res.json({ ok: true })
  })

  // ------------------------------------------------------------ leitura
  /** Viagens que o usuário vê: viajante, as dele; gestor, as da equipe (veViagem); demais, todas. */
  const podeVer = (u: Usuario, v: Pick<Viagem, 'viajanteId'>) => veViagem(u, v, repo.lerUsuarios(db))
  const visiveis = (u: Usuario) => {
    if (u.perfil === 'VIA') return repo.lerViagens(db, { viajanteId: u.id })
    const usuarios = repo.lerUsuarios(db)
    return repo.lerViagens(db).filter((v) => veViagem(u, v, usuarios))
  }
  const paraQuem = (u: Usuario) => [u.id, u.perfil]
  /** Carga inicial do front: tudo o que as telas do perfil precisam. */
  app.get('/api/estado', (req, res) => {
    const u = req.usuario!
    res.json({
      usuario: u, hoje: repo.hoje(db), usuarios: repo.lerUsuarios(db), setores: repo.lerSetores(db), projetos: repo.lerProjetos(db),
      categorias: repo.lerCategorias(db), politica: repo.lerPolitica(db), viagens: visiveis(u), notificacoes: repo.lerNotificacoes(db, paraQuem(u)),
      auditoria: u.perfil === 'ADM' ? repo.lerAuditoria(db) : [], demo: op.demo ?? false,
    })
  })
  app.get('/api/usuarios', (_req, res) => res.json(repo.lerUsuarios(db)))
  app.get('/api/setores', (_req, res) => res.json(repo.lerSetores(db)))
  app.get('/api/projetos', (_req, res) => res.json(repo.lerProjetos(db)))
  app.get('/api/categorias', (_req, res) => res.json(repo.lerCategorias(db)))
  app.get('/api/politica', (_req, res) => res.json(repo.lerPolitica(db)))
  app.get('/api/viagens', (req, res) => res.json(visiveis(req.usuario!)))
  app.get('/api/viagens/:id', (req, res) => {
    const v = repo.lerViagem(db, String(req.params.id))
    if (!v || !podeVer(req.usuario!, v)) return res.status(404).json({ erro: 'Viagem não encontrada.' })
    res.json(v)
  })
  app.get('/api/notificacoes', (req, res) => res.json(repo.lerNotificacoes(db, paraQuem(req.usuario!))))
  app.post('/api/notificacoes/lidas', (req, res) => { repo.marcarLidas(db, paraQuem(req.usuario!)); res.json({ ok: true }) })
  app.get('/api/auditoria', exigirPerfil('ADM'), (_req, res) => res.json(repo.lerAuditoria(db)))
  app.get('/api/relatorios/custos-por-cliente.csv', (req, res) => {
    if (!podeVerPainel(req.usuario!.perfil)) return res.status(403).json({ erro: 'Ação não permitida para o seu perfil.' })
    res.type('text/csv; charset=utf-8').attachment(`custos-por-cliente-${repo.hoje(db)}.csv`)
      .send('﻿' + csvCustosPorCliente(custoPorCliente(visiveis(req.usuario!), repo.lerProjetos(db))))
  })
  app.get('/api/comprovantes/:arquivo', (req, res) => {
    const arquivo = path.basename(String(req.params.arquivo))
    const dono = db.prepare('SELECT v.viajante_id AS dono FROM despesas d JOIN viagens v ON v.id = d.viagem_id WHERE d.comprovante = ?').get(arquivo) as { dono: string } | undefined
    const u = req.usuario!
    if (!dono || !podeVer(u, { viajanteId: dono.dono }) || !['VIA', 'FIN', 'DFI', 'GES', 'ADM'].includes(u.perfil)) return res.status(404).json({ erro: 'Comprovante não encontrado.' })
    res.sendFile(path.join(pastaUploads, arquivo))
  })

  // ------------------------------------------------------------ administração (T02–T04)
  const adm = exigirPerfil('ADM')
  const auditarAdm = (req: Request, acao: string) => repo.auditar(db, agora(), req.usuario!, acao)
  app.put('/api/usuarios/:id', adm, (req, res) => {
    const b = req.body as Usuario & { senha?: string }
    const u: Usuario = { id: String(req.params.id), nome: String(b.nome ?? '').trim(), email: String(b.email ?? '').trim(), perfil: b.perfil, setor: b.setor, gestorId: b.gestorId || undefined, ativo: !!b.ativo }
    if (!u.nome || !/^\S+@\S+\.\S+$/.test(u.email) || !PERFIS_VALIDOS.includes(u.perfil)) return res.status(422).json({ erro: 'Nome, e-mail válido e perfil são obrigatórios.' })
    if (b.senha && !senhaValida(b.senha)) return res.status(422).json({ erro: REGRA_SENHA })
    transacao(db, () => { repo.salvarUsuario(db, u, b.senha ? hashSenha(b.senha) : undefined); auditarAdm(req, `Usuário salvo: ${u.nome}`) })
    res.json(repo.lerUsuario(db, u.id))
  })
  app.put('/api/setores/:id', adm, (req, res) => {
    const s: Setor = { id: String(req.params.id), nome: String(req.body?.nome ?? '').trim(), gestorId: req.body?.gestorId || undefined }
    if (!s.nome) return res.status(422).json({ erro: 'Informe o nome do setor.' })
    transacao(db, () => { repo.salvarSetor(db, s); auditarAdm(req, `Setor salvo: ${s.nome}`) })
    res.json(s)
  })
  app.delete('/api/setores/:id', adm, (req, res) => {
    transacao(db, () => { repo.removerSetor(db, String(req.params.id)); auditarAdm(req, `Setor removido: ${req.params.id}`) })
    res.json({ ok: true })
  })
  app.put('/api/projetos/:id', adm, (req, res) => {
    const b = req.body as Projeto
    const p: Projeto = { id: String(req.params.id), codigo: String(b.codigo ?? '').trim(), nome: String(b.nome ?? '').trim(), cliente: String(b.cliente ?? '').trim(), ativo: !!b.ativo }
    if (!p.codigo || !p.nome || !p.cliente) return res.status(422).json({ erro: 'Código, nome e cliente são obrigatórios.' })
    transacao(db, () => { repo.salvarProjeto(db, p); auditarAdm(req, `Projeto salvo: ${p.codigo}`) })
    res.json(p)
  })
  app.delete('/api/projetos/:id', adm, (req, res) => {
    transacao(db, () => { repo.removerProjeto(db, String(req.params.id)); auditarAdm(req, `Projeto removido: ${req.params.id}`) })
    res.json({ ok: true })
  })
  app.put('/api/categorias/:nome', adm, (req, res) => {
    const c: CategoriaCfg = { nome: String(req.params.nome) as CategoriaCfg['nome'], exigeComprovante: !!req.body?.exigeComprovante, limiteDiario: Number(req.body?.limiteDiario) > 0 ? Number(req.body.limiteDiario) : undefined }
    transacao(db, () => { repo.salvarCategoria(db, c); auditarAdm(req, `Categoria alterada: ${c.nome}`) })
    res.json(c)
  })
  app.put('/api/politica', adm, (req, res) => {
    const valorKm = Number(req.body?.valorKm)
    if (!(valorKm > 0)) return res.status(422).json({ erro: 'Valor por km deve ser maior que zero.' })
    transacao(db, () => { repo.salvarValorKm(db, valorKm); auditarAdm(req, `Valor/km alterado para ${valorKm}`) })
    res.json(repo.lerPolitica(db))
  })

  // ------------------------------------------------------------ fluxo da viagem (regras do domínio compartilhado)
  const ctx = (req: Request): F.Ctx => {
    const u = req.usuario!
    return { ator: { id: u.id, nome: u.nome, perfil: u.perfil }, hoje: repo.hoje(db), agora: agora(), politica: repo.lerPolitica(db), categorias: repo.lerCategorias(db), novoId: (p) => `${p}${randomUUID().slice(0, 12)}` }
  }
  /** Grava o resultado de uma operação: viagem, notificações e auditoria, numa transação. */
  const persistir = (req: Request, r: F.Resultado) => transacao(db, () => {
    repo.salvarViagem(db, r.viagem)
    for (const a of r.avisos) repo.notificar(db, { id: `n${randomUUID().slice(0, 12)}`, para: a.para, texto: `${r.viagem.numero}: ${a.texto}`, viagemId: r.viagem.id, rota: a.rota, quando: agora(), lida: false })
    if (r.auditar) repo.auditar(db, agora(), req.usuario!, r.acao, r.viagem.numero)
    return r.viagem
  })
  const operar = (fn: (v: Viagem, c: F.Ctx, req: Request) => F.Resultado) => (req: Request, res: Response) => {
    const v = repo.lerViagem(db, String(req.params.id))
    if (!v || !podeVer(req.usuario!, v)) return res.status(404).json({ erro: 'Viagem não encontrada.' })
    res.json(persistir(req, fn(v, ctx(req), req)))
  }
  const nomeDe = (id: string) => repo.lerUsuario(db, id)?.nome ?? ''

  app.post('/api/viagens', (req, res) => {
    const c = ctx(req)
    const r = transacao(db, () => {
      const num = repo.proximoNumero(db)
      const resultado = F.criar(req.body as F.NovaViagem, c, { viagens: repo.lerViagens(db, { viajanteId: c.ator.id }), ...num })
      return persistir(req, resultado)
    })
    res.status(201).json(r)
  })
  app.put('/api/viagens/:id', operar((v, c, req) => F.reenviar(v, c, req.body as F.NovaViagem)))
  app.post('/api/viagens/:id/decisao', operar((v, c, req) => F.decidir(v, c, !!req.body?.aprovar, req.body?.comentario || undefined)))
  app.post('/api/viagens/:id/devolucao-ajuste', operar((v, c, req) => F.devolverParaAjuste(v, c, String(req.body?.comentario ?? ''))))
  app.post('/api/viagens/:id/cancelamento', operar((v, c, req) => F.cancelar(v, c, String(req.body?.motivo ?? ''))))
  app.put('/api/viagens/:id/reservas/:rid', operar((v, c, req) => F.salvarReserva(v, c, { ...(req.body as Reserva), id: String(req.params.rid) })))
  app.post('/api/viagens/:id/reservas/emissao', operar((v, c) => F.emitirReservas(v, c)))
  app.post('/api/viagens/:id/adiantamento', operar((v, c) => F.liberarAdiantamento(v, c)))
  app.post('/api/viagens/:id/inicio', operar((v, c) => F.iniciarViagem(v, c)))
  app.post('/api/viagens/:id/retorno', operar((v, c) => F.registrarRetorno(v, c)))
  app.post('/api/viagens/:id/despesas', upload.single('comprovante'), operar((v, c, req) => {
    const b = req.body as Record<string, string>
    return F.lancarDespesa(v, c, {
      categoria: b.categoria as F.NovaDespesa['categoria'], data: b.data, valor: Number(b.valor), descricao: b.descricao ?? '',
      km: b.km ? Number(b.km) : undefined, comprovante: req.file?.filename,
    })
  }))
  app.post('/api/viagens/:id/despesas/:did/comprovante', upload.single('comprovante'), operar((v, c, req) => {
    if (!req.file) throw new F.ErroRegra('Envie um arquivo PDF ou imagem (até 10 MB).')
    return F.anexarComprovante(v, c, String(req.params.did), req.file.filename)
  }))
  app.delete('/api/viagens/:id/despesas/:did', operar((v, c, req) => F.removerDespesa(v, c, String(req.params.did))))
  app.post('/api/viagens/:id/prestacao', operar((v, c) => F.enviarPrestacao(v, c, nomeDe(v.viajanteId))))
  app.post('/api/viagens/:id/conferencia', operar((v, c) => F.iniciarConferencia(v, c)))
  app.post('/api/viagens/:id/despesas/:did/conferencia', operar((v, c, req) =>
    F.conferir(v, c, String(req.params.did), req.body?.acao as AcaoConferencia, Number(req.body?.glosa) || 0, String(req.body?.justificativa ?? ''))))
  app.post('/api/viagens/:id/conferencia/conclusao', operar((v, c) => F.concluirConferencia(v, c)))
  app.post('/api/viagens/:id/acerto', operar((v, c) => F.confirmarDevolucao(v, c)))

  // ------------------------------------------------------------ demonstração (data simulada)
  if (op.demo) {
    app.post('/api/demo/avancar-dia', (_req, res) => {
      const d = new Date(repo.hoje(db) + 'T12:00:00Z')
      d.setUTCDate(d.getUTCDate() + 1)
      repo.definirParametro(db, 'hoje', d.toISOString().slice(0, 10))
      res.json({ hoje: repo.hoje(db) })
    })
  }

  // ------------------------------------------------------------ erros
  app.use('/api', (_req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }))
  app.use((e: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (e instanceof F.ErroRegra) return res.status(e.http).json({ erro: e.message })
    if (/constraint failed/i.test(e.message)) return res.status(409).json({ erro: 'Operação viola uma restrição do banco (registro em uso ou duplicado).' })
    console.error(e)
    res.status(500).json({ erro: 'Erro interno.' })
  })
  return app
}

export { abrirBanco }
