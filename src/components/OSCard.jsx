import { Link } from 'react-router-dom'
import { BellRing, CalendarClock, ChevronRight, Store, Hourglass } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { EtapaBadge } from './ui'
import { moeda, placa, relativo, data, dataHora, numeroOS } from '../lib/format'

export const OS_SELECT =
  'id, numero, filial_id, etapa, created_at, previsao_orcamento, previsao_entrega, valor_orcado, valor_aprovado, adicionais_pendentes, token_publico, ' +
  'cliente:clientes(nome, telefone), veiculo:veiculos(placa, marca, modelo, cor, ano)'

export default function OSCard({ os }) {
  const valor = Number(os.valor_aprovado) > 0 ? os.valor_aprovado : os.valor_orcado
  const { temFiliais, filialAtual, nomeFilial } = useAuth()
  const mostrarFilial = temFiliais && !filialAtual
  // Antes do orçamento: retorno prometido; depois: previsão de entrega.
  const antesOrcamento = ['checkin', 'aguardando_termo', 'orcamento'].includes(os.etapa)
  const previsao = antesOrcamento && os.previsao_orcamento
    ? { icone: Hourglass, texto: dataHora(os.previsao_orcamento), titulo: 'Retorno do orçamento' }
    : os.previsao_entrega
      ? { icone: CalendarClock, texto: data(os.previsao_entrega, { day: '2-digit', month: 'short' }), titulo: 'Previsão de entrega' }
      : null
  return (
    <Link to={`/ordens/${os.id}`} className="os-card">
      <div className="os-card-top">
        <span className="plate">{placa(os.veiculo?.placa)}</span>
        <EtapaBadge etapa={os.etapa} />
      </div>
      <div className="os-card-car">
        {[os.veiculo?.marca, os.veiculo?.modelo].filter(Boolean).join(' ') || 'Veículo'}
        {os.veiculo?.ano ? <span className="muted"> · {os.veiculo.ano}</span> : null}
      </div>
      <div className="os-card-client">{os.cliente?.nome}</div>
      {mostrarFilial && <div className="os-filial"><Store size={12} /> {nomeFilial(os.filial_id)}</div>}
      {os.adicionais_pendentes > 0 && (
        <div className="os-card-alert"><BellRing size={14} /> {os.adicionais_pendentes} adicional(is) aguardando cliente</div>
      )}
      <div className="os-card-foot">
        <span className="muted">OS {numeroOS(os.numero)} · {relativo(os.created_at)}</span>
        <span className="os-card-val">
          {Number(valor) > 0 ? moeda(valor) : previsao
            ? <span title={previsao.titulo}><previsao.icone size={14} /> {previsao.texto}</span>
            : <ChevronRight size={16} />}
        </span>
      </div>
    </Link>
  )
}
