import { Suspense, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { LayoutDashboard, ClipboardList, Users, Settings, Plus, LogOut, ChevronDown } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { iniciais } from '../lib/format'
import { fotoUrl } from '../lib/supabase'
import Logo from '../components/Logo'
import { Spinner } from '../components/ui'
import ConfirmarSaida from '../components/ConfirmarSaida'
import FilialSwitch from '../components/FilialSwitch'
import { SECOES } from '../lib/configSecoes'

const NAV = [
  { to: '/', label: 'Painel', icon: LayoutDashboard, end: true },
  { to: '/ordens', label: 'Ordens', icon: ClipboardList },
  { to: '/clientes', label: 'Clientes', icon: Users },
  { to: '/configuracoes', label: 'Oficina', icon: Settings, sub: SECOES.map((s) => ({ to: `/configuracoes/${s.slug}`, label: s.label, icon: s.icon })) },
]

export default function AppLayout() {
  const { oficina, membro, user } = useAuth()
  const [confirmarSaida, setConfirmarSaida] = useState(false)
  const navigate = useNavigate()
  const { pathname } = useLocation()

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand"><Logo claro /></div>
        <FilialSwitch variante="escuro" />
        <button className="btn btn-primary btn-block sidebar-cta" onClick={() => navigate('/ordens/nova')}>
          <Plus size={18} /> <span>Nova entrada</span>
        </button>
        <nav className="sidebar-nav">
          {NAV.map((n) => {
            const aberto = n.sub && pathname.startsWith(n.to)
            return (
              <div key={n.to} className={`nav-grupo ${aberto ? 'aberto' : ''}`}>
                <NavLink to={n.sub ? n.sub[0].to : n.to} end={n.end}
                  className={({ isActive }) => `nav-link ${isActive || aberto ? 'active' : ''}`}>
                  <n.icon size={19} /> <span>{n.label}</span>
                  {n.sub && <ChevronDown size={16} className="nav-chevron" />}
                </NavLink>
                {aberto && (
                  <div className="nav-sub">
                    {n.sub.map((s) => (
                      <NavLink key={s.to} to={s.to} className="nav-sublink" title={s.label}>
                        <s.icon size={16} /> <span>{s.label}</span>
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </nav>
        <div className="sidebar-foot">
          <div className="user-chip">
            {oficina?.logo_url
              ? <img src={fotoUrl(oficina.logo_url)} alt="" className="avatar" />
              : <span className="avatar">{iniciais(oficina?.nome)}</span>}
            <div className="user-chip-text">
              <strong>{oficina?.nome}</strong>
              <span>{membro?.nome || user?.email}</span>
            </div>
          </div>
          <button className="icon-btn dark" onClick={() => setConfirmarSaida(true)} title="Sair" aria-label="Sair"><LogOut size={18} /></button>
        </div>
      </aside>

      <header className="topbar">
        <Logo size={30} />
        <FilialSwitch variante="claro" />
        <button className="icon-btn" onClick={() => setConfirmarSaida(true)} aria-label="Sair"><LogOut size={18} /></button>
      </header>

      <ConfirmarSaida open={confirmarSaida} onClose={() => setConfirmarSaida(false)} />

      <main className="main">
        <Suspense fallback={<Spinner />}>
          <Outlet />
        </Suspense>
      </main>

      <nav className="bottom-nav">
        {NAV.slice(0, 2).map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className="bn-link">
            <n.icon size={21} /><span>{n.label}</span>
          </NavLink>
        ))}
        <button className="bn-fab" onClick={() => navigate('/ordens/nova')} aria-label="Nova entrada">
          <Plus size={26} />
        </button>
        {NAV.slice(2).map((n) => (
          <NavLink key={n.to} to={n.to} className="bn-link">
            <n.icon size={21} /><span>{n.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
