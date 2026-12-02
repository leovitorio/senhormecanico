import { useCallback, useContext, useState } from 'react'
import { ToastCtx } from './contextos'
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react'

const ICONES = { sucesso: CheckCircle2, erro: AlertTriangle, info: Info }

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const remover = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), [])
  const toast = useCallback((mensagem, tipo = 'sucesso') => {
    const id = Math.random().toString(36).slice(2)
    setToasts((t) => [...t, { id, mensagem, tipo }])
    setTimeout(() => remover(id), 4200)
  }, [remover])

  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((t) => {
          const Icon = ICONES[t.tipo]
          return (
            <div key={t.id} className={`toast toast-${t.tipo}`}>
              <Icon size={18} />
              <span>{t.mensagem}</span>
              <button className="icon-btn sm" onClick={() => remover(t.id)} aria-label="Fechar"><X size={14} /></button>
            </div>
          )
        })}
      </div>
    </ToastCtx.Provider>
  )
}

export const useToast = () => useContext(ToastCtx)
