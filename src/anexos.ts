/** Comprovantes ficam no IndexedDB: fotos não cabem na cota do localStorage. */
const LOJA = 'anexos'
export const TAMANHO_MAX = 10 * 1024 * 1024

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, falha) => {
    const r = indexedDB.open('svd-anexos', 1)
    r.onupgradeneeded = () => r.result.createObjectStore(LOJA)
    r.onsuccess = () => ok(r.result)
    r.onerror = () => falha(r.error)
  })
}

/** Reduz fotos para no máximo 1600 px (JPEG). PDFs e formatos não decodificáveis passam sem alteração. */
async function reduzir(arq: File): Promise<Blob> {
  if (!arq.type.startsWith('image/')) return arq
  try {
    const img = await createImageBitmap(arq)
    const escala = Math.min(1, 1600 / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * escala)
    c.height = Math.round(img.height * escala)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    img.close()
    return await new Promise((ok) => c.toBlob((b) => ok(b ?? arq), 'image/jpeg', 0.8))
  } catch {
    return arq
  }
}

export async function salvarAnexo(arq: File): Promise<{ comprovante: string; anexoId: string }> {
  if (!arq.type.startsWith('image/') && arq.type !== 'application/pdf') throw new Error('Envie uma foto ou um PDF.')
  if (arq.size > TAMANHO_MAX) throw new Error('Arquivo maior que 10 MB.')
  const blob = await reduzir(arq)
  const anexoId = `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
  const db = await abrir()
  await new Promise<void>((ok, falha) => {
    const t = db.transaction(LOJA, 'readwrite')
    t.objectStore(LOJA).put(blob, anexoId)
    t.oncomplete = () => ok()
    t.onerror = t.onabort = () => falha(new Error('Não foi possível salvar o comprovante neste aparelho.'))
  })
  db.close()
  return { comprovante: arq.name || 'foto.jpg', anexoId }
}

export async function lerAnexo(id: string): Promise<Blob | undefined> {
  const db = await abrir()
  return new Promise((ok, falha) => {
    const r = db.transaction(LOJA).objectStore(LOJA).get(id)
    r.onsuccess = () => { db.close(); ok(r.result as Blob | undefined) }
    r.onerror = () => { db.close(); falha(r.error) }
  })
}
