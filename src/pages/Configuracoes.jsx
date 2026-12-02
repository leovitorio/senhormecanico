import { useRef, useState } from 'react'
import { Navigate, NavLink, useParams } from 'react-router-dom'
import { Building2, Mail, Save, Camera, Lock } from 'lucide-react'
import { supabase, mensagemErro, uploadLogo, fotoUrl } from '../lib/supabase'
import { iniciais } from '../lib/format'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { Button, Card, Field, Input, Textarea } from '../components/ui'
import Filiais from '../components/Filiais'
import Equipe from '../components/Equipe'
import ChecklistEditor from '../components/ChecklistEditor'
import { CHECKLIST } from '../lib/etapas'
import { SECOES, secaoPorSlug } from '../lib/configSecoes'

export default function Configuracoes() {
  const { oficina, eDono, recarregar, checklistItens } = useAuth()
  const secao = secaoPorSlug(useParams().secao)
  const toast = useToast()
  const [f, setF] = useState({
    nome: oficina.nome || '', email: oficina.email || '',
    termo_padrao: oficina.termo_padrao || '',
    logo_url: oficina.logo_url || '',
  })
  // Itens do checklist (tabela checklist_itens), editados à parte dos dados da oficina
  const [itens, setItens] = useState(() => (checklistItens?.length ? checklistItens : [...CHECKLIST]))
  const [salvando, setSalvando] = useState(false)
  const [subindo, setSubindo] = useState(false)
  const fileRef = useRef(null)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function salvar() {
    if (!eDono) return
    if (f.nome.trim().length < 2) return toast('Informe o nome da oficina.', 'erro')
    setSalvando(true)
    const { error } = await supabase.from('oficinas').update(f).eq('id', oficina.id)
    const checklistMudou = JSON.stringify(itens) !== JSON.stringify(checklistItens || [])
    const { error: e2 } = !error && checklistMudou ? await supabase.rpc('salvar_checklist', { p_itens: itens }) : {}
    setSalvando(false)
    if (error || e2) return toast(mensagemErro(error || e2), 'erro')
    await recarregar()
    toast('Dados da oficina salvos.')
  }

  async function enviarLogo(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setSubindo(true)
    try {
      const caminho = await uploadLogo(oficina.id, file)
      const { data: ok, error } = await supabase.from('oficinas').update({ logo_url: caminho }).eq('id', oficina.id).select('id')
      if (!error && !ok?.length) throw new Error('Sem permissão para alterar a logo. Somente o dono da oficina pode fazer isso.')
      if (error) throw error
      setF((x) => ({ ...x, logo_url: caminho }))
      await recarregar()
      toast('Logo atualizada.')
    } catch (err) {
      toast(mensagemErro(err), 'erro')
    } finally {
      setSubindo(false)
      e.target.value = ''
    }
  }

  if (!secao) return <Navigate to={`/configuracoes/${SECOES[0].slug}`} replace />

  return (
    <div className="page">
      <div className="page-head">
        <div><span className="eyebrow">Oficina</span><h1>{secao.label}</h1></div>
        {eDono && secao.salvar && <Button icon={Save} loading={salvando} onClick={salvar}>Salvar</Button>}
      </div>

      {/* Submenu em abas para celular e menu compacto (no desktop fica no menu lateral) */}
      <nav className="sub-tabs" aria-label="Seções da oficina">
        {SECOES.map((s) => (
          <NavLink key={s.slug} to={`/configuracoes/${s.slug}`} className="sub-tab">
            <s.icon size={16} /> <span>{s.label}</span>
          </NavLink>
        ))}
      </nav>

      {!eDono && (
        <div className="alert alert-aviso"><Lock size={18} /> Somente o dono da oficina pode alterar estas informações.</div>
      )}

      <p className="secao-descricao muted">{secao.descricao}</p>

      <fieldset className="config-secao" disabled={!eDono}>
        {secao.slug === 'identidade' && (
          <Card>
            <div className="logo-edit">
              {f.logo_url ? <img src={fotoUrl(f.logo_url)} alt="" className="avatar xl" /> : <span className="avatar xl">{iniciais(f.nome)}</span>}
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={enviarLogo} />
              <div className="stack-sm">
                <Button type="button" variant="soft" icon={Camera} loading={subindo} onClick={() => fileRef.current?.click()}>Trocar logo</Button>
                <span className="field-hint">PNG, JPG ou WebP. Fundo transparente é mantido.</span>
              </div>
            </div>
          </Card>
        )}

        {secao.slug === 'dados' && (
          <Card>
            <div className="grid-2">
              <Field label="Nome *"><Input icon={Building2} required value={f.nome} onChange={set('nome')} /></Field>
              <Field label="E-mail"><Input icon={Mail} type="email" value={f.email} onChange={set('email')} /></Field>
            </div>
          </Card>
        )}

        {secao.slug === 'filiais' && <Filiais />}

        {secao.slug === 'equipe' && <Equipe />}

        {secao.slug === 'checklist' && (
          <Card>
            <ChecklistEditor itens={itens} disabled={!eDono}
              onChange={setItens} />
          </Card>
        )}

        {secao.slug === 'termo' && (
          <Card>
            <Textarea rows={16} value={f.termo_padrao} onChange={set('termo_padrao')} />
          </Card>
        )}
      </fieldset>
    </div>
  )
}
