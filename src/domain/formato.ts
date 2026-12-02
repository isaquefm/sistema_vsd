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
