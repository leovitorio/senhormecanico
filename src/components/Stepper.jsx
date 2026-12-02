import { Check } from 'lucide-react'
import { ETAPAS, etapaIndex } from '../lib/etapas'

/** Linha de progresso das etapas. vertical = página do cliente */
export default function Stepper({ etapa, vertical = false, datas = {} }) {
  const atual = etapaIndex(etapa)
  const cancelado = etapa === 'cancelado'
  return (
    <ol className={`stepper ${vertical ? 'stepper-v' : 'stepper-h'} ${cancelado ? 'is-cancelado' : ''}`}>
      {ETAPAS.map((e, i) => {
        const estado = i < atual || etapa === 'entregue' ? 'done' : i === atual ? 'current' : 'todo'
        const Icon = e.icon
        return (
          <li key={e.key} className={`step step-${estado}`}>
            <span className="step-dot">
              {estado === 'done' ? <Check size={14} strokeWidth={3} /> : <Icon size={14} />}
            </span>
            <span className="step-text">
              <span className="step-label">{vertical ? e.cliente : e.label}</span>
              {vertical && datas[e.key] && <span className="step-date">{datas[e.key]}</span>}
              {vertical && estado === 'current' && !datas[e.key] && <span className="step-date">Etapa atual</span>}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
