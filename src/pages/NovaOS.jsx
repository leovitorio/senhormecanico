import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  User, CarFront, ClipboardCheck, Search, UserPlus, Phone, Mail, FileText, Check, ArrowLeft, ArrowRight, Fuel, Gauge, CalendarClock, Plus, Store, Camera, AlertTriangle, ListPlus,
} from 'lucide-react'
import { supabase, mensagemErro, uploadMidia, uploadAudio, eVideo } from '../lib/supabase'
import { placa as fmtPlaca, telefone as fmtTel } from '../lib/format'
import { CHECKLIST, STATUS_CHECK, COMBUSTIVEL, ITEM_RELATO } from '../lib/etapas'
import { useToast } from '../context/ToastContext'
import { useAuth } from '../context/AuthContext'
import { Button, Card, Field, Input, Segmented, Select, Textarea, Spinner } from '../components/ui'
import VeiculoCampos from '../components/VeiculoCampos'
import CapturaMidia from '../components/CapturaMidia'
import GravadorAudio from '../components/GravadorAudio'
import ChecklistModal from '../components/ChecklistModal'
import Galeria from '../components/Galeria'

// Itens marcados assim exigem ao menos uma foto ou vídeo anexado.
const EXIGE_FOTO = ['atencao', 'avaria']

const PASSOS = [
  { label: 'Cliente', icon: User },
  { label: 'Veículo', icon: CarFront },
  { label: 'Check-in', icon: ClipboardCheck },
]

export default function NovaOS() {
  const toast = useToast()
  const navigate = useNavigate()
  const [passo, setPasso] = useState(0)
  const [salvando, setSalvando] = useState(false)
  const { eDono, temFiliais, filiais, filialAtual, oficina, checklistItens } = useAuth()
  // Itens do checklist definidos pela oficina (Configurações), com a lista padrão como reserva.
  const itensChecklist = checklistItens?.length ? checklistItens : CHECKLIST
  const [filialId, setFilialId] = useState(filialAtual || '')
  const escolherFilial = eDono && temFiliais

  // cliente
  const [busca, setBusca] = useState('')
  const [resultados, setResultados] = useState([])
  const [cliente, setCliente] = useState(null)
  const [novoCliente, setNovoCliente] = useState(null)

  // veículo
  const [veiculos, setVeiculos] = useState(null)
  const [veiculo, setVeiculo] = useState(null)
  const [novoVeiculo, setNovoVeiculo] = useState(null)

  // check-in
  const [checkin, setCheckin] = useState({
    km_entrada: '', combustivel: 50, relato_cliente: '', previsao_orcamento: '',
    checklist: Object.fromEntries(itensChecklist.map((i) => [i, 'ok'])),
  })

  // mídias do check-in, enviadas depois que a OS é criada.
  // chave = item do checklist ('' = fotos/vídeos gerais do veículo)
  const [midias, setMidias] = useState({})
  const urlsRef = useRef([])
  const [editarItens, setEditarItens] = useState(false)
  const [relatoAudio, setRelatoAudio] = useState(null)

  // Lista nova salva no modal: mantém o que já foi marcado, novos itens entram como OK.
  function aplicarItens(lista) {
    setCheckin((c) => ({ ...c, checklist: Object.fromEntries(lista.map((i) => [i, c.checklist[i] || 'ok'])) }))
  }
  useEffect(() => () => urlsRef.current.forEach((u) => URL.revokeObjectURL(u)), [])

  function anexar(item, files) {
    const novos = files.map((file) => {
      const url = URL.createObjectURL(file)
      urlsRef.current.push(url)
      return { id: url, url, file, tipo: eVideo(file) ? 'video' : 'foto', item: item || null }
    })
    setMidias((m) => ({ ...m, [item]: [...(m[item] || []), ...novos] }))
  }
  function removerMidia(item, alvo) {
    URL.revokeObjectURL(alvo.url)
    setMidias((m) => ({ ...m, [item]: (m[item] || []).filter((x) => x.id !== alvo.id) }))
  }

  const semFoto = useMemo(() => itensChecklist.filter((i) =>
    EXIGE_FOTO.includes(checkin.checklist[i]) && !(midias[i] || []).length),
  [checkin.checklist, midias, itensChecklist])

  useEffect(() => {
    const t = busca.trim()
    if (t.length < 2) { setResultados([]); return }
    const id = setTimeout(async () => {
      const termo = t.replace(/[,()%]/g, '')
      const digitos = termo.replace(/\D/g, '')
      let q = supabase.from('clientes').select('id, nome, telefone, email, documento').limit(8)
      q = digitos.length >= 4 ? q.or(`nome.ilike.%${termo}%,telefone.ilike.%${digitos.slice(-4)}%`) : q.ilike('nome', `%${termo}%`)
      const { data } = await q
      setResultados(data || [])
    }, 250)
    return () => clearTimeout(id)
  }, [busca])

  useEffect(() => {
    if (!cliente?.id) { setVeiculos([]); return }
    setVeiculos(null)
    supabase.from('veiculos').select('*').eq('cliente_id', cliente.id).order('created_at', { ascending: false })
      .then(({ data }) => {
        setVeiculos(data || [])
        if (!data?.length) setNovoVeiculo({ placa: '', marca: '', modelo: '', ano: '', cor: '' })
      })
  }, [cliente])

  const podeAvancar = [
    !!cliente || (novoCliente && novoCliente.nome.trim().length > 1),
    !!veiculo || (novoVeiculo && novoVeiculo.placa.replace(/\W/g, '').length === 7),
    (!escolherFilial || !!filialId) && semFoto.length === 0,
  ][passo]

  function avancar() {
    if (passo === 0 && novoCliente && !cliente) setVeiculos([])
    if (passo === 0 && !cliente && !novoVeiculo) setNovoVeiculo({ placa: '', marca: '', modelo: '', ano: '', cor: '' })
    setPasso(passo + 1)
  }

  async function concluir() {
    setSalvando(true)
    try {
      let clienteId = cliente?.id
      if (!clienteId) {
        const { data, error } = await supabase.from('clientes').insert({
          nome: novoCliente.nome.trim(), telefone: novoCliente.telefone || null,
          email: novoCliente.email || null, documento: novoCliente.documento || null,
        }).select('id').single()
        if (error) throw error
        clienteId = data.id
      }
      let veiculoId = veiculo?.id
      if (!veiculoId) {
        const { data, error } = await supabase.from('veiculos').insert({
          cliente_id: clienteId, placa: novoVeiculo.placa, marca: novoVeiculo.marca || null,
          modelo: novoVeiculo.modelo || null, ano: novoVeiculo.ano ? Number(novoVeiculo.ano) : null,
          cor: novoVeiculo.cor || null,
        }).select('id').single()
        if (error) throw error
        veiculoId = data.id
      }
      const { data: os, error } = await supabase.from('ordens_servico').insert({
        cliente_id: clienteId, veiculo_id: veiculoId,
        ...(filialId ? { filial_id: filialId } : {}),
        km_entrada: checkin.km_entrada ? Number(String(checkin.km_entrada).replace(/\D/g, '')) : null,
        combustivel: checkin.combustivel, checklist: checkin.checklist,
        relato_cliente: checkin.relato_cliente || null,
        previsao_orcamento: checkin.previsao_orcamento ? new Date(checkin.previsao_orcamento).toISOString() : null,
      }).select('id').single()
      if (error) throw error

      // Envia só as mídias de itens que ainda exigem registro + as gerais.
      const enviar = Object.entries(midias)
        .filter(([item]) => !item || item === ITEM_RELATO || EXIGE_FOTO.includes(checkin.checklist[item]))
        .flatMap(([, lista]) => lista)
      let falhas = 0
      if (relatoAudio) {
        try {
          const caminho = await uploadAudio(oficina.id, os.id, relatoAudio)
          const { error: e3 } = await supabase.from('ordens_servico').update({ relato_audio: caminho }).eq('id', os.id)
          if (e3) throw e3
        } catch { falhas++ }
      }
      for (const m of enviar) {
        try {
          const { caminho, tipo } = await uploadMidia(oficina.id, os.id, m.file)
          const { error: e2 } = await supabase.from('os_fotos').insert({ os_id: os.id, caminho, tipo, item: m.item, legenda: m.item })
          if (e2) throw e2
        } catch { falhas++ }
      }
      if (falhas) toast(`Entrada registrada, mas ${falhas} arquivo(s) não foram enviados. Reenvie na aba Check-in.`, 'erro')
      else toast(enviar.length ? `Entrada registrada com ${enviar.length} foto(s)/vídeo(s).` : 'Entrada registrada!')
      navigate(`/ordens/${os.id}?tab=checkin`, { replace: true })
    } catch (err) {
      toast(mensagemErro(err), 'erro')
      setSalvando(false)
    }
  }

  const setNC = (k) => (e) => setNovoCliente({ ...novoCliente, [k]: k === 'telefone' ? fmtTel(e.target.value) : e.target.value })
  const setNV = (k) => (e) => setNovoVeiculo({ ...novoVeiculo, [k]: k === 'placa' ? fmtPlaca(e.target.value) : e.target.value })
  const setCI = (k) => (e) => setCheckin({ ...checkin, [k]: e.target.value })

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">Nova entrada</span>
          <h1>Check-in do veículo</h1>
        </div>
        {escolherFilial && (
          <div className="input-wrap head-select">
            <Store size={18} className="input-icon" />
            <Select className="has-icon" aria-label="Filial da entrada" value={filialId} onChange={(e) => setFilialId(e.target.value)}>
              <option value="" disabled>Escolha a filial</option>
              {filiais.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
            </Select>
          </div>
        )}
      </div>

      <ol className="wizard-steps">
        {PASSOS.map((p, i) => (
          <li key={p.label} className={i < passo ? 'done' : i === passo ? 'current' : ''}>
            <span className="ws-dot">{i < passo ? <Check size={15} strokeWidth={3} /> : <p.icon size={15} />}</span>
            <span className="ws-label">{p.label}</span>
          </li>
        ))}
      </ol>

      {passo === 0 && (
        <Card>
          {cliente ? (
            <div className="selected-box">
              <span className="avatar lg">{cliente.nome[0]}</span>
              <div className="grow">
                <strong>{cliente.nome}</strong>
                <span className="muted">{cliente.telefone || cliente.email || 'Sem contato'}</span>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setCliente(null)}>Trocar</Button>
            </div>
          ) : novoCliente ? (
            <div className="stack">
              <div className="row-between">
                <h3 className="card-title">Novo cliente</h3>
                <Button variant="ghost" size="sm" onClick={() => setNovoCliente(null)}>Buscar existente</Button>
              </div>
              <Field label="Nome completo *"><Input icon={User} value={novoCliente.nome} onChange={setNC('nome')} autoFocus /></Field>
              <div className="grid-2">
                <Field label="WhatsApp" hint="Usado para enviar o link de acompanhamento">
                  <Input icon={Phone} inputMode="tel" value={novoCliente.telefone} onChange={setNC('telefone')} placeholder="(11) 99999-0000" />
                </Field>
                <Field label="E-mail"><Input icon={Mail} type="email" value={novoCliente.email} onChange={setNC('email')} /></Field>
              </div>
              <Field label="CPF / CNPJ"><Input icon={FileText} value={novoCliente.documento} onChange={setNC('documento')} /></Field>
            </div>
          ) : (
            <div className="stack">
              <Field label="Buscar cliente">
                <Input icon={Search} autoFocus value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome ou telefone" />
              </Field>
              {resultados.length > 0 && (
                <ul className="pick-list">
                  {resultados.map((c) => (
                    <li key={c.id}>
                      <button type="button" onClick={() => { setCliente(c); setVeiculo(null); setNovoVeiculo(null) }}>
                        <span className="avatar">{c.nome[0]}</span>
                        <span className="grow"><strong>{c.nome}</strong><span className="muted">{c.telefone || c.email}</span></span>
                        <ArrowRight size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <Button variant="soft" icon={UserPlus}
                onClick={() => setNovoCliente({ nome: busca.replace(/\d/g, '').trim(), telefone: '', email: '', documento: '' })}>
                Cadastrar novo cliente
              </Button>
            </div>
          )}
        </Card>
      )}

      {passo === 1 && (
        <Card>
          {veiculos === null ? <Spinner /> : (
            <div className="stack">
              {veiculos.length > 0 && !novoVeiculo && (
                <>
                  <h3 className="card-title">Veículos de {cliente?.nome}</h3>
                  <div className="vehicle-pick">
                    {veiculos.map((v) => (
                      <button type="button" key={v.id} className={`vehicle-opt ${veiculo?.id === v.id ? 'active' : ''}`} onClick={() => setVeiculo(v)}>
                        <span className="plate">{fmtPlaca(v.placa)}</span>
                        <span>{[v.marca, v.modelo, v.ano].filter(Boolean).join(' · ')}</span>
                        {veiculo?.id === v.id && <Check size={18} className="vehicle-check" />}
                      </button>
                    ))}
                  </div>
                  <Button variant="soft" icon={Plus} onClick={() => { setVeiculo(null); setNovoVeiculo({ placa: '', marca: '', modelo: '', ano: '', cor: '' }) }}>
                    Outro veículo
                  </Button>
                </>
              )}
              {novoVeiculo && (
                <>
                  <div className="row-between">
                    <h3 className="card-title">Dados do veículo</h3>
                    {veiculos.length > 0 && <Button variant="ghost" size="sm" onClick={() => setNovoVeiculo(null)}>Escolher existente</Button>}
                  </div>
                  <Field label="Placa *" hint="Padrão antigo ou Mercosul">
                    <input className="input plate-input" value={novoVeiculo.placa} onChange={setNV('placa')} placeholder="ABC-1D23" autoFocus maxLength={8} />
                  </Field>
                  <div className="grid-2">
                    <VeiculoCampos valor={novoVeiculo} onChange={(v) => setNovoVeiculo({ ...novoVeiculo, ...v })} />
                    <Field label="Cor"><Input value={novoVeiculo.cor} onChange={setNV('cor')} placeholder="Prata" /></Field>
                  </div>
                </>
              )}
            </div>
          )}
        </Card>
      )}

      {passo === 2 && (
        <div className="checkin-grid">
          <Card title="Relato do cliente" icon={FileText}>
            <Field label="O que o cliente relatou?">
              <Textarea rows={4} value={checkin.relato_cliente} onChange={setCI('relato_cliente')} autoFocus
                placeholder="Ex.: barulho na suspensão dianteira ao passar em lombadas" />
            </Field>
            <div className="relato-audio">
              <span className="field-label">Evidência do relato</span>
              <div className="evidencia">
                <GravadorAudio valor={relatoAudio} onChange={setRelatoAudio} />
                <CapturaMidia onArquivos={(fs) => anexar(ITEM_RELATO, fs)} />
              </div>
              <Galeria compacta fotos={midias[ITEM_RELATO] || []} onRemover={(m) => removerMidia(ITEM_RELATO, m)} />
            </div>
          </Card>

          <Card title="Entrada" icon={Gauge}>
            <div className="grid-2">
              <Field label="Quilometragem">
                <Input icon={Gauge} inputMode="numeric" value={checkin.km_entrada} onChange={setCI('km_entrada')} placeholder="Ex.: 54.320" />
              </Field>
              <Field label="Retorno do orçamento" hint="Quando a oficina promete enviar o orçamento ao cliente">
                <Input icon={CalendarClock} type="datetime-local" value={checkin.previsao_orcamento}
                  min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)}
                  onChange={setCI('previsao_orcamento')} />
              </Field>
            </div>
            <Field label="Nível de combustível" className="mt">
              <div className="fuel">
                <Fuel size={18} />
                <Segmented value={checkin.combustivel} onChange={(v) => setCheckin({ ...checkin, combustivel: v })}
                  options={COMBUSTIVEL.map((c) => ({ value: c.v, label: c.label }))} />
              </div>
            </Field>
          </Card>

          <Card title="Checklist de entrada" subtitle="Atenção ou Avaria exige foto ou vídeo do item" icon={ClipboardCheck} className="checkin-checklist"
            action={<Button type="button" variant="ghost" size="sm" icon={ListPlus} className="icon-only"
              onClick={() => setEditarItens(true)} aria-label="Cadastrar itens do checklist" title="Cadastrar itens do checklist" />}>
            <ul className="checklist">
              {itensChecklist.map((item) => {
                const exige = EXIGE_FOTO.includes(checkin.checklist[item])
                const lista = midias[item] || []
                const falta = semFoto.includes(item)
                return (
                  <li key={item} className={exige ? `exige-foto ${falta ? 'falta' : 'ok'}` : ''}>
                    <div className="checklist-row">
                      <span className="checklist-name">{item}</span>
                      <Segmented size="sm" value={checkin.checklist[item]}
                        onChange={(v) => setCheckin({ ...checkin, checklist: { ...checkin.checklist, [item]: v } })}
                        options={Object.entries(STATUS_CHECK).map(([k, s]) => ({ value: k, label: s.label, tom: s.tom }))} />
                    </div>
                    {exige && (
                      <div className="checklist-midia">
                        {falta && <span className="checklist-aviso"><Camera size={14} /> Registre {item.toLowerCase()} com foto ou vídeo</span>}
                        <Galeria compacta fotos={lista} onRemover={(m) => removerMidia(item, m)} />
                        <CapturaMidia onArquivos={(fs) => anexar(item, fs)} />
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </Card>

          <Card title="Fotos e vídeos do veículo" subtitle="Frente, traseira, laterais, painel e interior" icon={Camera}
            action={<CapturaMidia onArquivos={(fs) => anexar('', fs)} />}>
            {(midias[''] || []).length
              ? <Galeria fotos={midias['']} onRemover={(m) => removerMidia('', m)} />
              : <p className="muted">Opcional. Use a câmera do aparelho para registrar o estado geral do veículo.</p>}
          </Card>

        </div>
      )}

      {passo === 2 && semFoto.length > 0 && (
        <div className="alert alert-aviso mt">
          <AlertTriangle size={18} />
          <span>Falta foto ou vídeo em: <b>{semFoto.join(', ')}</b>. Itens com Atenção ou Avaria precisam de registro.</span>
        </div>
      )}

      <ChecklistModal open={editarItens} onClose={() => setEditarItens(false)}
        itens={itensChecklist} onSalvo={aplicarItens} />

      <div className="wizard-actions">
        <Button variant="ghost" icon={ArrowLeft} onClick={() => (passo ? setPasso(passo - 1) : navigate(-1))}>
          {passo ? 'Voltar' : 'Cancelar'}
        </Button>
        {passo < 2
          ? <Button iconRight={ArrowRight} disabled={!podeAvancar} onClick={avancar}>Continuar</Button>
          : <Button icon={Check} loading={salvando} disabled={!podeAvancar}
              title={podeAvancar ? undefined : semFoto.length ? 'Falta foto ou vídeo em itens com Atenção ou Avaria' : 'Escolha a filial no topo da tela'}
              onClick={concluir}>Registrar entrada</Button>}
      </div>
    </div>
  )
}
