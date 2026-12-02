import { useEffect, useRef, useState } from 'react'
import { Eraser, PenLine } from 'lucide-react'

/** Assinatura com o dedo / mouse. onChange recebe dataURL PNG ou null. */
export default function SignaturePad({ onChange }) {
  const canvasRef = useRef(null)
  const desenhando = useRef(false)
  const ultimo = useRef(null)
  const [vazio, setVazio] = useState(true)
  const temTraco = useRef(false)

  useEffect(() => {
    const c = canvasRef.current
    const ajustar = () => {
      const ratio = Math.max(window.devicePixelRatio || 1, 1)
      const { width, height } = c.getBoundingClientRect()
      c.width = width * ratio
      c.height = height * ratio
      const ctx = c.getContext('2d')
      ctx.scale(ratio, ratio)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.lineWidth = 2.4
      ctx.strokeStyle = '#0F172A'
      temTraco.current = false
      setVazio(true)
      onChange?.(null)
    }
    ajustar()
    window.addEventListener('resize', ajustar)
    return () => window.removeEventListener('resize', ajustar)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const pos = (e) => {
    const r = canvasRef.current.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const down = (e) => {
    e.preventDefault()
    canvasRef.current.setPointerCapture(e.pointerId)
    desenhando.current = true
    ultimo.current = pos(e)
  }
  const move = (e) => {
    if (!desenhando.current) return
    const ctx = canvasRef.current.getContext('2d')
    const p = pos(e)
    ctx.beginPath()
    ctx.moveTo(ultimo.current.x, ultimo.current.y)
    ctx.lineTo(p.x, p.y)
    ctx.stroke()
    ultimo.current = p
    if (!temTraco.current) { temTraco.current = true; setVazio(false) }
  }
  const up = () => {
    if (!desenhando.current) return
    desenhando.current = false
    if (temTraco.current) onChange?.(canvasRef.current.toDataURL('image/png'))
  }
  const limpar = () => {
    const c = canvasRef.current
    c.getContext('2d').clearRect(0, 0, c.width, c.height)
    temTraco.current = false
    setVazio(true)
    onChange?.(null)
  }

  return (
    <div className="signature">
      <canvas
        ref={canvasRef}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerLeave={up}
      />
      {vazio && (
        <div className="signature-hint"><PenLine size={18} /> Assine aqui com o dedo ou mouse</div>
      )}
      <div className="signature-line" />
      {!vazio && (
        <button type="button" className="btn btn-ghost btn-sm signature-clear" onClick={limpar}>
          <Eraser size={15} /> Limpar
        </button>
      )}
    </div>
  )
}
