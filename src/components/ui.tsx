import { abrirComprovante, carregarComprovante } from '../api'
import { AnexarComprovante } from './Comprovante'
import {
  AlertTriangle, ArrowRight, CheckCircle2, CircleDashed, Clock, FileText, Plane, Trash2, X, XCircle,
} from 'lucide-react'
import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { brl, dataBR, dataHoraBR, diffDias } from '../domain/formato'
import { filtrarHistorico, foraDoPeriodo, resumoAcerto } from '../domain/regras'
import { ETAPAS, etapaDaViagem, STATUS_INFO, type Tom } from '../domain/status'
import type { Despesa, Estimativa, Evento, Status, Trecho, Viagem } from '../domain/tipos'

export const cn = (...c: (string | false | undefined | null)[]) => c.filter(Boolean).join(' ')

const TOM_CLS: Record<Tom, string> = {
  ok: 'bg-[#E3F4EC] text-[#0F6B49]', andamento: 'bg-[#E4EEF9] text-[#265F9E]', pendente: 'bg-[#FBF1DB] text-[#7A5A12]',
  reprovado: 'bg-[#F8E5E5] text-[#A33B3B]', cancelado: 'bg-[#E8ECF0] text-[#475569]',
}
const TOM_ICON = { ok: CheckCircle2, andamento: Plane, pendente: Clock, reprovado: XCircle, cancelado: XCircle }

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  const { rotulo, tom } = STATUS_INFO[status]
  const Icon = TOM_ICON[tom]
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap', TOM_CLS[tom], className)}>
      <Icon size={13} aria-hidden /> {rotulo}
    </span>
  )
}

export function Tag({ children, tom = 'andamento' }: { children: ReactNode; tom?: Tom }) {
  return <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold', TOM_CLS[tom])}>{children}</span>
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variante?: 'primario' | 'secundario' | 'perigo' | 'fantasma' }
export function Button({ variante = 'primario', className, ...p }: BtnProps) {
  const v = {
    primario: 'bg-teal-700 text-white hover:bg-[#126569] disabled:bg-[#9FB8BA]',
    secundario: 'bg-white text-navy-900 border border-[#C9D3DD] hover:bg-ice-100 disabled:text-[#8A97A6]',
    perigo: 'bg-white text-[#A33B3B] border border-[#E2B4B4] hover:bg-[#F8E5E5] disabled:text-[#B8A0A0]',
    fantasma: 'text-teal-700 hover:bg-ice-100',
  }[variante]
  return <button type="button" {...p} className={cn('inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors', v, className)} />
}

export const Card = ({ children, className, titulo, acao }: { children: ReactNode; className?: string; titulo?: string; acao?: ReactNode }) => (
  <section className={cn('rounded-[10px] border border-linha bg-white p-5', className)}>
    {titulo && (
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{titulo}</h2>
        {acao}
      </div>
    )}
    {children}
  </section>
)

export const PageHeader = ({ titulo, sub, acoes }: { titulo: string; sub?: string; acoes?: ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div>
      <h1 className="text-[30px] leading-9 font-bold">{titulo}</h1>
      {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
    </div>
    {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
  </div>
)

export function Field({ label, children, erro, dica }: { label: string; children: ReactNode; erro?: string; dica?: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium">{label}</span>
      {children}
      {dica && !erro && <span className="mt-1 block text-xs text-muted">{dica}</span>}
      {erro && <span className="mt-1 block text-xs font-medium text-[#A33B3B]" role="alert">{erro}</span>}
    </label>
  )
}
export const inputCls = 'h-10 w-full rounded-lg border border-[#C9D3DD] bg-white px-3 text-sm placeholder:text-[#8A97A6] disabled:bg-canvas'

export function Alerta({ tom = 'pendente', children, titulo }: { tom?: 'pendente' | 'reprovado' | 'andamento' | 'ok'; children: ReactNode; titulo?: string }) {
  const Icon = tom === 'ok' ? CheckCircle2 : tom === 'andamento' ? CircleDashed : AlertTriangle
  return (
    <div role="alert" className={cn('flex gap-3 rounded-[10px] p-3.5 text-sm', TOM_CLS[tom])}>
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden />
      <div>{titulo && <p className="font-semibold">{titulo}</p>}<div>{children}</div></div>
    </div>
  )
}

export function EmptyState({ titulo, texto }: { titulo: string; texto?: string }) {
  return (
    <div className="flex flex-col items-center rounded-[10px] border border-dashed border-[#C9D3DD] bg-white px-6 py-12 text-center">
      <CheckCircle2 className="mb-2 text-teal-500" size={28} aria-hidden />
      <p className="font-semibold">{titulo}</p>
      {texto && <p className="mt-1 text-sm text-muted">{texto}</p>}
    </div>
  )
}

export function KpiCard({ rotulo, valor, sub, destaque }: { rotulo: string; valor: string; sub?: string; destaque?: boolean }) {
  return (
    <div className={cn('rounded-[10px] border border-linha p-5', destaque ? 'bg-navy-900 text-white' : 'bg-white')}>
      <p className={cn('text-xs font-medium', destaque ? 'text-[#B8CCDD]' : 'text-muted')}>{rotulo}</p>
      <p className="num mt-1 text-[32px] leading-10 font-bold">{valor}</p>
      {sub && <p className={cn('mt-1 text-xs', destaque ? 'text-[#B8CCDD]' : 'text-muted')}>{sub}</p>}
    </div>
  )
}

export function Drawer({ aberto, titulo, onFechar, children }: { aberto: boolean; titulo: string; onFechar: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!aberto) return
    const f = (e: KeyboardEvent) => e.key === 'Escape' && onFechar()
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [aberto, onFechar])
  if (!aberto) return null
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-navy-900/40" onClick={onFechar}>
      <aside role="dialog" aria-label={titulo} className="h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[22px] font-semibold">{titulo}</h2>
          <button aria-label="Fechar" onClick={onFechar} className="rounded-lg p-2 hover:bg-ice-100"><X size={18} /></button>
        </div>
        {children}
      </aside>
    </div>
  )
}

export function ConfirmDialog({ aberto, titulo, texto, rotuloOk = 'Confirmar', perigo, onOk, onCancelar, children }: {
  aberto: boolean; titulo: string; texto?: string; rotuloOk?: string; perigo?: boolean; onOk: () => void; onCancelar: () => void; children?: ReactNode
}) {
  if (!aberto) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/40 p-4" onClick={onCancelar}>
      <div role="alertdialog" aria-label={titulo} className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-[22px] font-semibold">{titulo}</h2>
        {texto && <p className="mt-2 text-sm text-muted">{texto}</p>}
        {children}
        <div className="mt-5 flex justify-end gap-2">
          <Button variante="secundario" onClick={onCancelar}>Voltar</Button>
          <Button variante={perigo ? 'perigo' : 'primario'} onClick={onOk}>{rotuloOk}</Button>
        </div>
      </div>
    </div>
  )
}

/** Confirmação para ações que mexem com dinheiro ou mudam o status: `pedir({...})` abre o diálogo. */
export interface PedidoConfirmacao { titulo: string; texto?: string; rotuloOk?: string; perigo?: boolean; acao: () => unknown }
export function useConfirmacao() {
  const [p, setP] = useState<PedidoConfirmacao | null>(null)
  const dialogo = (
    <ConfirmDialog aberto={!!p} titulo={p?.titulo ?? ''} texto={p?.texto} rotuloOk={p?.rotuloOk} perigo={p?.perigo}
      onCancelar={() => setP(null)} onOk={() => { const a = p?.acao; setP(null); void a?.() }} />
  )
  return { pedir: setP, dialogo }
}

export function DeadlineProgress({ usado, total, rotulo }: { usado: number; total: number; rotulo: string }) {
  const pct = Math.min(100, (usado / total) * 100)
  const estourou = usado > total
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs"><span className="font-medium">{rotulo}</span><span className="num text-muted">{usado} de {total} dias úteis</span></div>
      <div className="h-2 rounded-full bg-[#E5EAF0]" role="progressbar" aria-valuenow={usado} aria-valuemax={total} aria-label={rotulo}>
        <div className={cn('h-2 rounded-full', estourou ? 'bg-reprovado' : pct > 60 ? 'bg-amber-500' : 'bg-teal-500')} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export function TripHeader({ v, viajante, projeto }: { v: Viagem; viajante?: string; projeto?: string }) {
  const ida = v.trechos[0]?.data
  const volta = v.trechos[v.trechos.length - 1]?.data
  const origem = v.trechos[0]?.origem
  const destino = v.trechos.length > 1 ? v.trechos[0].destino : v.trechos[0]?.destino
  const modal = v.trechos.some((t) => t.transporte === 'aereo') ? 'Aéreo' : v.trechos.some((t) => t.transporte === 'rodoviario') ? 'Rodoviário' : 'Carro'
  return (
    <div className="rounded-[10px] border border-linha bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="num text-xs font-semibold text-muted">{v.numero}</p>
        <StatusBadge status={v.status} />
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-[22px] font-semibold">
        <span>{origem}</span><ArrowRight size={20} className="text-teal-700" aria-hidden /><span>{destino}</span>
        {v.internacional && <Tag tom="andamento">Internacional</Tag>}
      </div>
      <p className="num mt-1 text-sm text-muted">
        {dataBR(ida)} a {dataBR(volta)} · {ida && volta ? diffDias(ida, volta) + 1 : 0} dias · {modal}
        {viajante && ` · ${viajante}`}{projeto && ` · ${projeto}`}
      </p>
    </div>
  )
}

/** Linha do tempo principal em 6 etapas; devolução e reprovação/cancelamento aparecem como desvio, à parte. */
export function StatusStepper({ status }: { status: Status }) {
  const { indice, desvio } = etapaDaViagem(status)
  const fora = indice < 0
  return (
    <div className="space-y-3">
      <ol className={cn('grid gap-2 sm:grid-cols-3 lg:grid-cols-6', fora && 'opacity-50')} aria-label="Etapas da viagem">
        {ETAPAS.map((e, i) => {
          const feito = i < indice
          const ativo = i === indice
          return (
            <li key={e} aria-current={ativo ? 'step' : undefined} className="flex items-center gap-2 text-xs">
              <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold',
                ativo ? (desvio ? 'border-amber-500 bg-amber-500 text-white' : 'border-teal-500 bg-teal-500 text-white') : feito ? 'border-teal-500 text-teal-700' : 'border-[#C9D3DD] text-[#8A97A6]')}>
                {feito ? '✓' : i + 1}
              </span>
              <span className={cn(ativo ? 'font-semibold text-navy-900' : feito ? 'text-teal-700' : 'text-[#8A97A6]')}>{e}</span>
            </li>
          )
        })}
      </ol>
      <p className="flex flex-wrap items-center gap-2 text-xs text-muted">Situação atual: <StatusBadge status={status} />
        {desvio && status !== 'cancelada' && <span>Desvio: a viagem voltou para correção nesta etapa.</span>}
        {status === 'cancelada' && <span>A viagem saiu do fluxo e não avança mais.</span>}</p>
    </div>
  )
}

export function TripTimeline({ eventos }: { eventos: Evento[] }) {
  return (
    <ol className="space-y-4 border-l-2 border-ice-100 pl-4">
      {[...eventos].reverse().map((e, i) => (
        <li key={i} className="relative">
          <span className="absolute -left-[23px] top-1 h-3 w-3 rounded-full border-2 border-white bg-teal-500" aria-hidden />
          <p className="text-sm font-semibold">{e.decisao}</p>
          <p className="num text-xs text-muted">{e.quem} ({e.perfil}) · {dataHoraBR(e.quando)}</p>
          {e.comentario && <p className="mt-1 rounded-lg bg-canvas px-3 py-2 text-sm">{e.comentario}</p>}
        </li>
      ))}
    </ol>
  )
}

export function TripSegmentCard({ t, indice, children }: { t: Trecho; indice: number; children?: ReactNode }) {
  return (
    <div className="relative rounded-[10px] border border-linha bg-white p-4">
      <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-muted"><Plane size={14} aria-hidden /> Trecho {indice + 1}{t.origem && t.destino ? ` · ${t.origem} → ${t.destino}` : ''}</p>
      {children}
    </div>
  )
}

export function EstimativaLinhas({ e }: { e: Estimativa }) {
  const l: [string, number][] = [['Passagem', e.passagem], ['Hospedagem', e.hospedagem], ['Alimentação', e.alimentacao], ['Transporte local', e.transporteLocal]]
  return (
    <dl className="space-y-1.5 text-sm">
      {l.map(([k, v]) => <div key={k} className="flex justify-between"><dt className="text-muted">{k}</dt><dd className="num">{brl(v)}</dd></div>)}
      <div className="flex justify-between border-t border-linha pt-2 text-base font-semibold"><dt>Total estimado</dt><dd className="num">{brl(e.total)}</dd></div>
    </dl>
  )
}

export function FinancialSummary({ v }: { v: Viagem }) {
  const r = resumoAcerto(v)
  const saldo = r.saldo
  return (
    <div className="rounded-[10px] bg-ice-100 p-5">
      <dl className="space-y-1.5 text-sm">
        <div className="flex justify-between"><dt>Adiantamento</dt><dd className="num">{brl(r.adiantamento)}</dd></div>
        <div className="flex justify-between"><dt>Total lançado (reembolsável)</dt><dd className="num">{brl(r.lancadoReembolsavel)}</dd></div>
        <div className="flex justify-between"><dt>{r.provisorio ? 'Aprovado (previsto)' : 'Aprovado'}</dt><dd className="num">{brl(r.aprovado)}</dd></div>
        <div className="flex justify-between"><dt>{r.provisorio ? 'Glosado (previsto)' : 'Glosado'}</dt><dd className="num">{brl(r.glosado)}</dd></div>
        {r.pessoal > 0 && <div className="flex justify-between border-t border-linha pt-1.5 text-muted"><dt>Despesas pessoais (não reembolsáveis)</dt><dd className="num">{brl(r.pessoal)}</dd></div>}
      </dl>
      <p className="mt-3 text-xs font-medium text-muted">{saldo > 0 ? 'Saldo a devolver pelo viajante' : saldo < 0 ? 'Saldo a reembolsar pela empresa' : 'Sem saldo'}{r.provisorio && ' (previsto)'}</p>
      <p className={cn('num text-[32px] leading-10 font-bold', saldo < 0 ? 'text-ok' : 'text-navy-900')}>{brl(Math.abs(saldo))}</p>
      {r.provisorio && <p className="mt-1 text-xs text-muted">Previsto com as glosas automáticas; o valor final sai na conferência do financeiro.</p>}
    </div>
  )
}

/** Os arquivos são gravados como "<8 hex>-nome.ext"; mostra só o nome original. */
export const nomeArquivo = (f: string) => f.replace(/^[0-9a-f]{8}-/, '')

/** Mostra o comprovante vindo da API: foto em pré-visualização; PDF com link para abrir. */
export function ReceiptViewer({ nome }: { nome?: string }) {
  const [arq, setArq] = useState<{ nome: string; url: string; imagem: boolean } | null>(null)
  useEffect(() => {
    if (!nome) return
    let url = ''
    let ativo = true
    carregarComprovante(nome).then((b) => {
      if (!ativo) return
      url = URL.createObjectURL(b)
      setArq({ nome, url, imagem: b.type.startsWith('image/') })
    }).catch(() => {})
    return () => { ativo = false; if (url) URL.revokeObjectURL(url) }
  }, [nome])
  const atual = arq && arq.nome === nome ? arq : null
  if (atual?.imagem) return <a href={atual.url} target="_blank" rel="noreferrer"><img src={atual.url} alt={`Comprovante ${nomeArquivo(nome!)}`} className="max-h-80 w-full rounded-lg border border-linha bg-canvas object-contain" /></a>
  if (!nome) return <div className="flex h-40 items-center justify-center rounded-lg border border-dashed border-[#C9D3DD] bg-canvas text-sm text-muted">Sem comprovante anexado</div>
  return (
    <div className="flex h-40 flex-col items-center justify-center gap-2 rounded-lg border border-linha bg-canvas">
      <FileText size={36} className="text-teal-700" aria-hidden />
      <p className="text-sm font-medium">{nomeArquivo(nome)}</p>
      <button type="button" className="text-xs font-semibold text-teal-700 underline" onClick={() => void abrirComprovante(nome)}>Abrir comprovante</button>
    </div>
  )
}

export function ExpenseTable({ despesas, viagem, isento = (d) => d.categoria === 'Quilometragem', onRemover, onAnexar }: { despesas: Despesa[]; viagem?: Pick<Viagem, 'trechos'>; isento?: (d: Despesa) => boolean; onRemover?: (id: string) => void; onAnexar?: (id: string, arquivo: File) => void }) {
  if (!despesas.length) return <p className="py-6 text-center text-sm text-muted">Nenhum lançamento ainda.</p>
  return (
    <div className="overflow-x-auto">
      <table className="cards-mobile w-full text-sm">
        <thead><tr className="h-11 bg-[#F0F4F7] text-left text-xs font-semibold text-muted">
          <th className="px-3">Data</th><th className="px-3">Categoria</th><th className="px-3">Descrição</th><th className="px-3 text-right">Valor</th><th className="px-3">Comprovante</th><th className="px-3" />
        </tr></thead>
        <tbody>
          {despesas.map((d) => (
            <tr key={d.id} className="h-14 border-b border-linha">
              <td data-l="Data" className="num px-3">{dataBR(d.data)}{viagem && foraDoPeriodo(d.data, viagem) && <span className="block"><Tag tom="pendente">Fora do período</Tag></span>}</td>
              <td data-l="Categoria" className="px-3">{d.categoria}</td>
              <td data-l="Descrição" className="px-3">{d.descricao}{d.km ? <span className="num text-xs text-muted"> ({d.km} km)</span> : null}
                {d.situacao === 'devolvida' && d.justificativa && <span className="block text-xs text-[#A33B3B]">Devolvida: {d.justificativa}</span>}
                {!!d.glosaAutomatica && d.situacao !== 'devolvida' && <span className="num block text-xs font-medium text-[#9A6B12]">Glosa automática {brl(d.glosaAutomatica)} — Excedente ao limite diário</span>}</td>
              <td data-l="Valor" className="num px-3 text-right">{brl(d.valor)}</td>
              <td data-l="Comprovante" className="px-3">
                {d.comprovante ? <button type="button" title="Abrir comprovante" onClick={() => void abrirComprovante(d.comprovante!)}><Tag tom="ok">✓ {nomeArquivo(d.comprovante)}</Tag></button> : isento(d) ? <Tag tom="cancelado">{d.categoria === 'Quilometragem' ? 'Calculado' : 'Dispensado'}</Tag> : onAnexar ? (
                  <AnexarComprovante onArquivo={(f) => onAnexar(d.id, f)} />
                ) : <Tag tom="reprovado">Pendente</Tag>}
              </td>
              <td data-l="" className="px-3 text-right">{onRemover && d.situacao !== 'aceita' && <button aria-label="Remover lançamento" onClick={() => onRemover(d.id)} className="rounded-lg p-2 text-[#A33B3B] hover:bg-[#F8E5E5]"><Trash2 size={16} /></button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ApprovalPanel({ historico }: { historico: Evento[] }) {
  const [texto, setTexto] = useState('')
  const [perfil, setPerfil] = useState('')
  const perfis = [...new Set(historico.map((e) => e.perfil))]
  const lista = filtrarHistorico(historico, { texto, perfil })
  return (
    <Card titulo="Histórico e auditoria" acao={<span className="num text-xs text-muted">{lista.length} de {historico.length}</span>}>
      {historico.length > 3 && (
        <div className="mb-3 flex flex-wrap gap-2">
          <input aria-label="Filtrar histórico" placeholder="Filtrar por ação, comentário ou pessoa" className={inputCls + ' max-w-xs'} value={texto} onChange={(e) => setTexto(e.target.value)} />
          <select aria-label="Perfil" className={inputCls + ' max-w-48'} value={perfil} onChange={(e) => setPerfil(e.target.value)}><option value="">Todos os perfis</option>{perfis.map((p) => <option key={p}>{p}</option>)}</select>
        </div>
      )}
      {lista.length ? <TripTimeline eventos={lista} /> : <p className="py-4 text-center text-sm text-muted">Nenhum evento com esse filtro.</p>}
    </Card>
  )
}
