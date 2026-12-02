import {
  ClipboardCheck, FileSignature, Calculator, Send, BadgeCheck, Wrench, CarFront, Flag, XCircle,
} from 'lucide-react'

export const ETAPAS = [
  { key: 'checkin', label: 'Check-in', cliente: 'Check-in de entrada', icon: ClipboardCheck, tom: 'slate' },
  { key: 'aguardando_termo', label: 'Termo', cliente: 'Termo de responsabilidade', icon: FileSignature, tom: 'amber' },
  { key: 'orcamento', label: 'Orçamento', cliente: 'Orçamento em elaboração', icon: Calculator, tom: 'blue' },
  { key: 'aguardando_aprovacao', label: 'Aprovação', cliente: 'Aprovação do orçamento', icon: Send, tom: 'amber' },
  { key: 'aprovado', label: 'Aprovado', cliente: 'Orçamento aprovado', icon: BadgeCheck, tom: 'green' },
  { key: 'em_execucao', label: 'Execução', cliente: 'Serviço em execução', icon: Wrench, tom: 'orange' },
  { key: 'finalizado', label: 'Pronto', cliente: 'Pronto para retirada', icon: CarFront, tom: 'green' },
  { key: 'entregue', label: 'Entregue', cliente: 'Veículo entregue', icon: Flag, tom: 'dark' },
]
export const CANCELADO = { key: 'cancelado', label: 'Cancelada', cliente: 'Cancelada', icon: XCircle, tom: 'red' }

export const etapaInfo = (key) => ETAPAS.find((e) => e.key === key) || CANCELADO
export const etapaIndex = (key) => ETAPAS.findIndex((e) => e.key === key)

export const CHECKLIST = [
  'Lataria', 'Pintura', 'Para-brisa e vidros', 'Faróis e lanternas', 'Retrovisores',
  'Pneus', 'Rodas e calotas', 'Estepe', 'Macaco e chave de roda', 'Triângulo',
  'Tapetes', 'Bancos e estofados', 'Som / multimídia', 'Luzes do painel',
]

export const STATUS_CHECK = {
  ok: { label: 'OK', tom: 'green' },
  atencao: { label: 'Atenção', tom: 'amber' },
  avaria: { label: 'Avaria', tom: 'red' },
  na: { label: 'N/A', tom: 'slate' },
}

export const COMBUSTIVEL = [
  { v: 0, label: 'Reserva' }, { v: 25, label: '1/4' }, { v: 50, label: '1/2' },
  { v: 75, label: '3/4' }, { v: 100, label: 'Cheio' },
]

export const FILTROS = [
  { key: 'abertas', label: 'Em aberto', etapas: ['checkin', 'aguardando_termo', 'orcamento', 'aguardando_aprovacao', 'aprovado', 'em_execucao', 'finalizado'] },
  { key: 'cliente', label: 'Aguardando cliente', etapas: ['aguardando_termo', 'aguardando_aprovacao'], adicionais: true },
  { key: 'execucao', label: 'Em execução', etapas: ['aprovado', 'em_execucao'] },
  { key: 'prontas', label: 'Prontas', etapas: ['finalizado'] },
  { key: 'entregues', label: 'Entregues', etapas: ['entregue'] },
  { key: 'todas', label: 'Todas', etapas: null },
]

/** Marca das fotos/vídeos do relato do cliente (os_fotos.item). */
export const ITEM_RELATO = 'Relato do cliente'
