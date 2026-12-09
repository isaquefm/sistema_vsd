export type Perfil = 'VIA' | 'GES' | 'AGV' | 'FIN' | 'DFI' | 'ADM'
export const PERFIS: Record<Perfil, string> = {
  VIA: 'Viajante', GES: 'Gestor', AGV: 'Agente de viagens', FIN: 'Financeiro', DFI: 'Diretor financeiro', ADM: 'Administrador',
}

export type Status =
  | 'aguardando_gestor' | 'aguardando_diretoria' | 'devolvida_ajuste' | 'aprovada' | 'reservas_emitidas' | 'em_viagem'
  | 'aguardando_prestacao' | 'prestacao_enviada' | 'em_conferencia' | 'devolvida'
  | 'aguardando_acerto' | 'encerrada' | 'cancelada'

export type Transporte = 'aereo' | 'rodoviario' | 'carro'
export interface Trecho { id: string; origem: string; destino: string; data: string; transporte: Transporte }

export interface Estimativa { passagem: number; hospedagem: number; alimentacao: number; transporteLocal: number; total: number }

export interface Reserva {
  id: string; tipo: 'Passagem' | 'Hospedagem'; descricao: string; fornecedor: string; localizador: string
  valor: number; estimado: number; voucher?: string; emitida: boolean
  /** Obrigatória quando o valor passa da estimativa além da tolerância da política. */
  justificativa?: string
}

export type Categoria = 'Passagem aérea' | 'Hospedagem' | 'Alimentação' | 'Transporte local' | 'Quilometragem' | 'Outros' | 'Despesa pessoal'
export type SituacaoDespesa = 'lancada' | 'aceita' | 'glosada' | 'devolvida'
export interface Despesa {
  id: string; categoria: Categoria; data: string; valor: number; descricao: string
  comprovante?: string; km?: number; situacao: SituacaoDespesa; aceito: number; glosa: number; justificativa?: string
  /** Parte do valor acima do limite diário da categoria (glosa automática, critério 4). */
  glosaAutomatica?: number
}

export interface Evento { quando: string; quem: string; perfil: string; decisao: string; comentario?: string }

export interface Viagem {
  id: string; numero: string; viajanteId: string; projetoId: string; motivo: string; internacional: boolean
  trechos: Trecho[]; noites: number; comAlimentacao: boolean; comTransporteLocal: boolean
  estimativa: Estimativa; adiantamentoSolicitado: number; adiantamentoLiberado: number
  justificativaUrgencia?: string; status: Status; reservas: Reserva[]; despesas: Despesa[]
  historico: Evento[]; dataRetorno?: string; criadaEm: string
}

export interface Usuario { id: string; nome: string; email: string; perfil: Perfil; setor: string; gestorId?: string; ativo: boolean }
export interface Setor { id: string; nome: string; gestorId?: string }
export interface Projeto { id: string; codigo: string; nome: string; cliente: string; ativo: boolean }
export interface CategoriaCfg { nome: Categoria; exigeComprovante: boolean; limiteDiario?: number }
export interface Notificacao { id: string; para: string; texto: string; viagemId: string; rota: string; quando: string; lida: boolean }
export interface Auditoria { quando: string; quem: string; acao: string; viagem?: string }
