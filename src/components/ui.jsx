import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Loader2, X } from 'lucide-react'
import { etapaInfo } from '../lib/etapas'
import { LogoMark } from './Logo'

export function Button({ variant = 'primary', size, icon: Icon, iconRight: IconRight, loading, children, className = '', ...props }) {
  return (
    <button
      className={`btn btn-${variant} ${size ? 'btn-' + size : ''} ${className}`}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading ? <Loader2 size={18} className="spin" /> : Icon && <Icon size={18} />}
      {children && <span>{children}</span>}
      {IconRight && !loading && <IconRight size={18} />}
    </button>
  )
}

export function Field({ label, hint, error, children, className = '' }) {
  return (
    <label className={`field ${className}`}>
      {label && <span className="field-label">{label}</span>}
      {children}
      {error ? <span className="field-error">{error}</span> : hint && <span className="field-hint">{hint}</span>}
    </label>
  )
}

export function Input({ icon: Icon, className = '', ...props }) {
  if (!Icon) return <input className={`input ${className}`} {...props} />
  return (
    <div className="input-wrap">
      <Icon size={18} className="input-icon" />
      <input className={`input has-icon ${className}`} {...props} />
    </div>
  )
}

export const Textarea = ({ className = "", ...props }) => <textarea rows={4} {...props} className={`input textarea ${className}`} />
export const Select = ({ children, className = "", ...props }) => <select {...props} className={`input select ${className}`}>{children}</select>

export function Card({ title, subtitle, action, children, className = '', padded = true, icon: Icon }) {
  return (
    <section className={`card ${className}`}>
      {(title || action) && (
        <header className="card-head">
          <div className="card-title-wrap">
            {Icon && <span className="card-icon"><Icon size={18} /></span>}
            <div>
              {title && <h3 className="card-title">{title}</h3>}
              {subtitle && <p className="card-sub">{subtitle}</p>}
            </div>
          </div>
          {action}
        </header>
      )}
      <div className={padded ? 'card-body' : ''}>{children}</div>
    </section>
  )
}

export function Badge({ tom = 'slate', children, icon: Icon, dot }) {
  return (
    <span className={`badge badge-${tom}`}>
      {dot && <span className="badge-dot" />}
      {Icon && <Icon size={13} />}
      {children}
    </span>
  )
}

export function EtapaBadge({ etapa, cliente }) {
  const e = etapaInfo(etapa)
  return <Badge tom={e.tom} icon={e.icon}>{cliente ? e.cliente : e.label}</Badge>
}

/** Carregamento com a logo animada (cartola cumprimenta, porca gira, bigode mexe). */
/**
 * Carregamento em modal de tela inteira (logo animada no centro).
 * Vai para o <body> via portal para cobrir menu, cabeçalhos e modais.
 * Aparece com um pequeno atraso para não piscar em carregamentos rápidos.
 */
export function Spinner({ label }) {
  return createPortal(
    <div className="loading-overlay" role="status" aria-live="polite" aria-label={label || 'Carregando'}>
      <div className="loading-box">
        <span className="spinner-logo"><LogoMark size={64} animado /></span>
        <span className="loading-texto">{label || 'Carregando...'}</span>
      </div>
    </div>,
    document.body,
  )
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="empty">
      {Icon && <div className="empty-icon"><Icon size={28} /></div>}
      <h4>{title}</h4>
      {text && <p>{text}</p>}
      {action}
    </div>
  )
}

export function Modal({ open, onClose, title, children, footer, size }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [open, onClose])
  if (!open) return null
  // Portal no <body>: o modal não fica preso em camadas (transform, animação,
  // backdrop-filter) dos cards e cabeçalhos fixos, e sempre aparece por cima.
  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`modal ${size ? 'modal-' + size : ''}`} role="dialog" aria-modal="true">
        <header className="modal-head">
          <h3>{title}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar"><X size={18} /></button>
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </div>,
    document.body,
  )
}

export function Segmented({ options, value, onChange, size }) {
  return (
    <div className={`segmented ${size ? 'segmented-' + size : ''}`}>
      {options.map((o) => (
        <button
          type="button"
          key={String(o.value)}
          className={`segmented-item ${value === o.value ? 'active' : ''} ${o.tom ? 'tom-' + o.tom : ''}`}
          onClick={() => onChange(o.value)}
        >
          {o.icon && <o.icon size={15} />}
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Stat({ label, value, icon: Icon, tom = 'orange', hint }) {
  return (
    <div className="stat">
      <div className={`stat-icon tom-${tom}`}><Icon size={20} /></div>
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
        {hint && <div className="stat-hint">{hint}</div>}
      </div>
    </div>
  )
}
