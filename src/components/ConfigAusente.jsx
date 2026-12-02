import { Settings } from 'lucide-react'

/** Mostrado quando o app foi publicado sem as chaves do Supabase. */
export default function ConfigAusente() {
  return (
    <div className="erro-tela">
      <div className="erro-card">
        <span className="erro-icone"><Settings size={28} /></span>
        <h2>App sem configuração do banco</h2>
        <p>
          Esta versão foi publicada sem as chaves do Supabase. No GitHub, cadastre os segredos
          <b> VITE_SUPABASE_URL</b> e <b>VITE_SUPABASE_ANON_KEY</b> em Settings → Secrets and variables → Actions
          e publique novamente em Actions → Run workflow.
        </p>
      </div>
    </div>
  )
}
