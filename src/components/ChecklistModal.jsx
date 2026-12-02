import { useEffect, useState } from 'react'
import { Lock } from 'lucide-react'
import { supabase, mensagemErro } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { Button, Modal } from './ui'
import ChecklistEditor from './ChecklistEditor'

/**
 * Modal de cadastro dos itens do checklist de entrada da oficina.
 * Mostra os itens existentes; o dono adiciona, exclui e reordena.
 * `onSalvo(itens)` recebe a lista salva.
 */
export default function ChecklistModal({ open, onClose, itens, onSalvo }) {
  const { eDono, recarregar } = useAuth()
  const toast = useToast()
  const [rascunho, setRascunho] = useState(itens)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => { if (open) setRascunho(itens) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const alterado = JSON.stringify(rascunho) !== JSON.stringify(itens)

  async function salvar() {
    setSalvando(true)
    const { error } = await supabase.rpc('salvar_checklist', { p_itens: rascunho })
    setSalvando(false)
    if (error) return toast(mensagemErro(error), 'erro')
    await recarregar()
    onSalvo?.(rascunho)
    toast('Itens do checklist atualizados.')
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} size="lg" title="Itens do checklist de entrada"
      footer={eDono ? <>
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button loading={salvando} disabled={!alterado} onClick={salvar}>Salvar itens</Button>
      </> : <Button variant="ghost" onClick={onClose}>Fechar</Button>}>
      <div className="stack">
        {eDono
          ? <p className="muted">A lista vale para todas as próximas entradas da oficina. Itens já marcados neste check-in são mantidos.</p>
          : <div className="alert alert-aviso"><Lock size={18} /> Somente o dono da oficina pode alterar os itens do checklist.</div>}
        <ChecklistEditor itens={rascunho} onChange={setRascunho} disabled={!eDono} />
      </div>
    </Modal>
  )
}
