import { Camera, Paperclip } from 'lucide-react'
import { useState, type ChangeEvent } from 'react'
import { prepararAnexo } from '../anexos'

/** "Tirar foto" abre a câmera no celular; no computador o navegador abre o seletor de arquivos. */
export function AnexarComprovante({ onArquivo }: { onArquivo: (f: File) => void }) {
  const [erro, setErro] = useState('')
  const [preparando, setPreparando] = useState(false)
  const escolher = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const arq = input.files?.[0]
    input.value = '' // permite escolher o mesmo arquivo de novo
    if (!arq) return
    setErro(''); setPreparando(true)
    try { onArquivo(await prepararAnexo(arq)) } catch (x) { setErro((x as Error).message) }
    setPreparando(false)
  }
  const cls = 'inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-[#C9D3DD] bg-white px-3 text-sm font-semibold hover:bg-ice-100 focus-within:outline-2 focus-within:outline-teal-500'
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <label className={cls}><Camera size={16} aria-hidden /> Tirar foto
        <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={preparando} onChange={escolher} /></label>
      <label className={cls}><Paperclip size={16} aria-hidden /> Anexar arquivo
        <input type="file" accept="image/*,application/pdf" className="sr-only" disabled={preparando} onChange={escolher} /></label>
      {preparando && <span className="text-xs text-muted" role="status">Preparando…</span>}
      {erro && <span className="text-xs font-medium text-[#A33B3B]" role="alert">{erro}</span>}
    </span>
  )
}
