import { useState } from 'react'
import { createPortal } from 'react-dom'
import { X, ChevronLeft, ChevronRight, Trash2, Play } from 'lucide-react'
import { fotoUrl } from '../lib/supabase'

const urlDe = (f) => f.url || fotoUrl(f.caminho)
const ehVideo = (f) => f.tipo === 'video'

/** Grade de fotos e vídeos com visualização ampliada. */
export default function Galeria({ fotos = [], onRemover, compacta = false }) {
  const [aberta, setAberta] = useState(null)
  if (!fotos.length) return null
  const atual = aberta != null ? fotos[aberta] : null
  const nav = (d) => setAberta((i) => (i + d + fotos.length) % fotos.length)

  return (
    <>
      <div className={`galeria ${compacta ? 'galeria-compacta' : ''}`}>
        {fotos.map((f, i) => (
          <div key={f.id || f.caminho || f.url} className="galeria-item">
            <button type="button" onClick={() => setAberta(i)} aria-label={ehVideo(f) ? 'Ver vídeo' : 'Ver foto'}>
              {ehVideo(f)
                ? <><video src={`${urlDe(f)}#t=0.1`} muted playsInline preload="metadata" /><span className="galeria-play"><Play size={18} fill="currentColor" /></span></>
                : <img src={urlDe(f)} alt={f.legenda || `Foto ${i + 1}`} loading="lazy" />}
            </button>
            {!compacta && (f.item || f.legenda) && <span className="galeria-legenda">{f.item || f.legenda}</span>}
            {onRemover && (
              <button type="button" className="galeria-del" onClick={() => onRemover(f)} aria-label="Remover">
                <Trash2 size={14} />
              </button>
            )}
          </div>
        ))}
      </div>
      {atual && createPortal(
        <div className="lightbox" onClick={() => setAberta(null)}>
          <button className="lightbox-close icon-btn" aria-label="Fechar"><X /></button>
          {fotos.length > 1 && (
            <>
              <button className="lightbox-nav prev icon-btn" onClick={(e) => { e.stopPropagation(); nav(-1) }}><ChevronLeft /></button>
              <button className="lightbox-nav next icon-btn" onClick={(e) => { e.stopPropagation(); nav(1) }}><ChevronRight /></button>
            </>
          )}
          <figure onClick={(e) => e.stopPropagation()}>
            {ehVideo(atual)
              ? <video key={urlDe(atual)} src={urlDe(atual)} controls autoPlay playsInline />
              : <img src={urlDe(atual)} alt={atual.legenda || ''} />}
            {(atual.item || atual.legenda) && <figcaption>{[atual.item, atual.item !== atual.legenda && atual.legenda].filter(Boolean).join(' — ')}</figcaption>}
          </figure>
        </div>,
        document.body,
      )}
    </>
  )
}
