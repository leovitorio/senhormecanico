import { useState } from 'react'
import { Store, Plus, Phone, FileText, MapPin, Pencil, Trash2 } from 'lucide-react'
import { supabase, mensagemErro } from '../lib/supabase'
import { telefone as fmtTel, montarEndereco } from '../lib/format'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { Badge, Button, Card, Field, Input, Modal } from './ui'
import EnderecoCEP, { ENDERECO_VAZIO } from './EnderecoCEP'

const CAMPOS_ENDERECO = Object.keys(ENDERECO_VAZIO)
const NOVA = { nome: '', telefone: '', cnpj: '', ...ENDERECO_VAZIO }

/** Lista e cadastro de filiais (somente o dono edita). */
export default function Filiais() {
  const { filiais, eDono, oficina, recarregar } = useAuth()
  const toast = useToast()
  const [editando, setEditando] = useState(null)
  const [salvando, setSalvando] = useState(false)
  const [excluir, setExcluir] = useState(null)

  const abrir = (f) => setEditando(Object.fromEntries(
    Object.keys({ id: null, ...NOVA }).map((k) => [k, f?.[k] ?? (k === 'id' ? null : '')]),
  ))
  const set = (k) => (e) => setEditando({ ...editando, [k]: k === 'telefone' ? fmtTel(e.target.value) : e.target.value })
  const endereco = editando ? Object.fromEntries(CAMPOS_ENDERECO.map((k) => [k, editando[k]])) : ENDERECO_VAZIO

  async function salvar() {
    if (editando.nome.trim().length < 2) return toast('Dê um nome para a filial.', 'erro')
    setSalvando(true)
    const dados = {
      nome: editando.nome.trim(), telefone: editando.telefone || null, cnpj: editando.cnpj || null,
      ...Object.fromEntries(CAMPOS_ENDERECO.map((k) => [k, editando[k] || null])),
      uf: editando.uf ? editando.uf.toUpperCase() : null,
      endereco: montarEndereco(endereco) || null,
    }
    const { error } = editando.id
      ? await supabase.from('filiais').update(dados).eq('id', editando.id)
      : await supabase.from('filiais').insert({ ...dados, oficina_id: oficina.id })
    setSalvando(false)
    if (error) return toast(mensagemErro(error), 'erro')
    await recarregar()
    setEditando(null)
    toast(editando.id ? 'Filial atualizada.' : 'Filial criada.')
  }

  async function confirmarExclusao() {
    setSalvando(true)
    const { error } = await supabase.from('filiais').delete().eq('id', excluir.id)
    setSalvando(false)
    if (error) {
      const msg = error.message?.includes('foreign key')
        ? 'Esta filial tem ordens de serviço ou pessoas da equipe e não pode ser excluída. Mude a equipe de filial antes.'
        : mensagemErro(error)
      return toast(msg, 'erro')
    }
    await recarregar()
    setExcluir(null)
    toast('Filial excluída.')
  }

  return (
    <Card title="Filiais" subtitle="Unidades da oficina. Clientes e veículos são compartilhados entre elas." icon={Store}
      className="span-2"
      action={eDono && <Button type="button" variant="soft" size="sm" icon={Plus} onClick={() => abrir(null)}>Nova filial</Button>}>
      <ul className="filiais-lista">
        {filiais.map((f, i) => (
          <li key={f.id} className="filial-item">
            <span className="filial-icon"><Store size={20} /></span>
            <div className="filial-info">
              <strong>{f.nome} {i === 0 && <Badge tom="slate">Principal</Badge>}</strong>
              <span><MapPin size={13} /> {f.endereco || 'Endereço não informado'}</span>
              {f.telefone && <span><Phone size={13} /> {f.telefone}</span>}
            </div>
            {eDono && (
              <div className="filial-acoes">
                <Button type="button" variant="ghost" size="sm" icon={Pencil} onClick={() => abrir(f)} aria-label={`Editar ${f.nome}`} />
                {filiais.length > 1 && (
                  <Button type="button" variant="ghost" size="sm" icon={Trash2} onClick={() => setExcluir(f)} aria-label={`Excluir ${f.nome}`} />
                )}
              </div>
            )}
          </li>
        ))}
      </ul>

      <Modal open={!!editando} onClose={() => setEditando(null)} size="lg"
        title={editando?.id ? `Filial ${editando.nome}` : 'Nova filial'}
        footer={<>
          <Button type="button" variant="ghost" onClick={() => setEditando(null)}>Cancelar</Button>
          <Button type="button" loading={salvando} onClick={salvar}>Salvar</Button>
        </>}>
        {editando && (
          <div className="stack">
            <Field label="Nome da filial *">
              <Input icon={Store} value={editando.nome} onChange={set('nome')} placeholder="Ex.: Zona Sul" autoFocus />
            </Field>
            <div className="grid-2">
              <Field label="WhatsApp / telefone" hint="Usado no botão “Falar com a oficina” do cliente">
                <Input icon={Phone} inputMode="tel" value={editando.telefone} onChange={set('telefone')} />
              </Field>
              <Field label="CNPJ"><Input icon={FileText} value={editando.cnpj} onChange={set('cnpj')} /></Field>
            </div>
            <EnderecoCEP valor={endereco} onChange={(e) => setEditando({ ...editando, ...e })} idPrefixo="filial" />
          </div>
        )}
      </Modal>

      <Modal open={!!excluir} onClose={() => setExcluir(null)} title="Excluir filial?"
        footer={<>
          <Button type="button" variant="ghost" onClick={() => setExcluir(null)}>Cancelar</Button>
          <Button type="button" variant="danger" icon={Trash2} loading={salvando} onClick={confirmarExclusao}>Excluir</Button>
        </>}>
        <p className="muted">A filial <b>{excluir?.nome}</b> será removida. Só é possível excluir filiais que ainda não têm ordens de serviço.</p>
      </Modal>
    </Card>
  )
}
