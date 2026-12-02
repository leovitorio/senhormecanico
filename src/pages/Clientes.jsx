import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, Users, Phone, Mail, CarFront, UserPlus, FileText, User, MessageCircle, ClipboardList } from 'lucide-react'
import { supabase, mensagemErro } from '../lib/supabase'
import { placa, telefone as fmtTel, whatsappLink, iniciais, data, numeroOS } from '../lib/format'
import { useToast } from '../context/ToastContext'
import { Button, EmptyState, EtapaBadge, Field, Input, Modal, Spinner } from '../components/ui'

const VAZIO = { nome: '', telefone: '', email: '', documento: '' }

export default function Clientes() {
  const toast = useToast()
  const [busca, setBusca] = useState('')
  const [lista, setLista] = useState(null)
  const [editando, setEditando] = useState(null)
  const [historico, setHistorico] = useState(null)
  const [salvando, setSalvando] = useState(false)

  async function carregar(termo = busca) {
    let q = supabase.from('clientes')
      .select('id, nome, telefone, email, documento, created_at, veiculos(id, placa, marca, modelo)')
      .order('nome').limit(100)
    const t = termo.trim().replace(/[,()%]/g, '')
    if (t) q = q.or(`nome.ilike.%${t}%,telefone.ilike.%${t}%,email.ilike.%${t}%`)
    const { data, error } = await q
    if (error) toast(mensagemErro(error), 'erro')
    setLista(data || [])
  }

  useEffect(() => {
    const id = setTimeout(() => carregar(busca), 250)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busca])

  async function abrir(c) {
    setEditando({ ...c })
    setHistorico(null)
    if (c.id) {
      const { data } = await supabase.from('ordens_servico')
        .select('id, numero, etapa, created_at, valor_aprovado, veiculo:veiculos(placa)')
        .eq('cliente_id', c.id).order('created_at', { ascending: false }).limit(20)
      setHistorico(data || [])
    }
  }

  async function salvar() {
    if (editando.nome.trim().length < 2) return toast('Informe o nome.', 'erro')
    setSalvando(true)
    const payload = {
      nome: editando.nome.trim(), telefone: editando.telefone || null,
      email: editando.email || null, documento: editando.documento || null,
    }
    const { error } = editando.id
      ? await supabase.from('clientes').update(payload).eq('id', editando.id)
      : await supabase.from('clientes').insert(payload)
    setSalvando(false)
    if (error) return toast(mensagemErro(error), 'erro')
    toast('Cliente salvo.')
    setEditando(null)
    carregar()
  }

  const set = (k) => (e) => setEditando({ ...editando, [k]: k === 'telefone' ? fmtTel(e.target.value) : e.target.value })

  return (
    <div className="page">
      <div className="page-head">
        <div><span className="eyebrow">Carteira</span><h1>Clientes</h1></div>
        <Button icon={UserPlus} onClick={() => abrir(VAZIO)}>Novo cliente</Button>
      </div>
      <div className="toolbar">
        <Input icon={Search} placeholder="Buscar por nome, telefone ou e-mail" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>

      {!lista ? <Spinner /> : lista.length === 0 ? (
        <EmptyState icon={Users} title="Nenhum cliente encontrado" text="Os clientes são cadastrados automaticamente na entrada do veículo." />
      ) : (
        <div className="client-grid">
          {lista.map((c) => (
            <button key={c.id} className="client-card" onClick={() => abrir(c)}>
              <span className="avatar lg">{iniciais(c.nome)}</span>
              <div className="client-info">
                <strong>{c.nome}</strong>
                {c.telefone && <span><Phone size={13} /> {c.telefone}</span>}
                {c.email && <span><Mail size={13} /> {c.email}</span>}
                {c.veiculos?.length > 0 && (
                  <div className="client-cars">
                    {c.veiculos.slice(0, 3).map((v) => <span key={v.id} className="plate sm">{placa(v.placa)}</span>)}
                    {c.veiculos.length > 3 && <span className="muted">+{c.veiculos.length - 3}</span>}
                  </div>
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      <Modal open={!!editando} onClose={() => setEditando(null)} title={editando?.id ? 'Cliente' : 'Novo cliente'}
        footer={<>
          {editando?.telefone && (
            <a className="btn btn-whats" href={whatsappLink(editando.telefone, `Olá, ${editando.nome.split(' ')[0]}!`)} target="_blank" rel="noreferrer">
              <MessageCircle size={18} /> <span>WhatsApp</span>
            </a>
          )}
          <span className="grow" />
          <Button variant="ghost" onClick={() => setEditando(null)}>Fechar</Button>
          <Button loading={salvando} onClick={salvar}>Salvar</Button>
        </>}>
        {editando && (
          <div className="stack">
            <Field label="Nome *"><Input icon={User} value={editando.nome} onChange={set('nome')} /></Field>
            <div className="grid-2">
              <Field label="WhatsApp"><Input icon={Phone} inputMode="tel" value={editando.telefone || ''} onChange={set('telefone')} /></Field>
              <Field label="E-mail"><Input icon={Mail} type="email" value={editando.email || ''} onChange={set('email')} /></Field>
            </div>
            <Field label="CPF / CNPJ"><Input icon={FileText} value={editando.documento || ''} onChange={set('documento')} /></Field>
            {editando.veiculos?.length > 0 && (
              <>
                <h4 className="sub-title"><CarFront size={15} /> Veículos</h4>
                <div className="client-cars">
                  {editando.veiculos.map((v) => (
                    <span key={v.id} className="car-pill"><span className="plate sm">{placa(v.placa)}</span> {[v.marca, v.modelo].filter(Boolean).join(' ')}</span>
                  ))}
                </div>
              </>
            )}
            {editando.id && (
              <>
                <h4 className="sub-title"><ClipboardList size={15} /> Histórico de serviços</h4>
                {!historico ? <Spinner /> : historico.length === 0 ? <p className="muted">Nenhuma OS ainda.</p> : (
                  <ul className="history-list">
                    {historico.map((o) => (
                      <li key={o.id}>
                        <Link to={`/ordens/${o.id}`}>
                          <span>OS {numeroOS(o.numero)} · <span className="plate sm">{placa(o.veiculo?.placa)}</span></span>
                          <span className="muted">{data(o.created_at)}</span>
                          <EtapaBadge etapa={o.etapa} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
