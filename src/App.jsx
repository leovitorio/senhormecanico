import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { Spinner } from './components/ui'
import AppLayout from './layouts/AppLayout'

const Login = lazy(() => import('./pages/Login'))
const Onboarding = lazy(() => import('./pages/Onboarding'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Ordens = lazy(() => import('./pages/Ordens'))
const NovaOS = lazy(() => import('./pages/NovaOS'))
const OSDetalhe = lazy(() => import('./pages/OSDetalhe'))
const Clientes = lazy(() => import('./pages/Clientes'))
const Configuracoes = lazy(() => import('./pages/Configuracoes'))
const Acompanhar = lazy(() => import('./pages/Acompanhar'))
const Convite = lazy(() => import('./pages/Convite'))

function Protegido({ children, exigeOficina = true }) {
  const { session, membro, carregando } = useAuth()
  if (carregando) return null // a tela de abertura ainda está visível
  if (!session) return <Navigate to="/login" replace />
  if (exigeOficina && !membro) return <Navigate to="/onboarding" replace />
  if (!exigeOficina && membro) return <Navigate to="/" replace />
  return children
}

const SPLASH_MINIMO_MS = 1600

/** Some com a tela de abertura (index.html) quando a sessão carregou e a animação completou um ciclo. */
function useFecharSplash(pronto) {
  useEffect(() => {
    if (!pronto) return
    const el = document.getElementById('splash')
    if (!el) return
    const espera = Math.max(0, SPLASH_MINIMO_MS - performance.now())
    const t1 = setTimeout(() => el.classList.add('sair'), espera)
    const t2 = setTimeout(() => el.remove(), espera + 600)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [pronto])
}

export default function App() {
  const { carregando } = useAuth()
  useFecharSplash(!carregando)
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/acompanhar/:token" element={<Acompanhar />} />
        <Route path="/convite/:token" element={<Convite />} />
        <Route path="/onboarding" element={<Protegido exigeOficina={false}><Onboarding /></Protegido>} />
        <Route element={<Protegido><AppLayout /></Protegido>}>
          <Route index element={<Dashboard />} />
          <Route path="ordens" element={<Ordens />} />
          <Route path="ordens/nova" element={<NovaOS />} />
          <Route path="ordens/:id" element={<OSDetalhe />} />
          <Route path="clientes" element={<Clientes />} />
          <Route path="configuracoes/:secao?" element={<Configuracoes />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
