import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { brl, dataBR } from '../domain/formato'
import { podeCancelarViagem, podeSolicitar } from '../domain/permissoes'
import { calcularSaldo, dataIda, dataVolta, totalAceito } from '../domain/regras'
import { podeCancelar, TRANSPORTE } from '../domain/status'
import { useStore, useUsuario } from '../store'
import {
  Alerta, ApprovalPanel, Button, Card, ConfirmDialog, EmptyState, EstimativaLinhas, Field, FinancialSummary, inputCls, PageHeader, StatusBadge,
  StatusStepper, Tag, TripHeader, useConfirmacao,
} from '../components/ui'

export function ListaViagens() {
  const u = useUsuario()!
  const { viagens, usuarios } = useStore()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const busca = params.get('q') ?? ''
  const [q, setQ] = useState(busca)
  const [anterior, setAnterior] = useState(busca)
  if (busca !== anterior) { setAnterior(busca); setQ(busca) }
  const nome = (id: string) => usuarios.find((x) => x.id === id)?.nome ?? ''
  const lista = viagens
    .filter((v) => u.perfil !== 'VIA' || v.viajanteId === u.id)
    .filter((v) => `${v.numero} ${nome(v.viajanteId)} ${v.trechos.map((t) => t.destino).join(' ')}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <PageHeader titulo="Viagens" sub={u.perfil === 'VIA' ? 'Suas solicitações e prestações.' : 'Consulta de viagens.'}
        acoes={podeSolicitar(u.perfil) && <Button onClick={() => nav('/viagens/nova')}><Plus size={16} /> Solicitar viagem</Button>} />
      <div className="mb-4 max-w-sm"><input aria-label="Filtrar viagens" className={inputCls} placeholder="Filtrar por número, viajante ou destino" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {lista.length === 0 ? <EmptyState titulo="Nenhuma viagem encontrada" /> : (
        <Card className="overflow-x-auto p-0">
          <table className="cards-mobile w-full text-sm">
            <thead><tr className="h-11 bg-[#F0F4F7] text-left text-xs font-semibold text-muted">
              <th className="px-4">Número</th><th className="px-4">Viajante</th><th className="px-4">Roteiro</th><th className="px-4">Ida</th><th className="px-4 text-right">Estimado</th><th className="px-4">Situação</th>
            </tr></thead>
            <tbody>
              {lista.map((v) => (
                <tr key={v.id} className="h-14 cursor-pointer border-b border-linha" onClick={() => nav(`/viagens/${v.id}`)}>
                  <td data-l="Número" className="num px-4 font-semibold"><Link className="text-teal-700 underline" to={`/viagens/${v.id}`}>{v.numero}</Link></td>
                  <td data-l="Viajante" className="px-4">{nome(v.viajanteId)}</td>
                  <td data-l="Roteiro" className="px-4">{v.trechos[0]?.origem} → {v.trechos[0]?.destino}</td>
                  <td data-l="Ida" className="num px-4">{dataBR(v.trechos[0]?.data)}</td>
                  <td data-l="Estimado" className="num px-4 text-right">{brl(v.estimativa.total)}</td>
                  <td data-l="Situação" className="px-4"><StatusBadge status={v.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  )
}

export function DetalheViagem() {
  const { id } = useParams()
  const u = useUsuario()!
  const { viagens, usuarios, projetos, hoje, iniciarViagem, registrarRetorno, cancelar } = useStore()
  const nav = useNavigate()
  const [cancelando, setCancelando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [retorno, setRetorno] = useState(false)
  const v = viagens.find((x) => x.id === id)
  const conf = useConfirmacao()
  if (!v || (u.perfil === 'VIA' && v.viajanteId !== u.id)) return <EmptyState titulo="Viagem não encontrada" />
  const viajante = usuarios.find((x) => x.id === v.viajanteId)
  const projeto = projetos.find((p) => p.id === v.projetoId)
  const dono = v.viajanteId === u.id
  const reservado = v.reservas.reduce((s, r) => s + r.valor, 0)
  const posPrestacao = ['aguardando_prestacao', 'prestacao_enviada', 'em_conferencia', 'devolvida', 'aguardando_acerto', 'encerrada'].includes(v.status)
  return (
    <div className="space-y-6">
      <TripHeader v={v} viajante={viajante?.nome} projeto={projeto && `${projeto.codigo} ${projeto.nome}`} />
      <Card><StatusStepper status={v.status} /></Card>
      <div className="flex flex-wrap items-center gap-2">
        {dono && v.status === 'reservas_emitidas' && <Button disabled={hoje < dataIda(v)} onClick={() => conf.pedir({ titulo: 'Iniciar a viagem?', texto: `Confirme que você está embarcando hoje (${dataBR(hoje)}). Na volta, registre o retorno para abrir a prestação de contas.`, rotuloOk: 'Iniciar viagem', acao: () => iniciarViagem(v.id) })}>Iniciar viagem</Button>}
        {dono && v.status === 'reservas_emitidas' && hoje < dataIda(v) && <span className="text-xs text-muted">Disponível a partir da ida, em {dataBR(dataIda(v))}.</span>}
        {dono && v.status === 'devolvida_ajuste' && <Button onClick={() => nav(`/viagens/nova?editar=${v.id}`)}>Corrigir e reenviar</Button>}
        {dono && v.status === 'em_viagem' && <Button disabled={hoje < dataVolta(v)} onClick={() => setRetorno(true)}>Registrar retorno</Button>}
        {dono && v.status === 'em_viagem' && hoje < dataVolta(v) && <span className="text-xs text-muted">Disponível a partir da volta, em {dataBR(dataVolta(v))}.</span>}
        {dono && (v.status === 'aguardando_prestacao' || v.status === 'devolvida') && <Button onClick={() => nav(`/despesas?v=${v.id}`)}>Ir para prestação de contas</Button>}
        {podeCancelarViagem(u.perfil) && podeCancelar(v.status) && <Button variante="perigo" onClick={() => setCancelando(true)}>Cancelar viagem</Button>}
        {podeCancelarViagem(u.perfil) && v.status === 'reservas_emitidas' && <Tag tom="pendente">Cancelar após emissão: Regra em aberto</Tag>}
      </div>
      {v.justificativaUrgencia && <Alerta titulo="Justificativa de urgência (RN01)">{v.justificativaUrgencia}</Alerta>}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card titulo="Roteiro">
            <ul className="space-y-2 text-sm">
              {v.trechos.map((t, i) => <li key={t.id} className="flex flex-wrap justify-between gap-2 border-b border-linha pb-2"><span>{i + 1}. {t.origem} → {t.destino} <Tag tom="cancelado">{TRANSPORTE[t.transporte]}</Tag></span><span className="num">{dataBR(t.data)}</span></li>)}
            </ul>
            <p className="mt-3 text-sm text-muted">Motivo: {v.motivo}</p>
          </Card>
          {v.reservas.length > 0 && (
            <Card titulo="Reservas">
              <ul className="space-y-1 text-sm">
                {v.reservas.map((r) => <li key={r.id}><div className="flex justify-between gap-2"><span>{r.tipo}: {r.descricao} {r.localizador && <span className="num text-muted">({r.localizador})</span>}</span><span className="num">{r.emitida ? brl(r.valor) : 'pendente'}</span></div>
                  {r.justificativa && <p className="text-xs text-[#7A5A12]">Acima da estimativa ({brl(r.estimado)}): {r.justificativa}</p>}</li>)}
              </ul>
            </Card>
          )}
          <ApprovalPanel historico={v.historico} />
        </div>
        <div className="space-y-6">
          <Card titulo="Valores">
            <p className="mb-2 text-xs font-semibold text-muted">ESTIMADO</p>
            <EstimativaLinhas e={v.estimativa} />
            {reservado > 0 && <p className="mt-3 flex justify-between border-t border-linha pt-3 text-sm"><span className="font-semibold">Reservado</span><span className="num font-semibold">{brl(reservado)}</span></p>}
            <p className="mt-3 text-xs text-muted">Adiantamento solicitado: <span className="num">{brl(v.adiantamentoSolicitado)}</span> · liberado: <span className="num">{brl(v.adiantamentoLiberado)}</span></p>
          </Card>
          {posPrestacao && <FinancialSummary v={v} />}
          {v.status === 'aguardando_acerto' && <Alerta tom="pendente">Saldo a devolver: {brl(calcularSaldo(v.adiantamentoLiberado, totalAceito(v)))}</Alerta>}
        </div>
      </div>
      <ConfirmDialog aberto={cancelando} titulo="Cancelar viagem?" texto="A viagem passará para Reprovada/Cancelada." rotuloOk="Cancelar viagem" perigo
        onCancelar={() => setCancelando(false)} onOk={async () => { if (await cancelar(v.id, motivo || 'Sem motivo informado')) setCancelando(false) }}>
        <div className="mt-3"><Field label="Motivo"><input className={inputCls} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></Field></div>
      </ConfirmDialog>
      {conf.dialogo}
      <ConfirmDialog aberto={retorno} titulo="Registrar retorno?" texto="A prestação de contas passa a valer em até 5 dias úteis (RN05)." onCancelar={() => setRetorno(false)}
        onOk={async () => { setRetorno(false); if (await registrarRetorno(v.id)) nav(`/despesas?v=${v.id}`) }} />
    </div>
  )
}
