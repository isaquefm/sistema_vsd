import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { brl } from '../domain/formato'
import { csvCustosPorCliente, custoPorCliente, custoPorProjeto, custoViagem, prestacaoVencida, totalAceito, totalGlosado } from '../domain/regras'
import { useStore } from '../store'
import { Button, Card, EmptyState, inputCls, KpiCard, PageHeader, StatusBadge } from '../components/ui'
import { Download } from 'lucide-react'
import { Link } from 'react-router-dom'

const CORES = ['#24A6A0', '#1D3C59', '#D9A441', '#3478C5', '#8FA3B5', '#C94C4C']

export default function Painel() {
  const { viagens, projetos, usuarios, hoje } = useStore()
  const [proj, setProj] = useState('')
  const [setor, setSetor] = useState('')
  const [foco, setFoco] = useState<string | null>(null)
  const dados = useMemo(() => viagens.filter((v) => v.status !== 'cancelada' && (!proj || v.projetoId === proj) && (!setor || usuarios.find((u) => u.id === v.viajanteId)?.setor === setor)), [viagens, proj, setor, usuarios])
  const real = custoViagem
  const porProjeto = custoPorProjeto(dados, projetos).map((p) => ({ ...p, nome: p.codigo })).filter((p) => p.viagens > 0)
  const porCliente = custoPorCliente(dados, projetos).filter((c) => c.viagens > 0)
  const exportarCsv = () => {
    const blob = new Blob(['﻿' + csvCustosPorCliente(porCliente)], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob); a.download = `custos-por-cliente-${hoje}.csv`; a.click()
    URL.revokeObjectURL(a.href)
  }
  const porCat: Record<string, number> = {}
  dados.forEach((v) => v.despesas.forEach((d) => { porCat[d.categoria] = (porCat[d.categoria] ?? 0) + d.valor }))
  const rosca = Object.entries(porCat).map(([name, value]) => ({ name, value }))
  const lista = foco ? dados.filter((v) => v.projetoId === foco) : []
  const kpi = {
    total: dados.reduce((s, v) => s + real(v), 0), aprovado: dados.reduce((s, v) => s + totalAceito(v), 0),
    estimado: dados.reduce((s, v) => s + v.estimativa.total, 0), glosa: dados.reduce((s, v) => s + totalGlosado(v), 0),
    atrasadas: viagens.filter((v) => prestacaoVencida(v, hoje)).length,
  }
  return (
    <>
      <PageHeader titulo="Painel de custos" sub="Estimado × realizado por projeto." />
      <div className="mb-4 flex flex-wrap gap-3">
        <select aria-label="Projeto" className={inputCls + ' max-w-56'} value={proj} onChange={(e) => setProj(e.target.value)}><option value="">Todos os projetos</option>{projetos.map((p) => <option key={p.id} value={p.id}>{p.codigo} {p.nome}</option>)}</select>
        <select aria-label="Setor" className={inputCls + ' max-w-56'} value={setor} onChange={(e) => setSetor(e.target.value)}><option value="">Todos os setores</option>{['Projetos', 'Comercial', 'Logística', 'Financeiro', 'Diretoria'].map((s) => <option key={s}>{s}</option>)}</select>
      </div>
      {dados.length === 0 ? <EmptyState titulo="Sem dados" texto="Ajuste os filtros." /> : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <KpiCard destaque rotulo="Custo total" valor={brl(kpi.total)} /><KpiCard rotulo="Aprovado" valor={brl(kpi.aprovado)} /><KpiCard rotulo="Estimado" valor={brl(kpi.estimado)} />
            <KpiCard rotulo="Glosas" valor={brl(kpi.glosa)} /><KpiCard rotulo="Prestações atrasadas" valor={String(kpi.atrasadas)} />
          </div>
          <Card titulo="Estimado × realizado por projeto" acao={<span className="text-xs text-muted">Clique numa barra para ver as viagens</span>}>
            <div className="h-80" role="img" aria-label="Gráfico de barras estimado versus realizado por projeto">
              <ResponsiveContainer><BarChart data={porProjeto}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="nome" /><YAxis tickFormatter={(v) => `${v / 1000}k`} /><Tooltip formatter={(v) => brl(Number(v))} /><Legend />
                <Bar dataKey="estimado" name="Estimado" fill="#8FA3B5" onClick={(d) => setFoco((d as unknown as { id: string }).id)} cursor="pointer" />
                <Bar dataKey="realizado" name="Realizado" fill="#24A6A0" onClick={(d) => setFoco((d as unknown as { id: string }).id)} cursor="pointer" /></BarChart></ResponsiveContainer>
            </div>
          </Card>
          {foco && <Card titulo={`Viagens do projeto ${projetos.find((p) => p.id === foco)?.codigo}`}><ul className="divide-y divide-linha text-sm">{lista.map((v) => <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><Link className="num font-semibold text-teal-700 underline" to={`/viagens/${v.id}`}>{v.numero}</Link><span className="num">{brl(real(v))}</span><StatusBadge status={v.status} /></li>)}</ul></Card>}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card titulo="Por categoria">
              <div className="h-64">{rosca.length ? <ResponsiveContainer><PieChart><Pie data={rosca} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90}>{rosca.map((_, i) => <Cell key={i} fill={CORES[i % CORES.length]} />)}</Pie><Tooltip formatter={(v) => brl(Number(v))} /><Legend /></PieChart></ResponsiveContainer> : <p className="py-10 text-center text-sm text-muted">Sem despesas lançadas.</p>}</div>
            </Card>
            <Card titulo="Ranking de projetos">
              <ol className="space-y-2 text-sm">{[...porProjeto].sort((a, b) => b.realizado - a.realizado).map((p, i) => <li key={p.id} className="flex justify-between"><span>{i + 1}. {p.nome} {projetos.find((x) => x.id === p.id)?.nome}</span><span className="num font-semibold">{brl(p.realizado)}</span></li>)}</ol>
            </Card>
          </div>
          <Card titulo="Custos reembolsáveis por cliente" acao={<Button variante="secundario" onClick={exportarCsv}><Download size={16} /> Exportar CSV</Button>}>
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead><tr className="h-10 bg-[#F0F4F7] text-left text-xs font-semibold text-muted"><th className="px-3">Cliente</th><th className="px-3 text-right">Projetos</th><th className="px-3 text-right">Viagens</th><th className="px-3 text-right">Estimado</th><th className="px-3 text-right">Realizado</th></tr></thead>
              <tbody>{porCliente.map((c) => <tr key={c.cliente} className="h-11 border-b border-linha"><td className="px-3">{c.cliente}</td><td className="num px-3 text-right">{c.projetos}</td><td className="num px-3 text-right">{c.viagens}</td><td className="num px-3 text-right">{brl(c.estimado)}</td><td className="num px-3 text-right font-semibold">{brl(c.realizado)}</td></tr>)}</tbody>
            </table></div>
            <p className="mt-2 text-xs text-muted">Realizado = reservas emitidas + despesas aceitas (ou lançadas, se ainda não conferidas). Despesas pessoais e viagens canceladas não entram.</p>
          </Card>
        </div>
      )}
    </>
  )
}
