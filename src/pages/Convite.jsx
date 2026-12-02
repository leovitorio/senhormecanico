import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Store, Wrench, Headset, Mail, LogIn, UserPlus, Check, AlertTriangle, LogOut } from 'lucide-react'
import { supabase, mensagemErro, fotoUrl } from '../lib/supabase'
import { iniciais } from '../lib/format'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { Button, Spinner } from '../components/ui'
import Logo from '../components/Logo'

/** Página do link de convite: mostra a oficina/filial e permite aceitar com a própria conta. */
export default function Convite() {
  const { token } = useParams()
  const { session, user, membro, carregando, recarregar, sair } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [c, setC] = useState(undefined)
  const [aceitando, setAceitando] = useState(false)

  useEffect(() => {
    supabase.rpc('convite_info', { p_token: token }).then(({ data }) => setC(data || null))
  }, [token])

  if (c === undefined || carregando) return <Spinner label="Carregando convite..." />

  const voltar = encodeURIComponent(`/convite/${token}`)
  const emailCerto = user && c && user.email?.toLowerCase() === c.email?.toLowerCase()

  async function aceitar() {
    setAceitando(true)
    const { error } = await supabase.rpc('aceitar_convite', { p_token: token })
    setAceitando(false)
    if (error) return toast(mensagemErro(error), 'erro')
    await recarregar()
    toast(`Bem-vindo(a) à equipe da ${c.oficina}!`)
    navigate('/', { replace: true })
  }

  let conteudo
  if (!c) {
    conteudo = <Aviso titulo="Convite não encontrado" texto="O link pode estar incompleto. Peça um novo convite à oficina." />
  } else if (c.status !== 'pendente') {
    conteudo = <Aviso titulo={c.status === 'aceito' ? 'Convite já aceito' : 'Convite cancelado'}
      texto={c.status === 'aceito' ? 'Entre com sua conta para acessar a oficina.' : 'Peça um novo convite à oficina.'}
      acao={<Link className="btn btn-primary" to="/login">Entrar</Link>} />
  } else {
    conteudo = (
      <>
        <div className="convite-oficina">
          {c.logo_url ? <img src={fotoUrl(c.logo_url)} alt="" className="avatar xl" /> : <span className="avatar xl">{iniciais(c.oficina)}</span>}
          <span className="eyebrow">Convite para a equipe</span>
          <h1>{c.oficina}</h1>
          <div className="convite-dados">
            <span><Store size={15} /> {c.filial}</span>
            <span>{c.papel === 'atendente' ? <Headset size={15} /> : <Wrench size={15} />} {c.papel === 'atendente' ? 'Atendente' : 'Mecânico'}</span>
            <span><Mail size={15} /> {c.email}</span>
          </div>
        </div>

        {!session && (
          <div className="convite-acoes">
            <p className="muted">Entre com a conta do e-mail <b>{c.email}</b>, ou crie uma, para aceitar.</p>
            <Link className="btn btn-primary btn-lg" to={`/login?voltar=${voltar}&email=${encodeURIComponent(c.email)}`}><LogIn size={18} /> <span>Já tenho conta — entrar</span></Link>
            <Link className="btn btn-soft btn-lg" to={`/login?voltar=${voltar}&email=${encodeURIComponent(c.email)}&modo=criar`}><UserPlus size={18} /> <span>Criar minha conta</span></Link>
          </div>
        )}

        {session && membro && (
          <Aviso titulo="Sua conta já faz parte de uma oficina" texto="Uma conta participa de uma oficina por vez. Para entrar nesta equipe, use outra conta ou peça para ser removido(a) da oficina atual."
            acao={<Link className="btn btn-soft" to="/">Ir para o app</Link>} />
        )}

        {session && !membro && !emailCerto && (
          <Aviso titulo="Conta diferente do convite" texto={`Você entrou como ${user.email}, mas o convite é para ${c.email}.`}
            acao={<Button variant="soft" icon={LogOut} onClick={sair}>Sair e entrar com {c.email}</Button>} />
        )}

        {session && !membro && emailCerto && (
          <div className="convite-acoes">
            <Button size="lg" icon={Check} loading={aceitando} onClick={aceitar}>Aceitar e entrar na equipe</Button>
          </div>
        )}
      </>
    )
  }

  return (
    <div className="convite">
      <div className="convite-top"><Logo /></div>
      <div className="card convite-card"><div className="card-body">{conteudo}</div></div>
    </div>
  )
}

function Aviso({ titulo, texto, acao }) {
  return (
    <div className="convite-aviso">
      <span className="erro-icone"><AlertTriangle size={26} /></span>
      <h2>{titulo}</h2>
      <p className="muted">{texto}</p>
      {acao}
    </div>
  )
}
