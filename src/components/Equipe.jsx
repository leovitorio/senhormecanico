import { useCallback, useEffect, useState } from 'react'
import { UserPlus, Users, Phone, Mail, Store, Wrench, Headset, Trash2, Link2, Copy, MessageCircle, XCircle, KeyRound, Pencil } from 'lucide-react'
import { supabase, mensagemErro } from '../lib/supabase'
import { telefone as fmtTel, whatsappLink, iniciais } from '../lib/format'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { Badge, Button, Card, EmptyState, Field, Input, Modal, Segmented, Select } from './ui'

const PAPEIS = [
  { value: 'mecanico', label: 'Mecânico', icon: Wrench },
  { value: 'atendente', label: 'Atendente', icon: Headset },
]
const nomePapel = (p) => PAPEIS.find((x) => x.value === p)?.label || p
const linkConvite = (token) => `${window.location.origin}${import.meta.env.BASE_URL}convite/${token}`

/**
 * Equipe da oficina: mecânicos e atendentes, cada um em uma filial.
 * Com acesso ao app (convite aceito), convite pendente, ou só cadastrado (sem conta).
 */
export default function Equipe() {
  const { eDono, filiais, oficina } = useAuth()
  const toast = useToast()
  const [pessoas, setPessoas] = useState(null)
  const [convites, setConvites] = useState([])
  const [editando, setEditando] = useState(null)   // pessoa (nova ou existente)
  const [darAcesso, setDarAcesso] = useState(null) // pessoa sem acesso que vai receber convite
  const [salvando, setSalvando] = useState(false)

  const carregar = useCallback(async () => {
    const [p, c] = await Promise.all([
      supabase.from('equipe').select('*').order('nome'),
      eDono ? supabase.from('convites').select('*').eq('status', 'pendente') : Promise.resolve({ data: [] }),
    ])
    if (p.error) toast(mensagemErro(p.error), 'erro')
    setPessoas(p.data || [])
    setConvites(c.data || [])
  }, [eDono]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { carregar() }, [carregar])

  const conviteDe = (pessoa) => convites.find((c) => c.equipe_id === pessoa.id)
  const nomeFilial = (id) => filiais.find((f) => f.id === id)?.nome || '—'

  function abrirNovo() {
    setEditando({ id: null, nome: '', telefone: '', email: '', papel: 'mecanico', filial_id: filiais[0]?.id || '', acesso: true })
  }

  /** Cria um convite (link) para a pessoa usar o app com a própria conta. */
  async function criarConvite(pessoa, email) {
    const { data, error } = await supabase.from('convites').insert({
      equipe_id: pessoa.id, email: email.trim().toLowerCase(), nome: pessoa.nome,
      papel: pessoa.papel, filial_id: pessoa.filial_id,
    }).select('token').single()
    if (error) {
      if (error.message?.includes('convites_pendente_unico')) throw new Error('Já existe um convite pendente para esse e-mail.')
      throw error
    }
    return data.token
  }

  async function salvar() {
    const e = editando
    if (e.nome.trim().length < 2) return toast('Informe o nome.', 'erro')
    if (!e.filial_id) return toast('Escolha a filial.', 'erro')
    if (!e.id && e.acesso && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e.email.trim())) return toast('Informe o e-mail da conta da pessoa.', 'erro')
    setSalvando(true)
    try {
      const dados = { nome: e.nome.trim(), telefone: e.telefone || null, papel: e.papel, filial_id: e.filial_id,
        email: e.email?.trim().toLowerCase() || null }
      if (e.id) {
        const { error } = await supabase.from('equipe').update(dados).eq('id', e.id)
        if (error) throw error
        toast('Cadastro atualizado.')
      } else {
        const { data: nova, error } = await supabase.from('equipe').insert(dados).select('*').single()
        if (error) throw error
        if (e.acesso) {
          const token = await criarConvite(nova, e.email)
          await navigator.clipboard?.writeText(linkConvite(token)).catch(() => {})
          toast('Pessoa cadastrada e convite criado. Link copiado — envie para ela.')
        } else {
          toast('Pessoa cadastrada na equipe (sem acesso ao app).')
        }
      }
      setEditando(null)
      carregar()
    } catch (err) {
      toast(mensagemErro(err), 'erro')
    } finally {
      setSalvando(false)
    }
  }

  async function confirmarAcesso() {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test((darAcesso.email || '').trim())) return toast('Informe o e-mail da conta da pessoa.', 'erro')
    setSalvando(true)
    try {
      await supabase.from('equipe').update({ email: darAcesso.email.trim().toLowerCase() }).eq('id', darAcesso.id)
      const token = await criarConvite(darAcesso, darAcesso.email)
      await navigator.clipboard?.writeText(linkConvite(token)).catch(() => {})
      toast('Convite criado. Link copiado — envie para a pessoa.')
      setDarAcesso(null)
      carregar()
    } catch (err) {
      toast(mensagemErro(err), 'erro')
    } finally {
      setSalvando(false)
    }
  }

  async function cancelarConvite(c) {
    if (!confirm('Cancelar o convite? O link deixa de funcionar; a pessoa continua cadastrada sem acesso.')) return
    const { error } = await supabase.from('convites').update({ status: 'cancelado' }).eq('id', c.id)
    if (error) return toast(mensagemErro(error), 'erro')
    carregar()
  }

  async function remover(p) {
    const aviso = p.user_id ? ' Ela perde o acesso ao app desta oficina.' : ''
    if (!confirm(`Remover ${p.nome} da equipe?${aviso}`)) return
    const { error } = await supabase.from('equipe').delete().eq('id', p.id)
    if (error) return toast(mensagemErro(error), 'erro')
    toast(`${p.nome} removido(a) da equipe.`)
    carregar()
  }

  const copiar = async (token) => { await navigator.clipboard.writeText(linkConvite(token)); toast('Link do convite copiado!') }
  const msgWhats = (p, token) =>
    `Olá, ${p.nome.split(' ')[0]}! Você foi convidado(a) para a equipe da ${oficina.nome} no Senhor Mecânico. ` +
    `Entre com sua conta (${conviteDe(p)?.email}) e aceite pelo link: ${linkConvite(token)}`

  return (
    <Card title="Equipe" icon={Users} className="span-2"
      subtitle="Cada pessoa trabalha em uma filial e só vê as ordens dela"
      action={eDono && <Button type="button" variant="soft" size="sm" icon={UserPlus} onClick={abrirNovo} disabled={!filiais.length}>Adicionar pessoa</Button>}>

      {pessoas && pessoas.length === 0 && (
        <EmptyState icon={Users} title="Nenhuma pessoa na equipe"
          text="Cadastre mecânicos e atendentes. Quem tiver celular pode receber um convite para usar o app." />
      )}

      {pessoas?.length > 0 && (
        <ul className="equipe-lista">
          {pessoas.map((p) => {
            const convite = conviteDe(p)
            const status = p.user_id ? { tom: 'green', txt: 'Com acesso' } : convite ? { tom: 'amber', txt: 'Convite pendente' } : { tom: 'slate', txt: 'Sem acesso ao app' }
            return (
              <li key={p.id} className="equipe-item">
                <span className="avatar">{iniciais(p.nome)}</span>
                <div className="equipe-info">
                  <strong>{p.nome}</strong>
                  <span className="equipe-meta">
                    <span>{p.papel === 'atendente' ? <Headset size={13} /> : <Wrench size={13} />} {nomePapel(p.papel)}</span>
                    <span><Store size={13} /> {nomeFilial(p.filial_id)}</span>
                    {p.telefone && <span><Phone size={13} /> {p.telefone}</span>}
                    {(p.email || convite?.email) && <span><Mail size={13} /> {p.email || convite.email}</span>}
                  </span>
                  <Badge tom={status.tom} dot>{status.txt}</Badge>
                </div>
                {eDono && (
                  <div className="equipe-acoes">
                    {convite && <>
                      <a className="btn btn-whats btn-sm" target="_blank" rel="noreferrer" href={whatsappLink(p.telefone || '', msgWhats(p, convite.token))}
                        title="Enviar convite pelo WhatsApp"><MessageCircle size={16} /> <span>Enviar</span></a>
                      <Button type="button" variant="ghost" size="sm" icon={Copy} onClick={() => copiar(convite.token)} aria-label="Copiar link do convite" title="Copiar link do convite" />
                      <Button type="button" variant="ghost" size="sm" icon={XCircle} onClick={() => cancelarConvite(convite)} aria-label="Cancelar convite" title="Cancelar convite" />
                    </>}
                    {!p.user_id && !convite && (
                      <Button type="button" variant="soft" size="sm" icon={KeyRound} onClick={() => setDarAcesso({ ...p, email: p.email || '' })}>Dar acesso</Button>
                    )}
                    <Button type="button" variant="ghost" size="sm" icon={Pencil} onClick={() => setEditando({ ...p, email: p.email || '', telefone: p.telefone || '' })} aria-label={`Editar ${p.nome}`} title="Editar" />
                    <Button type="button" variant="ghost" size="sm" icon={Trash2} onClick={() => remover(p)} aria-label={`Remover ${p.nome}`} title="Remover" />
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {/* Adicionar / editar pessoa */}
      <Modal open={!!editando} onClose={() => setEditando(null)} title={editando?.id ? `Editar ${editando.nome}` : 'Adicionar pessoa à equipe'}
        footer={<>
          <Button type="button" variant="ghost" onClick={() => setEditando(null)}>Cancelar</Button>
          <Button type="button" loading={salvando} onClick={salvar}>{editando?.id ? 'Salvar' : editando?.acesso ? 'Cadastrar e criar convite' : 'Cadastrar'}</Button>
        </>}>
        {editando && (
          <div className="stack">
            <Field label="Nome *"><Input value={editando.nome} onChange={(e) => setEditando({ ...editando, nome: e.target.value })} autoFocus /></Field>
            <div className="grid-2">
              <Field label="Função">
                <Segmented value={editando.papel} onChange={(v) => setEditando({ ...editando, papel: v })} options={PAPEIS} />
              </Field>
              <Field label="Filial *">
                <Select value={editando.filial_id} onChange={(e) => setEditando({ ...editando, filial_id: e.target.value })}>
                  {filiais.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="Telefone / WhatsApp" hint="Usado para enviar o convite pelo WhatsApp">
              <Input icon={Phone} inputMode="tel" value={editando.telefone} onChange={(e) => setEditando({ ...editando, telefone: fmtTel(e.target.value) })} />
            </Field>

            {!editando.id && (
              <Field label="Vai usar o app?">
                <Segmented value={editando.acesso ? 'sim' : 'nao'} onChange={(v) => setEditando({ ...editando, acesso: v === 'sim' })}
                  options={[{ value: 'sim', label: 'Sim, com a conta dela' }, { value: 'nao', label: 'Não (sem celular/conta)' }]} />
              </Field>
            )}
            {(editando.acesso || editando.id) && (
              <Field label={editando.id ? 'E-mail' : 'E-mail da conta *'}
                hint={editando.id ? undefined : 'A pessoa entra (ou cria a conta) com este e-mail e aceita o convite pelo link.'}>
                <Input icon={Mail} type="email" value={editando.email} disabled={!!editando.user_id}
                  onChange={(e) => setEditando({ ...editando, email: e.target.value })} />
              </Field>
            )}
          </div>
        )}
      </Modal>

      {/* Dar acesso a quem estava cadastrado sem conta */}
      <Modal open={!!darAcesso} onClose={() => setDarAcesso(null)} title={`Dar acesso a ${darAcesso?.nome || ''}`}
        footer={<>
          <Button type="button" variant="ghost" onClick={() => setDarAcesso(null)}>Cancelar</Button>
          <Button type="button" icon={Link2} loading={salvando} onClick={confirmarAcesso}>Criar convite</Button>
        </>}>
        {darAcesso && (
          <div className="stack">
            <p className="muted">Informe o e-mail da conta da pessoa. Ela entra (ou cria a conta) com esse e-mail e aceita o convite pelo link. A filial e a função continuam as do cadastro.</p>
            <Field label="E-mail da conta *"><Input icon={Mail} type="email" autoFocus value={darAcesso.email}
              onChange={(e) => setDarAcesso({ ...darAcesso, email: e.target.value })} /></Field>
          </div>
        )}
      </Modal>
    </Card>
  )
}
