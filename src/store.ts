/**
 * Estado do front. Os dados vêm da API (server/); as regras e a checagem de perfil rodam no servidor
 * com o mesmo domínio de src/domain. As ações mantêm os nomes do protótipo, agora assíncronas:
 * devolvem true/false (ou o id criado) e, em caso de erro, a mensagem fica em `erro` (faixa no topo).
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { api, configurarApi, ErroApi } from './api'
import type { NovaDespesa, NovaViagem } from './domain/fluxo'
import { POLITICA, type Politica } from './domain/politica'
import { calcularKm, type AcaoConferencia } from './domain/regras'
import type { Auditoria, Categoria, CategoriaCfg, Notificacao, Projeto, Reserva, Setor, Usuario, Viagem } from './domain/tipos'

export type { NovaViagem }

interface Dados {
  hoje: string; viagens: Viagem[]; usuarios: Usuario[]; setores: Setor[]; projetos: Projeto[]; categorias: CategoriaCfg[]
  politica: Politica; notificacoes: Notificacao[]; auditoria: Auditoria[]; demo: boolean
}

interface Estado extends Dados {
  token: string | null
  usuarioId: string | null
  carregado: boolean
  erro: string
  rascunho: NovaViagem | null
  entrar: (email: string, senha: string) => Promise<boolean>
  sair: (expirou?: boolean) => void
  carregar: () => Promise<boolean>
  limparErro: () => void
  avancarDia: () => Promise<boolean>
  salvarRascunho: (r: NovaViagem | null) => void
  criarViagem: (n: NovaViagem) => Promise<string | null>
  reenviarSolicitacao: (id: string, n: NovaViagem) => Promise<boolean>
  decidir: (id: string, aprovar: boolean, comentario?: string) => Promise<boolean>
  devolverParaAjuste: (id: string, comentario: string) => Promise<boolean>
  cancelar: (id: string, motivo: string) => Promise<boolean>
  salvarReserva: (id: string, r: Reserva) => Promise<boolean>
  emitirReservas: (id: string) => Promise<boolean>
  liberarAdiantamento: (id: string) => Promise<boolean>
  iniciarViagem: (id: string) => Promise<boolean>
  registrarRetorno: (id: string) => Promise<boolean>
  lancarDespesa: (id: string, d: NovaDespesa, arquivo?: File) => Promise<boolean>
  anexarComprovante: (id: string, despesaId: string, arquivo: File) => Promise<boolean>
  removerDespesa: (id: string, despesaId: string) => Promise<boolean>
  enviarPrestacao: (id: string) => Promise<boolean>
  iniciarConferencia: (id: string) => Promise<boolean>
  conferir: (id: string, despesaId: string, acao: AcaoConferencia, glosa: number, justificativa: string) => Promise<boolean>
  concluirConferencia: (id: string) => Promise<boolean>
  confirmarDevolucao: (id: string) => Promise<boolean>
  marcarLidas: () => Promise<boolean>
  salvarUsuario: (u: Usuario, senha?: string) => Promise<boolean>
  salvarSetor: (s: Setor) => Promise<boolean>
  removerSetor: (id: string) => Promise<boolean>
  salvarProjeto: (p: Projeto) => Promise<boolean>
  removerProjeto: (id: string) => Promise<boolean>
  salvarCategoria: (c: CategoriaCfg) => Promise<boolean>
  salvarPolitica: (valorKm: number) => Promise<boolean>
}

const vazio: Dados = {
  hoje: new Date().toISOString().slice(0, 10), viagens: [], usuarios: [], setores: [], projetos: [], categorias: [], politica: POLITICA,
  notificacoes: [], auditoria: [], demo: false,
}
const msg = (e: unknown) => (e instanceof ErroApi || e instanceof Error ? e.message : 'Erro inesperado.')
const form = (o: Record<string, string | number | undefined>, arquivo?: File) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) if (v !== undefined) f.append(k, String(v))
  if (arquivo) f.append('comprovante', arquivo)
  return f
}

export const useStore = create<Estado>()(
  persist(
    (set, get) => {
      /** Executa a chamada, recarrega os dados e guarda o erro para a faixa de aviso. */
      const acao = async (fn: () => Promise<unknown>): Promise<boolean> => {
        try {
          set({ erro: '' })
          await fn()
          await get().carregar()
          return true
        } catch (e) {
          set({ erro: msg(e) })
          return false
        }
      }
      const v = (id: string) => `/viagens/${encodeURIComponent(id)}`
      return {
        ...vazio, token: null, usuarioId: null, carregado: false, erro: '', rascunho: null,
        entrar: async (email, senha) => {
          try {
            const r = await api<{ token: string; usuario: Usuario }>('POST', '/auth/login', { email, senha })
            configurarApi(r.token, () => get().sair(true))
            set({ token: r.token, usuarioId: r.usuario.id, erro: '' })
            return await get().carregar()
          } catch (e) {
            set({ erro: msg(e) })
            return false
          }
        },
        sair: (expirou) => {
          configurarApi(null, () => {})
          set({ ...vazio, token: null, usuarioId: null, carregado: false, erro: expirou ? 'Sua sessão expirou. Entre novamente.' : '' })
        },
        carregar: async () => {
          try {
            const d = await api<Dados & { usuario: Usuario }>('GET', '/estado')
            set({ ...d, usuarioId: d.usuario.id, carregado: true })
            return true
          } catch (e) {
            set({ erro: msg(e) })
            return false
          }
        },
        limparErro: () => set({ erro: '' }),
        avancarDia: () => acao(() => api('POST', '/demo/avancar-dia')),
        salvarRascunho: (rascunho) => set({ rascunho }),
        criarViagem: async (n) => {
          let id: string | null = null
          const ok = await acao(async () => { id = (await api<Viagem>('POST', '/viagens', n)).id })
          if (ok) set({ rascunho: null })
          return ok ? id : null
        },
        reenviarSolicitacao: (id, n) => acao(() => api('PUT', v(id), n)),
        decidir: (id, aprovar, comentario) => acao(() => api('POST', `${v(id)}/decisao`, { aprovar, comentario })),
        devolverParaAjuste: (id, comentario) => acao(() => api('POST', `${v(id)}/devolucao-ajuste`, { comentario })),
        cancelar: (id, motivo) => acao(() => api('POST', `${v(id)}/cancelamento`, { motivo })),
        salvarReserva: (id, r) => acao(() => api('PUT', `${v(id)}/reservas/${encodeURIComponent(r.id)}`, r)),
        emitirReservas: (id) => acao(() => api('POST', `${v(id)}/reservas/emissao`)),
        liberarAdiantamento: (id) => acao(() => api('POST', `${v(id)}/adiantamento`)),
        iniciarViagem: (id) => acao(() => api('POST', `${v(id)}/inicio`)),
        registrarRetorno: (id) => acao(() => api('POST', `${v(id)}/retorno`)),
        lancarDespesa: (id, d, arquivo) => acao(() => api('POST', `${v(id)}/despesas`, form({ categoria: d.categoria, data: d.data, valor: d.valor, descricao: d.descricao, km: d.km }, arquivo))),
        anexarComprovante: (id, despesaId, arquivo) => acao(() => api('POST', `${v(id)}/despesas/${encodeURIComponent(despesaId)}/comprovante`, form({}, arquivo))),
        removerDespesa: (id, despesaId) => acao(() => api('DELETE', `${v(id)}/despesas/${encodeURIComponent(despesaId)}`)),
        enviarPrestacao: (id) => acao(() => api('POST', `${v(id)}/prestacao`)),
        iniciarConferencia: (id) => acao(() => api('POST', `${v(id)}/conferencia`)),
        conferir: (id, despesaId, a, glosa, justificativa) => acao(() => api('POST', `${v(id)}/despesas/${encodeURIComponent(despesaId)}/conferencia`, { acao: a, glosa, justificativa })),
        concluirConferencia: (id) => acao(() => api('POST', `${v(id)}/conferencia/conclusao`)),
        confirmarDevolucao: (id) => acao(() => api('POST', `${v(id)}/acerto`)),
        marcarLidas: () => acao(() => api('POST', '/notificacoes/lidas')),
        salvarUsuario: (u, senha) => acao(() => api('PUT', `/usuarios/${encodeURIComponent(u.id)}`, { ...u, senha: senha || undefined })),
        salvarSetor: (s) => acao(() => api('PUT', `/setores/${encodeURIComponent(s.id)}`, s)),
        removerSetor: (id) => acao(() => api('DELETE', `/setores/${encodeURIComponent(id)}`)),
        salvarProjeto: (p) => acao(() => api('PUT', `/projetos/${encodeURIComponent(p.id)}`, p)),
        removerProjeto: (id) => acao(() => api('DELETE', `/projetos/${encodeURIComponent(id)}`)),
        salvarCategoria: (c) => acao(() => api('PUT', `/categorias/${encodeURIComponent(c.nome)}`, c)),
        salvarPolitica: (valorKm) => acao(() => api('PUT', '/politica', { valorKm })),
      }
    },
    {
      name: 'svd-sessao-v1',
      partialize: (s) => ({ token: s.token, usuarioId: s.usuarioId, rascunho: s.rascunho }),
      onRehydrateStorage: () => (s) => { if (s?.token) configurarApi(s.token, () => useStore.getState().sair(true)) },
    },
  ),
)

export const useUsuario = () => useStore((s) => s.usuarios.find((u) => u.id === s.usuarioId))
export const calcKm = (km: number) => calcularKm(km, useStore.getState().politica)
export type { Categoria }
