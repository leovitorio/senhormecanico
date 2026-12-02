import { useId } from 'react'

/**
 * Marca Senhor Mecânico: cartola + bigode (o "Senhor") com porca sextavada na faixa (o "Mecânico").
 * variante: 'escuro' (padrão, para fundos claros) | 'laranja' (para fundos escuros)
 * animado: cartola cumprimenta, porca gira e bigode mexe — usado em carregamentos.
 */
const PALETAS = {
  laranja: { bg1: '#FF8A3D', bg2: '#F2541B', chapeu: '#fff', faixa: '#0F172A', porca: '#FF8A3D', porcaBorda: '#0F172A', bigode: '#fff' },
  escuro: { bg1: '#26344F', bg2: '#0F172A', chapeu: '#fff', faixa: '#F2541B', porca: '#fff', porcaBorda: '#0F172A', bigode: '#FF7A33' },
}

export function LogoMark({ size = 34, variante = 'escuro', animado = false }) {
  const id = useId().replace(/:/g, '')
  const c = PALETAS[variante] || PALETAS.escuro
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className={`logo-mark ${animado ? 'lm-animado' : ''}`}>
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={c.bg1} />
          <stop offset="1" stopColor={c.bg2} />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill={`url(#g${id})`} />
      {/* desce 3,28 para centralizar cartola + bigode no quadro (margem 14,28 em cima e embaixo) */}
      <g transform="translate(0 3.28)">
      <g className="lm-hat">
        <rect x="21" y="11" width="22" height="20" rx="3.5" fill={c.chapeu} />
        <rect x="13" y="29" width="38" height="5" rx="2.5" fill={c.chapeu} />
        <rect x="21" y="23" width="22" height="5" fill={c.faixa} />
        <g className="lm-nut">
          <path d="M32 21.2l3.6 2.1v4.2L32 29.6l-3.6-2.1v-4.2z" fill={c.porca} stroke={c.porcaBorda} strokeWidth="1.4" />
          <circle cx="32" cy="25.4" r="1.2" fill={c.porcaBorda} />
        </g>
      </g>
      <path
        className="lm-stache"
        d="M32 41.5c-2.6-3.4-7.6-4.4-11.4-2-2.6 1.7-5.4 1.8-7.6.2 1 4.6 5.6 7.4 11 6.6 3.6-.6 6.4-2.4 8-4.8 1.6 2.4 4.4 4.2 8 4.8 5.4.8 10-2 11-6.6-2.2 1.6-5 1.5-7.6-.2-3.8-2.4-8.8-1.4-11.4 2z"
        fill={c.bigode}
      />
      </g>
    </svg>
  )
}

/** claro = texto claro para fundos escuros (usa a marca laranja). */
export default function Logo({ size = 34, texto = true, claro = false }) {
  return (
    <span className={`logo ${claro ? 'logo-claro' : ''}`}>
      <LogoMark size={size} variante={claro ? 'laranja' : 'escuro'} />
      {texto && (
        <span className="logo-text">
          <span className="logo-t1">Senhor</span>
          <b>Mecânico</b>
        </span>
      )}
    </span>
  )
}
