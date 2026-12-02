import { useCallback, useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft, Copy, MessageCircle, ExternalLink, Send, Play, Flag, CarFront, XCircle, Plus, Trash2, Camera,
  Calculator, ClipboardCheck, History, FileSignature, Wrench, Package, Hourglass, BellRing, Undo2, Gauge, Fuel, CalendarDays, CalendarClock, Phone, Link2, AlertTriangle, Paperclip,
} from 'lucide-react'
import { supabase, mensagemErro, uploadMidia, uploadAnexo, uploadAudio, ACEITE_ANEXO, fotoUrl, BUCKET } from '../lib/supabase'
import { moeda, placa, data, dataHora, whatsappLink, linkAcompanhamento, numero, numeroOS } from '../lib/format'
import { STATUS_CHECK, COMBUSTIVEL, ITEM_RELATO } from '../lib/etapas'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { Badge, Button, Card, EmptyState, EtapaBadge, Field, Input, Modal, Segmented, Spinner } from '../components/ui'
import Stepper from '../components/Stepper'
import Galeria from '../components/Galeria'
import CapturaMidia from '../components/CapturaMidia'
import AnexosLista from '../components/AnexosLista'
import GravadorAudio from '../components/GravadorAudio'
import Timeline from '../components/Timeline'

const TABS = [
  { value: 'orcamento', label: 'Orçamento', icon: Calculator },
  { value: 'checkin', label: 'Check-in', icon: ClipboardCheck },
  { value: 'historico', label: 'Histórico', icon: History },
  { value: 'termo', label: 'Termo', icon: FileSignature },
]
const STATUS_ITEM = { pendente: 'amber', aprovado: 'green', recusado: 'red' }
const EDITAVEL = ['checkin', 'aguardando_termo', 'orcamento']
const ITEM_VAZIO = { tipo: 'servico', descricao: '', quantidade: '1', valor_unitario: '' }

export default function OSDetalhe() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') || 'orcamento'
  const { oficina, temFiliais, nomeFilial } = useAuth()
  const toast = useToast()

  const [os, setOs] = useState(null)
  const [itens, setItens] = useState([])
  const [fotos, setFotos] = useState([])
  const [anexos, setAnexos] = useState([])
  const [enviandoAnexo, setEnviandoAnexo] = useState(false)
  const [valorInformado, setValorInformado] = useState('')
  const [eventos, setEventos] = useState([])
  const [erro, setErro] = useState(null)
  const [acao, setAcao] = useState(null)
  const [novoItem, setNovoItem] = useState(ITEM_VAZIO)
  const [modalAdicional, setModalAdicional] = useState(false)
  const [enviandoFoto, setEnviandoFoto] = useState(false)
  const [enviandoAudio, setEnviandoAudio] = useState(false)

  const carregar = useCallback(async () => {
    const [o, i, f, e, ax] = await Promise.all([
      supabase.from('ordens_servico').select('*, cliente:clientes(*), veiculo:veiculos(*)').eq('id', id).single(),
      supabase.from('os_itens').select('*').eq('os_id', id).order('adicional').order('created_at'),
      supabase.from('os_fotos').select('*').eq('os_id', id).order('created_at'),
      supabase.from('os_eventos').select('*').eq('os_id', id).order('created_at', { ascending: false }),
      supabase.from('os_anexos').select('*').eq('os_id', id).order('created_at'),
    ])
    if (o.error) { setErro(mensagemErro(o.error)); return }
    setOs(o.data); setItens(i.data || []); setFotos(f.data || []); setEventos(e.data || []); setAnexos(ax.data || [])
  }, [id])

  useEffect(() => { carregar() }, [carregar])

  // Atualiza ao vivo quando o cliente responde (Realtime opcional + fallback por foco da janela)
  useEffect(() => {
    const onFocus = () => carregar()
    window.addEventListener('focus', onFocus)
    const ch = supabase.channel(`os-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ordens_servico', filter: `id=eq.${id}` }, carregar)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'os_itens', filter: `os_id=eq.${id}` }, carregar)
      .subscribe()
    return () => { window.removeEventListener('focus', onFocus); supabase.removeChannel(ch) }
  }, [id, carregar])

  // Campo "Valor orçado" acompanha o valor salvo (ganchos sempre antes dos retornos abaixo)
  useEffect(() => {
    setValorInformado(os?.valor_informado != null ? Number(os.valor_informado).toFixed(2).replace(".", ",") : "")
  }, [os?.valor_informado])

  if (erro) return <div className="page"><div className="alert alert-erro"><AlertTriangle size={18} /> {erro}</div></div>
  if (!os) return <Spinner label="Carregando ordem de serviço..." />

  const link = linkAcompanhamento(os.token_publico)
  const nomeCarro = [os.veiculo.marca, os.veiculo.modelo].filter(Boolean).join(' ') || 'veículo'
  const primeiroNome = os.cliente.nome.split(' ')[0]
  const editavel = EDITAVEL.includes(os.etapa)
  const encerrada = ['entregue', 'cancelado'].includes(os.etapa)

  async function mudarEtapa(etapa, msg) {
    setAcao(etapa)
    const { error } = await supabase.from('ordens_servico').update({ etapa }).eq('id', os.id)
    setAcao(null)
    if (error) return toast(mensagemErro(error), 'erro')
    toast(msg)
    carregar()
  }

  async function adicionarItem(adicional = false) {
    const valor = Number(String(novoItem.valor_unitario).replace(/\./g, '').replace(',', '.'))
    const qtd = Number(String(novoItem.quantidade).replace(',', '.'))
    if (novoItem.descricao.trim().length < 2) return toast('Descreva o item.', 'erro')
    if (!(qtd > 0) || isNaN(valor)) return toast('Confira quantidade e valor.', 'erro')
    setAcao('item')
    const { error } = await supabase.from('os_itens').insert({
      os_id: os.id, tipo: novoItem.tipo, descricao: novoItem.descricao.trim(),
      quantidade: qtd, valor_unitario: valor, adicional,
    })
    setAcao(null)
    if (error) return toast(mensagemErro(error), 'erro')
    setNovoItem(ITEM_VAZIO)
    if (adicional) { setModalAdicional(false); toast('Adicional enviado para aprovação do cliente.') }
    carregar()
  }

  async function removerItem(item) {
    const { error } = await supabase.from('os_itens').delete().eq('id', item.id)
    if (error) return toast(mensagemErro(error), 'erro')
    carregar()
  }

  async function enviarAnexos(files) {
    if (!files.length) return
    setEnviandoAnexo(true)
    try {
      for (const file of files) {
        const dados = await uploadAnexo(oficina.id, os.id, file)
        const { error } = await supabase.from('os_anexos').insert({ os_id: os.id, ...dados })
        if (error) throw error
      }
      toast(`${files.length} arquivo(s) anexado(s) ao orçamento.`)
      carregar()
    } catch (err) {
      toast(mensagemErro(err), 'erro')
    } finally {
      setEnviandoAnexo(false)
    }
  }

  async function removerAnexo(a) {
    if (!confirm(`Remover "${a.nome}"?`)) return
    await supabase.storage.from(BUCKET).remove([a.caminho])
    const { error } = await supabase.from('os_anexos').delete().eq('id', a.id)
    if (error) return toast(mensagemErro(error), 'erro')
    carregar()
  }

  /** Salva o valor do orçamento informado (substitui a soma dos itens). Vazio = volta a usar os itens. */
  async function salvarValorInformado(limpar = false) {
    const txt = limpar ? '' : String(valorInformado).trim()
    const valor = txt ? Number(txt.replace(/\./g, '').replace(',', '.')) : null
    if (txt && (Number.isNaN(valor) || valor < 0)) return toast('Informe um valor válido, ex.: 1.250,00', 'erro')
    const { error } = await supabase.from('ordens_servico').update({ valor_informado: valor }).eq('id', os.id)
    if (error) return toast(mensagemErro(error), 'erro')
    toast(valor == null ? 'Orçamento volta a ser a soma dos itens.' : `Valor orçado: ${moeda(valor)}.`)
    carregar()
  }

  /** Áudio do relato gravado no detalhe da OS (substitui o anterior, se houver). */
  async function salvarAudioRelato(blob) {
    if (os.relato_audio && !confirm('Já existe um áudio do relato. Substituir pelo novo?')) return
    setEnviandoAudio(true)
    try {
      const caminho = await uploadAudio(oficina.id, os.id, blob)
      const { error } = await supabase.from('ordens_servico').update({ relato_audio: caminho }).eq('id', os.id)
      if (error) throw error
      if (os.relato_audio) await supabase.storage.from(BUCKET).remove([os.relato_audio])
      toast('Áudio do relato salvo.')
      carregar()
    } catch (err) {
      toast(mensagemErro(err), 'erro')
    } finally {
      setEnviandoAudio(false)
    }
  }

  async function salvarPrevisaoEntrega(valor) {
    const { error } = await supabase.from('ordens_servico').update({ previsao_entrega: valor || null }).eq('id', os.id)
    if (error) return toast(mensagemErro(error), 'erro')
    toast(valor ? 'Previsão de entrega salva.' : 'Previsão de entrega removida.')
    carregar()
  }

  async function enviarFotos(files, item = null) {
    if (!files.length) return
    setEnviandoFoto(true)
    try {
      for (const file of files) {
        const { caminho, tipo } = await uploadMidia(oficina.id, os.id, file)
        const { error } = await supabase.from('os_fotos').insert({ os_id: os.id, caminho, tipo, item, legenda: item })
        if (error) throw error
      }
      toast(`${files.length} arquivo(s) adicionado(s).`)
      carregar()
    } catch (err) {
      toast(mensagemErro(err), 'erro')
    } finally {
      setEnviandoFoto(false)
    }
  }

  async function removerFoto(f) {
    if (!confirm(f.tipo === 'video' ? 'Remover este vídeo?' : 'Remover esta foto?')) return
    await supabase.storage.from(BUCKET).remove([f.caminho])
    await supabase.from('os_fotos').delete().eq('id', f.id)
    carregar()
  }

  function mensagemWhats() {
    const base = `Olá, ${primeiroNome}! Aqui é da ${oficina.nome}.`
    const m = {
      checkin: `${base} Seu ${nomeCarro} (${placa(os.veiculo.placa)}) deu entrada conosco. Acompanhe por aqui:`,
      aguardando_termo: `${base} Seu ${nomeCarro} (${placa(os.veiculo.placa)}) deu entrada conosco. Confira o check-in e assine o termo de responsabilidade pelo link:`,
      aguardando_aprovacao: `${base} O orçamento do seu ${nomeCarro} está pronto (${moeda(os.valor_orcado)}). Confira e aprove pelo link:`,
      finalizado: `${base} Boa notícia: seu ${nomeCarro} está pronto para retirada! Detalhes:`,
    }
    const msg = os.adicionais_pendentes > 0
      ? `${base} Durante o serviço identificamos um item adicional no seu ${nomeCarro}. Confira e aprove pelo link:`
      : m[os.etapa] || `${base} Acompanhe o serviço do seu ${nomeCarro} em tempo real:`
    return `${msg}\n${link}`
  }

  const copiar = async () => { await navigator.clipboard.writeText(link); toast('Link copiado!') }

  const itensOrc = itens.filter((i) => !i.adicional)
  // Fotos/vídeos do relato do cliente ficam junto do relato; as demais na galeria do veículo
  const fotosRelato = fotos.filter((f) => f.item === ITEM_RELATO)
  const fotosVeiculo = fotos.filter((f) => f.item !== ITEM_RELATO)
  // Orçamento informado (anexo de outro sistema + valor digitado) no lugar dos itens
  const modoInformado = os.valor_informado != null
  const itensAdic = itens.filter((i) => i.adicional)

  // ---------- Ação principal por etapa ----------
  const ACOES = {
    checkin: {
      icon: ClipboardCheck, titulo: 'Check-in em andamento',
      texto: 'Registre as fotos do veículo e conclua o check-in para enviar o termo de responsabilidade ao cliente.',
      botao: <Button icon={Send} loading={acao === 'aguardando_termo'} onClick={() => mudarEtapa('aguardando_termo', 'Termo liberado para o cliente.')}>Concluir check-in e enviar termo</Button>,
    },
    aguardando_termo: {
      icon: Hourglass, titulo: 'Aguardando assinatura do termo', tom: 'amber',
      texto: 'Envie o link para o cliente assinar. Enquanto isso, você já pode montar o orçamento.',
      botao: <a className="btn btn-whats" target="_blank" rel="noreferrer" href={whatsappLink(os.cliente.telefone, mensagemWhats())}><MessageCircle size={18} /> <span>Enviar pelo WhatsApp</span></a>,
    },
    orcamento: {
      icon: Calculator, titulo: 'Monte o orçamento',
      texto: modoInformado
        ? `Orçamento informado de ${moeda(os.valor_informado)}${anexos.length ? ` com ${anexos.length} anexo(s)` : ''}. Quando estiver pronto, envie para aprovação.`
        : itensOrc.length ? `${itensOrc.length} item(ns) · ${moeda(os.valor_orcado)}. Quando estiver pronto, envie para aprovação.`
          : 'Adicione serviços e peças abaixo — ou anexe o orçamento do seu sistema e informe o valor — e envie para o cliente aprovar.',
      botao: <Button icon={Send} disabled={modoInformado ? !(Number(os.valor_informado) > 0) : !itens.some((i) => i.status === 'pendente')}
        loading={acao === 'aguardando_aprovacao'}
        onClick={() => mudarEtapa('aguardando_aprovacao', 'Orçamento enviado! Avise o cliente pelo WhatsApp.')}>Enviar orçamento</Button>,
    },
    aguardando_aprovacao: {
      icon: Hourglass, titulo: 'Aguardando aprovação do cliente', tom: 'amber',
      texto: `Orçamento de ${moeda(os.valor_orcado)} enviado. Você será notificado quando o cliente responder.`,
      botao: <div className="btn-row">
        <a className="btn btn-whats" target="_blank" rel="noreferrer" href={whatsappLink(os.cliente.telefone, mensagemWhats())}><MessageCircle size={18} /> <span>Lembrar cliente</span></a>
        <Button variant="ghost" icon={Undo2} onClick={() => mudarEtapa('orcamento', 'Orçamento reaberto para edição.')}>Editar</Button>
      </div>,
    },
    aprovado: {
      icon: Play, titulo: 'Orçamento aprovado!', tom: 'green',
      texto: `${moeda(os.valor_aprovado)} aprovados pelo cliente. Inicie o serviço quando o veículo entrar no elevador.`,
      botao: <Button icon={Play} loading={acao === 'em_execucao'} onClick={() => mudarEtapa('em_execucao', 'Serviço iniciado.')}>Iniciar serviço</Button>,
    },
    em_execucao: {
      icon: Wrench, titulo: 'Serviço em execução', tom: 'orange',
      texto: os.adicionais_pendentes > 0
        ? `${os.adicionais_pendentes} serviço(s) adicional(is) aguardando o cliente.`
        : 'Encontrou algo a mais? Adicione um serviço e o cliente aprova pelo link.',
      botao: <div className="btn-row">
        <Button variant="soft" icon={Plus} onClick={() => setModalAdicional(true)}>Serviço adicional</Button>
        <Button icon={Flag} loading={acao === 'finalizado'} onClick={() => {
          if (os.adicionais_pendentes > 0 && !confirm('Há adicionais sem resposta do cliente. Finalizar mesmo assim?')) return
          mudarEtapa('finalizado', 'Serviço finalizado! Avise o cliente.')
        }}>Finalizar serviço</Button>
      </div>,
    },
    finalizado: {
      icon: CarFront, titulo: 'Pronto para retirada', tom: 'green',
      texto: `Total aprovado: ${moeda(os.valor_aprovado)}. Registre a entrega quando o cliente buscar o veículo.`,
      botao: <div className="btn-row">
        <a className="btn btn-whats" target="_blank" rel="noreferrer" href={whatsappLink(os.cliente.telefone, mensagemWhats())}><MessageCircle size={18} /> <span>Avisar cliente</span></a>
        <Button icon={Flag} loading={acao === 'entregue'} onClick={() => mudarEtapa('entregue', 'Entrega registrada.')}>Registrar entrega</Button>
      </div>,
    },
    entregue: { icon: Flag, titulo: 'Veículo entregue', tom: 'dark', texto: `Entregue em ${dataHora(os.entregue_em)}.` },
    cancelado: { icon: XCircle, titulo: 'OS cancelada', tom: 'red', texto: `Cancelada em ${dataHora(os.cancelado_em)}.` },
  }
  const a = ACOES[os.etapa]

  const formItem = (adicional) => (
    <div className="item-form">
      <Segmented size="sm" value={novoItem.tipo} onChange={(v) => setNovoItem({ ...novoItem, tipo: v })}
        options={[{ value: 'servico', label: 'Serviço', icon: Wrench }, { value: 'peca', label: 'Peça', icon: Package }]} />
      <Input placeholder={novoItem.tipo === 'peca' ? 'Ex.: Pastilha de freio dianteira' : 'Ex.: Troca de óleo e filtro'}
        value={novoItem.descricao} onChange={(e) => setNovoItem({ ...novoItem, descricao: e.target.value })}
        onKeyDown={(e) => e.key === 'Enter' && !adicional && adicionarItem(false)} />
      <div className="item-form-row">
        <Field label="Qtd."><Input inputMode="decimal" value={novoItem.quantidade} onChange={(e) => setNovoItem({ ...novoItem, quantidade: e.target.value })} /></Field>
        <Field label="Valor unitário (R$)"><Input inputMode="decimal" placeholder="0,00" value={novoItem.valor_unitario}
          onChange={(e) => setNovoItem({ ...novoItem, valor_unitario: e.target.value })}
          onKeyDown={(e) => e.key === 'Enter' && !adicional && adicionarItem(false)} /></Field>
        {!adicional && <Button icon={Plus} loading={acao === 'item'} onClick={() => adicionarItem(false)}>Adicionar</Button>}
      </div>
    </div>
  )

  const listaItens = (lista, podeRemover) => (
    <ul className="items">
      {lista.map((i) => (
        <li key={i.id} className="item">
          <span className={`item-icon ${i.tipo}`}>{i.tipo === 'peca' ? <Package size={16} /> : <Wrench size={16} />}</span>
          <div className="item-main">
            <span className="item-desc">{i.descricao}</span>
            <span className="muted">{numero(i.quantidade)} × {moeda(i.valor_unitario)}</span>
          </div>
          <Badge tom={STATUS_ITEM[i.status]} dot>{i.status}</Badge>
          <strong className={`item-val ${i.status === 'recusado' ? 'strike' : ''}`}>{moeda(i.subtotal)}</strong>
          {podeRemover && i.status === 'pendente' && (
            <button className="icon-btn sm" onClick={() => removerItem(i)} aria-label="Remover"><Trash2 size={15} /></button>
          )}
        </li>
      ))}
    </ul>
  )

  return (
    <div className="page">
      <div className="sticky-head">
      <div className="os-head">
        <div className="os-head-main">
          <Link to="/ordens" className="icon-btn" aria-label="Voltar para ordens" title="Voltar para ordens"><ArrowLeft size={18} /></Link>
          <span className="plate lg">{placa(os.veiculo.placa)}</span>
          <div className="os-head-text">
            <h1>{nomeCarro} {os.veiculo.ano && <span className="muted">· {os.veiculo.ano}</span>}</h1>
            <div className="os-head-meta">
              <span>OS {numeroOS(os.numero)}{temFiliais ? ` · ${nomeFilial(os.filial_id)}` : ''}</span>
              <span>{os.cliente.nome}</span>
              {os.cliente.telefone && <a href={`tel:${os.cliente.telefone}`}><Phone size={13} /> {os.cliente.telefone}</a>}
            </div>
          </div>
        </div>
        <EtapaBadge etapa={os.etapa} />
      </div>
      </div>

      <Card padded className="stepper-card"><Stepper etapa={os.etapa} /></Card>

      <div className="os-coluna">
        <Card title="Link do cliente" subtitle="Acompanhamento em tempo real" icon={Link2}>
          <div className="share-grid">
            <div className="share-link"><span>{link.replace(/^https?:\/\//, '')}</span></div>
            <div className="share-actions">
              <a className="btn btn-whats" target="_blank" rel="noreferrer" href={whatsappLink(os.cliente.telefone, mensagemWhats())}>
                <MessageCircle size={18} /> <span>Enviar no WhatsApp</span>
              </a>
              <Button variant="soft" icon={Copy} onClick={copiar} aria-label="Copiar link" title="Copiar link">Copiar</Button>
              <a className="btn btn-soft" href={link} target="_blank" rel="noreferrer" aria-label="Abrir link do cliente" title="Abrir link do cliente"><ExternalLink size={18} /> <span>Abrir</span></a>
            </div>
          </div>
        </Card>

        <Card title="Resumo" icon={Calculator}>
          <div className="summary summary-linha">
            <div><span>Itens</span><strong>{itens.length}</strong></div>
            <div><span>Orçado</span><strong>{moeda(os.valor_orcado)}</strong></div>
            <div><span>Aprovado</span><strong className="text-green">{moeda(os.valor_aprovado)}</strong></div>
            <div><span>Entrada</span><strong>{data(os.created_at)}</strong></div>
          </div>
        </Card>

        {a && (
          <div className={`action-card tom-${a.tom || 'blue'}`}>
            <span className="action-icon"><a.icon size={22} /></span>
            <div className="action-text">
              <h3>{a.titulo}</h3>
              <p>{a.texto}</p>
            </div>
            {a.botao && <div className="action-btn">{a.botao}</div>}
          </div>
        )}

        <div className="tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.value} role="tab" className={`tab ${tab === t.value ? 'active' : ''}`}
              onClick={() => setParams(t.value === 'orcamento' ? {} : { tab: t.value }, { replace: true })}>
              <t.icon size={16} /> <span>{t.label}</span>
              {t.value === 'checkin' && fotos.length > 0 && <span className="tab-count">{fotos.length}</span>}
            </button>
          ))}
        </div>

        {tab === 'orcamento' && (
          <div className="stack">
          <Card title="Orçamento anexado" icon={Paperclip}
            subtitle="Já tem o orçamento em outro sistema? Anexe o arquivo (PDF, Excel, CSV…) ou uma foto da tela e informe o valor."
            action={editavel && <CapturaMidia video={false} rotuloFoto="Foto" loading={enviandoAnexo}
              onArquivos={enviarAnexos} extra={
                <label className="btn btn-soft btn-sm">
                  <Paperclip size={18} /> <span>Anexar arquivo</span>
                  <input type="file" accept={ACEITE_ANEXO} multiple hidden
                    onChange={(e) => { const fs = [...(e.target.files || [])]; e.target.value = ''; enviarAnexos(fs) }} />
                </label>} />}>
            {anexos.length
              ? <AnexosLista anexos={anexos} onRemover={editavel ? removerAnexo : null} />
              : <p className="muted">Nenhum arquivo anexado.</p>}

            <div className="valor-informado">
              <Field label="Valor orçado (R$)" hint={modoInformado
                ? 'Este valor é o que o cliente aprova. A lista de itens abaixo não entra no total.'
                : 'Opcional. Preencha para usar o valor do orçamento anexado em vez da soma dos itens.'}>
                <div className="valor-informado-row">
                  <Input inputMode="decimal" placeholder="0,00" value={valorInformado} disabled={!editavel}
                    onChange={(e) => setValorInformado(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && salvarValorInformado()} />
                  {editavel && <Button variant="soft" onClick={() => salvarValorInformado()}>Salvar valor</Button>}
                  {editavel && modoInformado && (
                    <Button variant="ghost" onClick={() => salvarValorInformado(true)}>Usar soma dos itens</Button>
                  )}
                </div>
              </Field>
              {os.orcamento_resposta && (
                <Badge tom={os.orcamento_resposta === 'aprovado' ? 'green' : 'red'} dot>
                  Cliente {os.orcamento_resposta === 'aprovado' ? 'aprovou' : 'recusou'} em {dataHora(os.orcamento_respondido_em)}
                </Badge>
              )}
            </div>
          </Card>

          <Card title={modoInformado ? 'Itens (não entram no total)' : 'Itens do orçamento'} icon={Calculator}>
            {editavel && formItem(false)}
            {itensOrc.length === 0 && !editavel
              ? <EmptyState icon={Calculator} title="Sem itens no orçamento" />
              : listaItens(itensOrc, editavel)}
            {itensAdic.length > 0 && (
              <>
                <h4 className="sub-title"><BellRing size={15} /> Serviços adicionais</h4>
                {listaItens(itensAdic, false)}
              </>
            )}
            {!editavel && !encerrada && os.etapa !== 'aguardando_aprovacao' && (
              <Button variant="soft" icon={Plus} className="mt" onClick={() => setModalAdicional(true)}>Serviço adicional</Button>
            )}
            <div className="totals">
              <div><span>Orçado</span><strong>{moeda(os.valor_orcado)}</strong></div>
              <div className="total-main"><span>Aprovado</span><strong>{moeda(os.valor_aprovado)}</strong></div>
            </div>
          </Card>
          </div>
        )}

        {tab === 'checkin' && (
          <div className="stack">
            <Card title="Fotos e vídeos do veículo" subtitle="Registre avarias e o estado geral" icon={Camera}
              action={!encerrada && <CapturaMidia onArquivos={enviarFotos} loading={enviandoFoto} />}>
              {fotosVeiculo.length
                ? <Galeria fotos={fotosVeiculo} onRemover={!encerrada ? removerFoto : null} />
                : <div className="dropzone">
                    <Camera size={26} /><span>Nenhuma foto ou vídeo ainda</span>
                    <small>Use os botões Foto e Vídeo para abrir a câmera do aparelho</small>
                  </div>}
            </Card>
            <Card title="Dados de entrada" icon={Gauge}>
              <div className="kv-grid">
                <div><Gauge size={16} /><span>KM</span><strong>{os.km_entrada != null ? numero(os.km_entrada) : '—'}</strong></div>
                <div><Fuel size={16} /><span>Combustível</span><strong>{COMBUSTIVEL.find((c) => c.v === os.combustivel)?.label || '—'}</strong></div>
                <div><CalendarDays size={16} /><span>Entrada</span><strong>{dataHora(os.created_at)}</strong></div>
                <div><CalendarClock size={16} /><span>Retorno do orçamento</span><strong>{os.previsao_orcamento ? dataHora(os.previsao_orcamento) : '—'}</strong></div>
                <div>
                  <CalendarDays size={16} /><span>Previsão de entrega</span>
                  {encerrada
                    ? <strong>{data(os.previsao_entrega)}</strong>
                    : <input type="date" className="input input-inline" aria-label="Previsão de entrega"
                        value={os.previsao_entrega || ''} onChange={(e) => salvarPrevisaoEntrega(e.target.value)} />}
                </div>
              </div>
              <ul className="check-view">
                {Object.entries(os.checklist || {}).map(([k, v]) => (
                  <li key={k}><span>{k}</span><Badge tom={STATUS_CHECK[v]?.tom} dot>{STATUS_CHECK[v]?.label}</Badge></li>
                ))}
              </ul>
              <h4 className="sub-title">Relato do cliente</h4>
              {!os.relato_cliente && !os.relato_audio && !fotosRelato.length && <p className="muted">Nada registrado.</p>}
              {os.relato_cliente && <p className="pre">{os.relato_cliente}</p>}
              {os.relato_audio && <audio className="relato-player" src={fotoUrl(os.relato_audio)} controls preload="metadata" />}
              {fotosRelato.length > 0 && <div className="relato-midias"><Galeria fotos={fotosRelato} onRemover={!encerrada ? removerFoto : null} /></div>}
              {!encerrada && <div className="relato-midias"><span className="field-label">Evidência do relato</span><div className="evidencia"><GravadorAudio valor={null} onChange={(b) => b && salvarAudioRelato(b)} /><CapturaMidia onArquivos={(fs) => enviarFotos(fs, ITEM_RELATO)} loading={enviandoFoto} /></div>{enviandoAudio && <span className="field-hint">Enviando áudio...</span>}</div>}
              {os.observacoes && <><h4 className="sub-title">Observações</h4><p className="pre">{os.observacoes}</p></>}
            </Card>
          </div>
        )}

        {tab === 'historico' && <Card><Timeline eventos={eventos} /></Card>}

        {tab === 'termo' && (
          <Card>
            {!os.termo_texto ? (
              <EmptyState icon={FileSignature} title="Termo ainda não enviado" text="Ele é liberado ao concluir o check-in." />
            ) : (
              <div className="stack">
                {os.termo_aceito_em
                  ? <div className="alert alert-sucesso"><FileSignature size={18} /> Assinado por <b>{os.termo_aceito_nome}</b>{os.termo_documento && ` (${os.termo_documento})`} em {dataHora(os.termo_aceito_em)}</div>
                  : <div className="alert alert-aviso"><Hourglass size={18} /> Aguardando assinatura do cliente</div>}
                <p className="pre termo-text">{os.termo_texto}</p>
                {os.termo_assinatura && <img className="signature-img" src={os.termo_assinatura} alt="Assinatura do cliente" />}
              </div>
            )}
          </Card>
        )}

        {!encerrada && (
          <Button variant="danger-ghost" icon={XCircle} className="os-cancelar"
            onClick={() => confirm('Cancelar esta ordem de serviço?') && mudarEtapa('cancelado', 'OS cancelada.')}>
            Cancelar OS
          </Button>
        )}
      </div>

      <Modal open={modalAdicional} onClose={() => setModalAdicional(false)} title="Serviço adicional"
        footer={<>
          <Button variant="ghost" onClick={() => setModalAdicional(false)}>Cancelar</Button>
          <Button icon={Send} loading={acao === 'item'} onClick={() => adicionarItem(true)}>Enviar para aprovação</Button>
        </>}>
        <p className="muted mb">O cliente verá este item no link de acompanhamento e poderá aprovar ou recusar antes da execução.</p>
        {formItem(true)}
      </Modal>
    </div>
  )
}
