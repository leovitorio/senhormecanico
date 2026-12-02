import { useEffect, useRef, useState } from 'react'
import { ArrowUp, ArrowDown, Trash2, Plus, RotateCcw, GripVertical } from 'lucide-react'
import { CHECKLIST } from '../lib/etapas'
import { Button, Input } from './ui'

/**
 * Lista editável dos itens do checklist de entrada da oficina.
 * Reordenar: arrastar pela alça (mouse ou dedo) ou usar as setas.
 */
export default function ChecklistEditor({ itens, onChange, disabled }) {
  const [novo, setNovo] = useState('')
  const lista = itens?.length ? itens : []
  const existe = (nome) => lista.some((i) => i.toLowerCase() === nome.toLowerCase())

  function adicionar(e) {
    e?.preventDefault()
    const nome = novo.trim()
    if (nome.length < 2 || existe(nome)) return
    onChange([...lista, nome])
    setNovo('')
  }
  const remover = (i) => onChange(lista.filter((_, j) => j !== i))
  function mover(i, d) {
    const j = i + d
    if (j < 0 || j >= lista.length) return
    const n = [...lista]
    ;[n[i], n[j]] = [n[j], n[i]]
    onChange(n)
  }

  const duplicado = novo.trim() && existe(novo.trim())

  return (
    <div className="checklist-editor">
      <ol className="ce-lista">
        {lista.map((item, i) => (
          <li key={item} className="ce-item">
            <span className="ce-num">{i + 1}</span>
            <span className="ce-nome">{item}</span>
            <div className="ce-acoes">
              <Button type="button" variant="ghost" size="sm" icon={ArrowUp} disabled={disabled || i === 0}
                onClick={() => mover(i, -1)} aria-label={`Subir ${item}`} />
              <Button type="button" variant="ghost" size="sm" icon={ArrowDown} disabled={disabled || i === lista.length - 1}
                onClick={() => mover(i, 1)} aria-label={`Descer ${item}`} />
              <Button type="button" variant="ghost" size="sm" icon={Trash2} disabled={disabled || lista.length <= 1}
                onClick={() => remover(i)} aria-label={`Excluir ${item}`} />
            </div>
          </li>
        ))}
      </ol>

      {!disabled && (
        <>
          <div className="ce-novo">
            <Input value={novo} onChange={(e) => setNovo(e.target.value)} placeholder="Novo item (ex.: Documento do veículo)"
              maxLength={60} onKeyDown={(e) => e.key === 'Enter' && adicionar(e)} />
            <Button type="button" icon={Plus} onClick={adicionar} disabled={novo.trim().length < 2 || duplicado}>Adicionar</Button>
          </div>
          {duplicado && <span className="field-error">Esse item já está na lista.</span>}
          <Button type="button" variant="ghost" size="sm" icon={RotateCcw} className="ce-padrao"
            onClick={() => onChange([...CHECKLIST])}>Restaurar lista padrão</Button>
        </>
      )}
    </div>
  )
}
