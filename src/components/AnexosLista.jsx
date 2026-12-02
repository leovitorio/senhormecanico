import { FileText, FileSpreadsheet, FileImage, File, Download, Trash2 } from 'lucide-react'
import { fotoUrl } from '../lib/supabase'

const iconeDe = (mime = '') =>
  mime.startsWith('image/') ? FileImage
    : /sheet|excel|csv/.test(mime) ? FileSpreadsheet
      : /pdf|word|text/.test(mime) ? FileText : File

const tamanho = (b) => (!b ? '' : b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1)} MB`)

/** Lista de anexos do orçamento: abre/baixa cada arquivo; opcionalmente remove. */
export default function AnexosLista({ anexos = [], onRemover }) {
  if (!anexos.length) return null
  return (
    <ul className="anexos">
      {anexos.map((a) => {
        const Icone = iconeDe(a.tipo_mime)
        const url = fotoUrl(a.caminho)
        return (
          <li key={a.id || a.caminho} className="anexo">
            {a.tipo_mime?.startsWith('image/')
              ? <a href={url} target="_blank" rel="noreferrer" className="anexo-thumb"><img src={url} alt="" loading="lazy" /></a>
              : <span className="anexo-icone"><Icone size={20} /></span>}
            <a href={url} target="_blank" rel="noreferrer" className="anexo-info">
              <span className="anexo-nome">{a.nome}</span>
              <span className="anexo-meta">{tamanho(a.tamanho)}</span>
            </a>
            <a href={url} target="_blank" rel="noreferrer" download={a.nome} className="btn btn-ghost btn-sm anexo-acao"
              aria-label={`Abrir ${a.nome}`} title="Abrir / baixar"><Download size={16} /></a>
            {onRemover && (
              <button type="button" className="btn btn-ghost btn-sm anexo-acao" onClick={() => onRemover(a)}
                aria-label={`Remover ${a.nome}`} title="Remover"><Trash2 size={16} /></button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
