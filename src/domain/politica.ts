export interface Politica {
  valorKm: number; limiteGestor: number; antecedenciaAereo: number; prazoPrestacaoDiasUteis: number; percAdiantamento: number
  diaria: number; diariaIntl: number; alimentacaoDia: number; alimentacaoDiaIntl: number; transporteLocalDia: number
  passagem: { aereo: number; rodoviario: number; carro: number }; passagemIntl: number
  /** Dias antes da ida e depois da volta em que ainda se aceita despesa (marcada como fora do período). */
  folgaDespesaDias: number
  /** Prazo do aprovador, em dias úteis a partir da entrada na alçada. */
  prazoAprovacaoDiasUteis: number
  /** Quanto a reserva pode passar da estimativa sem justificativa (0,10 = 10%). */
  toleranciaReserva: number
}
export const POLITICA: Politica = {
  valorKm: 1.1, limiteGestor: 6000, antecedenciaAereo: 10, prazoPrestacaoDiasUteis: 5, percAdiantamento: 0.8,
  diaria: 380, diariaIntl: 900, alimentacaoDia: 120, alimentacaoDiaIntl: 300, transporteLocalDia: 70,
  passagem: { aereo: 1450, rodoviario: 280, carro: 0 }, passagemIntl: 6500,
  folgaDespesaDias: 1, prazoAprovacaoDiasUteis: 2, toleranciaReserva: 0.1,
}
