import { Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { brl, dataBR } from '../domain/formato'
import { bloqueadoPorPrestacao, erroDatas, calcularEstimativa, exigeDiretoria, exigeJustificativaUrgencia, limiteAdiantamento, quemAprova, statusInicial, antecedenciaAerea, noitesDaViagem } from '../domain/regras'
import { TRANSPORTE } from '../domain/status'
import type { Trecho, Transporte } from '../domain/tipos'
import { useStore, useUsuario, type NovaViagem } from '../store'
import { Alerta, Button, Card, EstimativaLinhas, Field, inputCls, PageHeader, Tag, TripSegmentCard } from '../components/ui'

const vazio = (n: number): Trecho => ({ id: `t${n}${Math.random().toString(36).slice(2, 6)}`, origem: '', destino: '', data: '', transporte: 'aereo' })
const PASSOS = ['Dados', 'Trechos', 'Hospedagem e necessidades', 'Revisão e envio']

export default function SolicitarViagem() {
  const u = useUsuario()!
  const { projetos, viagens, hoje, rascunho, salvarRascunho, criarViagem, reenviarSolicitacao, politica } = useStore()
  const nav = useNavigate()
  const [params] = useSearchParams()
  // T06: solicitação devolvida para ajuste abre aqui para correção e reenvio
  const emAjuste = viagens.find((v) => v.id === params.get('editar') && v.viajanteId === u.id && v.status === 'devolvida_ajuste')
  const pedidoAjuste = emAjuste && [...emAjuste.historico].reverse().find((h) => h.decisao === 'Devolvida para ajuste')
  const [passo, setPasso] = useState(0)
  const [f, setF] = useState<NovaViagem>(emAjuste ? {
    projetoId: emAjuste.projetoId, motivo: emAjuste.motivo, internacional: emAjuste.internacional, trechos: emAjuste.trechos, noites: emAjuste.noites,
    comAlimentacao: emAjuste.comAlimentacao, comTransporteLocal: emAjuste.comTransporteLocal, adiantamento: emAjuste.adiantamentoSolicitado,
    justificativaUrgencia: emAjuste.justificativaUrgencia,
  } : rascunho ?? {
    projetoId: '', motivo: '', internacional: false, trechos: [vazio(1), vazio(2)], noites: 1, comAlimentacao: true, comTransporteLocal: true, adiantamento: 0,
  })
  const [just, setJust] = useState(f.justificativaUrgencia ?? '')
  const [tentou, setTentou] = useState(false)
  const [salvo, setSalvo] = useState(false)
  const [erroEnvio, setErroEnvio] = useState('')

  const bloqueios = bloqueadoPorPrestacao(viagens, u.id, hoje, politica)
  const destino = statusInicial(u.perfil)
  const est = useMemo(() => calcularEstimativa(f, politica), [f, politica])
  const urgencia = exigeJustificativaUrgencia(f.trechos, hoje, politica)
  const antec = antecedenciaAerea(f.trechos, hoje)
  const limite = limiteAdiantamento(est, politica)
  const aprovadores = quemAprova(u.perfil, est.total, f.internacional, politica)
  const fora = exigeDiretoria(est.total, f.internacional, politica)
  const [avisoAdi, setAvisoAdi] = useState('')
  // RN04: se o limite cair (menos noites, sem alimentação…), o adiantamento acompanha, com aviso
  useEffect(() => {
    if (f.adiantamento <= limite) return
    setF((x) => ({ ...x, adiantamento: limite }))
    setAvisoAdi(`O limite mudou para ${brl(limite)} com as alterações; o adiantamento foi ajustado.`)
  }, [limite, f.adiantamento])
  const mudarAdiantamento = (valor: number) => {
    const pedido = Math.max(0, valor || 0)
    setAvisoAdi(pedido > limite ? `Você pediu ${brl(pedido)}, mas o máximo é ${brl(limite)} (RN04). O valor foi ajustado para o limite.` : '')
    set('adiantamento', Math.min(limite, pedido))
  }

  const [mexeu, setMexeu] = useState(false)
  const marcarFormSujo = useStore((s) => s.marcarFormSujo)
  // formulário alterado e não salvo/enviado: sair da conta pede confirmação
  useEffect(() => { marcarFormSujo(mexeu && !salvo) }, [mexeu, salvo, marcarFormSujo])
  useEffect(() => () => marcarFormSujo(false), [marcarFormSujo])
  const set = <K extends keyof NovaViagem>(k: K, v: NovaViagem[K]) => { setSalvo(false); setMexeu(true); setF((x) => ({ ...x, [k]: v })) }
  /** Ao mudar as datas, as noites são recalculadas (ida até volta); o viajante ainda pode ajustar no passo 3. */
  const mudarTrechos = (trechos: Trecho[]) => {
    const noites = noitesDaViagem(trechos)
    setSalvo(false)
    setMexeu(true)
    setF((x) => ({ ...x, trechos, noites: noites ?? x.noites }))
  }
  const setT = (i: number, p: Partial<Trecho>) => mudarTrechos(f.trechos.map((t, j) => (j === i ? { ...t, ...p } : t)))
  const noitesCalc = noitesDaViagem(f.trechos)

  const datas = erroDatas(f.trechos, hoje)
  const err = {
    dados: !f.projetoId || f.motivo.trim().length < 5,
    trechos: f.trechos.some((t) => !t.origem || !t.destino || !t.data) || !!datas,
    urgencia: urgencia && just.trim().length < 5,
  }
  const bloqueado = bloqueios.length > 0 || 'bloqueado' in destino
  const proximo = () => {
    setTentou(true)
    if (passo === 0 && err.dados) return
    if (passo === 1 && (err.trechos || err.urgencia)) return
    setTentou(false)
    setPasso(passo + 1)
  }
  const enviar = async () => {
    setTentou(true)
    if (err.dados || err.trechos || err.urgencia || bloqueado) return
    const dadosEnvio = { ...f, justificativaUrgencia: urgencia ? just : undefined }
    const id = emAjuste ? ((await reenviarSolicitacao(emAjuste.id, dadosEnvio)) ? emAjuste.id : null) : await criarViagem(dadosEnvio)
    if (id) nav(`/viagens/${id}`)
    else { setErroEnvio(useStore.getState().erro); useStore.getState().limparErro() }
  }

  return (
    <>
      <PageHeader titulo={emAjuste ? `Corrigir solicitação ${emAjuste.numero}` : 'Solicitar viagem'} sub="Preencha em 4 passos. A estimativa e o fluxo de aprovação são calculados automaticamente." />
      {pedidoAjuste && <div className="mb-4"><Alerta tom="pendente" titulo={`Devolvida para ajuste por ${pedidoAjuste.quem} (${pedidoAjuste.perfil})`}>{pedidoAjuste.comentario}</Alerta></div>}
      {bloqueios.length > 0 && <div className="mb-4"><Alerta tom="reprovado" titulo="Solicitação bloqueada (RN05)">Prestação de contas vencida em {bloqueios.map((b) => b.numero).join(', ')}. O formulário fica liberado assim que você enviar a prestação.
        <div className="mt-2"><Button onClick={() => nav(`/despesas?v=${bloqueios[0].id}`)}>Prestar contas agora</Button></div></Alerta></div>}
      {'bloqueado' in destino && <div className="mb-4"><Alerta tom="reprovado" titulo="Regra em aberto">{destino.bloqueado}</Alerta></div>}
      <ol className="mb-6 flex flex-wrap gap-2" aria-label="Passos">
        {PASSOS.map((p, i) => (
          <li key={p} aria-current={i === passo ? 'step' : undefined} className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${i === passo ? 'border-teal-500 bg-teal-500 text-white' : i < passo ? 'border-teal-500 text-teal-700' : 'border-[#C9D3DD] text-muted'}`}>
            <span className="num">{i < passo ? '✓' : i + 1}</span> {p}
          </li>
        ))}
      </ol>
      <div className="grid gap-6 lg:grid-cols-3">
        <fieldset disabled={bloqueado} className={`min-w-0 space-y-4 lg:col-span-2 ${bloqueado ? 'opacity-60' : ''}`} aria-label="Formulário da solicitação">
          {passo === 0 && (
            <Card titulo="Dados da viagem">
              <div className="space-y-4">
                <Field label="Projeto / centro de custo" erro={tentou && !f.projetoId ? 'Selecione o projeto.' : undefined}>
                  <select className={inputCls} value={f.projetoId} onChange={(e) => set('projetoId', e.target.value)}>
                    <option value="">Selecione…</option>
                    {projetos.filter((p) => p.ativo).map((p) => <option key={p.id} value={p.id}>{p.codigo} · {p.nome} ({p.cliente})</option>)}
                  </select>
                </Field>
                <Field label="Motivo da viagem" erro={tentou && f.motivo.trim().length < 5 ? 'Descreva o motivo (mín. 5 caracteres).' : undefined}>
                  <textarea className={inputCls + ' h-24 py-2'} value={f.motivo} onChange={(e) => set('motivo', e.target.value)} />
                </Field>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={f.internacional} onChange={(e) => set('internacional', e.target.checked)} /> Viagem internacional <span className="text-xs text-muted">(exige gestor e diretor financeiro)</span></label>
              </div>
            </Card>
          )}
          {passo === 1 && (
            <div className="space-y-3">
              {f.trechos.map((t, i) => (
                <TripSegmentCard key={t.id} t={t} indice={i}>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Origem" erro={tentou && !t.origem ? 'Obrigatório' : undefined}><input className={inputCls} value={t.origem} onChange={(e) => setT(i, { origem: e.target.value })} /></Field>
                    <Field label="Destino" erro={tentou && !t.destino ? 'Obrigatório' : undefined}><input className={inputCls} value={t.destino} onChange={(e) => setT(i, { destino: e.target.value })} /></Field>
                    <Field label="Data" erro={tentou && !t.data ? 'Obrigatório' : undefined}><input type="date" min={hoje} className={inputCls} value={t.data} onChange={(e) => setT(i, { data: e.target.value })} /></Field>
                    <Field label="Transporte"><select className={inputCls} value={t.transporte} onChange={(e) => setT(i, { transporte: e.target.value as Transporte })}>
                      <option value="aereo">Aéreo</option><option value="rodoviario">Rodoviário</option><option value="carro">Carro próprio (km)</option></select></Field>
                  </div>
                  {f.trechos.length > 1 && <Button variante="fantasma" className="mt-2 h-8 px-2 text-xs" onClick={() => mudarTrechos(f.trechos.filter((_, j) => j !== i))}><Trash2 size={14} /> Remover trecho</Button>}
                </TripSegmentCard>
              ))}
              <Button variante="secundario" onClick={() => mudarTrechos([...f.trechos, vazio(f.trechos.length + 1)])}><Plus size={16} /> Adicionar trecho</Button>
              {datas && <Alerta tom="reprovado">{datas}</Alerta>}
              {urgencia && (
                <Alerta tom="pendente" titulo={`Urgência (RN01): aéreo com ${antec} dia(s) de antecedência`}>
                  São exigidos {politica.antecedenciaAereo} dias. Justifique a urgência para enviar.
                  <textarea aria-label="Justificativa de urgência" className={inputCls + ' mt-2 h-20 bg-white py-2'} value={just} onChange={(e) => { setSalvo(false); setMexeu(true); setJust(e.target.value) }} placeholder="Justificativa obrigatória" />
                  {tentou && err.urgencia && <p className="mt-1 text-xs font-semibold text-[#A33B3B]">Escreva a justificativa (mín. 5 caracteres) para continuar.</p>}
                </Alerta>
              )}
            </div>
          )}
          {passo === 2 && (
            <Card titulo="Hospedagem e necessidades">
              <div className="space-y-4">
                <Field label="Noites de hospedagem" dica={noitesCalc === null ? 'Informe as noites (só há trecho de ida).' : noitesCalc === f.noites ? `Calculado pelas datas: ${dataBR(f.trechos[0].data)} a ${dataBR(f.trechos[f.trechos.length - 1].data)}. Pode ajustar.` : `Pelas datas seriam ${noitesCalc} noite(s); você ajustou para ${f.noites}.`}><input type="number" min={0} className={inputCls} value={f.noites} onChange={(e) => set('noites', Math.max(0, Math.floor(Number(e.target.value))))} /></Field>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={f.comAlimentacao} onChange={(e) => set('comAlimentacao', e.target.checked)} /> Alimentação</label>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={f.comTransporteLocal} onChange={(e) => set('comTransporteLocal', e.target.checked)} /> Transporte local</label>
                <Field label="Adiantamento (R$)" dica={`Máximo ${brl(limite)} = 80% de alimentação + transporte local (RN04).`}>
                  <input type="number" min={0} step="0.01" className={inputCls + ' num'} value={f.adiantamento} onChange={(e) => mudarAdiantamento(Number(e.target.value))} />
                </Field>
                {avisoAdi && <Alerta tom="pendente">{avisoAdi}</Alerta>}
              </div>
            </Card>
          )}
          {passo === 3 && (
            <Card titulo="Revisão">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-muted">Projeto</dt><dd>{projetos.find((p) => p.id === f.projetoId)?.codigo}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Motivo</dt><dd className="max-w-[60%] text-right">{f.motivo}</dd></div>
                {f.trechos.map((t, i) => <div key={t.id} className="flex justify-between"><dt className="text-muted">Trecho {i + 1}</dt><dd className="num">{t.origem} → {t.destino} · {t.data.split('-').reverse().join('/')} · {TRANSPORTE[t.transporte]}</dd></div>)}
                <div className="flex justify-between"><dt className="text-muted">Adiantamento</dt><dd className="num">{brl(f.adiantamento)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Aprovação</dt><dd>{aprovadores.join(' → ') || 'Bloqueada'}</dd></div>
              </dl>
              {urgencia && <div className="mt-3"><Alerta titulo="Justificativa de urgência">{just || <span className="font-semibold">Obrigatória: volte ao passo Trechos.</span>}</Alerta></div>}
              {tentou && err.urgencia && <p className="mt-2 text-sm font-medium text-[#A33B3B]" role="alert">Informe a justificativa de urgência no passo Trechos.</p>}
              {erroEnvio && <p className="mt-2 text-sm font-medium text-[#A33B3B]" role="alert">{erroEnvio}</p>}
            </Card>
          )}
          <div className="flex flex-wrap justify-between gap-2">
            <div className="flex gap-2">
              {passo > 0 && <Button variante="secundario" onClick={() => setPasso(passo - 1)}>Voltar</Button>}
              {!emAjuste && <Button variante="fantasma" onClick={() => { salvarRascunho({ ...f, justificativaUrgencia: just }); setSalvo(true) }}>{salvo ? 'Rascunho salvo ✓' : 'Salvar rascunho'}</Button>}
            </div>
            {passo < 3 ? <Button onClick={proximo}>Continuar</Button> : <Button onClick={() => void enviar()} disabled={bloqueado}>{emAjuste ? 'Reenviar solicitação' : 'Enviar solicitação'}</Button>}
          </div>
        </fieldset>
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Card titulo="Estimativa automática">
            <Tag tom="cancelado">Estimado — ainda não reservado</Tag>
            <div className="mt-3"><EstimativaLinhas e={est} /></div>
            <p className="mt-3 text-xs">{fora ? <Tag tom="pendente">{f.internacional ? 'Internacional' : `Acima de ${brl(politica.limiteGestor)}`}: dupla alçada</Tag> : <Tag tom="ok">Dentro da política do gestor</Tag>}</p>
            <div className="mt-4 border-t border-linha pt-3">
              <p className="text-xs font-semibold text-muted">QUEM VAI APROVAR</p>
              <p className="mt-1 text-sm font-medium">{aprovadores.length ? aprovadores.join(' → ') : '—'}</p>
              {u.perfil === 'GES' && <p className="mt-1 text-xs text-muted">Você é gestor: não aprova a própria viagem (RN03).</p>}
            </div>
          </Card>
        </aside>
      </div>
    </>
  )
}
