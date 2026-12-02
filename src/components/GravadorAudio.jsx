import { useEffect, useRef, useState } from 'react'
import { Mic, Square, Trash2 } from 'lucide-react'
import { Button } from './ui'

const LIMITE_SEG = 180 // 3 minutos

// Gravação no app exige microfone liberado pelo navegador (HTTPS ou localhost).
const podeGravarNoApp = () =>
  typeof window !== 'undefined' && window.isSecureContext && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined'

const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

/**
 * Grava o relato do cliente em áudio.
 * - Com microfone disponível: grava no próprio app (até 3 min), com cronômetro.
 * - Sem (ex.: acesso por http na rede local): abre o gravador do celular.
 * `valor` = Blob/File do áudio ou null; `onChange(blob | null)`.
 */
export default function GravadorAudio({ valor, onChange }) {
  const [gravando, setGravando] = useState(false)
  const [seg, setSeg] = useState(0)
  const [erro, setErro] = useState('')
  const [url, setUrl] = useState('')
  const recRef = useRef(null)
  const partesRef = useRef([])
  const timerRef = useRef(null)
  const inputRef = useRef(null)

  // URL de prévia do áudio atual
  useEffect(() => {
    if (!valor) { setUrl(''); return }
    const u = URL.createObjectURL(valor)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [valor])

  // encerra gravação e microfone ao sair da tela
  useEffect(() => () => { clearInterval(timerRef.current); pararStream() }, [])

  function pararStream() {
    recRef.current?.stream?.getTracks().forEach((t) => t.stop())
  }

  async function iniciar() {
    setErro('')
    if (!podeGravarNoApp()) { inputRef.current?.click(); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const tipo = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg'].find((t) => MediaRecorder.isTypeSupported?.(t))
      const rec = new MediaRecorder(stream, tipo ? { mimeType: tipo } : undefined)
      partesRef.current = []
      rec.ondataavailable = (e) => e.data.size && partesRef.current.push(e.data)
      rec.onstop = () => {
        pararStream()
        clearInterval(timerRef.current)
        setGravando(false)
        onChange(new Blob(partesRef.current, { type: rec.mimeType || 'audio/webm' }))
      }
      recRef.current = rec
      rec.start()
      setSeg(0)
      setGravando(true)
      timerRef.current = setInterval(() => setSeg((s) => {
        if (s + 1 >= LIMITE_SEG) rec.state === 'recording' && rec.stop()
        return s + 1
      }), 1000)
    } catch {
      setErro('Não foi possível usar o microfone. Verifique a permissão do navegador.')
    }
  }

  const parar = () => recRef.current?.state === 'recording' && recRef.current.stop()

  function receberArquivo(e) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (f) onChange(f)
  }

  return (
    <div className="gravador">
      <input ref={inputRef} type="file" accept="audio/*" capture hidden onChange={receberArquivo} />

      {gravando ? (
        <div className="grav-ativo">
          <span className="grav-ponto" />
          <span className="grav-tempo">{mmss(seg)}</span>
          <span className="muted grav-limite">/ {mmss(LIMITE_SEG)}</span>
          <Button type="button" variant="danger" size="sm" icon={Square} onClick={parar}>Parar</Button>
        </div>
      ) : valor ? (
        <div className="grav-pronto">
          <audio src={url} controls preload="metadata" />
          <Button type="button" variant="ghost" size="sm" icon={Trash2} onClick={() => onChange(null)} aria-label="Descartar áudio" />
          <Button type="button" variant="soft" size="sm" icon={Mic} onClick={iniciar}>Regravar</Button>
        </div>
      ) : (
        <Button type="button" variant="soft" size="sm" icon={Mic} onClick={iniciar} title="Gravar áudio do relato">Áudio</Button>
      )}

      {erro && <span className="field-error">{erro}</span>}
    </div>
  )
}
