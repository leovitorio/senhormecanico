import { ImageIcon, Building2, Store, Users, ClipboardCheck, FileSignature } from 'lucide-react'

/** Seções (submenus) de Configurações → Oficina. `salvar`: usa o botão Salvar do topo. */
export const SECOES = [
  { slug: 'identidade', label: 'Identidade', icon: ImageIcon, descricao: 'Logo que aparece no link de acompanhamento do cliente' },
  { slug: 'dados', label: 'Dados da oficina', icon: Building2, descricao: 'Nome e e-mail. Telefone e CNPJ de cada unidade ficam em Filiais', salvar: true },
  { slug: 'filiais', label: 'Filiais', icon: Store, descricao: 'Unidades da oficina. Clientes e veículos são compartilhados entre elas' },
  { slug: 'equipe', label: 'Equipe', icon: Users, descricao: 'Mecânicos e atendentes de cada filial — com ou sem acesso ao app' },
  { slug: 'checklist', label: 'Checklist de entrada', icon: ClipboardCheck, descricao: 'Itens conferidos no check-in. Alterações valem para as próximas entradas', salvar: true },
  { slug: 'termo', label: 'Termo de responsabilidade', icon: FileSignature, descricao: 'Copiado para cada OS no momento do envio ao cliente', salvar: true },
]

export const secaoPorSlug = (slug) => SECOES.find((s) => s.slug === slug)
