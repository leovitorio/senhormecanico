import { Component } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'

/**
 * Captura erros de tela: em vez da tela em branco, mostra um aviso
 * com opção de recarregar. O erro também vai para o console.
 */
export default class ErroBoundary extends Component {
  state = { erro: null }

  static getDerivedStateFromError(erro) { return { erro } }

  componentDidCatch(erro, info) { console.error('Erro na tela:', erro, info?.componentStack) }

  render() {
    if (!this.state.erro) return this.props.children
    return (
      <div className="erro-tela">
        <div className="erro-card">
          <span className="erro-icone"><AlertTriangle size={28} /></span>
          <h2>Algo deu errado nesta tela</h2>
          <p>Recarregue a página para continuar. Se o problema persistir, avise o suporte com a mensagem abaixo.</p>
          <code>{String(this.state.erro?.message || this.state.erro)}</code>
          <div className="erro-acoes">
            <button className="btn btn-primary" onClick={() => window.location.reload()}><RotateCcw size={18} /> <span>Recarregar</span></button>
            <button className="btn btn-ghost" onClick={() => { window.location.href = import.meta.env.BASE_URL }}><span>Ir para o início</span></button>
          </div>
        </div>
      </div>
    )
  }
}
