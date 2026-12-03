import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { somaDias } from './domain/formato'
import { POLITICA, type Politica } from './domain/politica'
import {
  bloqueadoPorPrestacao, calcularEstimativa, calcularKm, calcularSaldo, limiteAdiantamento, podeEnviarPrestacao, proximoStatusAposGestor,
  statusInicial, totalAceito,
} from './domain/regras'
import { AUDITORIA_SEED, CATEGORIAS, HOJE_DEMO, NOTIFICACOES_SEED, PROJETOS, SETORES, USUARIOS, VIAGENS_SEED } from './domain/seed'
import { podeCancelar, resultadoConferencia } from './domain/status'
import {
  PERFIS, type Auditoria, type CategoriaCfg, type Categoria, type Despesa, type Notificacao, type Projeto, type Reserva, type Setor,
  type Status, type Trecho, type Usuario, type Viagem,
} from './domain/tipos'

export interface NovaViagem {
  projetoId: string; motivo: string; internacional: boolean; trechos: Trecho[]; noites: number
  comAlimentacao: boolean; comTransporteLocal: boolean; adiantamento: number; justificativaUrgencia?: string
}

interface Estado {
  usuarioId: string | null
  hoje: string
  seq: number
  viagens: Viagem[]
  usuarios: Usuario[]
  setores: Setor[]
  projetos: Projeto[]
  categorias: CategoriaCfg[]
  politica: Politica
  notificacoes: Notificacao[]
  auditoria: Auditoria[]
  rascunho: NovaViagem | null
  entrar: (id: string | null) => void
  avancarDia: () => void
  salvarRascunho: (r: NovaViagem | null) => void
  criarViagem: (n: NovaViagem) => string
  decidir: (id: string, aprovar: boolean, comentario?: string) => void
  cancelar: (id: string, motivo: string) => void
  salvarReserva: (id: string, r: Reserva) => void
  emitirReservas: (id: string) => void
  liberarAdiantamento: (id: string) => void
  iniciarViagem: (id: string) => void
  registrarRetorno: (id: string) => void
  lancarDespesa: (id: string, d: Omit<Despesa, 'id' | 'situacao' | 'aceito' | 'glosa'>) => void
  anexarComprovante: (id: string, despesaId: string, anexo: { comprovante: string; anexoId: string }) => void
  removerDespesa: (id: string, despesaId: string) => void
  enviarPrestacao: (id: string) => void
  iniciarConferencia: (id: string) => void
  conferir: (id: string, despesaId: string, acao: 'aceitar' | 'glosar' | 'devolver', glosa: number, justificativa: string) => void
  concluirConferencia: (id: string) => void
  confirmarDevolucao: (id: string) => void
  marcarLidas: (para: string[]) => void
  salvarUsuario: (u: Usuario) => void
  salvarSetor: (s: Setor) => void
  removerSetor: (id: string) => void
  salvarProjeto: (p: Projeto) => void
  removerProjeto: (id: string) => void
  salvarCategoria: (c: CategoriaCfg) => void
  salvarPolitica: (valorKm: number) => void
  reiniciar: () => void
}

const inicial = () => ({
  usuarioId: null as string | null, hoje: HOJE_DEMO, seq: 123, viagens: VIAGENS_SEED, usuarios: USUARIOS, setores: SETORES,
  projetos: PROJETOS, categorias: CATEGORIAS, politica: POLITICA, notificacoes: NOTIFICACOES_SEED, auditoria: AUDITORIA_SEED, rascunho: null,
})

let uid = 0
const novoId = (p: string) => `${p}${Date.now().toString(36)}${uid++}`

export const useStore = create<Estado>()(
  persist(
    (set, get) => {
      // data da demonstração + hora local do aparelho
      const agora = () => `${get().hoje}T${new Date().toTimeString().slice(0, 5)}`
      const quem = () => get().usuarios.find((u) => u.id === get().usuarioId)!
      const notif = (para: string, texto: string, v: Viagem, rota: string): Notificacao => ({ id: novoId('n'), para, texto: `${v.numero}: ${texto}`, viagemId: v.id, rota, quando: agora(), lida: false })
      /** Atualiza a viagem, grava histórico, auditoria e notificações. */
      const mudar = (id: string, fn: (v: Viagem) => Partial<Viagem>, decisao: string, comentario?: string, avisos: { para: string; texto: string; rota: string }[] = [], audit = true) => {
        const u = quem()
        const antiga = get().viagens.find((x) => x.id === id)!
        const nova: Viagem = { ...antiga, ...fn(antiga) }
        nova.historico = [...antiga.historico, { quando: agora(), quem: u.nome, perfil: PERFIS[u.perfil], decisao, comentario }]
        set((s) => ({
          viagens: s.viagens.map((x) => (x.id === id ? nova : x)),
          notificacoes: [...avisos.map((a) => notif(a.para, a.texto, nova, a.rota)), ...s.notificacoes],
          auditoria: audit ? [{ quando: agora(), quem: u.nome, acao: decisao, viagem: nova.numero }, ...s.auditoria] : s.auditoria,
        }))
      }
      const nomeViaj = (v: Viagem) => get().usuarios.find((u) => u.id === v.viajanteId)?.nome ?? ''
      return {
        ...inicial(),
        entrar: (id) => set({ usuarioId: id }),
        avancarDia: () => set((s) => ({ hoje: somaDias(s.hoje, 1) })),
        salvarRascunho: (rascunho) => set({ rascunho }),
        criarViagem: (n) => {
          const u = quem()
          const seq = get().seq
          const d = statusInicial(u.perfil)
          if ('bloqueado' in d) throw new Error(d.bloqueado)
          if (bloqueadoPorPrestacao(get().viagens, u.id, get().hoje, get().politica).length) throw new Error('RN05: há prestação de contas vencida.')
          const estimativa = calcularEstimativa(n, get().politica)
          const id = `v${seq}`
          const v: Viagem = {
            id, numero: `VG-2026-${String(seq).padStart(5, '0')}`, viajanteId: u.id, projetoId: n.projetoId, motivo: n.motivo, internacional: n.internacional,
            trechos: n.trechos, noites: n.noites, comAlimentacao: n.comAlimentacao, comTransporteLocal: n.comTransporteLocal, estimativa,
            adiantamentoSolicitado: Math.min(n.adiantamento, limiteAdiantamento(estimativa, get().politica)), adiantamentoLiberado: 0,
            justificativaUrgencia: n.justificativaUrgencia, status: d.status, reservas: [], despesas: [], criadaEm: agora(),
            historico: [{ quando: agora(), quem: u.nome, perfil: PERFIS[u.perfil], decisao: 'Solicitação enviada', comentario: n.justificativaUrgencia ? `Urgência: ${n.justificativaUrgencia}` : undefined }],
          }
          const aprovador = d.status === 'aguardando_diretoria' ? 'DFI' : 'GES'
          set((s) => ({
            seq: s.seq + 1, viagens: [v, ...s.viagens], rascunho: null,
            notificacoes: [notif(aprovador, 'aguarda sua aprovação', v, `/aprovacoes?v=${id}`), ...s.notificacoes],
            auditoria: [{ quando: agora(), quem: u.nome, acao: 'Solicitação enviada', viagem: v.numero }, ...s.auditoria],
          }))
          return id
        },
        decidir: (id, aprovar, comentario) => {
          const v = get().viagens.find((x) => x.id === id)!
          const u = quem()
          if (v.viajanteId === u.id) throw new Error('RN03: o viajante não aprova a própria viagem.')
          const alcada = v.status === 'aguardando_gestor' ? 'GES' : v.status === 'aguardando_diretoria' ? 'DFI' : null
          if (!alcada || u.perfil !== alcada) throw new Error('Esta viagem não está aguardando a sua aprovação.')
          if (!aprovar) {
            mudar(id, () => ({ status: 'cancelada' }), 'Reprovada', comentario, [{ para: v.viajanteId, texto: `foi reprovada (${comentario})`, rota: `/viagens/${id}` }])
            return
          }
          const prox: Status = v.status === 'aguardando_gestor' ? proximoStatusAposGestor(v.estimativa.total, v.internacional, get().politica) : 'aprovada'
          const avisos = prox === 'aguardando_diretoria'
            ? [{ para: 'DFI', texto: 'aguarda aprovação da diretoria', rota: `/aprovacoes?v=${id}` }]
            : [{ para: 'AGV', texto: 'aprovada: registrar reservas', rota: `/reservas?v=${id}` }, { para: v.viajanteId, texto: 'foi aprovada', rota: `/viagens/${id}` }]
          const reservas: Reserva[] = prox === 'aprovada'
            ? [
                ...v.trechos.filter((t) => t.transporte !== 'carro').map((t, i) => ({
                  id: novoId('r') + i, tipo: 'Passagem' as const, descricao: `${t.origem} → ${t.destino}`, fornecedor: '', localizador: '', valor: 0,
                  estimado: v.internacional && t.transporte === 'aereo' ? get().politica.passagemIntl : get().politica.passagem[t.transporte], emitida: false,
                })),
                ...(v.noites > 0 ? [{ id: novoId('rh'), tipo: 'Hospedagem' as const, descricao: `${v.noites} noites`, fornecedor: '', localizador: '', valor: 0, estimado: v.estimativa.hospedagem, emitida: false }] : []),
              ]
            : []
          mudar(id, () => ({ status: prox, reservas: prox === 'aprovada' ? reservas : v.reservas }), v.status === 'aguardando_gestor' ? 'Aprovada pelo gestor' : 'Aprovada pela diretoria', comentario, avisos)
        },
        cancelar: (id, motivo) => {
          const v = get().viagens.find((x) => x.id === id)!
          if (!podeCancelar(v.status)) throw new Error('Regra em aberto: cancelamento após a emissão das reservas.')
          mudar(id, () => ({ status: 'cancelada' }), 'Cancelada', motivo)
        },
        salvarReserva: (id, r) => mudar(id, (v) => ({ reservas: v.reservas.map((x) => (x.id === r.id ? r : x)) }), `Reserva atualizada (${r.descricao})`, undefined, [], false),
        emitirReservas: (id) => {
          const v = get().viagens.find((x) => x.id === id)!
          mudar(id, () => ({ status: 'reservas_emitidas' }), 'Reservas emitidas', undefined, [
            { para: v.viajanteId, texto: 'reservas emitidas', rota: `/viagens/${id}` },
            ...(v.adiantamentoSolicitado > 0 && v.adiantamentoLiberado === 0 ? [{ para: 'FIN', texto: 'liberar adiantamento', rota: `/reservas?v=${id}` }] : []),
          ])
        },
        liberarAdiantamento: (id) => {
          const v = get().viagens.find((x) => x.id === id)!
          mudar(id, () => ({ adiantamentoLiberado: v.adiantamentoSolicitado }), `Adiantamento liberado`, undefined, [{ para: v.viajanteId, texto: 'adiantamento liberado', rota: `/viagens/${id}` }])
        },
        iniciarViagem: (id) => mudar(id, () => ({ status: 'em_viagem' }), 'Viagem iniciada', undefined, [], false),
        registrarRetorno: (id) => {
          const v = get().viagens.find((x) => x.id === id)!
          mudar(id, () => ({ status: 'aguardando_prestacao', dataRetorno: get().hoje }), 'Retorno registrado', undefined,
            [{ para: v.viajanteId, texto: 'prestação de contas em até 5 dias úteis', rota: `/despesas?v=${id}` }], false)
        },
        lancarDespesa: (id, d) => mudar(id, (v) => ({ despesas: [...v.despesas, { ...d, id: novoId('d'), situacao: 'lancada', aceito: 0, glosa: 0 }] }), `Despesa lançada: ${d.categoria}`, undefined, [], false),
        anexarComprovante: (id, despesaId, anexo) => mudar(id, (v) => ({ despesas: v.despesas.map((x) => (x.id === despesaId ? { ...x, ...anexo } : x)) }), 'Comprovante anexado', undefined, [], false),
        removerDespesa: (id, despesaId) => mudar(id, (v) => ({ despesas: v.despesas.filter((x) => x.id !== despesaId) }), 'Despesa removida', undefined, [], false),
        enviarPrestacao: (id) => {
          const v = get().viagens.find((x) => x.id === id)!
          if (!podeEnviarPrestacao(v)) throw new Error('Há lançamentos sem comprovante.')
          mudar(id, (x) => ({ status: 'prestacao_enviada', despesas: x.despesas.map((d) => (d.situacao === 'devolvida' ? { ...d, situacao: 'lancada' as const, justificativa: undefined } : d)) }),
            'Prestação de contas enviada', undefined, [{ para: 'FIN', texto: `prestação de ${nomeViaj(v)} para conferir`, rota: `/conferencia?v=${id}` }])
        },
        iniciarConferencia: (id) => mudar(id, () => ({ status: 'em_conferencia' }), 'Conferência iniciada', undefined, [], false),
        conferir: (id, despesaId, acao, glosa, justificativa) =>
          mudar(id, (v) => ({
            despesas: v.despesas.map((d) => {
              if (d.id !== despesaId) return d
              if (acao === 'aceitar') return { ...d, situacao: 'aceita' as const, aceito: d.valor, glosa: 0, justificativa: undefined }
              if (acao === 'glosar') return { ...d, situacao: 'glosada' as const, aceito: Math.max(0, d.valor - glosa), glosa, justificativa }
              return { ...d, situacao: 'devolvida' as const, aceito: 0, glosa: 0, comprovante: undefined, anexoId: undefined, justificativa }
            }),
          }), acao === 'aceitar' ? 'Despesa aceita' : acao === 'glosar' ? `Despesa glosada (R$ ${glosa.toFixed(2)})` : 'Despesa devolvida ao viajante', justificativa),
        concluirConferencia: (id) => {
          const v = get().viagens.find((x) => x.id === id)!
          const pend = v.despesas.some((d) => d.situacao === 'devolvida')
          const saldo = calcularSaldo(v.adiantamentoLiberado, totalAceito(v))
          const prox = resultadoConferencia(saldo, pend)
          const avisos = [{ para: v.viajanteId, texto: prox === 'devolvida' ? 'prestação devolvida: corrija os comprovantes' : prox === 'aguardando_acerto' ? `devolva ${saldo.toFixed(2)} ao financeiro` : 'viagem encerrada', rota: prox === 'devolvida' ? `/despesas?v=${id}` : `/viagens/${id}` }]
          mudar(id, () => ({ status: prox }), 'Conferência concluída', `Saldo ${saldo.toFixed(2)}`, avisos)
        },
        confirmarDevolucao: (id) => mudar(id, () => ({ status: 'encerrada' }), 'Devolução confirmada: viagem encerrada'),
        marcarLidas: (para) => set((s) => ({ notificacoes: s.notificacoes.map((n) => (para.includes(n.para) ? { ...n, lida: true } : n)) })),
        salvarUsuario: (u) => set((s) => ({ usuarios: s.usuarios.some((x) => x.id === u.id) ? s.usuarios.map((x) => (x.id === u.id ? u : x)) : [...s.usuarios, u], auditoria: [{ quando: agora(), quem: quem().nome, acao: `Usuário salvo: ${u.nome}` }, ...s.auditoria] })),
        salvarSetor: (x) => set((s) => ({ setores: s.setores.some((y) => y.id === x.id) ? s.setores.map((y) => (y.id === x.id ? x : y)) : [...s.setores, x] })),
        removerSetor: (id) => set((s) => ({ setores: s.setores.filter((x) => x.id !== id) })),
        salvarProjeto: (p) => set((s) => ({ projetos: s.projetos.some((y) => y.id === p.id) ? s.projetos.map((y) => (y.id === p.id ? p : y)) : [...s.projetos, p] })),
        removerProjeto: (id) => set((s) => ({ projetos: s.projetos.filter((x) => x.id !== id) })),
        salvarCategoria: (c) => set((s) => ({ categorias: s.categorias.map((x) => (x.nome === c.nome ? c : x)) })),
        salvarPolitica: (valorKm) => set((s) => ({ politica: { ...s.politica, valorKm }, auditoria: [{ quando: agora(), quem: quem().nome, acao: `Valor/km alterado para ${valorKm}` }, ...s.auditoria] })),
        reiniciar: () => set({ ...inicial(), usuarioId: get().usuarioId }),
      }
    },
    { name: 'svd-demo-v1' },
  ),
)

export const useUsuario = () => useStore((s) => s.usuarios.find((u) => u.id === s.usuarioId))
export const calcKm = (km: number) => calcularKm(km, useStore.getState().politica)
export type { Categoria }
