import { useEffect, useRef, useState } from 'react'
import { Camera, Video, Images, Aperture } from 'lucide-react'
import { Button } from './ui'

/**
 * Botões Foto / Vídeo. Cada um oferece duas opções:
 *  • Usar a câmera  – abre a câmera do aparelho (atributo `capture`)
 *  • Buscar na galeria – escolhe arquivos já salvos (vários de uma vez)
 * No computador as duas abrem o seletor de arquivos.
 * `onArquivos(files)` recebe os arquivos escolhidos.
 */
export default function CapturaMidia({ onArquivos, video = true, size = 'sm', loading, disabled, rotuloFoto = 'Foto', rotuloVideo = 'Vídeo', extra }) {
  const [aberto, setAberto] = useState(null) // 'foto' | 'video' | null
  const raiz = useRef(null)
  const inputs = {
    'foto-camera': useRef(null), 'foto-galeria': useRef(null),
    'video-camera': useRef(null), 'video-galeria': useRef(null),
  }

  // fecha o menu ao tocar fora ou apertar Esc
  useEffect(() => {
    if (!aberto) return
    const fora = (e) => !raiz.current?.contains(e.target) && setAberto(null)
    const esc = (e) => e.key === 'Escape' && setAberto(null)
    document.addEventListener('pointerdown', fora)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', fora); document.removeEventListener('keydown', esc) }
  }, [aberto])

  function receber(e) {
    const files = [...(e.target.files || [])]
    e.target.value = ''
    if (files.length) onArquivos(files)
  }

  function escolher(tipo, origem) {
    setAberto(null)
    inputs[`${tipo}-${origem}`].current?.click()
  }

  const menu = (tipo) => aberto === tipo && (
    <div className="captura-menu" role="menu">
      <button type="button" role="menuitem" onClick={() => escolher(tipo, 'camera')}>
        <Aperture size={18} /> <span>{tipo === 'foto' ? 'Usar a câmera' : 'Gravar com a câmera'}</span>
      </button>
      <button type="button" role="menuitem" onClick={() => escolher(tipo, 'galeria')}>
        <Images size={18} /> <span>Buscar na galeria</span>
      </button>
    </div>
  )

  return (
    <div className="captura" ref={raiz}>
      {extra}
      <input ref={inputs['foto-camera']} type="file" accept="image/*" capture="environment" hidden onChange={receber} />
      <input ref={inputs['foto-galeria']} type="file" accept="image/*" multiple hidden onChange={receber} />
      <div className="captura-item">
        <Button type="button" size={size} variant="soft" icon={Camera} loading={loading} disabled={disabled}
          aria-haspopup="menu" aria-expanded={aberto === 'foto'}
          onClick={() => setAberto(aberto === 'foto' ? null : 'foto')}>{rotuloFoto}</Button>
        {menu('foto')}
      </div>
      {video && (
        <>
          <input ref={inputs['video-camera']} type="file" accept="video/*" capture="environment" hidden onChange={receber} />
          <input ref={inputs['video-galeria']} type="file" accept="video/*" multiple hidden onChange={receber} />
          <div className="captura-item">
            <Button type="button" size={size} variant="soft" icon={Video} disabled={disabled || loading}
              aria-haspopup="menu" aria-expanded={aberto === 'video'}
              onClick={() => setAberto(aberto === 'video' ? null : 'video')}>{rotuloVideo}</Button>
            {menu('video')}
          </div>
        </>
      )}
    </div>
  )
}
