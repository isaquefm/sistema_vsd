import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { brl, dataBR, somaDias } from '../domain/formato'
import { calcularKm, dataIda, dataVolta, erroDataDespesa, foraDoPeriodo, diasUteisApos, despesasSemComprovante, exigeComprovante, podeEnviarPrestacao, totalLancado } from '../domain/regras'
import type { Categoria } from '../domain/tipos'
import { AnexarComprovante } from '../components/Comprovante'
import { useStore, useUsuario } from '../store'
import { Alerta, Button, Card, DeadlineProgress, EmptyState, ExpenseTable, Field, FinancialSummary, inputCls, PageHeader, StatusBadge, Tag, TripHeader, useConfirmacao } from '../components/ui'

const CATS: Categoria[] = ['Passagem aérea', 'Hospedagem', 'Alimentação', 'Transporte local', 'Outros', 'Despesa pessoal']

export default function Despesas() {
  const [p] = useSearchParams()
  return <Prestacao key={p.get('v') ?? ''} /> // trocar de viagem limpa o formulário
}

function Prestacao() {
  const u = useUsuario()!
  const { viagens, hoje, politica, categorias, lancarDespesa, removerDespesa, anexarComprovante, enviarPrestacao } = useStore()
  const [params, setParams] = useSearchParams()
  const nav = useNavigate()
  const minhas = viagens.filter((v) => v.viajanteId === u.id && ['aguardando_prestacao', 'devolvida', 'prestacao_enviada', 'em_conferencia', 'aguardando_acerto', 'encerrada'].includes(v.status))
  const sel = minhas.find((v) => v.id === params.get('v')) ?? minhas.find((v) => ['aguardando_prestacao', 'devolvida'].includes(v.status)) ?? minhas[0]
  const [cat, setCat] = useState<Categoria>('Alimentação')
  // data sugerida: hoje, ou a volta se a viagem já terminou (o período aceito vem da política)
  const [data, setData] = useState(() => (sel && dataVolta(sel) < hoje ? dataVolta(sel) : hoje))
  const [valor, setValor] = useState('')
  const [desc, setDesc] = useState('')
  const [arq, setArq] = useState<File | null>(null)
  const [km, setKm] = useState('')
  const [erro, setErro] = useState('')
  const marcarFormSujo = useStore((s) => s.marcarFormSujo)
  const sujo = !!(valor || desc.trim() || km || arq)
  useEffect(() => { marcarFormSujo(sujo) }, [sujo, marcarFormSujo])
  useEffect(() => () => marcarFormSujo(false), [marcarFormSujo])
  const conf = useConfirmacao()
  if (!sel) return (<><PageHeader titulo="Prestação de contas" /><EmptyState titulo="Nada pendente" texto="Quando você registrar o retorno de uma viagem, a prestação aparece aqui." /></>)
  const editavel = sel.status === 'aguardando_prestacao' || sel.status === 'devolvida'
  const usados = sel.dataRetorno ? diasUteisApos(sel.dataRetorno, hoje) : 0
  const faltam = despesasSemComprovante(sel, categorias).length
  const limiteCat = categorias.find((c) => c.nome === cat)?.limiteDiario
  const kmExigeComp = exigeComprovante('Quilometragem', categorias)

  const erroData = erroDataDespesa(data, sel, hoje, politica)
  const dataMin = somaDias(dataIda(sel), -politica.folgaDespesaDias)
  const dataMax = [hoje, somaDias(dataVolta(sel), politica.folgaDespesaDias)].sort()[0]
  const lancar = async () => {
    if (erroData) return setErro(erroData)
    const v = Number(valor)
    if (!v || v <= 0) return setErro('Informe um valor maior que zero.')
    if (!desc.trim()) return setErro('Descreva a despesa.')
    if (!arq && exigeComprovante(cat, categorias)) return setErro(`Anexe o comprovante (obrigatório para ${cat}).`)
    if (await lancarDespesa(sel.id, { categoria: cat, data, valor: v, descricao: desc.trim() }, arq ?? undefined)) { setValor(''); setDesc(''); setArq(null); setErro('') }
  }
  const lancarKm = async () => {
    if (erroData) return setErro(erroData)
    const k = Number(km)
    if (!k || k <= 0) return setErro('Informe os quilômetros.')
    if (!arq && kmExigeComp) return setErro('Anexe o comprovante (obrigatório para Quilometragem).')
    if (await lancarDespesa(sel.id, { categoria: 'Quilometragem', data, valor: calcularKm(k, politica), km: k, descricao: `Quilometragem ${k} km × ${brl(politica.valorKm)}` }, arq ?? undefined)) { setKm(''); setArq(null); setErro('') }
  }

  return (
    <>
      <PageHeader titulo="Prestação de contas" sub="Lance suas despesas com comprovante e envie para conferência." />
      {minhas.length > 1 && <div className="mb-4 flex flex-wrap gap-2">{minhas.map((v) => <button key={v.id} onClick={() => setParams({ v: v.id })} className={`num rounded-full border px-3 py-1.5 text-xs font-semibold ${v.id === sel.id ? 'border-teal-500 bg-teal-500 text-white' : 'border-[#C9D3DD] bg-white'}`}>{v.numero}</button>)}</div>}
      <div className="space-y-4">
        <TripHeader v={sel} />
        {editavel && sel.dataRetorno && <Card><DeadlineProgress usado={usados} total={politica.prazoPrestacaoDiasUteis} rotulo="Prazo da prestação (RN05)" /></Card>}
        {sel.status === 'devolvida' && <Alerta titulo="Devolvida pelo financeiro">Anexe novamente os comprovantes marcados e reenvie.</Alerta>}
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            {editavel && (
              <>
                <Card titulo="Lançar despesa">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Categoria"><select className={inputCls} value={cat} onChange={(e) => setCat(e.target.value as Categoria)}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></Field>
                    <Field label="Data" dica={`Período aceito: ${dataBR(dataMin)} a ${dataBR(dataMax)}.`} erro={data && foraDoPeriodo(data, sel) && !erroData ? 'Fora das datas da viagem: o financeiro verá este aviso.' : undefined}><input type="date" min={dataMin} max={dataMax} className={inputCls} value={data} onChange={(e) => setData(e.target.value)} /></Field>
                    <Field label="Valor (R$)"><input type="number" min={0} step="0.01" className={inputCls + ' num'} value={valor} onChange={(e) => setValor(e.target.value)} /></Field>
                    <Field label="Descrição"><input className={inputCls} value={desc} onChange={(e) => setDesc(e.target.value)} /></Field>
                  </div>
                  {limiteCat !== undefined && <p className="num mt-2 text-xs text-muted">Limite diário de {cat}: {brl(limiteCat)}. O que passar disso no mesmo dia é glosado automaticamente.</p>}
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <AnexarComprovante onArquivo={setArq} />
                    {arq ? <span className="text-sm">✓ {arq.name} <button className="ml-1 text-xs text-[#A33B3B] underline" onClick={() => setArq(null)}>Remover</button></span>
                      : <span className="text-xs text-muted">Comprovante {exigeComprovante(cat, categorias) ? 'obrigatório' : 'opcional'}</span>}
                    <Button onClick={() => void lancar()}>Lançar despesa</Button>
                  </div>
                  {erro && <p className="mt-2 text-sm font-medium text-[#A33B3B]" role="alert">{erro}</p>}
                </Card>
                <Card titulo="Quilometragem (RN09)">
                  <div className="flex flex-wrap items-end gap-3">
                    <Field label="Quilômetros"><input type="number" min={0} className={inputCls + ' num w-32'} value={km} onChange={(e) => setKm(e.target.value)} /></Field>
                    <p className="num pb-2 text-sm">× {brl(politica.valorKm)}/km = <strong>{brl(calcularKm(Number(km) || 0, politica))}</strong></p>
                    <Button variante="secundario" onClick={() => void lancarKm()}>Lançar quilometragem</Button>
                  </div>
                  {kmExigeComp && <p className="mt-2 text-xs text-muted">A política atual exige comprovante também para quilometragem: use o botão de anexo acima.</p>}
                </Card>
              </>
            )}
            <Card titulo="Lançamentos" acao={<StatusBadge status={sel.status} />}>
              <ExpenseTable despesas={sel.despesas} viagem={sel} isento={(d) => !exigeComprovante(d.categoria, categorias)} onRemover={editavel ? (id) => removerDespesa(sel.id, id) : undefined} onAnexar={editavel ? (id, f) => void anexarComprovante(sel.id, id, f) : undefined} />
            </Card>
          </div>
          <div className="space-y-4">
            <FinancialSummary v={sel} />
            {editavel && (
              <Card>
                {faltam > 0 && <p className="mb-2 text-sm font-medium text-[#A33B3B]" role="alert">{faltam} lançamento(s) sem comprovante.</p>}
                <Button className="w-full" disabled={!podeEnviarPrestacao(sel, categorias)} onClick={() => conf.pedir({ titulo: 'Enviar a prestação de contas?', texto: `${sel.despesas.length} lançamento(s), ${brl(totalLancado(sel))} no total. Depois do envio, só o financeiro altera; você é avisado do resultado.`, rotuloOk: 'Enviar prestação', acao: async () => { if (await enviarPrestacao(sel.id)) nav('/') } })}>Enviar prestação</Button>
                {conf.dialogo}
                {sel.despesas.length === 0 && <p className="mt-2 text-xs text-muted">Lance ao menos uma despesa.</p>}
              </Card>
            )}
            {!editavel && <Tag tom="cancelado">Somente leitura</Tag>}
          </div>
        </div>
      </div>
    </>
  )
}
