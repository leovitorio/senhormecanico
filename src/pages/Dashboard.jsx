import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ClipboardList, Hourglass, Wallet, Receipt, ThumbsUp, Timer, Plus, ArrowRight, CarFront, AlertTriangle,
} from 'lucide-react'
import { supabase, mensagemErro } from '../lib/supabase'
import { moeda, numero } from '../lib/format'
import { ETAPAS } from '../lib/etapas'
import { useAuth } from '../context/AuthContext'
import { Button, Card, EmptyState, Segmented, Spinner, Stat } from '../components/ui'
import OSCard, { OS_SELECT } from '../components/OSCard'

const PERIODOS = [{ value: 7, label: '7 dias' }, { value: 30, label: '30 dias' }, { value: 90, label: '90 dias' }]
const iso = (d) => d.toISOString().slice(0, 10)

export default function Dashboard() {
  const { oficina, membro, filialAtual, porFilial, nomeFilial, temFiliais } = useAuth()
  const [dias, setDias] = useState(30)
  const [kpi, setKpi] = useState(null)
  const [recentes, setRecentes] = useState(null)
  const [erro, setErro] = useState(null)

  useEffect(() => {
    const fim = new Date()
    const inicio = new Date(Date.now() - (dias - 1) * 86400000)
    supabase.rpc('dashboard', { p_inicio: iso(inicio), p_fim: iso(fim), p_filial: filialAtual })
      .then(({ data, error }) => { if (error) setErro(mensagemErro(error)); else setKpi(data) })
  }, [dias, filialAtual])

  useEffect(() => {
    porFilial(supabase.from('ordens_servico').select(OS_SELECT))
      .not('etapa', 'in', '(entregue,cancelado)')
      .order('created_at', { ascending: false }).limit(6)
      .then(({ data, error }) => { if (error) setErro(mensagemErro(error)); setRecentes(data || []) })
  }, [filialAtual]) // eslint-disable-line react-hooks/exhaustive-deps

  const pipeline = useMemo(() => {
    const por = kpi?.por_etapa || {}
    const max = Math.max(1, ...Object.values(por))
    return ETAPAS.filter((e) => e.key !== 'entregue').map((e) => ({ ...e, n: por[e.key] || 0, pct: ((por[e.key] || 0) / max) * 100 }))
  }, [kpi])

  const saudacao = new Date().getHours() < 12 ? 'Bom dia' : new Date().getHours() < 18 ? 'Boa tarde' : 'Boa noite'

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">{oficina?.nome}{temFiliais ? ` · ${filialAtual ? nomeFilial(filialAtual) : 'Todas as filiais'}` : ''}</span>
          <h1>{saudacao}{membro?.nome ? `, ${membro.nome.split(' ')[0]}` : ''} 👋</h1>
        </div>
        <div className="page-actions">
          <Segmented size="sm" options={PERIODOS} value={dias} onChange={setDias} />
          <Link to="/ordens/nova" className="btn btn-primary hide-mobile"><Plus size={18} /> <span>Nova entrada</span></Link>
        </div>
      </div>

      {erro && <div className="alert alert-erro"><AlertTriangle size={18} /> {erro}</div>}

      {!kpi && !erro ? <Spinner /> : kpi && (
        <div className="stats-grid">
          <Stat icon={ClipboardList} tom="blue" label="OS em aberto" value={numero(kpi.abertas)} hint={`${numero(kpi.entradas)} entradas no período`} />
          <Stat icon={Hourglass} tom="amber" label="Aguardando cliente" value={numero(kpi.aguardando_cliente)} hint="Termo, orçamento ou adicional" />
          <Stat icon={Wallet} tom="green" label="Faturamento" value={moeda(kpi.faturamento)} hint={`${numero(kpi.entregues)} veículos entregues`} />
          <Stat icon={Receipt} tom="orange" label="Ticket médio" value={moeda(kpi.ticket_medio)} />
          <Stat icon={ThumbsUp} tom="violet" label="Aprovação de itens" value={kpi.taxa_aprovacao == null ? '—' : `${kpi.taxa_aprovacao}%`} hint="Itens aprovados pelo cliente" />
          <Stat icon={Timer} tom="slate" label="Tempo médio de serviço" value={kpi.tempo_medio_h == null ? '—' : `${kpi.tempo_medio_h} h`} hint="Da entrada até ficar pronto" />
        </div>
      )}

      <div className="dash-grid">
        <Card title="Pátio agora" subtitle="Veículos por etapa" icon={CarFront}>
          <ul className="pipeline">
            {pipeline.map((e) => (
              <li key={e.key}>
                <span className={`pipeline-icon tom-${e.tom}`}><e.icon size={15} /></span>
                <span className="pipeline-label">{e.label}</span>
                <span className="pipeline-bar"><span className={`fill tom-${e.tom}`} style={{ width: `${e.pct}%` }} /></span>
                <strong className="pipeline-n">{e.n}</strong>
              </li>
            ))}
          </ul>
        </Card>

        <Card
          title="Ordens recentes"
          subtitle="Em andamento"
          icon={ClipboardList}
          action={<Link to="/ordens" className="link">Ver todas <ArrowRight size={15} /></Link>}
        >
          {!recentes ? <Spinner /> : recentes.length === 0 ? (
            <EmptyState icon={CarFront} title="Nenhum veículo no pátio"
              text="Registre a primeira entrada e envie o link de acompanhamento ao cliente."
              action={<Link to="/ordens/nova" className="btn btn-primary"><Plus size={18} /> <span>Nova entrada</span></Link>} />
          ) : (
            <div className="os-grid compact">{recentes.map((o) => <OSCard key={o.id} os={o} />)}</div>
          )}
        </Card>
      </div>
    </div>
  )
}
