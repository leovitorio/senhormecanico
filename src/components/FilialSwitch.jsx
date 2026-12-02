import { Store, ChevronsUpDown } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

/**
 * Seletor da filial em uso. O dono alterna entre "Todas" e cada filial;
 * a equipe vê apenas o nome da sua. Some quando a oficina tem uma filial só.
 * O <select> nativo fica invisível por cima do rótulo: acessível e funciona bem no celular.
 */
export default function FilialSwitch({ variante = 'escuro' }) {
  const { eDono, temFiliais, filiais, filialAtual, setFilialAtual, nomeFilial } = useAuth()
  if (!temFiliais) return null

  const rotulo = filialAtual ? nomeFilial(filialAtual) : 'Todas as filiais'

  if (!eDono) {
    return (
      <div className={`filial-switch fs-${variante} fs-fixa`} title={`Filial: ${rotulo}`}>
        <Store size={17} className="fs-icon" />
        <span className="fs-text"><small>Filial</small><b>{rotulo}</b></span>
      </div>
    )
  }

  return (
    <label className={`filial-switch fs-${variante}`} title="Trocar filial">
      <Store size={17} className="fs-icon" />
      <span className="fs-text"><small>Filial</small><b>{rotulo}</b></span>
      <ChevronsUpDown size={15} className="fs-chevron" />
      <select aria-label="Filial em uso" value={filialAtual || ''} onChange={(e) => setFilialAtual(e.target.value || null)}>
        <option value="">Todas as filiais</option>
        {filiais.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
      </select>
    </label>
  )
}
