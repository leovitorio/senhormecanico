import { useRef } from 'react'
import { Camera, Video } from 'lucide-react'
import { Button } from './ui'

/**
 * Botões que abrem a câmera do próprio aparelho (atributo `capture`):
 * no celular abre direto a câmera traseira; no computador abre o seletor de arquivos.
 * `onArquivos(files)` recebe os arquivos capturados.
 */
export default function CapturaMidia({ onArquivos, video = true, size = 'sm', loading, disabled, rotuloFoto = 'Foto', rotuloVideo = 'Vídeo' }) {
  const fotoRef = useRef(null)
  const videoRef = useRef(null)

  function receber(e) {
    const files = [...(e.target.files || [])]
    e.target.value = ''
    if (files.length) onArquivos(files)
  }

  return (
    <div className="captura">
      <input ref={fotoRef} type="file" accept="image/*" capture="environment" hidden onChange={receber} />
      <Button type="button" size={size} variant="soft" icon={Camera} loading={loading} disabled={disabled}
        onClick={() => fotoRef.current?.click()}>{rotuloFoto}</Button>
      {video && (
        <>
          <input ref={videoRef} type="file" accept="video/*" capture="environment" hidden onChange={receber} />
          <Button type="button" size={size} variant="soft" icon={Video} disabled={disabled || loading}
            onClick={() => videoRef.current?.click()}>{rotuloVideo}</Button>
        </>
      )}
    </div>
  )
}
