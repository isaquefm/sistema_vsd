import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { brl, dataBR } from '../domain/formato'
import { calcularSaldo, dataIda, dataVolta, foraDoPeriodo, rotuloSituacao, totalAceito } from '../domain/regras'
import { useStore } from '../store'
import { Alerta, ApprovalPanel, Button, Card, EmptyState, Field, FinancialSummary, inputCls, PageHeader, ReceiptViewer, StatusBadge, Tag, TripHeader, useConfirmacao } from '../components/ui'

export default function Conferencia() {
  const { viagens, usuarios, iniciarConferencia, conferir, concluirConferencia, confirmarDevolucao } = useStore()
  const [params, setParams] = useSearchParams()
  const [dsel, setDsel] = useState<string | null>(null)
  const [glosa, setGlosa] = useState('')
  const [just, setJust] = useState('')
  const [erro, setErro] = useState('')
  const lista = viagens.filter((v) => ['prestacao_enviada', 'em_conferencia', 'aguardando_acerto'].includes(v.status))
  const sel = lista.find((v) => v.id === params.get('v')) ?? lista[0]
  const conf = useConfirmacao()
  if (!sel) return (<><PageHeader titulo="Conferência e acerto" /><EmptyState titulo="Nada pendente" texto="Nenhuma prestação aguardando conferência." /></>)
  const nome = usuarios.find((x) => x.id === sel.viajanteId)?.nome
  const conferindo = sel.status === 'em_conferencia'
  const d = sel.despesas.find((x) => x.id === dsel) ?? sel.despesas[0]
  const naoConferidas = sel.despesas.filter((x) => x.situacao === 'lancada').length
  const saldo = calcularSaldo(sel.adiantamentoLiberado, totalAceito(sel))

  const limpar = () => { setGlosa(''); setJust(''); setErro('') }
  const agir = async (acao: 'aceitar' | 'glosar' | 'devolver') => {
    if (!d) return
    const g = Number(glosa)
    if (acao === 'glosar' && (!g || g <= 0 || g > d.valor - (d.glosaAutomatica ?? 0))) return setErro('Informe uma glosa entre R$ 0,01 e o valor ainda não glosado da despesa.')
    if ((acao === 'glosar' || acao === 'devolver') && just.trim().length < 5) return setErro('A justificativa é obrigatória.')
    if (await conferir(sel.id, d.id, acao, g, just)) { setDsel(d.id); limpar() }
  }

  return (
    <>
      <PageHeader titulo="Conferência e acerto" sub="Confira despesa a despesa e conclua o acerto." />
      <div className="mb-4 flex flex-wrap gap-2">{lista.map((v) => <button key={v.id} onClick={() => { setParams({ v: v.id }); setDsel(null); limpar() }} className={`num rounded-full border px-3 py-1.5 text-xs font-semibold ${v.id === sel.id ? 'border-teal-500 bg-teal-500 text-white' : 'border-[#C9D3DD] bg-white'}`}>{v.numero}</button>)}</div>
      <div className="space-y-4">
        <TripHeader v={sel} viajante={nome} />
        {sel.status === 'prestacao_enviada' && <Card><p className="mb-3 text-sm">Prestação recebida. Inicie a conferência para analisar as despesas.</p><Button onClick={() => iniciarConferencia(sel.id)}>Iniciar conferência</Button></Card>}
        {sel.status === 'aguardando_acerto' && <Card><Alerta tom="pendente" titulo="Aguardando devolução do viajante">Saldo a devolver: {brl(saldo)}.</Alerta><div className="mt-3"><Button onClick={() => conf.pedir({ titulo: `Confirmar o recebimento de ${brl(saldo)}?`, texto: 'A viagem será encerrada e não poderá mais ser alterada.', rotuloOk: 'Confirmar e encerrar', acao: () => confirmarDevolucao(sel.id) })}>Confirmar devolução e encerrar</Button></div></Card>}
        <div className="grid gap-4 lg:grid-cols-[260px_1fr_320px]">
          <Card className="p-0">
            <ul className="divide-y divide-linha" aria-label="Despesas">
              {sel.despesas.map((x) => (
                <li key={x.id}><button onClick={() => { setDsel(x.id); limpar() }} aria-current={d?.id === x.id} className={`w-full px-4 py-3 text-left hover:bg-ice-100 ${d?.id === x.id ? 'bg-ice-100' : ''}`}>
                  <p className="text-sm font-semibold">{x.categoria}</p><p className="num flex justify-between text-xs text-muted"><span>{brl(x.valor)}</span><span>{rotuloSituacao(x)}</span></p>{foraDoPeriodo(x.data, sel) && <Tag tom="pendente">Fora do período</Tag>}</button></li>
              ))}
            </ul>
          </Card>
          <Card titulo="Comprovante e detalhe">
            {d && <><ReceiptViewer nome={d.comprovante} />
              <dl className="mt-3 space-y-1 text-sm"><div className="flex justify-between"><dt className="text-muted">Data</dt><dd className="num">{dataBR(d.data)}</dd></div>
                {foraDoPeriodo(d.data, sel) && <Alerta tom="pendente">Data fora do período da viagem ({dataBR(dataIda(sel))} a {dataBR(dataVolta(sel))}).</Alerta>}
                <div className="flex justify-between"><dt className="text-muted">Descrição</dt><dd>{d.descricao}</dd></div>
                {d.km && <div className="flex justify-between"><dt className="text-muted">Quilometragem</dt><dd className="num">{d.km} km</dd></div>}</dl></>}
          </Card>
          <Card titulo="Análise">
            {d && <div className="space-y-3 text-sm">
              <div className="flex justify-between"><span className="text-muted">Valor informado</span><span className="num font-semibold">{brl(d.valor)}</span></div>
              {!!d.glosaAutomatica && <div className="flex justify-between text-[#9A6B12]"><span>Glosa automática (excedente ao limite diário)</span><span className="num font-semibold">{brl(d.glosaAutomatica)}</span></div>}
              <div className="flex justify-between"><span className="text-muted">Valor aceito</span><span className="num font-semibold text-ok">{brl(d.aceito)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Valor glosado</span><span className="num font-semibold text-[#A33B3B]">{brl(d.glosa)}</span></div>
              {conferindo && <>
                <Field label="Glosa (R$)"><input type="number" min={0} step="0.01" className={inputCls + ' num'} value={glosa} onChange={(e) => setGlosa(e.target.value)} /></Field>
                <Field label="Justificativa (obrigatória se glosar/devolver)"><textarea className={inputCls + ' h-16 py-2'} value={just} onChange={(e) => setJust(e.target.value)} /></Field>
                {erro && <p className="text-sm font-medium text-[#A33B3B]" role="alert">{erro}</p>}
                <div className="flex flex-wrap gap-2"><Button onClick={() => agir('aceitar')}>Aceitar</Button><Button variante="secundario" onClick={() => agir('glosar')}>Glosar parcial</Button><Button variante="perigo" onClick={() => agir('devolver')}>Devolver ao viajante</Button></div></>}
              {d.situacao !== 'lancada' && <Tag tom={d.situacao === 'aceita' ? 'ok' : d.situacao === 'glosada' ? 'pendente' : 'reprovado'}>{d.situacao}</Tag>}
              {d.justificativa && <p className="rounded-lg bg-canvas p-2 text-xs">{d.justificativa}</p>}
            </div>}
          </Card>
        </div>
        <div className="grid gap-3 border-t border-linha pt-3 md:grid-cols-[1fr_auto] md:items-center">
          <FinancialSummary v={sel} />
          {conferindo && <div className="flex flex-col gap-1"><Button disabled={naoConferidas > 0} onClick={() => conf.pedir({ titulo: 'Concluir a conferência?', texto: sel.despesas.some((x) => x.situacao === 'devolvida') ? 'Há despesa devolvida: a prestação volta ao viajante para correção.' : saldo > 0 ? `O viajante deverá devolver ${brl(saldo)}.` : saldo < 0 ? `A empresa reembolsará ${brl(-saldo)} e a viagem será encerrada.` : 'Sem saldo: a viagem será encerrada.', rotuloOk: 'Concluir', acao: () => concluirConferencia(sel.id) })}>Concluir conferência</Button>{naoConferidas > 0 && <span className="text-xs text-muted">{naoConferidas} despesa(s) ainda sem decisão.</span>}<StatusBadge status={sel.status} /></div>}
        </div>
        <ApprovalPanel historico={sel.historico} />
      </div>
    </>
  )
}
