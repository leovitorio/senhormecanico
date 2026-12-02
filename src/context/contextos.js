import { createContext } from 'react'

// Os contextos ficam num arquivo próprio: ao editar os providers durante o
// desenvolvimento, o recarregamento automático não recria o contexto
// (o que deixava useAuth() nulo e a tela em branco).
export const AuthCtx = createContext(null)
export const ToastCtx = createContext(null)
