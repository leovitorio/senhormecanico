import { useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { AuthCtx } from './contextos'
import { supabase } from '../lib/supabase'

const CHAVE_FILIAL = 'sm.filial'

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [membro, setMembro] = useState(null)
  const [filiais, setFiliais] = useState([])
  const [checklistItens, setChecklistItens] = useState([])
  const [escolhida, setEscolhida] = useState(() => localStorage.getItem(CHAVE_FILIAL) || '')
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(null)

  const carregarMembro = useCallback(async (sess) => {
    if (!sess) { setMembro(null); setFiliais([]); setChecklistItens([]); return }
    const { data, error } = await supabase
      .from('membros')
      .select('user_id, nome, papel, filial_id, oficina:oficinas(*)')
      .eq('user_id', sess.user.id)
      .maybeSingle()
    setErro(error || null)
    setMembro(data)
    if (data) {
      const [{ data: fs }, { data: ck }] = await Promise.all([
        supabase.from('filiais').select('*').order('created_at'),
        supabase.from('checklist_itens').select('nome').order('ordem'),
      ])
      setFiliais(fs || [])
      setChecklistItens((ck || []).map((i) => i.nome))
    } else {
      setFiliais([])
    }
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session)
      await carregarMembro(data.session)
      setCarregando(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((evt, sess) => {
      setSession(sess)
      if (evt === 'SIGNED_IN' || evt === 'SIGNED_OUT') {
        // evita deadlock do supabase-js chamando fora do callback
        setTimeout(() => carregarMembro(sess), 0)
      }
    })
    return () => sub.subscription.unsubscribe()
  }, [carregarMembro])

  const eDono = membro?.papel === 'dono'

  // Filial em uso: null = todas (só o dono, com mais de uma filial).
  const filialAtual = useMemo(() => {
    if (!membro) return null
    if (!eDono) return membro.filial_id
    if (filiais.length === 1) return filiais[0].id
    return filiais.some((f) => f.id === escolhida) ? escolhida : null
  }, [membro, eDono, filiais, escolhida])

  const setFilialAtual = useCallback((id) => {
    setEscolhida(id || '')
    if (id) localStorage.setItem(CHAVE_FILIAL, id)
    else localStorage.removeItem(CHAVE_FILIAL)
  }, [])

  const value = {
    session,
    user: session?.user ?? null,
    membro,
    oficina: membro?.oficina ?? null,
    eDono,
    filiais,
    /** Nomes dos itens do checklist da oficina, na ordem definida. */
    checklistItens,
    filialAtual,
    setFilialAtual,
    temFiliais: filiais.length > 1,
    nomeFilial: (id) => filiais.find((f) => f.id === id)?.nome || '',
    /** Restringe uma consulta de ordens_servico à filial em uso. */
    porFilial: (q) => (filialAtual ? q.eq('filial_id', filialAtual) : q),
    carregando,
    erro,
    recarregar: () => carregarMembro(session),
    sair: () => supabase.auth.signOut(),
  }
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}

export const useAuth = () => useContext(AuthCtx)
