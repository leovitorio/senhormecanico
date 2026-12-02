import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY
export const SCHEMA = import.meta.env.VITE_SUPABASE_SCHEMA || 'public'
export const BUCKET = 'senhor_mecanico'

/** false quando o app foi compilado sem as chaves do Supabase (ex.: segredos não cadastrados no GitHub). */
export const CONFIG_OK = Boolean(url && key)

// Todas as consultas usam um único schema para evitar erros.
// Sem configuração, usa valores neutros só para não quebrar o carregamento; o app mostra o aviso.
export const supabase = createClient(url || 'https://configuracao-ausente.invalid', key || 'ausente', {
  db: { schema: SCHEMA },
  auth: { persistSession: true, autoRefreshToken: true },
})

export function fotoUrl(caminho) {
  if (!caminho) return ''
  if (caminho.startsWith('http')) return caminho
  return supabase.storage.from(BUCKET).getPublicUrl(caminho).data.publicUrl
}

/** Redimensiona a imagem no navegador antes do upload (economiza banda e storage). */
export async function comprimirImagem(file, max = 1600, quality = 0.8) {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * scale)
  canvas.height = Math.round(bmp.height * scale)
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height)
  return new Promise((res) => canvas.toBlob(res, 'image/jpeg', quality))
}

export async function uploadImagem(oficinaId, pasta, file) {
  const blob = await comprimirImagem(file)
  const caminho = `${oficinaId}/${pasta}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage.from(BUCKET).upload(caminho, blob, {
    contentType: 'image/jpeg',
    cacheControl: '31536000',
  })
  if (error) throw error
  return caminho
}

export function mensagemErro(error) {
  const msg = error?.message || String(error)
  if (msg.includes('Invalid schema') || msg.includes('PGRST106') || msg.includes('PGRST205') || msg.includes('PGRST202'))
    return 'As tabelas do app não foram encontradas. Rode o supabase/schema.sql no SQL Editor do Supabase.'
  if (/mime type .* is not supported/i.test(msg)) return 'Formato de arquivo não aceito. Use foto (JPG, PNG) ou vídeo (MP4, MOV).'
  if (/exceeded the maximum allowed size|Payload too large/i.test(msg)) return 'Arquivo grande demais. Vídeos até 50 MB.'
  if (msg.includes('_cep_check')) return 'CEP inválido. Use 8 números, ex.: 01310-100.'
  if (msg.includes('_uf_check')) return 'UF inválida. Use a sigla do estado, ex.: SP.'
  if (msg.includes('Invalid login credentials')) return 'E-mail ou senha incorretos.'
  if (msg.includes('Email not confirmed')) return 'Confirme seu e-mail antes de entrar.'
  if (msg.includes('duplicate key') && msg.includes('placa')) return 'Já existe um veículo com essa placa.'
  if (msg.includes('filiais_oficina_id_nome_key')) return 'Já existe uma filial com esse nome.'
  return msg
}

export const LIMITE_VIDEO_MB = 50
export const eVideo = (file) => file?.type?.startsWith('video/')

/**
 * Envia foto ou vídeo para o Storage. Fotos são comprimidas (JPEG);
 * vídeos vão no formato original, até LIMITE_VIDEO_MB.
 * Retorna { caminho, tipo: 'foto' | 'video' }.
 */
export async function uploadMidia(oficinaId, pasta, file) {
  if (!eVideo(file)) return { caminho: await uploadImagem(oficinaId, pasta, file), tipo: 'foto' }
  if (file.size > LIMITE_VIDEO_MB * 1024 * 1024) {
    throw new Error(`O vídeo tem ${Math.round(file.size / 1048576)} MB. O limite é ${LIMITE_VIDEO_MB} MB — grave um vídeo mais curto.`)
  }
  const ext = (file.name?.split('.').pop() || file.type.split('/')[1] || 'mp4').toLowerCase().replace('quicktime', 'mov')
  const caminho = `${oficinaId}/${pasta}/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from(BUCKET).upload(caminho, file, {
    contentType: file.type || 'video/mp4',
    cacheControl: '31536000',
  })
  if (error) throw error
  return { caminho, tipo: 'video' }
}

/**
 * Envia a logo da oficina preservando transparência (PNG/WebP), até 512 px.
 * Lança erros com mensagens claras para formato não suportado.
 */
export async function uploadLogo(oficinaId, file) {
  if (!file.type.startsWith('image/') || /heic|heif|svg/i.test(file.type + file.name)) {
    throw new Error('Formato de imagem não suportado. Use PNG, JPG ou WebP.')
  }
  let bmp
  try { bmp = await createImageBitmap(file) } catch {
    throw new Error('Não foi possível ler esta imagem. Use PNG, JPG ou WebP.')
  }
  const scale = Math.min(1, 512 / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * scale)
  canvas.height = Math.round(bmp.height * scale)
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'))
  if (!blob) throw new Error('Não foi possível processar a imagem.')
  const caminho = `${oficinaId}/logo/${crypto.randomUUID()}.png`
  const { error } = await supabase.storage.from(BUCKET).upload(caminho, blob, { contentType: 'image/png', cacheControl: '31536000' })
  if (error) throw error
  return caminho
}

/** Envia o áudio do relato do cliente (gravado no app ou pelo gravador do celular). */
export async function uploadAudio(oficinaId, pasta, blob) {
  const tipo = (blob.type || 'audio/webm').split(';')[0]   // sem ";codecs=..."
  if (blob.size > LIMITE_VIDEO_MB * 1024 * 1024) throw new Error(`O áudio passou de ${LIMITE_VIDEO_MB} MB.`)
  const ext = { 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/mpeg': 'mp3',
    'audio/aac': 'aac', 'audio/wav': 'wav', 'audio/3gpp': '3gp', 'audio/amr': 'amr' }[tipo] || 'webm'
  const caminho = `${oficinaId}/${pasta}/relato-${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from(BUCKET).upload(caminho, blob, { contentType: tipo, cacheControl: '31536000' })
  if (error) throw error
  return caminho
}

// Tipos aceitos como anexo do orçamento (extensão → tipo enviado ao Storage)
const TIPOS_ANEXO = {
  pdf: 'application/pdf', csv: 'text/csv', txt: 'text/plain',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ods: 'application/vnd.oasis.opendocument.spreadsheet',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
}
export const ACEITE_ANEXO = '.pdf,.xls,.xlsx,.csv,.ods,.doc,.docx,.txt,image/*'

/**
 * Envia um anexo do orçamento. Imagens (ex.: foto da tela do sistema) são comprimidas;
 * os demais arquivos vão como estão. Retorna os dados para gravar em os_anexos.
 */
export async function uploadAnexo(oficinaId, osId, file) {
  if (file.size > LIMITE_VIDEO_MB * 1024 * 1024) throw new Error(`"${file.name}" passou de ${LIMITE_VIDEO_MB} MB.`)
  const ext = (file.name.split('.').pop() || '').toLowerCase()
  if (file.type.startsWith('image/') && !/heic|heif|svg/i.test(file.type + ext)) {
    const caminho = await uploadImagem(oficinaId, `${osId}/orcamento`, file)
    return { caminho, nome: file.name.replace(/\.[^.]+$/, '') + '.jpg', tipo_mime: 'image/jpeg', tamanho: file.size }
  }
  const tipo = TIPOS_ANEXO[ext]
  if (!tipo) throw new Error(`Formato não aceito: "${file.name}". Use PDF, Excel, CSV, Word, texto ou imagem.`)
  const caminho = `${oficinaId}/${osId}/orcamento/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from(BUCKET).upload(caminho, file, { contentType: tipo, cacheControl: '31536000' })
  if (error) throw error
  return { caminho, nome: file.name, tipo_mime: tipo, tamanho: file.size }
}
