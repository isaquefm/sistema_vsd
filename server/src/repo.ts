/** Leitura e gravação das entidades: converte linhas do banco nos tipos do domínio compartilhado. */
import { POLITICA, type Politica } from '@dominio/politica'
import type {
  Auditoria, Categoria, CategoriaCfg, Despesa, Notificacao, Perfil, Projeto, Reserva, Setor, Status, Transporte, Usuario, Viagem,
} from '@dominio/tipos'
import { v, type DB } from './db'

type Linha = Record<string, unknown>
const s = (x: unknown) => x as string
const n = (x: unknown) => Number(x)
const opt = <T>(x: unknown) => (x === null || x === undefined ? undefined : (x as T))
const all = (db: DB, q: string, ...p: (string | number | null)[]) => db.prepare(q).all(...p) as Linha[]
const get = (db: DB, q: string, ...p: (string | number | null)[]) => db.prepare(q).get(...p) as Linha | undefined
const run = (db: DB, q: string, ...p: unknown[]) => db.prepare(q).run(...p.map(v))

// ---------------------------------------------------------------- parâmetros
export const parametro = (db: DB, chave: string) => opt<string>(get(db, 'SELECT valor FROM parametros WHERE chave = ?', chave)?.valor)
export const definirParametro = (db: DB, chave: string, valor: string) =>
  run(db, 'INSERT INTO parametros (chave, valor) VALUES (?, ?) ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor', chave, valor)
/** Data de referência: a data simulada da demonstração, se houver; senão a data de hoje. */
export const hoje = (db: DB) => parametro(db, 'hoje') ?? new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
export function proximoNumero(db: DB): { id: string; numero: string } {
  const seq = Number(parametro(db, 'seq') ?? '1')
  definirParametro(db, 'seq', String(seq + 1))
  return { id: `v${seq}`, numero: `VG-${hoje(db).slice(0, 4)}-${String(seq).padStart(5, '0')}` }
}

// ---------------------------------------------------------------- cadastros
const usuario = (r: Linha): Usuario => ({
  id: s(r.id), nome: s(r.nome), email: s(r.email), perfil: s(r.perfil) as Perfil, setor: s(r.setor), gestorId: opt(r.gestor_id), ativo: !!r.ativo,
})
const SQL_USUARIO = 'SELECT u.*, s.nome AS setor FROM usuarios u JOIN setores s ON s.id = u.setor_id'
export const lerUsuarios = (db: DB) => all(db, `${SQL_USUARIO} ORDER BY u.rowid`).map(usuario)
export const lerUsuario = (db: DB, id: string) => { const r = get(db, `${SQL_USUARIO} WHERE u.id = ?`, id); return r && usuario(r) }
export function lerUsuarioComSenha(db: DB, email: string) {
  const r = get(db, `${SQL_USUARIO} WHERE u.email = ?`, email.trim())
  return r && { usuario: usuario(r), senhaHash: s(r.senha_hash) }
}
export function salvarUsuario(db: DB, u: Usuario, senhaHash?: string) {
  const setor = get(db, 'SELECT id FROM setores WHERE nome = ?', u.setor)
  if (!setor) throw new Error(`Setor inexistente: ${u.setor}`)
  const existe = !!get(db, 'SELECT 1 FROM usuarios WHERE id = ?', u.id)
  if (existe) {
    run(db, 'UPDATE usuarios SET nome = ?, email = ?, perfil = ?, setor_id = ?, gestor_id = ?, ativo = ? WHERE id = ?', u.nome, u.email, u.perfil, s(setor.id), u.gestorId, u.ativo, u.id)
    if (senhaHash) run(db, 'UPDATE usuarios SET senha_hash = ? WHERE id = ?', senhaHash, u.id)
  } else {
    if (!senhaHash) throw new Error('Informe a senha inicial do novo usuário.')
    run(db, 'INSERT INTO usuarios (id, nome, email, senha_hash, perfil, setor_id, gestor_id, ativo) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', u.id, u.nome, u.email, senhaHash, u.perfil, s(setor.id), u.gestorId, u.ativo)
  }
}
export const trocarSenha = (db: DB, usuarioId: string, hash: string) => run(db, 'UPDATE usuarios SET senha_hash = ? WHERE id = ?', hash, usuarioId)

export const lerSetores = (db: DB): Setor[] => all(db, 'SELECT * FROM setores ORDER BY rowid').map((r) => ({ id: s(r.id), nome: s(r.nome), gestorId: opt(r.gestor_id) }))
export const salvarSetor = (db: DB, x: Setor) =>
  run(db, 'INSERT INTO setores (id, nome, gestor_id) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET nome = excluded.nome, gestor_id = excluded.gestor_id', x.id, x.nome, x.gestorId)
export const removerSetor = (db: DB, id: string) => run(db, 'DELETE FROM setores WHERE id = ?', id)

export const lerProjetos = (db: DB): Projeto[] =>
  all(db, 'SELECT * FROM projetos ORDER BY rowid').map((r) => ({ id: s(r.id), codigo: s(r.codigo), nome: s(r.nome), cliente: s(r.cliente), ativo: !!r.ativo }))
export const salvarProjeto = (db: DB, p: Projeto) =>
  run(db, `INSERT INTO projetos (id, codigo, nome, cliente, ativo) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (id) DO UPDATE SET codigo = excluded.codigo, nome = excluded.nome, cliente = excluded.cliente, ativo = excluded.ativo`, p.id, p.codigo, p.nome, p.cliente, p.ativo)
export const removerProjeto = (db: DB, id: string) => run(db, 'DELETE FROM projetos WHERE id = ?', id)

export const lerCategorias = (db: DB): CategoriaCfg[] =>
  all(db, 'SELECT * FROM categorias ORDER BY rowid').map((r) => ({ nome: s(r.nome) as Categoria, exigeComprovante: !!r.exige_comprovante, limiteDiario: opt<number>(r.limite_diario) }))
export const salvarCategoria = (db: DB, c: CategoriaCfg) =>
  run(db, 'UPDATE categorias SET exige_comprovante = ?, limite_diario = ? WHERE nome = ?', c.exigeComprovante, c.limiteDiario ?? null, c.nome)

export function lerPolitica(db: DB): Politica {
  const r = get(db, 'SELECT * FROM politica WHERE id = 1')!
  return {
    valorKm: n(r.valor_km), limiteGestor: n(r.limite_gestor), antecedenciaAereo: n(r.antecedencia_aereo), prazoPrestacaoDiasUteis: n(r.prazo_prestacao_dias_uteis),
    percAdiantamento: n(r.perc_adiantamento), diaria: n(r.diaria), diariaIntl: n(r.diaria_intl), alimentacaoDia: n(r.alimentacao_dia),
    alimentacaoDiaIntl: n(r.alimentacao_dia_intl), transporteLocalDia: n(r.transporte_local_dia),
    passagem: { aereo: n(r.passagem_aereo), rodoviario: n(r.passagem_rodoviario), carro: n(r.passagem_carro) }, passagemIntl: n(r.passagem_intl),
    // colunas novas: bancos criados antes delas usam o padrão da política
    folgaDespesaDias: r.folga_despesa_dias == null ? POLITICA.folgaDespesaDias : n(r.folga_despesa_dias),
    prazoAprovacaoDiasUteis: r.prazo_aprovacao_dias_uteis == null ? POLITICA.prazoAprovacaoDiasUteis : n(r.prazo_aprovacao_dias_uteis),
    toleranciaReserva: r.tolerancia_reserva == null ? POLITICA.toleranciaReserva : n(r.tolerancia_reserva),
  }
}
export const salvarValorKm = (db: DB, valorKm: number) => run(db, 'UPDATE politica SET valor_km = ? WHERE id = 1', valorKm)

// ---------------------------------------------------------------- viagens
function montarViagem(db: DB, r: Linha): Viagem {
  const id = s(r.id)
  return {
    id, numero: s(r.numero), viajanteId: s(r.viajante_id), projetoId: s(r.projeto_id), motivo: s(r.motivo), internacional: !!r.internacional,
    noites: n(r.noites), comAlimentacao: !!r.com_alimentacao, comTransporteLocal: !!r.com_transporte_local,
    estimativa: { passagem: n(r.est_passagem), hospedagem: n(r.est_hospedagem), alimentacao: n(r.est_alimentacao), transporteLocal: n(r.est_transporte_local), total: n(r.est_total) },
    adiantamentoSolicitado: n(r.adiantamento_solicitado), adiantamentoLiberado: n(r.adiantamento_liberado), justificativaUrgencia: opt(r.justificativa_urgencia),
    status: s(r.status) as Status, dataRetorno: opt(r.data_retorno), criadaEm: s(r.criada_em),
    trechos: all(db, 'SELECT * FROM trechos WHERE viagem_id = ? ORDER BY ordem', id).map((t) => ({ id: s(t.id), origem: s(t.origem), destino: s(t.destino), data: s(t.data), transporte: s(t.transporte) as Transporte })),
    reservas: all(db, 'SELECT * FROM reservas WHERE viagem_id = ? ORDER BY rowid', id).map((x): Reserva => ({
      id: s(x.id), tipo: s(x.tipo) as Reserva['tipo'], descricao: s(x.descricao), fornecedor: s(x.fornecedor), localizador: s(x.localizador),
      valor: n(x.valor), estimado: n(x.estimado), voucher: opt(x.voucher), emitida: !!x.emitida, justificativa: opt(x.justificativa),
    })),
    despesas: all(db, 'SELECT * FROM despesas WHERE viagem_id = ? ORDER BY ordem', id).map((d): Despesa => ({
      id: s(d.id), categoria: s(d.categoria) as Categoria, data: s(d.data), valor: n(d.valor), descricao: s(d.descricao), comprovante: opt(d.comprovante),
      km: opt<number>(d.km), situacao: s(d.situacao) as Despesa['situacao'], aceito: n(d.aceito), glosa: n(d.glosa), glosaAutomatica: n(d.glosa_automatica), justificativa: opt(d.justificativa),
    })),
    historico: all(db, 'SELECT * FROM eventos WHERE viagem_id = ? ORDER BY id', id).map((e) => ({ quando: s(e.quando), quem: s(e.quem), perfil: s(e.perfil), decisao: s(e.decisao), comentario: opt(e.comentario) })),
  }
}
export const lerViagem = (db: DB, id: string) => { const r = get(db, 'SELECT * FROM viagens WHERE id = ?', id); return r && montarViagem(db, r) }
export function lerViagens(db: DB, filtro?: { viajanteId?: string }): Viagem[] {
  const rows = filtro?.viajanteId ? all(db, 'SELECT * FROM viagens WHERE viajante_id = ? ORDER BY criada_em DESC, id DESC', filtro.viajanteId) : all(db, 'SELECT * FROM viagens ORDER BY criada_em DESC, id DESC')
  return rows.map((r) => montarViagem(db, r))
}

/** Grava a viagem inteira (agregado): linha principal, filhos e só os eventos novos do histórico. */
export function salvarViagem(db: DB, x: Viagem) {
  const e = x.estimativa
  run(db, `INSERT INTO viagens (id, numero, viajante_id, projeto_id, motivo, internacional, noites, com_alimentacao, com_transporte_local,
      est_passagem, est_hospedagem, est_alimentacao, est_transporte_local, est_total, adiantamento_solicitado, adiantamento_liberado,
      justificativa_urgencia, status, data_retorno, criada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (id) DO UPDATE SET projeto_id = excluded.projeto_id, motivo = excluded.motivo, internacional = excluded.internacional,
      noites = excluded.noites, com_alimentacao = excluded.com_alimentacao, com_transporte_local = excluded.com_transporte_local,
      est_passagem = excluded.est_passagem, est_hospedagem = excluded.est_hospedagem, est_alimentacao = excluded.est_alimentacao,
      est_transporte_local = excluded.est_transporte_local, est_total = excluded.est_total, adiantamento_solicitado = excluded.adiantamento_solicitado,
      adiantamento_liberado = excluded.adiantamento_liberado, justificativa_urgencia = excluded.justificativa_urgencia, status = excluded.status,
      data_retorno = excluded.data_retorno`,
  x.id, x.numero, x.viajanteId, x.projetoId, x.motivo, x.internacional, x.noites, x.comAlimentacao, x.comTransporteLocal,
  e.passagem, e.hospedagem, e.alimentacao, e.transporteLocal, e.total, x.adiantamentoSolicitado, x.adiantamentoLiberado,
  x.justificativaUrgencia, x.status, x.dataRetorno, x.criadaEm)
  for (const t of ['trechos', 'reservas', 'despesas']) run(db, `DELETE FROM ${t} WHERE viagem_id = ?`, x.id)
  x.trechos.forEach((t, i) => run(db, 'INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES (?, ?, ?, ?, ?, ?, ?)', t.id, x.id, i, t.origem, t.destino, t.data, t.transporte))
  for (const r of x.reservas)
    run(db, 'INSERT INTO reservas (id, viagem_id, tipo, descricao, fornecedor, localizador, valor, estimado, voucher, emitida, justificativa) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      r.id, x.id, r.tipo, r.descricao, r.fornecedor, r.localizador, r.valor, r.estimado, r.voucher, r.emitida, r.justificativa)
  x.despesas.forEach((d, i) => run(db, `INSERT INTO despesas (id, viagem_id, ordem, categoria, data, valor, descricao, comprovante, km, situacao, aceito, glosa, glosa_automatica, justificativa)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, d.id, x.id, i, d.categoria, d.data, d.valor, d.descricao, d.comprovante, d.km, d.situacao, d.aceito, d.glosa, d.glosaAutomatica ?? 0, d.justificativa))
  const gravados = n(get(db, 'SELECT COUNT(*) AS c FROM eventos WHERE viagem_id = ?', x.id)!.c)
  for (const h of x.historico.slice(gravados))
    run(db, 'INSERT INTO eventos (viagem_id, quando, quem, perfil, decisao, comentario) VALUES (?, ?, ?, ?, ?, ?)', x.id, h.quando, h.quem, h.perfil, h.decisao, h.comentario)
}

// ---------------------------------------------------------------- notificações e auditoria
export const notificar = (db: DB, x: Notificacao) =>
  run(db, 'INSERT INTO notificacoes (id, para, texto, viagem_id, rota, quando, lida) VALUES (?, ?, ?, ?, ?, ?, ?)', x.id, x.para, x.texto, x.viagemId, x.rota, x.quando, x.lida)
export const lerNotificacoes = (db: DB, para: string[]): Notificacao[] =>
  all(db, `SELECT * FROM notificacoes WHERE para IN (${para.map(() => '?').join(', ')}) ORDER BY quando DESC, rowid DESC`, ...para).map((r) => ({
    id: s(r.id), para: s(r.para), texto: s(r.texto), viagemId: s(r.viagem_id), rota: s(r.rota), quando: s(r.quando), lida: !!r.lida,
  }))
export const marcarLidas = (db: DB, para: string[]) => run(db, `UPDATE notificacoes SET lida = 1 WHERE para IN (${para.map(() => '?').join(', ')})`, ...para)

export const auditar = (db: DB, quando: string, usuario: { id: string; nome: string } | null, acao: string, viagem?: string) =>
  run(db, 'INSERT INTO auditoria (quando, usuario_id, quem, acao, viagem) VALUES (?, ?, ?, ?, ?)', quando, usuario?.id, usuario?.nome ?? 'sistema', acao, viagem)
export const lerAuditoria = (db: DB, limite = 500): Auditoria[] =>
  all(db, 'SELECT * FROM auditoria ORDER BY id DESC LIMIT ?', limite).map((r) => ({ quando: s(r.quando), quem: s(r.quem), acao: s(r.acao), viagem: opt(r.viagem) }))

// ---------------------------------------------------------------- recuperação de senha
export const criarTokenSenha = (db: DB, token: string, usuarioId: string, expiraEm: string) =>
  run(db, 'INSERT INTO tokens_senha (token, usuario_id, expira_em) VALUES (?, ?, ?)', token, usuarioId, expiraEm)
export function consumirTokenSenha(db: DB, token: string, agora: string): string | undefined {
  const r = get(db, 'SELECT * FROM tokens_senha WHERE token = ? AND usado = 0 AND expira_em > ?', token, agora)
  if (!r) return undefined
  run(db, 'UPDATE tokens_senha SET usado = 1 WHERE token = ?', token)
  return s(r.usuario_id)
}
