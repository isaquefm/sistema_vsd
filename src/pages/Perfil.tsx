import { useState, type FormEvent } from 'react'
import { api } from '../api'
import { MENU, ROTULOS } from '../domain/permissoes'
import { PERFIS } from '../domain/tipos'
import { useStore, useUsuario } from '../store'
import { Alerta, Button, Card, Field, inputCls, PageHeader, Tag } from '../components/ui'

/** Tela de perfil: dados do usuário logado, o que o perfil pode fazer e troca de senha. */
export default function Perfil() {
  const u = useUsuario()!
  const { usuarios, viagens } = useStore()
  const [atual, setAtual] = useState('')
  const [nova, setNova] = useState('')
  const [repete, setRepete] = useState('')
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState(false)
  const gestor = usuarios.find((x) => x.id === u.gestorId)
  const minhas = viagens.filter((v) => v.viajanteId === u.id)

  const trocar = async (e: FormEvent) => {
    e.preventDefault()
    setErro(''); setOk(false)
    if (nova !== repete) return setErro('A confirmação não confere com a nova senha.')
    try {
      await api('POST', '/eu/senha', { atual, nova })
      setOk(true); setAtual(''); setNova(''); setRepete('')
    } catch (e) { setErro((e as Error).message) }
  }

  return (
    <>
      <PageHeader titulo="Meu perfil" sub="Seus dados de acesso e o que o seu perfil pode fazer no SVD." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card titulo="Dados">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-muted">Nome</dt><dd className="font-medium">{u.nome}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">E-mail</dt><dd>{u.email}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Perfil</dt><dd><Tag>{PERFIS[u.perfil]}</Tag></dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Setor</dt><dd>{u.setor}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Gestor direto</dt><dd>{gestor?.nome ?? '—'}</dd></div>
            {minhas.length > 0 && <div className="flex justify-between gap-3"><dt className="text-muted">Minhas viagens</dt><dd className="num">{minhas.length}</dd></div>}
          </dl>
          <p className="mt-4 text-xs font-semibold text-muted">ACESSO DO PERFIL</p>
          <ul className="mt-1 flex flex-wrap gap-2">{MENU[u.perfil].map((m) => <li key={m.item}><Tag tom="andamento">{m.rotulo ?? ROTULOS[m.item]}</Tag></li>)}</ul>
          <p className="mt-3 text-xs text-muted">Para mudar nome, setor ou perfil, fale com o administrador.</p>
        </Card>
        <Card titulo="Trocar senha">
          <form onSubmit={trocar} className="space-y-3" noValidate>
            {ok && <Alerta tom="ok">Senha alterada.</Alerta>}
            <Field label="Senha atual"><input type="password" autoComplete="current-password" className={inputCls} value={atual} onChange={(e) => setAtual(e.target.value)} /></Field>
            <Field label="Nova senha" dica="Ao menos 8 caracteres, com letras e números."><input type="password" autoComplete="new-password" className={inputCls} value={nova} onChange={(e) => setNova(e.target.value)} /></Field>
            <Field label="Confirme a nova senha" erro={erro}><input type="password" autoComplete="new-password" className={inputCls} value={repete} onChange={(e) => setRepete(e.target.value)} /></Field>
            <Button type="submit" disabled={!atual || !nova}>Salvar nova senha</Button>
          </form>
        </Card>
      </div>
    </>
  )
}
