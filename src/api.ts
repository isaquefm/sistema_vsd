/** Cliente HTTP da API do SVD. Em desenvolvimento o Vite encaminha /api para o servidor (vite.config.ts). */
const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api'

export class ErroApi extends Error {
  constructor(msg: string, public status: number) { super(msg) }
}

let token: string | null = null
let aoExpirar: () => void = () => {}
export const configurarApi = (t: string | null, expirou: () => void) => { token = t; aoExpirar = expirou }

export async function api<T = unknown>(metodo: string, caminho: string, corpo?: object | FormData): Promise<T> {
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  const form = corpo instanceof FormData
  if (corpo && !form) headers['Content-Type'] = 'application/json'
  let r: Response
  try {
    r = await fetch(BASE + caminho, { method: metodo, headers, body: corpo ? (form ? corpo : JSON.stringify(corpo)) : undefined })
  } catch {
    throw new ErroApi('Servidor indisponível. Verifique se a API está rodando (npm run dev:api).', 0)
  }
  if (r.status === 401 && token) aoExpirar()
  const tipo = r.headers.get('content-type') ?? ''
  const dados = tipo.includes('json') ? await r.json() : await r.blob()
  if (!r.ok) throw new ErroApi((dados as { erro?: string })?.erro ?? `Erro ${r.status}`, r.status)
  return dados as T
}

/** Abre um comprovante (rota autenticada) numa nova aba. */
export const carregarComprovante = (arquivo: string) => api<Blob>('GET', `/comprovantes/${encodeURIComponent(arquivo)}`)
export async function abrirComprovante(arquivo: string) {
  const blob = await carregarComprovante(arquivo)
  window.open(URL.createObjectURL(blob), '_blank', 'noopener')
}
