const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const num = new Intl.NumberFormat('pt-BR')

export const moeda = (v) => brl.format(Number(v || 0))
export const numero = (v) => num.format(Number(v || 0))

export function data(v, opts = { day: '2-digit', month: '2-digit', year: 'numeric' }) {
  if (!v) return '—'
  const d = typeof v === 'string' && v.length === 10 ? new Date(v + 'T12:00:00') : new Date(v)
  return d.toLocaleDateString('pt-BR', opts)
}

export function dataHora(v) {
  if (!v) return '—'
  return new Date(v).toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  })
}

export function relativo(v) {
  if (!v) return ''
  const diff = (Date.now() - new Date(v).getTime()) / 1000
  if (diff < 60) return 'agora'
  if (diff < 3600) return `há ${Math.floor(diff / 60)} min`
  if (diff < 86400) return `há ${Math.floor(diff / 3600)} h`
  if (diff < 86400 * 7) return `há ${Math.floor(diff / 86400)} d`
  return data(v)
}

export function placa(v = '') {
  const p = v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7)
  return p.length > 3 ? `${p.slice(0, 3)}-${p.slice(3)}` : p
}

export function telefone(v = '') {
  const d = v.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 2) return d
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

export function whatsappLink(tel, texto) {
  let d = (tel || '').replace(/\D/g, '')
  if (d && !d.startsWith('55')) d = '55' + d
  return `https://wa.me/${d}?text=${encodeURIComponent(texto)}`
}

export const linkAcompanhamento = (token) => `${window.location.origin}${import.meta.env.BASE_URL}acompanhar/${token}`

export const iniciais = (nome = '') =>
  nome.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase()

export function cep(v = '') {
  const d = v.replace(/\D/g, '').slice(0, 8)
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d
}

/** Monta o endereço em uma linha: "Rua X, 123 - Sala 2 - Bairro, Cidade - UF, 00000-000" */
export function montarEndereco(e = {}) {
  const ruaNum = [e.logradouro, e.numero].filter(Boolean).join(', ')
  const cidadeUf = [e.cidade, e.uf].filter(Boolean).join(' - ')
  const linha = [ruaNum, e.complemento, e.bairro].filter(Boolean).join(' - ')
  return [linha, cidadeUf, e.cep].filter(Boolean).join(', ')
}

/** Número da OS no formato #0000 (4 dígitos com zeros à esquerda; acima de 9999 segue normal). */
export const numeroOS = (n) => `#${String(n ?? '').padStart(4, '0')}`
