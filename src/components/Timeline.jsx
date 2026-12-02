import { Building2, User, Cpu } from 'lucide-react'
import { dataHora } from '../lib/format'

const AUTOR = {
  oficina: { icon: Building2, label: 'Oficina' },
  cliente: { icon: User, label: 'Cliente' },
  sistema: { icon: Cpu, label: 'Sistema' },
}

export default function Timeline({ eventos = [] }) {
  return (
    <ul className="timeline">
      {eventos.map((e, i) => {
        const a = AUTOR[e.autor] || AUTOR.sistema
        return (
          <li key={e.id || i} className={`tl-item tl-${e.autor}`}>
            <span className="tl-dot"><a.icon size={13} /></span>
            <div className="tl-content">
              <div className="tl-title">{e.titulo}</div>
              {e.descricao && <div className="tl-desc">{e.descricao}</div>}
              <div className="tl-meta">{a.label} · {dataHora(e.created_at)}</div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
