import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { brl, dataBR } from '../domain/formato'
import { bloqueadoPorPrestacao, exigeDiretoria, limiteAdiantamento, prazoAprovacao } from '../domain/regras'
import { useStore, useUsuario } from '../store'
import {
  Alerta, ApprovalPanel, Button, Card, ConfirmDialog, EmptyState, EstimativaLinhas, Field, inputCls, PageHeader, StatusBadge, Tag, TripHeader,
} from '../components/ui'

export default function Aprovacoes() {
  const u = useUsuario()!
  const { viagens, usuarios, projetos, decidir, devolverParaAjuste, limparErro, hoje, politica } = useStore()
  const [params, setParams] = useSearchParams()
  const [acao, setAcao] = useState<'aprovar' | 'reprovar' | 'devolver' | null>(null)
  const [coment, setComent] = useState('')
  const [erro, setErro] = useState('')
  const alvo = u.perfil === 'DFI' ? 'aguardando_diretoria' : 'aguardando_gestor'
  const fila = viagens.filter((v) => v.status === alvo)
  const sel = fila.find((v) => v.id === params.get('v')) ?? fila[0]
  const nome = (id: string) => usuarios.find((x) => x.id === id)?.nome ?? ''
  const proprio = sel?.viajanteId === u.id
  const vencidas = sel ? bloqueadoPorPrestacao(viagens, sel.viajanteId, hoje, politica) : []

  const concluir = async () => {
    if (!sel || !acao) return
    if (acao === 'reprovar' && coment.trim().length < 5) return setErro('A justificativa é obrigatória para reprovar.')
    if (acao === 'devolver' && coment.trim().length < 5) return setErro('Diga ao viajante o que ajustar.')
    const ok = acao === 'devolver' ? await devolverParaAjuste(sel.id, coment) : await decidir(sel.id, acao === 'aprovar', coment || undefined)
    if (ok) { setAcao(null); setComent(''); setErro(''); setParams({}) } else { setErro(useStore.getState().erro); limparErro() }
  }

  return (
    <>
      <PageHeader titulo="Aprovar viagem" sub={u.perfil === 'DFI' ? 'Segunda alçada: valor alto ou internacional.' : 'Primeira alçada: viagens da equipe.'} />
      {fila.length === 0 ? <EmptyState titulo="Nada pendente" texto="Nenhuma viagem aguardando sua decisão." /> : (
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <Card className="p-0">
            <ul className="divide-y divide-linha" aria-label="Fila de aprovação">
              {fila.map((v) => {
                const p = prazoAprovacao(v, hoje, politica)
                return (
                  <li key={v.id}><button onClick={() => setParams({ v: v.id })} aria-current={sel?.id === v.id} className={`w-full px-4 py-3 text-left hover:bg-ice-100 ${sel?.id === v.id ? 'bg-ice-100 shadow-[inset_3px_0_0_var(--color-teal-500)]' : ''}`}>
                    <p className="num text-xs font-semibold text-muted">{v.numero}</p>
                    <p className="text-sm font-semibold">{nome(v.viajanteId)} → {v.trechos[0]?.destino}</p>
                    <p className="num flex justify-between text-xs text-muted"><span>{brl(v.estimativa.total)}</span><span className={p.atrasada ? 'font-semibold text-[#A33B3B]' : ''}>{p.atrasada ? `atrasada · ${p.aguardando} d` : `até ${dataBR(p.limite)}`}</span></p>
                  </button></li>
                )
              })}
            </ul>
          </Card>
          {sel && (
            <div className="space-y-4 pb-24">
              <TripHeader v={sel} viajante={nome(sel.viajanteId)} projeto={projetos.find((p) => p.id === sel.projetoId)?.codigo} />
              {sel.justificativaUrgencia && <Alerta titulo="Justificativa de urgência (RN01)">{sel.justificativaUrgencia}</Alerta>}
              {vencidas.length > 0 && <Alerta tom="reprovado" titulo="O viajante tem prestação de contas vencida (RN05)">{vencidas.map((x) => x.numero).join(', ')}. Considere isso antes de aprovar.</Alerta>}
              <div className="grid gap-4 md:grid-cols-2">
                <Card titulo="Roteiro">
                  <ul className="space-y-1.5 text-sm">{sel.trechos.map((t) => <li key={t.id} className="flex justify-between gap-2"><span>{t.origem} → {t.destino}</span><span className="num">{dataBR(t.data)}</span></li>)}</ul>
                  <p className="mt-3 text-sm text-muted">{sel.motivo}</p>
                  {sel.internacional && <div className="mt-2"><Tag tom="andamento">Internacional</Tag></div>}
                </Card>
                <Card titulo="Estimativa"><Tag tom="cancelado">Estimado</Tag><div className="mt-2"><EstimativaLinhas e={sel.estimativa} /></div>
                  <p className="mt-3 flex justify-between border-t border-linha pt-3 text-sm"><span className="font-semibold">Adiantamento pedido</span><span className="num font-semibold">{brl(sel.adiantamentoSolicitado)}</span></p>
                  <p className="num text-xs text-muted">Limite RN04: {brl(limiteAdiantamento(sel.estimativa, politica))}</p></Card>
              </div>
              <ApprovalPanel historico={sel.historico} />
              <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-2 border-t border-linha bg-white p-4 md:-mx-0 md:rounded-[10px] md:border">
                <StatusBadge status={sel.status} />
                {proprio && <span className="text-sm font-medium text-[#A33B3B]">RN03: você não aprova a própria viagem.</span>}
                <div className="ml-auto flex flex-wrap gap-2">
                  <Button variante="secundario" disabled={proprio} onClick={() => { setErro(''); setAcao('devolver') }}>Devolver para ajuste</Button>
                  <Button variante="perigo" disabled={proprio} onClick={() => { setErro(''); setAcao('reprovar') }}>Reprovar</Button>
                  <Button disabled={proprio} onClick={() => { setErro(''); setAcao('aprovar') }}>Aprovar</Button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      <ConfirmDialog aberto={!!acao} titulo={acao === 'aprovar' ? 'Aprovar esta viagem?' : acao === 'devolver' ? 'Devolver para ajuste?' : 'Reprovar esta viagem?'} perigo={acao === 'reprovar'} rotuloOk={acao === 'aprovar' ? 'Aprovar' : acao === 'devolver' ? 'Devolver' : 'Reprovar'}
        texto={acao === 'devolver' ? 'O viajante corrige a solicitação e reenvia; ela volta para a primeira alçada.' : acao === 'aprovar' && sel ? (sel.status === 'aguardando_gestor' && exigeDiretoria(sel.estimativa.total, sel.internacional, politica) ? 'Seguirá para a diretoria (RN02).' : 'A viagem seguirá para reservas.') : undefined}
        onCancelar={() => { setAcao(null); setErro('') }} onOk={concluir}>
        <div className="mt-3"><Field label={acao === 'reprovar' ? 'Justificativa (obrigatória)' : acao === 'devolver' ? 'O que deve ser ajustado (obrigatório)' : 'Comentário (opcional)'} erro={erro}>
          <textarea className={inputCls + ' h-20 py-2'} value={coment} onChange={(e) => setComent(e.target.value)} /></Field></div>
      </ConfirmDialog>
    </>
  )
}
