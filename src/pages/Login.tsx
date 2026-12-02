import { Eye, EyeOff, Loader2, Plane } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { PERFIS } from '../domain/tipos'
import { useStore } from '../store'
import { Alerta, Button, Field, inputCls } from '../components/ui'

export default function Login() {
  const { usuarios, entrar } = useStore()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [ver, setVer] = useState(false)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [esqueci, setEsqueci] = useState(false)

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    setErro('')
    setEsqueci(false)
    if (!email || !senha) return setErro('Informe e-mail e senha.')
    const u = usuarios.find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
    setCarregando(true)
    setTimeout(() => {
      setCarregando(false)
      if (!u) return setErro('E-mail não encontrado. Use um dos usuários de demonstração abaixo.')
      if (!u.ativo) return setErro('Acesso bloqueado: usuário inativo. Procure o administrador.')
      entrar(u.id)
      nav('/')
    }, 500)
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-navy-900 p-4">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl bg-white md:grid-cols-2">
        <div className="bg-navy-800 p-8 text-white">
          <Plane className="text-teal-500" size={32} aria-hidden />
          <h1 className="mt-4 text-[30px] leading-9 font-bold">SVD</h1>
          <p className="mt-1 text-[#B8CCDD]">Sistema de Viagens Corporativas e Reembolso de Despesas · Nexa Consultoria</p>
          <p className="mt-8 text-xs font-semibold text-[#9FB6C9]">USUÁRIOS DE DEMONSTRAÇÃO (qualquer senha entra)</p>
          <ul className="mt-2 space-y-1">
            {usuarios.slice(0, 9).map((u) => (
              <li key={u.id}><button onClick={() => { setEmail(u.email); setSenha('demo') }} className="w-full rounded-lg px-3 py-1.5 text-left text-sm hover:bg-navy-900">
                {u.nome} <span className="text-xs text-teal-500">· {PERFIS[u.perfil]}</span></button></li>
            ))}
          </ul>
        </div>
        <form onSubmit={enviar} className="space-y-4 p-8" noValidate>
          <h2 className="text-[22px] font-semibold">Entrar</h2>
          {params.get('estado') === 'expirada' && <Alerta tom="pendente">Sua sessão expirou. Entre novamente.</Alerta>}
          <Field label="E-mail"><input className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></Field>
          <Field label="Senha" erro={erro}>
            <div className="relative">
              <input className={inputCls + ' pr-10'} type={ver ? 'text' : 'password'} value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" />
              <button type="button" aria-label={ver ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setVer(!ver)} className="absolute top-2 right-2 rounded p-1 text-muted">{ver ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </div>
          </Field>
          <Button type="submit" className="w-full" disabled={carregando}>{carregando && <Loader2 className="animate-spin" size={16} />} {carregando ? 'Entrando…' : 'Entrar'}</Button>
          <button type="button" className="text-sm font-medium text-teal-700 underline" onClick={() => setEsqueci(true)}>Esqueci minha senha</button>
          {esqueci && <Alerta tom="andamento">No protótipo não há envio de e-mail. Em produção, o link de redefinição seria enviado para o e-mail informado.</Alerta>}
        </form>
      </div>
    </div>
  )
}
