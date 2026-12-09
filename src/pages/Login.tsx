import { Eye, EyeOff, Loader2, Plane } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { useStore } from '../store'
import { Alerta, Button, Field, inputCls } from '../components/ui'

/** Usuários do database/seed.sql (um por perfil). Senha de todos: SENHA_DEMO (ver README). */
const DEMO = [
  ['renata.alves@nexa.com.br', 'Renata Alves', 'Viajante'], ['carlos.menezes@nexa.com.br', 'Carlos Menezes', 'Gestor'],
  ['paula.rocha@nexa.com.br', 'Paula Rocha', 'Agente de viagens'], ['marcos.lima@nexa.com.br', 'Marcos Lima', 'Financeiro'],
  ['helena.duarte@nexa.com.br', 'Helena Duarte', 'Diretor financeiro'], ['admin@nexa.com.br', 'Admin Nexa', 'Administrador'],
  ['joao.pires@nexa.com.br', 'João Pires', 'Viajante (prestação atrasada)'],
]
const SENHA_DEMO = 'Svd@2026'

export default function Login() {
  const { entrar, erro: erroStore, limparErro } = useStore()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const token = params.get('token')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [ver, setVer] = useState(false)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [carregando, setCarregando] = useState(false)

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setErro(''); setAviso(''); limparErro()
    if (!email || !senha) return setErro('Informe e-mail e senha.')
    setCarregando(true)
    const ok = await entrar(email.trim(), senha)
    setCarregando(false)
    if (ok) nav('/')
    else setErro(useStore.getState().erro)
  }
  const esqueci = async () => {
    setErro(''); setAviso('')
    if (!email) return setErro('Informe seu e-mail para receber o link.')
    try {
      const r = await api<{ mensagem: string }>('POST', '/auth/esqueci', { email: email.trim() })
      setAviso(`${r.mensagem} (Demonstração: o "e-mail" aparece no console do servidor.)`)
    } catch (e) { setErro((e as Error).message) }
  }
  const redefinir = async (e: FormEvent) => {
    e.preventDefault()
    setErro('')
    try {
      await api('POST', '/auth/redefinir', { token, senha })
      setParams({}); setSenha(''); setAviso('Senha alterada. Entre com a nova senha.')
    } catch (e) { setErro((e as Error).message) }
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-navy-900 p-4">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl bg-white md:grid-cols-2">
        <div className="bg-navy-800 p-8 text-white">
          <Plane className="text-teal-500" size={32} aria-hidden />
          <h1 className="mt-4 text-[30px] leading-9 font-bold">SVD</h1>
          <p className="mt-1 text-[#B8CCDD]">Sistema de Viagens Corporativas e Reembolso de Despesas · Nexa Consultoria</p>
          <p className="mt-8 text-xs font-semibold text-[#9FB6C9]">USUÁRIOS DE TESTE (senha {SENHA_DEMO})</p>
          <ul className="mt-2 space-y-1">
            {DEMO.map(([e, nome, perfil]) => (
              <li key={e}><button type="button" onClick={() => { setEmail(e); setSenha(SENHA_DEMO) }} className="w-full rounded-lg px-3 py-1.5 text-left text-sm hover:bg-navy-900">
                {nome} <span className="text-xs text-teal-500">· {perfil}</span></button></li>
            ))}
          </ul>
        </div>
        {token ? (
          <form onSubmit={redefinir} className="space-y-4 p-8" noValidate>
            <h2 className="text-[22px] font-semibold">Nova senha</h2>
            <Field label="Nova senha" dica="Ao menos 8 caracteres, com letras e números." erro={erro}>
              <input className={inputCls} type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="new-password" />
            </Field>
            <Button type="submit" className="w-full">Salvar nova senha</Button>
          </form>
        ) : (
          <form onSubmit={enviar} className="space-y-4 p-8" noValidate>
            <h2 className="text-[22px] font-semibold">Entrar</h2>
            {erroStore.includes('expirou') && <Alerta tom="pendente">Sua sessão expirou. Entre novamente.</Alerta>}
            {aviso && <Alerta tom="andamento">{aviso}</Alerta>}
            <Field label="E-mail"><input className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></Field>
            <Field label="Senha" erro={erro}>
              <div className="relative">
                <input className={inputCls + ' pr-10'} type={ver ? 'text' : 'password'} value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" />
                <button type="button" aria-label={ver ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setVer(!ver)} className="absolute top-2 right-2 rounded p-1 text-muted">{ver ? <EyeOff size={18} /> : <Eye size={18} />}</button>
              </div>
            </Field>
            <Button type="submit" className="w-full" disabled={carregando}>{carregando && <Loader2 className="animate-spin" size={16} />} {carregando ? 'Entrando…' : 'Entrar'}</Button>
            <button type="button" className="text-sm font-medium text-teal-700 underline" onClick={() => void esqueci()}>Esqueci minha senha</button>
          </form>
        )}
      </div>
    </div>
  )
}
