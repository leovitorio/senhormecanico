import { useState } from 'react'
import { MapPin, Search, Loader2, Hash, Building, Map as MapIcon } from 'lucide-react'
import { Field, Input } from './ui'
import { cep as fmtCep } from '../lib/format'

export const ENDERECO_VAZIO = { cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '' }

/**
 * Endereço preenchido a partir do CEP (ViaCEP).
 * `valor` tem os campos de ENDERECO_VAZIO; `onChange` recebe o objeto atualizado.
 */
export default function EnderecoCEP({ valor, onChange, idPrefixo = 'end' }) {
  const [buscando, setBuscando] = useState(false)
  const [erro, setErro] = useState('')
  const v = { ...ENDERECO_VAZIO, ...valor }
  const set = (k) => (e) => onChange({ ...v, [k]: k === 'uf' ? e.target.value.toUpperCase().slice(0, 2) : e.target.value })

  async function alterarCep(e) {
    const novo = fmtCep(e.target.value)
    onChange({ ...v, cep: novo })
    setErro('')
    const digitos = novo.replace(/\D/g, '')
    if (digitos.length !== 8) return

    setBuscando(true)
    try {
      const r = await fetch(`https://viacep.com.br/ws/${digitos}/json/`)
      const d = await r.json()
      if (!r.ok || d.erro) { setErro('CEP não encontrado. Preencha o endereço manualmente.'); return }
      onChange({
        ...v, cep: novo,
        logradouro: d.logradouro || v.logradouro,
        bairro: d.bairro || v.bairro,
        cidade: d.localidade || v.cidade,
        uf: d.uf || v.uf,
      })
      document.getElementById(`${idPrefixo}-numero`)?.focus()
    } catch {
      setErro('Não foi possível consultar o CEP agora. Preencha manualmente.')
    } finally {
      setBuscando(false)
    }
  }

  return (
    <div className="endereco-wrap"><div className="endereco-grid">
      <Field label="CEP" className="c-cep" error={erro}>
        <Input icon={buscando ? Loader2 : Search} className={buscando ? 'icon-spin' : ''} value={v.cep}
          onChange={alterarCep} placeholder="00000-000" inputMode="numeric" autoComplete="postal-code" />
      </Field>
      <Field label="Rua / avenida" className="c-rua">
        <Input icon={MapPin} value={v.logradouro} onChange={set('logradouro')} autoComplete="address-line1" />
      </Field>
      <Field label="Número" className="c-num">
        <Input id={`${idPrefixo}-numero`} icon={Hash} value={v.numero} onChange={set('numero')} placeholder="S/N" />
      </Field>
      <Field label="Complemento" className="c-comp">
        <Input value={v.complemento} onChange={set('complemento')} placeholder="Galpão, sala…" />
      </Field>
      <Field label="Bairro" className="c-bairro">
        <Input icon={Building} value={v.bairro} onChange={set('bairro')} />
      </Field>
      <Field label="Cidade" className="c-cidade">
        <Input icon={MapIcon}value={v.cidade} onChange={set('cidade')} autoComplete="address-level2" />
      </Field>
      <Field label="UF" className="c-uf">
        <Input value={v.uf} onChange={set('uf')} placeholder="SP" autoComplete="address-level1" />
      </Field>
    </div></div>
  )
}
