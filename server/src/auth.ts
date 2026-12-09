import { randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import type { Perfil, Usuario } from '@dominio/tipos'
import type { DB } from './db'
import * as repo from './repo'

const SEGREDO = process.env.SVD_JWT_SEGREDO ?? 'svd-dev-segredo-troque-no-env'
if (!process.env.SVD_JWT_SEGREDO && process.env.NODE_ENV === 'production') throw new Error('Defina SVD_JWT_SEGREDO no .env')
const VALIDADE = process.env.SVD_JWT_VALIDADE ?? '8h'

export const hashSenha = (senha: string) => bcrypt.hashSync(senha, 10)
export const senhaValida = (s: unknown): s is string => typeof s === 'string' && s.length >= 8 && /\d/.test(s) && /[A-Za-z]/.test(s)
export const REGRA_SENHA = 'A senha precisa de ao menos 8 caracteres, com letras e números.'

export function login(db: DB, email: string, senha: string): { token: string; usuario: Usuario } | { erro: string } {
  const r = repo.lerUsuarioComSenha(db, email ?? '')
  // Mesma mensagem para e-mail inexistente e senha errada: não revela quem tem conta.
  if (!r || !bcrypt.compareSync(senha ?? '', r.senhaHash)) return { erro: 'E-mail ou senha inválidos.' }
  if (!r.usuario.ativo) return { erro: 'Acesso bloqueado: usuário inativo. Procure o administrador.' }
  const token = jwt.sign({ perfil: r.usuario.perfil }, SEGREDO, { subject: r.usuario.id, expiresIn: VALIDADE as jwt.SignOptions['expiresIn'] })
  return { token, usuario: r.usuario }
}

declare module 'express-serve-static-core' {
  interface Request { usuario?: Usuario }
}

/** Valida o JWT e recarrega o usuário do banco (perfil e situação sempre atuais). */
export const autenticar = (db: DB) => (req: Request, res: Response, next: NextFunction) => {
  const [tipo, token] = (req.headers.authorization ?? '').split(' ')
  if (tipo !== 'Bearer' || !token) return res.status(401).json({ erro: 'Faça login.' })
  try {
    const { sub } = jwt.verify(token, SEGREDO) as jwt.JwtPayload
    const u = sub ? repo.lerUsuario(db, sub) : undefined
    if (!u || !u.ativo) return res.status(401).json({ erro: 'Sessão inválida.' })
    req.usuario = u
    next()
  } catch {
    res.status(401).json({ erro: 'Sessão expirada. Entre novamente.' })
  }
}

export const exigirPerfil = (...perfis: Perfil[]) => (req: Request, res: Response, next: NextFunction) =>
  perfis.includes(req.usuario!.perfil) ? next() : res.status(403).json({ erro: 'Ação não permitida para o seu perfil.' })

/** Recuperação de senha: gera token de uso único (1 h). O "e-mail" é simulado no console. */
export function solicitarRedefinicao(db: DB, email: string, urlFront: string) {
  const r = repo.lerUsuarioComSenha(db, email ?? '')
  if (!r || !r.usuario.ativo) return
  const token = randomBytes(24).toString('hex')
  repo.criarTokenSenha(db, token, r.usuario.id, new Date(Date.now() + 3600_000).toISOString())
  console.log(`\n[e-mail simulado] Para: ${r.usuario.email}\nAssunto: Redefinição de senha do SVD\nLink: ${urlFront}/login?token=${token}\n(válido por 1 hora)\n`)
  return token
}

export function redefinirSenha(db: DB, token: string, senha: string): string | undefined {
  if (!senhaValida(senha)) return REGRA_SENHA
  const id = repo.consumirTokenSenha(db, token ?? '', new Date().toISOString())
  if (!id) return 'Link inválido ou expirado. Peça um novo.'
  repo.trocarSenha(db, id, hashSenha(senha))
}
