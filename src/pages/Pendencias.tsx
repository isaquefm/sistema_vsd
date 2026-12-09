import { useNavigate } from 'react-router-dom'
import { useStore, useUsuario } from '../store'
import { pendenciasDe, ROTULO_PRIORIDADE, TIPO_ROTULO, type TipoPend } from '../pendencias'
import { podeSolicitar } from '../domain/permissoes'
import { Button, Card, EmptyState, PageHeader, StatusBadge, Tag } from '../components/ui'
import { bloqueadoPorPrestacao } from '../domain/regras'
import { Plus } from 'lucide-react'

export default function Pendencias() {
  const u = useUsuario()!
  const { viagens, hoje, usuarios, politica } = useStore()
  const nav = useNavigate()
  const itens = pendenciasDe(u, viagens, hoje, politica)
  const contagem = (Object.keys(TIPO_ROTULO) as TipoPend[]).map((t) => [t, itens.filter((i) => i.tipo === t).length] as const).filter(([, n]) => n > 0)
  const bloqueio = bloqueadoPorPrestacao(viagens, u.id, hoje, politica)
  return (
    <>
      <PageHeader titulo="Minhas pendências" sub={`Olá, ${u.nome.split(' ')[0]}. ${itens.length ? `Você tem ${itens.length} item(ns) para tratar.` : 'Tudo em dia.'}`}
        acoes={podeSolicitar(u.perfil) && <Button onClick={() => nav('/viagens/nova')}><Plus size={16} /> Solicitar viagem</Button>} />
      {bloqueio.length > 0 && (
        <div className="mb-4 rounded-[10px] bg-[#F8E5E5] p-3.5 text-sm text-[#A33B3B]" role="alert">
          <strong>Novas solicitações bloqueadas (RN05):</strong> a prestação de contas de {bloqueio.map((b) => b.numero).join(', ')} está vencida.
        </div>
      )}
      <div className="mb-6 flex flex-wrap gap-3">
        {contagem.map(([t, n]) => (
          <div key={t} className="min-w-36 rounded-[10px] border border-linha bg-white px-5 py-3">
            <p className="num text-[32px] leading-9 font-bold">{n}</p><p className="text-xs text-muted">{TIPO_ROTULO[t]}</p>
          </div>
        ))}
      </div>
      {itens.length === 0 ? <EmptyState titulo="Nada pendente" texto="Quando houver algo para você, aparece aqui." /> : (
        <Card className="p-0">
          <ul className="divide-y divide-linha">
            {itens.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold"><span className="num">{i.viagem.numero}</span> · {i.viagem.trechos[0]?.origem} → {i.viagem.trechos[0]?.destino}</p>
                  <p className="text-xs text-muted">{usuarios.find((x) => x.id === i.viagem.viajanteId)?.nome} · {i.prazo}</p>
                </div>
                <Tag tom={i.prioridade === 'alta' ? 'reprovado' : i.prioridade === 'media' ? 'pendente' : 'cancelado'}>Prioridade {ROTULO_PRIORIDADE[i.prioridade].toLowerCase()}</Tag>
                <StatusBadge status={i.viagem.status} className="hidden lg:inline-flex" />
                <Button variante={i.prioridade === 'baixa' ? 'secundario' : 'primario'} onClick={() => nav(i.rota)}>{i.acao}</Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  )
}
