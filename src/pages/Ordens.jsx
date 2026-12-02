import { useEffect, useMemo, useState } from 'react'
import { numeroOS } from '../lib/format'
import { Link, useSearchParams } from 'react-router-dom'
import { Search, Plus, ClipboardList, AlertTriangle } from 'lucide-react'
import { supabase, mensagemErro } from '../lib/supabase'
import { FILTROS } from '../lib/etapas'
import { EmptyState, Input, Spinner } from '../components/ui'
import OSCard, { OS_SELECT } from '../components/OSCard'
import { useAuth } from '../context/AuthContext'

export default function Ordens() {
  const { porFilial, filialAtual } = useAuth()
  const [params, setParams] = useSearchParams()
  const filtro = params.get('f') || 'abertas'
  const [busca, setBusca] = useState('')
  const [lista, setLista] = useState(null)
  const [erro, setErro] = useState(null)

  useEffect(() => {
    setLista(null)
    const f = FILTROS.find((x) => x.key === filtro) || FILTROS[0]
    let q = porFilial(supabase.from('ordens_servico').select(OS_SELECT)).order('created_at', { ascending: false }).limit(300)
    if (f.adicionais) q = q.or(`etapa.in.(${f.etapas.join(',')}),adicionais_pendentes.gt.0`)
    else if (f.etapas) q = q.in('etapa', f.etapas)
    q.then(({ data, error }) => { if (error) setErro(mensagemErro(error)); setLista(data || []) })
  }, [filtro, filialAtual]) // eslint-disable-line react-hooks/exhaustive-deps

  const filtrada = useMemo(() => {
    if (!lista) return null
    const t = busca.trim().toLowerCase().replace(/[^a-z0-9à-ú ]/gi, '')
    if (!t) return lista
    return lista.filter((o) =>
      [o.veiculo?.placa, o.veiculo?.modelo, o.veiculo?.marca, o.cliente?.nome, String(o.numero), numeroOS(o.numero)]
        .filter(Boolean).some((v) => v.toLowerCase().includes(t)))
  }, [lista, busca])

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">Pátio</span>
          <h1>Ordens de serviço</h1>
        </div>
        <Link to="/ordens/nova" className="btn btn-primary hide-mobile"><Plus size={18} /> <span>Nova entrada</span></Link>
      </div>

      <div className="toolbar">
        <Input icon={Search} placeholder="Buscar por placa, cliente, modelo ou nº da OS" value={busca}
          onChange={(e) => setBusca(e.target.value)} />
        <div className="chips">
          {FILTROS.map((f) => (
            <button key={f.key} className={`chip ${filtro === f.key ? 'active' : ''}`}
              onClick={() => setParams(f.key === 'abertas' ? {} : { f: f.key })}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {erro && <div className="alert alert-erro"><AlertTriangle size={18} /> {erro}</div>}

      {!filtrada ? <Spinner /> : filtrada.length === 0 ? (
        <EmptyState icon={ClipboardList} title="Nada por aqui"
          text={busca ? 'Nenhuma OS corresponde à busca.' : 'Nenhuma ordem de serviço neste filtro.'} />
      ) : (
        <div className="os-grid">{filtrada.map((o) => <OSCard key={o.id} os={o} />)}</div>
      )}
    </div>
  )
}
