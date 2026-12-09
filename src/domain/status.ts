import type { Status, Transporte } from './tipos'

export type Tom = 'ok' | 'andamento' | 'pendente' | 'reprovado' | 'cancelado'
export const ORDEM: Status[] = [
  'aguardando_gestor', 'aguardando_diretoria', 'devolvida_ajuste', 'aprovada', 'reservas_emitidas', 'em_viagem',
  'aguardando_prestacao', 'prestacao_enviada', 'em_conferencia', 'devolvida', 'aguardando_acerto', 'encerrada', 'cancelada',
]
export const STATUS_INFO: Record<Status, { rotulo: string; tom: Tom }> = {
  aguardando_gestor: { rotulo: 'Aguardando gestor', tom: 'pendente' },
  aguardando_diretoria: { rotulo: 'Aguardando diretoria', tom: 'pendente' },
  devolvida_ajuste: { rotulo: 'Devolvida para ajuste', tom: 'pendente' },
  aprovada: { rotulo: 'Aprovada', tom: 'andamento' },
  reservas_emitidas: { rotulo: 'Reservas emitidas', tom: 'andamento' },
  em_viagem: { rotulo: 'Em viagem', tom: 'andamento' },
  aguardando_prestacao: { rotulo: 'Aguardando prestação de contas', tom: 'pendente' },
  prestacao_enviada: { rotulo: 'Prestação enviada', tom: 'andamento' },
  em_conferencia: { rotulo: 'Em conferência', tom: 'andamento' },
  devolvida: { rotulo: 'Devolvida ao viajante', tom: 'pendente' },
  aguardando_acerto: { rotulo: 'Aguardando acerto', tom: 'pendente' },
  encerrada: { rotulo: 'Encerrada', tom: 'ok' },
  cancelada: { rotulo: 'Reprovada/Cancelada', tom: 'reprovado' },
}

/** Máquina de estados: transições permitidas. */
export const TRANSICOES: Record<Status, Status[]> = {
  aguardando_gestor: ['aprovada', 'aguardando_diretoria', 'devolvida_ajuste', 'cancelada'],
  aguardando_diretoria: ['aprovada', 'devolvida_ajuste', 'cancelada'],
  // T06: o viajante corrige e reenvia; volta para a mesma alçada inicial (RN03)
  devolvida_ajuste: ['aguardando_gestor', 'aguardando_diretoria', 'cancelada'],
  aprovada: ['reservas_emitidas', 'cancelada'],
  reservas_emitidas: ['em_viagem'], // cancelar após emissão: Regra em aberto (ver Lacunas: cancelamento após emissão)
  em_viagem: ['aguardando_prestacao'],
  aguardando_prestacao: ['prestacao_enviada'],
  prestacao_enviada: ['em_conferencia'],
  em_conferencia: ['aguardando_acerto', 'encerrada', 'devolvida'],
  devolvida: ['prestacao_enviada'],
  aguardando_acerto: ['encerrada'],
  encerrada: [],
  cancelada: [],
}
export const podeTransitar = (de: Status, para: Status) => TRANSICOES[de].includes(para)

/** Cancelamento permitido somente antes da emissão das reservas (ver Lacunas: cancelamento após emissão). */
export const podeCancelar = (s: Status) =>
  s === 'aguardando_gestor' || s === 'aguardando_diretoria' || s === 'devolvida_ajuste' || s === 'aprovada'

export function resultadoConferencia(saldo: number, temPendenciaComprovante: boolean): Status {
  if (temPendenciaComprovante) return 'devolvida'
  return saldo > 0 ? 'aguardando_acerto' : 'encerrada'
}

/** Linha do tempo principal (T05/T10): os desvios (devolução, reprovação) aparecem à parte. */
export const ETAPAS = ['Aprovação', 'Reservas', 'Viagem', 'Prestação de contas', 'Conferência', 'Acerto'] as const
const ETAPA_DO_STATUS: Record<Status, number> = {
  aguardando_gestor: 0, aguardando_diretoria: 0, devolvida_ajuste: 0, aprovada: 1, reservas_emitidas: 2, em_viagem: 2,
  aguardando_prestacao: 3, devolvida: 3, prestacao_enviada: 4, em_conferencia: 4, aguardando_acerto: 5, encerrada: ETAPAS.length, cancelada: -1,
}
const DESVIOS: Partial<Record<Status, string>> = { devolvida_ajuste: STATUS_INFO.devolvida_ajuste.rotulo, devolvida: STATUS_INFO.devolvida.rotulo, cancelada: STATUS_INFO.cancelada.rotulo }
/** Etapa atual (ETAPAS.length = todas concluídas; -1 = fora da linha) e o desvio, se houver. */
export const etapaDaViagem = (s: Status): { indice: number; desvio?: string } =>
  DESVIOS[s] ? { indice: ETAPA_DO_STATUS[s], desvio: DESVIOS[s] } : { indice: ETAPA_DO_STATUS[s] }

export const TRANSPORTE: Record<Transporte, string> = { aereo: 'Aéreo', rodoviario: 'Rodoviário', carro: 'Carro próprio' }
