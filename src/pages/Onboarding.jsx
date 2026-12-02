import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Building2, Phone, User, FileText, ArrowRight, LogOut } from 'lucide-react'
import { supabase, mensagemErro } from '../lib/supabase'
import { telefone, montarEndereco } from '../lib/format'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { Button, Field, Input } from '../components/ui'
import Logo from '../components/Logo'
import EnderecoCEP, { ENDERECO_VAZIO } from '../components/EnderecoCEP'
import ConfirmarSaida from '../components/ConfirmarSaida'

export default function Onboarding() {
  const { recarregar } = useAuth()
  const [confirmarSaida, setConfirmarSaida] = useState(false)
  const toast = useToast()
  const navigate = useNavigate()
  const [f, setF] = useState({ nome: '', telefone: '', cnpj: '', usuario: '' })
  const [end, setEnd] = useState(ENDERECO_VAZIO)
  const [salvando, setSalvando] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: k === 'telefone' ? telefone(e.target.value) : e.target.value })

  // Convites pendentes para o e-mail desta conta (mecânico/atendente convidado por uma oficina)
  const [convites, setConvites] = useState([])
  useEffect(() => { supabase.rpc('meus_convites').then(({ data }) => setConvites(data || [])) }, [])

  async function salvar(e) {
    e.preventDefault()
    setSalvando(true)
    const { error } = await supabase.rpc('criar_oficina', {
      p_nome: f.nome, p_telefone: f.telefone || null, p_cnpj: f.cnpj || null,
      p_endereco: montarEndereco(end) || null, p_nome_usuario: f.usuario || null,
      p_cep: end.cep || null, p_logradouro: end.logradouro || null, p_numero: end.numero || null,
      p_complemento: end.complemento || null, p_bairro: end.bairro || null,
      p_cidade: end.cidade || null, p_uf: end.uf || null,
    })
    if (error) { toast(mensagemErro(error), 'erro'); setSalvando(false); return }
    await recarregar()
    toast('Oficina criada! Bora para a primeira entrada.')
    navigate('/')
  }

  return (
    <div className="onboarding">
      <div className="onboarding-top">
        <Logo />
        <Button variant="ghost" size="sm" icon={LogOut} onClick={() => setConfirmarSaida(true)}>Sair</Button>
      </div>
      {convites.length > 0 && (
        <div className="card onboarding-card convites-pendentes">
          <div className="card-body stack">
            <span className="eyebrow">Você tem convite</span>
            <h2>Entrar na equipe de uma oficina</h2>
            {convites.map((c) => (
              <div key={c.token} className="convite-linha">
                <div><strong>{c.oficina}</strong><span className="muted">{c.filial} · {c.papel === 'atendente' ? 'Atendente' : 'Mecânico'}</span></div>
                <Link className="btn btn-primary" to={`/convite/${c.token}`}>Ver convite</Link>
              </div>
            ))}
            <p className="muted">Ou, se você é dono de uma oficina, cadastre-a abaixo.</p>
          </div>
        </div>
      )}

      <form className="card onboarding-card" onSubmit={salvar}>
        <div className="card-body stack">
          <span className="eyebrow">Passo único</span>
          <h2>Cadastre sua oficina</h2>
          <p className="muted">Essas informações aparecem para o seu cliente na página de acompanhamento.</p>
          <Field label="Nome da oficina *">
            <Input icon={Building2} required value={f.nome} onChange={set('nome')} placeholder="Ex.: Auto Center Silva" />
          </Field>
          <div className="grid-2">
            <Field label="WhatsApp / telefone">
              <Input icon={Phone} value={f.telefone} onChange={set('telefone')} placeholder="(11) 99999-0000" inputMode="tel" />
            </Field>
            <Field label="CNPJ">
              <Input icon={FileText} value={f.cnpj} onChange={set('cnpj')} placeholder="00.000.000/0000-00" />
            </Field>
          </div>
          <span className="field-label">Endereço da matriz</span>
          <p className="field-hint">Depois você pode cadastrar outras filiais em Configurações.</p>
          <EnderecoCEP valor={end} onChange={setEnd} idPrefixo="onb" />
          <Field label="Seu nome">
            <Input icon={User} value={f.usuario} onChange={set('usuario')} placeholder="Como você quer ser chamado" />
          </Field>
          <Button type="submit" size="lg" loading={salvando} iconRight={ArrowRight}>Criar oficina</Button>
        </div>
      </form>
      <ConfirmarSaida open={confirmarSaida} onClose={() => setConfirmarSaida(false)} />
    </div>
  )
}
