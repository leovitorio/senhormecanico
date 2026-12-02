import { useEffect, useState } from 'react'
import { List, PenLine } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { Field, Input, Select } from './ui'

// Cache em memória: a lista é a mesma para todos e muda raramente.
let cacheMarcas = null
const cacheModelos = new Map()

async function buscarMarcas() {
  if (!cacheMarcas) {
    const { data } = await supabase.from('marcas').select('id, nome').order('nome')
    cacheMarcas = data || []
  }
  return cacheMarcas
}

async function buscarModelos(marcaId) {
  if (!cacheModelos.has(marcaId)) {
    const { data } = await supabase.from('modelos').select('id, nome').eq('marca_id', marcaId).order('nome')
    cacheModelos.set(marcaId, data || [])
  }
  return cacheModelos.get(marcaId)
}

const ANO_MAX = new Date().getFullYear() + 1
const ANOS = Array.from({ length: ANO_MAX - 1950 + 1 }, (_, i) => String(ANO_MAX - i))
const OUTRO = '__outro__'

/** Botão discreto para alternar entre lista e digitação livre. */
function Alternar({ livre, onClick, rotulo }) {
  return (
    <button type="button" className="field-toggle" onClick={onClick}>
      {livre ? <><List size={13} /> Escolher da lista</> : <><PenLine size={13} /> {rotulo}</>}
    </button>
  )
}

/**
 * Marca, modelo (amarrado à marca) e ano em listas suspensas.
 * `valor` = { marca, modelo, ano }; `onChange` recebe o objeto atualizado.
 */
export default function VeiculoCampos({ valor, onChange }) {
  const [marcas, setMarcas] = useState(cacheMarcas || [])
  const [modelos, setModelos] = useState([])
  const [marcaLivre, setMarcaLivre] = useState(false)
  const [modeloLivre, setModeloLivre] = useState(false)

  useEffect(() => { buscarMarcas().then(setMarcas) }, [])

  const marcaSel = marcas.find((m) => m.nome === valor.marca)

  // Valor vindo de fora (ou digitado) que não está na lista: abre em modo livre.
  useEffect(() => {
    if (marcas.length && valor.marca && !marcaSel) setMarcaLivre(true)
  }, [marcas, valor.marca, marcaSel])

  useEffect(() => {
    if (!marcaSel) { setModelos([]); return }
    let vivo = true
    buscarModelos(marcaSel.id).then((ms) => {
      if (!vivo) return
      setModelos(ms)
      if (valor.modelo && !ms.some((m) => m.nome === valor.modelo)) setModeloLivre(true)
    })
    return () => { vivo = false }
  }, [marcaSel?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => onChange({ ...valor, ...patch })

  function escolherMarca(e) {
    if (e.target.value === OUTRO) { setMarcaLivre(true); setModeloLivre(true); set({ marca: '', modelo: '' }); return }
    setModeloLivre(false)
    set({ marca: e.target.value, modelo: '' })
  }

  function escolherModelo(e) {
    if (e.target.value === OUTRO) { setModeloLivre(true); set({ modelo: '' }); return }
    set({ modelo: e.target.value })
  }

  const modoMarcaLivre = marcaLivre || marcas.length === 0
  const modoModeloLivre = modoMarcaLivre || modeloLivre

  return (
    <>
      <Field label="Marca">
        {modoMarcaLivre
          ? <Input value={valor.marca} onChange={(e) => set({ marca: e.target.value })} placeholder="Digite a marca" />
          : (
            <Select value={valor.marca} onChange={escolherMarca}>
              <option value="">Selecione a marca</option>
              {marcas.map((m) => <option key={m.id} value={m.nome}>{m.nome}</option>)}
              <option value={OUTRO}>Outra marca…</option>
            </Select>
          )}
        {marcas.length > 0 && (
          <Alternar livre={modoMarcaLivre} rotulo="Digitar outra"
            onClick={() => { setMarcaLivre(!modoMarcaLivre); setModeloLivre(!modoMarcaLivre); set({ marca: '', modelo: '' }) }} />
        )}
      </Field>

      <Field label="Modelo">
        {modoModeloLivre
          ? <Input value={valor.modelo} onChange={(e) => set({ modelo: e.target.value })} placeholder="Digite o modelo" />
          : (
            <Select value={valor.modelo} onChange={escolherModelo} disabled={!marcaSel}>
              <option value="">{marcaSel ? 'Selecione o modelo' : 'Escolha a marca primeiro'}</option>
              {modelos.map((m) => <option key={m.id} value={m.nome}>{m.nome}</option>)}
              {marcaSel && <option value={OUTRO}>Outro modelo…</option>}
            </Select>
          )}
        {marcaSel && !modoMarcaLivre && (
          <Alternar livre={modeloLivre} rotulo="Digitar outro"
            onClick={() => { setModeloLivre(!modeloLivre); set({ modelo: '' }) }} />
        )}
      </Field>

      <Field label="Ano">
        <Select value={valor.ano} onChange={(e) => set({ ano: e.target.value })}>
          <option value="">Selecione o ano</option>
          {ANOS.map((a) => <option key={a} value={a}>{a}</option>)}
        </Select>
      </Field>
    </>
  )
}
