import { useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { Mail, Lock, ArrowRight, ShieldCheck, Smartphone, Gauge } from 'lucide-react'
import { supabase, mensagemErro } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { Button, Field, Input, Segmented } from '../components/ui'
import Logo from '../components/Logo'

export default function Login() {
  const { session, carregando } = useAuth()
  const toast = useToast()
  const [params] = useSearchParams()
  // ?voltar=/convite/<token> leva de volta ao convite depois de entrar; ?email= e ?modo=criar vêm do convite
  const voltar = (params.get('voltar') || '').startsWith('/') ? params.get('voltar') : '/'
  const [modo, setModo] = useState(params.get('modo') === 'criar' ? 'cadastrar' : 'entrar')
  const [email, setEmail] = useState(params.get('email') || '')
  const [senha, setSenha] = useState('')
  const [enviando, setEnviando] = useState(false)

  if (!carregando && session) return <Navigate to={voltar} replace />

  async function enviar(e) {
    e.preventDefault()
    setEnviando(true)
    try {
      if (modo === 'entrar') {
        const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
        if (error) throw error
      } else {
        const { data, error } = await supabase.auth.signUp({
          email, password: senha,
          options: { emailRedirectTo: window.location.origin + import.meta.env.BASE_URL + (voltar === '/' ? 'onboarding' : voltar.slice(1)) },
        })
        if (error) throw error
        if (!data.session) {
          toast('Conta criada! Confirme pelo link enviado ao seu e-mail.', 'info')
          setModo('entrar')
        }
      }
    } catch (err) {
      toast(mensagemErro(err), 'erro')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="auth">
      <div className="auth-hero">
        <Logo claro size={40} />
        <div className="auth-hero-copy">
          <h1>Transparência que o seu cliente <em>acompanha</em> pelo celular.</h1>
          <p>Check-in com fotos, termo assinado digitalmente, orçamento aprovado em um toque e cada etapa do serviço em tempo real.</p>
          <ul className="auth-feats">
            <li><ShieldCheck size={18} /> Termo de responsabilidade com assinatura</li>
            <li><Smartphone size={18} /> Link de acompanhamento sem instalar nada</li>
            <li><Gauge size={18} /> Indicadores da oficina em um só painel</li>
          </ul>
        </div>
        <div className="auth-hero-glow" />
      </div>

      <div className="auth-panel">
        <form className="auth-card" onSubmit={enviar}>
          <div className="auth-mobile-logo"><Logo size={36} /></div>
          <h2>{modo === 'entrar' ? 'Bem-vindo de volta' : 'Crie sua conta'}</h2>
          <p className="muted">{modo === 'entrar' ? 'Acesse o painel da sua oficina.' : 'Comece a usar o Senhor Mecânico em 1 minuto.'}</p>

          <Segmented
            value={modo}
            onChange={setModo}
            options={[{ value: 'entrar', label: 'Entrar' }, { value: 'cadastrar', label: 'Criar conta' }]}
          />

          <Field label="E-mail">
            <Input icon={Mail} type="email" required autoComplete="email" value={email}
              onChange={(e) => setEmail(e.target.value)} placeholder="voce@oficina.com.br" />
          </Field>
          <Field label="Senha" hint={modo === 'cadastrar' ? 'Mínimo de 6 caracteres' : null}>
            <Input icon={Lock} type="password" required minLength={6} value={senha}
              autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'}
              onChange={(e) => setSenha(e.target.value)} placeholder="••••••••" />
          </Field>

          <Button type="submit" size="lg" className="btn-block" loading={enviando} iconRight={ArrowRight}>
            {modo === 'entrar' ? 'Entrar' : 'Criar conta'}
          </Button>
        </form>
      </div>
    </div>
  )
}
