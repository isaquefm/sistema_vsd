export interface Politica {
  valorKm: number; limiteGestor: number; antecedenciaAereo: number; prazoPrestacaoDiasUteis: number; percAdiantamento: number
  diaria: number; diariaIntl: number; alimentacaoDia: number; alimentacaoDiaIntl: number; transporteLocalDia: number
  passagem: { aereo: number; rodoviario: number; carro: number }; passagemIntl: number
}
export const POLITICA: Politica = {
  valorKm: 1.1, limiteGestor: 6000, antecedenciaAereo: 10, prazoPrestacaoDiasUteis: 5, percAdiantamento: 0.8,
  diaria: 380, diariaIntl: 900, alimentacaoDia: 120, alimentacaoDiaIntl: 300, transporteLocalDia: 70,
  passagem: { aereo: 1450, rodoviario: 280, carro: 0 }, passagemIntl: 6500,
}
