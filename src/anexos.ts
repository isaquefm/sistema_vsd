/** Prepara o comprovante para envio à API: valida tipo e tamanho e reduz fotos para no máximo 1600 px (JPEG). */
export const TAMANHO_MAX = 10 * 1024 * 1024

async function reduzir(arq: File): Promise<File> {
  if (!arq.type.startsWith('image/')) return arq
  try {
    const img = await createImageBitmap(arq)
    const escala = Math.min(1, 1600 / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * escala)
    c.height = Math.round(img.height * escala)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    img.close()
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.8))
    if (!blob) return arq
    const nome = (arq.name || 'foto').replace(/\.[^.]+$/, '') + '.jpg'
    return new File([blob], nome, { type: 'image/jpeg' })
  } catch {
    return arq // formato que o navegador não decodifica: envia como está
  }
}

export async function prepararAnexo(arq: File): Promise<File> {
  if (!arq.type.startsWith('image/') && arq.type !== 'application/pdf') throw new Error('Envie uma foto ou um PDF.')
  if (arq.size > TAMANHO_MAX) throw new Error('Arquivo maior que 10 MB.')
  return reduzir(arq)
}
