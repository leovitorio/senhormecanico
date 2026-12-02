import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  MapPin, MessageCircle, FileSignature, Check, X, Wrench, Package, Camera, ClipboardCheck, History,
  ShieldCheck, Gauge, Fuel, CalendarDays, BellRing, PartyPopper, SearchX, RefreshCw, Phone,
} from 'lucide-react'
import { supabase, mensagemErro, fotoUrl } from '../lib/supabase'
import { moeda, placa, data, dataHora, numero, whatsappLink, iniciais, numeroOS } from '../lib/format'
import { etapaInfo, STATUS_CHECK, COMBUSTIVEL, ITEM_RELATO } from '../lib/etapas'
import { useToast } from '../context/ToastContext'
import { Badge, Button, Card, Field, Input, Spinner } from '../components/ui'
import Stepper from '../components/Stepper'
import SignaturePad from '../components/SignaturePad'
import Galeria from '../components/Galeria'
import AnexosLista from '../components/AnexosLista'
import Timeline from '../components/Timeline'
import Logo from '../components/Logo'

export default function Acompanhar() {
  const { token } = useParams()
  const toast = useToast()
  const [os, setOs] = useState(undefined)
  const [atualizando, setAtualizando] = useState(false)

  const carregar = useCallback(async () => {
    setAtualizando(true)
    const { data, error } = await supabase.rpc('os_publica', { p_token: token })
    setAtualizando(false)
    if (error) { toast(mensagemErro(error), 'erro'); setOs((o) => o ?? null); return }
    setOs(data)
  }, [token, toast])

  useEffect(() => {
    carregar()
    const t = setInterval(() => document.visibilityState === 'visible' && carregar(), 30000)
    const onVis = () => document.visibilityState === 'visible' && carregar()
    document.addEventListener('visibilitychange', onVis)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis) }
  }, [carregar])

  if (os === undefined) return <div className="public"><Spinner label="Carregando..." /></div>
  if (!os) return (
    <div className="public public-empty">
      <SearchX size={40} />
      <h2>Link não encontrado</h2>
      <p className="muted">Confira o endereço enviado pela oficina.</p>
    </div>
  )

  const e = etapaInfo(os.etapa)
  const datas = {}
  ;[...os.eventos].reverse().forEach((ev) => {
    const map = {
      'Veículo recebido na oficina': 'checkin', 'Termo de responsabilidade enviado': 'aguardando_termo',
      'Orçamento em elaboração': 'orcamento', 'Orçamento enviado para aprovação': 'aguardando_aprovacao',
      'Orçamento aprovado': 'aprovado', 'Serviço iniciado': 'em_execucao',
      'Serviço concluído — pronto para retirada': 'finalizado', 'Veículo entregue': 'entregue',
    }
    if (map[ev.titulo]) datas[map[ev.titulo]] = dataHora(ev.created_at)
  })

  return (
    <div className="public">
      <header className="public-head">
        <div className="public-brand">
          {os.oficina.logo_url
            ? <img src={fotoUrl(os.oficina.logo_url)} alt="" className="avatar lg" />
            : <span className="avatar lg">{iniciais(os.oficina.nome)}</span>}
          <div>
            <strong>{os.oficina.nome}{os.oficina.tem_filiais && os.oficina.filial ? ` · ${os.oficina.filial}` : ''}</strong>
            {os.oficina.endereco && <span><MapPin size={12} /> {os.oficina.endereco}</span>}
          </div>
        </div>
        <button className="icon-btn" onClick={carregar} aria-label="Atualizar">
          <RefreshCw size={18} className={atualizando ? 'spin' : ''} />
        </button>
      </header>

      <section className={`public-hero tom-${e.tom}`}>
        <div className="public-hero-top">
          <span className="plate lg">{placa(os.veiculo.placa)}</span>
          <span className="muted-light">OS {numeroOS(os.numero)}</span>
        </div>
        <h1>{[os.veiculo.marca, os.veiculo.modelo].filter(Boolean).join(' ') || 'Seu veículo'}</h1>
        <p className="muted-light">Olá, {os.cliente.nome.split(' ')[0]}! Acompanhe aqui cada etapa do serviço.</p>
        <div className="public-status">
          <span className="public-status-icon"><e.icon size={22} /></span>
          <div>
            <span className="muted-light">Status atual</span>
            <strong>{e.cliente}</strong>
          </div>
        </div>
        {os.previsao_orcamento && ['checkin', 'aguardando_termo', 'orcamento'].includes(os.etapa) && (
          <div className="public-eta"><CalendarDays size={15} /> Orçamento previsto para: <b>{dataHora(os.previsao_orcamento)}</b></div>
        )}
        {os.previsao_entrega && !['finalizado', 'entregue', 'cancelado'].includes(os.etapa) && (
          <div className="public-eta"><CalendarDays size={15} /> Previsão de entrega: <b>{data(os.previsao_entrega, { weekday: 'short', day: '2-digit', month: 'short' })}</b></div>
        )}
      </section>

      <div className="public-body">
        {os.etapa === 'aguardando_termo' && <TermoCard os={os} token={token} onDone={carregar} />}
        <AprovacaoCard os={os} token={token} onDone={carregar} />

        {os.etapa === 'finalizado' && (
          <div className="action-card tom-green">
            <span className="action-icon"><PartyPopper size={22} /></span>
            <div className="action-text">
              <h3>Seu veículo está pronto!</h3>
              <p>Total do serviço: <b>{moeda(os.valor_aprovado)}</b>. Combine a retirada com a oficina.</p>
            </div>
          </div>
        )}

        <Card title="Etapas do serviço" icon={ClipboardCheck}>
          <Stepper etapa={os.etapa} vertical datas={datas} />
        </Card>

        <OrcamentoResumo os={os} />

        <Card title="Check-in de entrada" icon={Camera}>
          <div className="kv-grid">
            <div><Gauge size={16} /><span>KM</span><strong>{os.km_entrada != null ? numero(os.km_entrada) : '—'}</strong></div>
            <div><Fuel size={16} /><span>Combustível</span><strong>{COMBUSTIVEL.find((c) => c.v === os.combustivel)?.label || '—'}</strong></div>
            <div><CalendarDays size={16} /><span>Entrada</span><strong>{dataHora(os.created_at)}</strong></div>
          </div>
          {os.fotos.some((m) => m.item !== ITEM_RELATO) && <Galeria fotos={os.fotos.filter((m) => m.item !== ITEM_RELATO)} />}
          <details className="details">
            <summary>Ver checklist completo</summary>
            <ul className="check-view">
              {Object.entries(os.checklist || {}).map(([k, v]) => (
                <li key={k}><span>{k}</span><Badge tom={STATUS_CHECK[v]?.tom} dot>{STATUS_CHECK[v]?.label}</Badge></li>
              ))}
            </ul>
            {(os.relato_cliente || os.relato_audio || os.fotos.some((m) => m.item === ITEM_RELATO)) && <h4 className="sub-title">Seu relato</h4>}
            {os.relato_cliente && <p className="pre">{os.relato_cliente}</p>}
            {os.relato_audio && <audio className="relato-player" src={fotoUrl(os.relato_audio)} controls preload="metadata" />}
            {os.fotos.some((m) => m.item === ITEM_RELATO) && <div className="relato-midias"><Galeria fotos={os.fotos.filter((m) => m.item === ITEM_RELATO)} /></div>}
            {os.observacoes && <><h4 className="sub-title">Observações da oficina</h4><p className="pre">{os.observacoes}</p></>}
          </details>
        </Card>

        {os.termo_aceito_em && (
          <div className="alert alert-sucesso"><ShieldCheck size={18} /> Termo assinado por {os.termo_aceito_nome} em {dataHora(os.termo_aceito_em)}</div>
        )}

        <Card title="Histórico" icon={History}><Timeline eventos={os.eventos} /></Card>

        {os.oficina.telefone && (
          <div className="public-contact">
            <a className="btn btn-whats btn-block btn-lg" target="_blank" rel="noreferrer"
              href={whatsappLink(os.oficina.telefone, `Olá! Sobre a OS ${numeroOS(os.numero)} do veículo ${placa(os.veiculo.placa)}:`)}>
              <MessageCircle size={20} /> <span>Falar com a oficina</span>
            </a>
            <a className="btn btn-soft btn-block" href={`tel:${os.oficina.telefone}`}><Phone size={18} /> <span>{os.oficina.telefone}</span></a>
          </div>
        )}

        <footer className="public-foot"><span>Acompanhamento por</span> <Logo size={20} /></footer>
      </div>
    </div>
  )
}

function TermoCard({ os, token, onDone }) {
  const toast = useToast()
  const [nome, setNome] = useState(os.cliente.nome)
  const [doc, setDoc] = useState('')
  const [assinatura, setAssinatura] = useState(null)
  const [aceite, setAceite] = useState(false)
  const [enviando, setEnviando] = useState(false)

  async function assinar() {
    setEnviando(true)
    const { error } = await supabase.rpc('aceitar_termo', {
      p_token: token, p_nome: nome, p_documento: doc || null, p_assinatura: assinatura,
    })
    setEnviando(false)
    if (error) return toast(mensagemErro(error), 'erro')
    toast('Termo assinado. Obrigado!')
    onDone()
  }

  return (
    <Card className="card-highlight" title="Termo de responsabilidade" subtitle="Leia e assine para autorizar a análise do veículo" icon={FileSignature}>
      <div className="stack">
        <div className="termo-box pre">{os.termo_texto}</div>
        <Field label="Nome completo"><Input value={nome} onChange={(e) => setNome(e.target.value)} /></Field>
        <Field label="CPF (opcional)"><Input inputMode="numeric" value={doc} onChange={(e) => setDoc(e.target.value)} placeholder="000.000.000-00" /></Field>
        <Field label="Assinatura"><SignaturePad onChange={setAssinatura} /></Field>
        <label className="checkbox">
          <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
          <span>Li e concordo com o termo e com as condições registradas no check-in.</span>
        </label>
        <Button size="lg" icon={ShieldCheck} className="btn-block" loading={enviando}
          disabled={!aceite || !assinatura || nome.trim().length < 3} onClick={assinar}>
          Assinar e aceitar
        </Button>
      </div>
    </Card>
  )
}

/** Orçamento informado/anexado: o cliente consulta os arquivos e aprova ou recusa o valor total. */
function AprovacaoInformadaCard({ os, token, onDone }) {
  const toast = useToast()
  const [enviando, setEnviando] = useState(null)

  async function responder(aprovar) {
    if (!aprovar && !confirm('Recusar o orçamento? A oficina será avisada.')) return
    setEnviando(aprovar ? 'sim' : 'nao')
    const { error } = await supabase.rpc('responder_orcamento_informado', { p_token: token, p_aprovar: aprovar })
    setEnviando(null)
    if (error) return toast(mensagemErro(error), 'erro')
    toast(aprovar ? 'Orçamento aprovado! A oficina foi avisada.' : 'Resposta enviada à oficina.')
    onDone()
  }

  return (
    <Card className="card-highlight" icon={FileSignature} title="Orçamento para aprovação"
      subtitle={(os.anexos || []).length ? 'Confira os arquivos enviados pela oficina' : 'Confira o valor e responda à oficina'}>
      <AnexosLista anexos={os.anexos || []} />
      <div className="approve-total">
        <span>Valor do orçamento</span>
        <strong>{moeda(os.valor_informado)}</strong>
      </div>
      <div className="aprovar-acoes">
        <Button variant="ghost" icon={X} loading={enviando === 'nao'} disabled={!!enviando} onClick={() => responder(false)}>Recusar</Button>
        <Button size="lg" icon={Check} loading={enviando === 'sim'} disabled={!!enviando} onClick={() => responder(true)}>
          Aprovar {moeda(os.valor_informado)}
        </Button>
      </div>
    </Card>
  )
}

function AprovacaoCard({ os, token, onDone }) {
  if (os.etapa === 'aguardando_aprovacao' && os.valor_informado != null) {
    return <AprovacaoInformadaCard os={os} token={token} onDone={onDone} />
  }
  return <AprovacaoItensCard os={os} token={token} onDone={onDone} />
}

function AprovacaoItensCard({ os, token, onDone }) {
  const toast = useToast()
  const pendentes = useMemo(() => {
    if (os.etapa === 'aguardando_aprovacao') return os.itens.filter((i) => i.status === 'pendente')
    if (['aprovado', 'em_execucao'].includes(os.etapa)) return os.itens.filter((i) => i.status === 'pendente' && i.adicional)
    return []
  }, [os])
  const [escolha, setEscolha] = useState({})
  const [enviando, setEnviando] = useState(false)

  // só reinicia a seleção quando a lista de itens pendentes muda (não a cada atualização automática)
  const chave = pendentes.map((i) => i.id).join(',')
  useEffect(() => {
    setEscolha(Object.fromEntries(chave ? chave.split(',').map((id) => [id, true]) : []))
  }, [chave])

  if (!pendentes.length) return null
  const adicional = os.etapa !== 'aguardando_aprovacao'
  const total = pendentes.filter((i) => escolha[i.id]).reduce((s, i) => s + Number(i.subtotal), 0)

  async function responder() {
    setEnviando(true)
    const { error } = await supabase.rpc('responder_orcamento', {
      p_token: token,
      p_aprovados: pendentes.filter((i) => escolha[i.id]).map((i) => i.id),
      p_recusados: pendentes.filter((i) => !escolha[i.id]).map((i) => i.id),
    })
    setEnviando(false)
    if (error) return toast(mensagemErro(error), 'erro')
    toast(total > 0 ? 'Aprovação enviada à oficina!' : 'Resposta enviada à oficina.')
    onDone()
  }

  return (
    <Card className="card-highlight"
      icon={adicional ? BellRing : FileSignature}
      title={adicional ? 'Serviço adicional para aprovar' : 'Orçamento para aprovação'}
      subtitle={adicional ? 'A oficina identificou um item durante o serviço' : 'Desmarque o que não quiser fazer agora'}>
      <ul className="approve-list">
        {pendentes.map((i) => (
          <li key={i.id} className={escolha[i.id] ? 'on' : 'off'}>
            <button type="button" onClick={() => setEscolha({ ...escolha, [i.id]: !escolha[i.id] })}>
              <span className="approve-check">{escolha[i.id] ? <Check size={16} strokeWidth={3} /> : <X size={16} />}</span>
              <span className="approve-main">
                <span className="approve-desc">{i.tipo === 'peca' ? <Package size={14} /> : <Wrench size={14} />} {i.descricao}</span>
                <span className="muted">{numero(i.quantidade)} × {moeda(i.valor_unitario)}</span>
              </span>
              <strong>{moeda(i.subtotal)}</strong>
            </button>
          </li>
        ))}
      </ul>
      <div className="approve-total">
        <span>Total {adicional ? 'adicional' : ''} selecionado</span>
        <strong>{moeda(total)}</strong>
      </div>
      <Button size="lg" className="btn-block" icon={Check} loading={enviando} onClick={responder}>
        {total > 0 ? `Aprovar ${moeda(total)}` : 'Recusar itens'}
      </Button>
    </Card>
  )
}

function OrcamentoResumo({ os }) {
  // Orçamento informado: depois de enviado, mostra os anexos e a situação
  if (os.valor_informado != null) {
    if (os.etapa === 'aguardando_aprovacao' || (!(os.anexos || []).length && !os.orcamento_resposta)) return null
    return (
      <Card title="Orçamento" icon={Wrench}>
        <AnexosLista anexos={os.anexos || []} />
        {os.orcamento_resposta && (
          <div className="totals">
            <div className="total-main">
              <span>{os.orcamento_resposta === 'aprovado' ? 'Total aprovado' : 'Orçamento recusado'}</span>
              <strong>{moeda(os.orcamento_resposta === 'aprovado' ? os.valor_aprovado : os.valor_informado)}</strong>
            </div>
          </div>
        )}
      </Card>
    )
  }
  const visiveis = os.itens.filter((i) => i.status !== 'pendente')
  if (!visiveis.length) return null
  return (
    <Card title="Serviços e peças" icon={Wrench}>
      <ul className="items">
        {visiveis.map((i) => (
          <li key={i.id} className="item">
            <span className={`item-icon ${i.tipo}`}>{i.tipo === 'peca' ? <Package size={16} /> : <Wrench size={16} />}</span>
            <div className="item-main">
              <span className="item-desc">{i.descricao}</span>
              <span className="muted">{i.adicional ? 'Adicional · ' : ''}{numero(i.quantidade)} × {moeda(i.valor_unitario)}</span>
            </div>
            <Badge tom={i.status === 'aprovado' ? 'green' : 'red'} dot>{i.status}</Badge>
            <strong className={`item-val ${i.status === 'recusado' ? 'strike' : ''}`}>{moeda(i.subtotal)}</strong>
          </li>
        ))}
      </ul>
      <div className="totals"><div className="total-main"><span>Total aprovado</span><strong>{moeda(os.valor_aprovado)}</strong></div></div>
    </Card>
  )
}
