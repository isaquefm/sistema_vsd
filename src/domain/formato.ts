const brlFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const brl = (n: number) => brlFmt.format(n)
export const dataBR = (iso: string) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '—')
export const dataHoraBR = (iso: string) => `${dataBR(iso)} ${iso.slice(11, 16)}`
const utc = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}
export const diffDias = (de: string, ate: string) => Math.round((utc(ate) - utc(de)) / 86400000)
export const somaDias = (iso: string, n: number) => new Date(utc(iso) + n * 86400000).toISOString().slice(0, 10)
const horaBrasilia = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
/** Momento dos registros: a data da demonstração (ou de hoje) com a hora de Brasília. */
export const agoraDemo = (hoje: string, agora: Date = new Date()) => `${hoje}T${horaBrasilia.format(agora)}`
/** Soma dias úteis (seg-sex). */
export function somaDiasUteis(iso: string, n: number): string {
  let d = iso
  for (let i = 0; i < n;) {
    d = somaDias(d, 1)
    const dow = new Date(d + 'T12:00:00Z').getUTCDay()
    if (dow !== 0 && dow !== 6) i++
  }
  return d
}
