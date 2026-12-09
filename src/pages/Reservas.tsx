import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { brl } from '../domain/formato'
import { excessoReserva, limiteAdiantamento } from '../domain/regras'
import type { Reserva } from '../domain/tipos'
import { useStore, useUsuario } from '../store'
import { Alerta, Button, Card, EmptyState, inputCls, PageHeader, StatusBadge, Tag, TripHeader, useConfirmacao } from '../components/ui'

export default function Reservas() {
  const u = useUsuario()!
  const { viagens, usuarios, politica, salvarReserva, emitirReservas, liberarAdiantamento } = useStore()
  const [params, setParams] = useSearchParams()
  const lista = viagens.filter((v) => ['aprovada', 'reservas_emitidas'].includes(v.status))
  const sel = lista.find((v) => v.id === params.get('v')) ?? lista[0]
  const nome = (id: string) => usuarios.find((x) => x.id === id)?.nome ?? ''
  const conf = useConfirmacao()
  if (!sel) return (<><PageHeader titulo="Reservas e adiantamento" /><EmptyState titulo="Nada pendente" texto="Nenhuma viagem aprovada aguardando reservas." /></>)
  const agv = u.perfil === 'AGV'
  const fin = u.perfil === 'FIN'
  const editavel = agv && sel.status === 'aprovada'
  const todasEmitidas = sel.reservas.length > 0 && sel.reservas.every((r) => r.emitida)
  const limite = limiteAdiantamento(sel.estimativa, politica)
  return (
    <>
      <PageHeader titulo="Reservas e adiantamento" sub={agv ? 'Registre e emita as reservas por trecho.' : 'Libere o adiantamento da viagem.'} />
      <div className="mb-4 flex flex-wrap gap-2">
        {lista.map((v) => (
          <button key={v.id} onClick={() => setParams({ v: v.id })} aria-current={v.id === sel.id} className={`num rounded-full border px-3 py-1.5 text-xs font-semibold ${v.id === sel.id ? 'border-teal-500 bg-teal-500 text-white' : 'border-[#C9D3DD] bg-white'}`}>{v.numero}</button>
        ))}
      </div>
      <div className="space-y-4">
        <TripHeader v={sel} viajante={nome(sel.viajanteId)} />
        <Card titulo="Reservas por trecho" acao={<Tag tom="cancelado">Reservado × estimado</Tag>}>
          <div className="space-y-3">
            {sel.reservas.map((r) => <LinhaReserva key={r.id} r={r} editavel={editavel} onSalvar={(x) => salvarReserva(sel.id, x)} />)}
            {sel.reservas.length === 0 && <p className="text-sm text-muted">Sem reservas registradas.</p>}
          </div>
          {agv && (
            <div className="mt-4 flex items-center gap-3">
              <Button disabled={!todasEmitidas || sel.status !== 'aprovada'} onClick={() => conf.pedir({ titulo: 'Marcar reservas como emitidas?', texto: `O viajante e o financeiro serão avisados. Total reservado: ${brl(sel.reservas.reduce((s, r) => s + r.valor, 0))}.`, rotuloOk: 'Marcar como emitidas', acao: () => emitirReservas(sel.id) })}>Marcar reservas como emitidas</Button>
              {!todasEmitidas && sel.status === 'aprovada' && <span className="text-xs text-muted">Habilita quando todas estiverem emitidas.</span>}
            </div>
          )}
        </Card>
        <Card titulo="Adiantamento">
          <dl className="grid gap-3 text-sm sm:grid-cols-3">
            <div><dt className="text-muted">Solicitado</dt><dd className="num text-[22px] font-semibold">{brl(sel.adiantamentoSolicitado)}</dd></div>
            <div><dt className="text-muted">Limite (RN04: 80%)</dt><dd className="num text-[22px] font-semibold">{brl(limite)}</dd></div>
            <div><dt className="text-muted">Situação</dt><dd className="mt-1">{sel.adiantamentoSolicitado === 0 ? <Tag tom="cancelado">Não solicitado</Tag> : sel.adiantamentoLiberado > 0 ? <Tag tom="ok">Liberado</Tag> : <Tag tom="pendente">Aguardando liberação</Tag>}</dd></div>
          </dl>
          {fin && sel.adiantamentoSolicitado > 0 && sel.adiantamentoLiberado === 0 && (
            <div className="mt-4"><Button disabled={sel.status !== 'reservas_emitidas'} onClick={() => conf.pedir({ titulo: `Liberar ${brl(Math.min(sel.adiantamentoSolicitado, limite))}?`, texto: `Adiantamento de ${nome(sel.viajanteId)} para a ${sel.numero}. Depois de liberado, o valor entra no acerto da prestação de contas.`, rotuloOk: 'Liberar adiantamento', acao: () => liberarAdiantamento(sel.id) })}>Liberar adiantamento</Button>
              {sel.status !== 'reservas_emitidas' && <p className="mt-1 text-xs text-muted">Disponível após a emissão das reservas.</p>}</div>
          )}
          {fin && sel.status === 'reservas_emitidas' && sel.adiantamentoLiberado > 0 && <div className="mt-3"><Alerta tom="ok">Adiantamento liberado.</Alerta></div>}
        </Card>
        <div><StatusBadge status={sel.status} /></div>
        {conf.dialogo}
      </div>
    </>
  )
}

function LinhaReserva({ r, editavel, onSalvar }: { r: Reserva; editavel: boolean; onSalvar: (r: Reserva) => void }) {
  const [x, setX] = useState(r)
  const politica = useStore((s) => s.politica)
  const acima = x.valor > x.estimado && x.valor > 0
  const excesso = excessoReserva(x, politica)
  const faltaJust = excesso > 0 && (x.justificativa ?? '').trim().length < 5
  return (
    <div className="rounded-lg border border-linha p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="font-semibold">{r.tipo}: {r.descricao}</p>
        {r.emitida ? <Tag tom="ok">Emitida</Tag> : <Tag tom="pendente">Pendente</Tag>}
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-4">
        <input aria-label="Fornecedor" placeholder="Fornecedor" disabled={!editavel} className={inputCls} value={x.fornecedor} onChange={(e) => setX({ ...x, fornecedor: e.target.value })} />
        <input aria-label="Localizador" placeholder="Localizador" disabled={!editavel} className={inputCls} value={x.localizador} onChange={(e) => setX({ ...x, localizador: e.target.value })} />
        <input aria-label="Valor reservado" type="number" min={0} step="0.01" placeholder="Reservado" disabled={!editavel} className={inputCls + ' num'} value={x.valor || ''} onChange={(e) => setX({ ...x, valor: Number(e.target.value) })} />
        <p className="num flex items-center text-sm text-muted">Estimado: {brl(x.estimado)}</p>
      </div>
      {acima && !excesso && <p className="mt-2 text-xs font-medium text-[#7A5A12]" role="alert">⚠ Reservado acima da estimativa em {brl(x.valor - x.estimado)} (dentro da tolerância de {Math.round(politica.toleranciaReserva * 100)}%).</p>}
      {excesso > 0 && (
        <div className="mt-2"><Alerta tom="reprovado" titulo={`${brl(excesso)} acima da estimativa (tolerância ${Math.round(politica.toleranciaReserva * 100)}%)`}>
          Justifique para emitir. O gestor é avisado e a justificativa fica no histórico.
          <textarea aria-label="Justificativa do excesso" disabled={!editavel} className={inputCls + ' mt-2 h-16 bg-white py-2'} value={x.justificativa ?? ''} onChange={(e) => setX({ ...x, justificativa: e.target.value })} />
        </Alerta></div>
      )}
      {editavel && (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <label className="cursor-pointer text-xs font-semibold text-teal-700 underline">{x.voucher ? `Voucher: ${x.voucher}` : 'Anexar voucher'}
            <input type="file" className="sr-only" onChange={(e) => e.target.files?.[0] && setX({ ...x, voucher: e.target.files[0].name })} /></label>
          <Button variante="secundario" className="h-8 px-3 text-xs" disabled={!x.fornecedor || !x.localizador || !x.valor || faltaJust} onClick={() => onSalvar({ ...x, emitida: true })}>{r.emitida ? 'Atualizar' : 'Registrar e emitir'}</Button>
        </div>
      )}
    </div>
  )
}
