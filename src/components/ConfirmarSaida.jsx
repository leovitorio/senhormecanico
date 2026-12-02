import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { LogOut } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Button } from './ui'

/** Modal de confirmação antes de sair da conta. */
export default function ConfirmarSaida({ open, onClose }) {
  const { sair, oficina, user } = useAuth()
  const [saindo, setSaindo] = useState(false)
  const cancelarRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && !saindo && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    cancelarRef.current?.focus()
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [open, onClose, saindo])

  if (!open) return null

  async function confirmar() {
    setSaindo(true)
    try { await sair() } finally { setSaindo(false); onClose() }
  }

  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && !saindo && onClose()}>
      <div className="modal confirm-modal" role="alertdialog" aria-modal="true"
        aria-labelledby="confirm-sair-titulo" aria-describedby="confirm-sair-texto">
        <div className="confirm-icon"><LogOut size={26} /></div>
        <h3 id="confirm-sair-titulo">Sair da sua conta?</h3>
        <p id="confirm-sair-texto">
          {oficina?.nome ? <>Você vai sair de <b>{oficina.nome}</b>. </> : null}
          Para voltar, será preciso entrar de novo{user?.email ? <> com <b>{user.email}</b></> : null}.
        </p>
        <div className="confirm-actions">
          <Button ref={cancelarRef} variant="soft" onClick={onClose} disabled={saindo}>Continuar aqui</Button>
          <Button variant="danger" icon={LogOut} loading={saindo} onClick={confirmar}>Sair</Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
