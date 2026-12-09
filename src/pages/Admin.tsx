import { useState } from 'react'
import { NOMES_TELAS } from '../domain/permissoes'
import { PERFIS, type Perfil, type Usuario } from '../domain/tipos'
import { useStore } from '../store'
import { Alerta, Button, Card, Drawer, Field, inputCls, PageHeader, Tag } from '../components/ui'

const ABAS = [NOMES_TELAS.T02, NOMES_TELAS.T03, NOMES_TELAS.T04]
const PERMS: Record<Perfil, string> = {
  VIA: 'Solicitar viagens, lançar despesas, enviar prestação.', GES: 'Aprovar viagens da equipe (1ª alçada), relatórios do setor.',
  AGV: 'Registrar e emitir reservas.', FIN: 'Liberar adiantamento, conferir e fechar acerto.', DFI: '2ª alçada de aprovação e visão de custos.', ADM: 'Cadastros e políticas.',
}

export default function Admin() {
  const [aba, setAba] = useState(0)
  return (
    <>
      <PageHeader titulo="Administração" />
      <div className="mb-4 flex flex-wrap gap-2" role="tablist">{ABAS.map((a, i) => <button key={a} role="tab" aria-selected={i === aba} onClick={() => setAba(i)} className={`rounded-lg px-4 py-2 text-sm font-semibold ${i === aba ? 'bg-navy-900 text-white' : 'bg-white border border-linha'}`}>{a}</button>)}</div>
      {aba === 0 && <Usuarios />}
      {aba === 1 && <SetoresProjetos />}
      {aba === 2 && <Politicas />}
    </>
  )
}

function Usuarios() {
  const { usuarios, salvarUsuario, setores } = useStore()
  const [q, setQ] = useState('')
  const [fp, setFp] = useState('')
  const [ed, setEd] = useState<Usuario | null>(null)
  const [senha, setSenha] = useState('')
  const novo = !!ed && !usuarios.some((x) => x.id === ed.id)
  const duplicado = !!ed && usuarios.some((u) => u.id !== ed.id && u.email.trim().toLowerCase() === ed.email.trim().toLowerCase())
  const lista = usuarios.filter((u) => u.nome.toLowerCase().includes(q.toLowerCase()) && (!fp || u.perfil === fp))
  return (
    <>
      <div className="mb-3 flex flex-wrap gap-3">
        <input aria-label="Buscar usuário" className={inputCls + ' max-w-xs'} placeholder="Buscar por nome" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Perfil" className={inputCls + ' max-w-48'} value={fp} onChange={(e) => setFp(e.target.value)}><option value="">Todos os perfis</option>{(Object.keys(PERFIS) as Perfil[]).map((p) => <option key={p} value={p}>{PERFIS[p]}</option>)}</select>
        <Button onClick={() => setEd({ id: `u_${Date.now()}`, nome: '', email: '', perfil: 'VIA', setor: setores[0]?.nome ?? '', ativo: true })}>Novo usuário</Button>
      </div>
      <Card className="overflow-x-auto p-0"><table className="cards-mobile w-full text-sm"><thead><tr className="h-11 bg-[#F0F4F7] text-left text-xs font-semibold text-muted"><th className="px-4">Nome</th><th className="px-4">E-mail</th><th className="px-4">Perfil</th><th className="px-4">Setor</th><th className="px-4">Situação</th></tr></thead>
        <tbody>{lista.map((u) => <tr key={u.id} className="h-14 cursor-pointer border-b border-linha" onClick={() => setEd(u)}><td data-l="Nome" className="px-4 font-medium">{u.nome}</td><td data-l="E-mail" className="px-4">{u.email}</td><td data-l="Perfil" className="px-4"><Tag>{PERFIS[u.perfil]}</Tag></td><td data-l="Setor" className="px-4">{u.setor}</td><td data-l="Situação" className="px-4"><Tag tom={u.ativo ? 'ok' : 'cancelado'}>{u.ativo ? 'Ativo' : 'Inativo'}</Tag></td></tr>)}</tbody></table></Card>
      <Drawer aberto={!!ed} titulo={ed?.nome ? 'Editar usuário' : 'Novo usuário'} onFechar={() => setEd(null)}>
        {ed && <div className="space-y-3">
          <Field label="Nome"><input className={inputCls} value={ed.nome} onChange={(e) => setEd({ ...ed, nome: e.target.value })} /></Field>
          <Field label="E-mail"><input className={inputCls} value={ed.email} onChange={(e) => setEd({ ...ed, email: e.target.value })} /></Field>
          <Field label="Perfil"><select className={inputCls} value={ed.perfil} onChange={(e) => setEd({ ...ed, perfil: e.target.value as Perfil })}>{(Object.keys(PERFIS) as Perfil[]).map((p) => <option key={p} value={p}>{PERFIS[p]}</option>)}</select></Field>
          <Alerta tom="andamento" titulo={`Permissões de ${PERFIS[ed.perfil]}`}>{PERMS[ed.perfil]}</Alerta>
          <Field label="Setor"><select className={inputCls} value={ed.setor} onChange={(e) => setEd({ ...ed, setor: e.target.value })}>{setores.map((s) => <option key={s.id}>{s.nome}</option>)}</select></Field>
          <Field label="Gestor direto"><select className={inputCls} value={ed.gestorId ?? ''} onChange={(e) => setEd({ ...ed, gestorId: e.target.value || undefined })}><option value="">—</option>{usuarios.filter((x) => x.perfil === 'GES').map((g) => <option key={g.id} value={g.id}>{g.nome}</option>)}</select></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={ed.ativo} onChange={(e) => setEd({ ...ed, ativo: e.target.checked })} /> Ativo</label>
          <Field label={novo ? 'Senha inicial (obrigatória)' : 'Nova senha (deixe em branco para manter)'} dica="Ao menos 8 caracteres, com letras e números. Guardada com hash bcrypt.">
            <input type="password" autoComplete="new-password" className={inputCls} value={senha} onChange={(e) => setSenha(e.target.value)} /></Field>
          {duplicado && <Alerta tom="reprovado">Já existe um usuário com este e-mail.</Alerta>}
          <Button disabled={!ed.nome.trim() || !ed.email.trim() || duplicado || (novo && !senha)} onClick={async () => { if (await salvarUsuario(ed, senha)) { setEd(null); setSenha('') } }}>Salvar</Button>
        </div>}
      </Drawer>
    </>
  )
}

function SetoresProjetos() {
  const { setores, projetos, usuarios, viagens, removerSetor, removerProjeto } = useStore()
  const [msg, setMsg] = useState('')
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {msg && <div className="lg:col-span-2"><Alerta tom="pendente" titulo="Exclusão bloqueada">{msg}</Alerta></div>}
      <Card titulo="Setores"><ul className="divide-y divide-linha text-sm">{setores.map((s) => { const n = usuarios.filter((u) => u.setor === s.nome).length
        return <li key={s.id} className="flex items-center justify-between gap-2 py-2.5"><span><strong>{s.nome}</strong> <span className="text-muted">· gestor: {usuarios.find((u) => u.id === s.gestorId)?.nome ?? '—'} · <span className="num">{n}</span> pessoas</span></span>
          <Button variante="perigo" className="h-8 px-3 text-xs" onClick={() => n > 0 ? setMsg(`O setor ${s.nome} tem ${n} pessoa(s) vinculada(s).`) : removerSetor(s.id)}>Excluir</Button></li> })}</ul></Card>
      <Card titulo="Projetos / centros de custo"><ul className="divide-y divide-linha text-sm">{projetos.map((p) => { const n = viagens.filter((v) => v.projetoId === p.id).length
        return <li key={p.id} className="flex items-center justify-between gap-2 py-2.5"><span><strong className="num">{p.codigo}</strong> {p.nome} <span className="text-muted">· {p.cliente}</span> <Tag tom={p.ativo ? 'ok' : 'cancelado'}>{p.ativo ? 'Ativo' : 'Inativo'}</Tag></span>
          <Button variante="perigo" className="h-8 px-3 text-xs" onClick={() => n > 0 ? setMsg(`O projeto ${p.codigo} tem ${n} viagem(ns) vinculada(s).`) : removerProjeto(p.id)}>Excluir</Button></li> })}</ul></Card>
    </div>
  )
}

function Politicas() {
  const { categorias, politica, salvarCategoria, salvarPolitica } = useStore()
  const [i, setI] = useState(0)
  const c = categorias[i]
  const [km, setKm] = useState(String(politica.valorKm))
  const [sujo, setSujo] = useState(false)
  const [lim, setLim] = useState(String(c.limiteDiario ?? ''))
  const [comp, setComp] = useState(c.exigeComprovante)
  const escolher = (n: number) => { setI(n); setLim(String(categorias[n].limiteDiario ?? '')); setComp(categorias[n].exigeComprovante); setSujo(false) }
  return (
    <div className="grid gap-6 lg:grid-cols-[260px_1fr_320px]">
      <Card className="p-0"><ul className="divide-y divide-linha">{categorias.map((x, n) => <li key={x.nome}><button onClick={() => escolher(n)} aria-current={n === i} className={`w-full px-4 py-3 text-left text-sm hover:bg-ice-100 ${n === i ? 'bg-ice-100 font-semibold' : ''}`}>{x.nome}</button></li>)}</ul></Card>
      <Card titulo={c.nome}>
        <div className="space-y-3">
          {c.nome === 'Quilometragem' && <Field label="Valor por km (R$)"><input type="number" step="0.01" className={inputCls + ' num'} value={km} onChange={(e) => { setKm(e.target.value); setSujo(true) }} /></Field>}
          <Field label="Limite diário (R$)"><input type="number" className={inputCls + ' num'} value={lim} onChange={(e) => { setLim(e.target.value); setSujo(true) }} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={comp} onChange={(e) => { setComp(e.target.checked); setSujo(true) }} /> Exige comprovante</label>
          {sujo && <Alerta titulo="Alterações não salvas">Salve para aplicar.</Alerta>}
          <Button disabled={!sujo} onClick={async () => { const ok = await salvarCategoria({ ...c, exigeComprovante: comp, limiteDiario: lim ? Number(lim) : undefined }) && (c.nome !== 'Quilometragem' || await salvarPolitica(Number(km) || politica.valorKm)); if (ok) setSujo(false) }}>Salvar</Button>
        </div>
      </Card>
      <Card titulo="Regras vigentes">
        <ul className="space-y-2 text-sm"><li><strong>RN01</strong> Aéreo exige {politica.antecedenciaAereo} dias; senão, justificativa de urgência.</li><li><strong>RN02</strong> Acima de R$ {politica.limiteGestor.toLocaleString('pt-BR')} ou internacional: gestor e diretor financeiro.</li>
          <li><strong>RN04</strong> Adiantamento até 80% de alimentação + transporte local.</li><li><strong>RN05</strong> Prestação vence em {politica.prazoPrestacaoDiasUteis} dias úteis e bloqueia novas solicitações.</li><li><strong>RN09</strong> Quilometragem: R$ {politica.valorKm.toFixed(2).replace('.', ',')}/km.</li></ul>
      </Card>
    </div>
  )
}
