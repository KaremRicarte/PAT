// Adaptadores de verdade da IA (Etapa 4A): Claude pelo SDK, Pexels, Pixabay, Storage e o registro de uso.
// Só Deno (usa `npm:`): o Vitest não importa este arquivo. As regras ficam nos módulos puros
// (escrever.ts, descrever.ts, imagens.ts, uso.ts); aqui só há rede e banco, e nada lança erro para quem chama.
import Anthropic from 'npm:@anthropic-ai/sdk@1.4.0'
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { falhaDaConta, motivoDoErroHttp, type ChamarIA, type ConteudoIA, type Esforco, type RespostaIA } from './escrever.ts'
import { corpoFal, hostPermitido, lerRespostaFal } from './fal.ts'
import type { Externa } from './imagens.ts'
import type { RegistroUso } from './uso.ts'

export const MODELO = 'claude-opus-5-5'
// Tempo máximo de uma chamada: fila em segundo plano e trocas na hora ("Gerar outro", "Trocar imagem").
export const TEMPO_FILA_MS = 60_000
export const TEMPO_TROCA_MS = 30_000

type Bloco = Anthropic.Beta.Messages.BetaTextBlockParam | Anthropic.Beta.Messages.BetaImageBlockParam

// Bytes -> base64 em pedaços (String.fromCharCode com o arquivo inteiro estoura a pilha).
function emBase64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

// Imagem de banco externo (Pexels/Pixabay/fal.ai): o robots.txt desses sites não deixa a Anthropic baixar pela URL
// ("This URL is disallowed by the website's robots.txt file"), então baixamos aqui e mandamos o arquivo.
// Fotos do Storage (URL assinada do Supabase) continuam indo pela URL. Sem conseguir baixar: vira um aviso em texto.
async function bloco(c: ConteudoIA): Promise<Bloco> {
  if (c.tipo === 'texto') return { type: 'text', text: c.texto }
  let url: URL | null = null
  try { url = new URL(c.url) } catch { /* URL inválida: segue pela URL e a API responde */ }
  if (!url || !hostPermitido(url.hostname)) return { type: 'image', source: { type: 'url', url: c.url } }
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(10_000) })
    const tipo = (r.headers.get('content-type') ?? '').split(';')[0].trim()
    const bytes = new Uint8Array(await r.arrayBuffer())
    if (r.ok && TIPOS_DE_IMAGEM.includes(tipo) && bytes.length && bytes.length <= MAX_BYTES) {
      return { type: 'image', source: { type: 'base64', media_type: tipo as 'image/jpeg', data: emBase64(bytes) } }
    }
    console.error('IA: não consegui baixar a imagem externa', url.hostname, r.status, tipo)
  } catch (e) {
    console.error('IA: não consegui baixar a imagem externa', url.hostname, e instanceof Error ? e.name : 'erro')
  }
  return { type: 'text', text: '(Imagem indisponível: não considere esta candidata.)' }
}

// ChamarIA com o Claude Opus 5.5. Sem chave: sempre { ok:false, motivo:'erro' } (o app segue com os modelos).
// Sem novas tentativas escondidas no SDK (maxRetries: 0): cada chamada à API passa por comLimiteEUso,
// que conta e registra cada uma no limite do mês. Quem quiser tentar de novo chama outra vez.
// effort: 'low' nas chamadas com o cliente esperando; o `esforco` do pedido vence.
export function criarChamarIA(apiKey: string | undefined, opcoes: { timeoutMs: number, effort?: Esforco }): ChamarIA {
  if (!apiKey) return async () => ({ ok: false, motivo: 'erro' })
  const client = new Anthropic({ apiKey, maxRetries: 0, timeout: opcoes.timeoutMs })

  return async (pedido): Promise<RespostaIA> => {
    try {
      const resposta = await client.beta.messages.create({
        model: MODELO,
        max_tokens: pedido.maxTokens,
        // recusa do Opus 5.5: o servidor tenta de novo em outro modelo, dentro da mesma chamada
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: {
          effort: pedido.esforco ?? opcoes.effort ?? 'medium',
          format: { type: 'json_schema', schema: pedido.esquema as { [k: string]: unknown } },
        },
        system: pedido.sistema,
        messages: [{ role: 'user', content: await Promise.all(pedido.conteudo.map(bloco)) }],
      }, {
        // uma tentativa só; o signal garante o corte mesmo se o timeout do SDK não pegar
        timeout: opcoes.timeoutMs,
        maxRetries: 0,
        signal: AbortSignal.timeout(opcoes.timeoutMs),
      })

      const u = resposta.usage
      const tokensEntrada = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0)
      const tokensSaida = u.output_tokens ?? 0

      if (resposta.stop_reason === 'refusal') {
        console.error('IA: recusa', resposta.stop_details?.category ?? null)
        return { ok: false, motivo: 'recusa', tokensEntrada, tokensSaida }
      }
      if (resposta.stop_reason !== 'end_turn' && resposta.stop_reason !== 'stop_sequence') {
        // max_tokens e outros: resposta cortada, não dá para confiar no JSON
        console.error('IA: parou por', resposta.stop_reason)
        return { ok: false, motivo: 'erro', tokensEntrada, tokensSaida }
      }
      const texto = resposta.content.find((b) => b.type === 'text')
      if (!texto || texto.type !== 'text') return { ok: false, motivo: 'erro', tokensEntrada, tokensSaida }
      try {
        return { ok: true, dados: JSON.parse(texto.text), tokensEntrada, tokensSaida }
      } catch {
        console.error('IA: resposta não é JSON')
        return { ok: false, motivo: 'erro', tokensEntrada, tokensSaida }
      }
    } catch (e) {
      if (e instanceof Anthropic.APIUserAbortError || e instanceof Anthropic.APIConnectionTimeoutError) {
        return { ok: false, motivo: 'tempo' }
      }
      if (e instanceof Anthropic.APIError) {
        console.error('IA: erro da API', e.status, e.message)
        // 429, 529 e 5xx: passageiro ('ocupado'); a fila devolve o post para tentar depois
        const falhaConta = falhaDaConta(e.status, e.message)
        return { ok: false, motivo: motivoDoErroHttp(e.status), ...(falhaConta ? { falhaDaConta: falhaConta } : {}) }
      }
      console.error('IA: erro', e)
      return { ok: false, motivo: 'erro' }
    }
  }
}

// ---------- Storage ----------

// URL assinada (válida por alguns minutos) para a IA ver a foto. null se o arquivo não existe.
export async function urlAssinada(db: SupabaseClient, bucket: string, path: string, segundos = 300): Promise<string | null> {
  const { data, error } = await db.storage.from(bucket).createSignedUrl(path, segundos)
  if (error || !data?.signedUrl) return null
  return data.signedUrl
}

const TIPOS_DE_IMAGEM = ['image/jpeg', 'image/png', 'image/webp']
const MAX_BYTES = 5 * 1024 * 1024

// Copia uma foto do Pexels/Pixabay/fal.ai (só dos servidores permitidos, ver hostPermitido) para a pasta do cliente no bucket marcas e devolve o CAMINHO no Storage
// ({uid}/banco/{origem}-{id}.jpg) — nunca a URL externa, que não pode virar foto_path. null se não deu.
export async function copiarExterna(
  db: SupabaseClient, clienteId: string, origem: 'pexels' | 'pixabay' | 'gerada', externa: Pick<Externa, 'id' | 'url'>,
): Promise<string | null> {
  try {
    const url = new URL(externa.url)
    if (url.protocol !== 'https:' || !hostPermitido(url.hostname)) return null
    if (!/^[\w-]+$/.test(externa.id)) return null
    const r = await fetch(url, { signal: AbortSignal.timeout(15_000) })
    const tipo = (r.headers.get('content-type') ?? '').split(';')[0].trim()
    if (!r.ok || !TIPOS_DE_IMAGEM.includes(tipo)) return null
    const bytes = new Uint8Array(await r.arrayBuffer())
    if (!bytes.length || bytes.length > MAX_BYTES) return null
    const path = `${clienteId}/banco/${origem}-${externa.id}.jpg`
    const { error } = await db.storage.from('marcas').upload(path, bytes, { contentType: tipo, upsert: true })
    if (error) { console.error('copiarExterna: upload', path, error); return null }
    return path
  } catch (e) {
    console.error('copiarExterna', origem, externa.id, e)
    return null
  }
}

// Copia uma foto do banco próprio ({ramo}/{arquivo}) para a pasta do cliente ({uid}/banco/banco-{arquivo}).
export async function copiarDoBanco(db: SupabaseClient, clienteId: string, pathNoBanco: string): Promise<string | null> {
  try {
    const arquivo = pathNoBanco.split('/').pop() ?? ''
    if (!/^[\w.-]+$/.test(arquivo) || arquivo.startsWith('.')) return null
    const { data, error } = await db.storage.from('banco').download(pathNoBanco)
    if (error || !data) { console.error('copiarDoBanco: download', pathNoBanco, error); return null }
    const path = `${clienteId}/banco/banco-${arquivo}`
    const up = await db.storage.from('marcas').upload(path, data, { contentType: data.type || 'image/jpeg', upsert: true })
    if (up.error) { console.error('copiarDoBanco: upload', path, up.error); return null }
    return path
  } catch (e) {
    console.error('copiarDoBanco', pathNoBanco, e)
    return null
  }
}

// ---------- Uso (limite e custo) ----------

export const registrarUso = (db: SupabaseClient) => async (r: RegistroUso): Promise<void> => {
  const { error } = await db.from('uso_ia').insert({
    cliente_id: r.clienteId, tipo: r.tipo, tokens_entrada: r.tokensEntrada, tokens_saida: r.tokensSaida, custo_usd: r.custoUsd,
    falha: r.falha,
  })
  if (error) throw error
}

// R$ que restam da cota do cliente no mês (null = sem limite). O numeric do Postgres chega como texto.
// Lança erro se o banco falhar (comLimiteEUso então não chama a IA).
export const restanteNoMes = (db: SupabaseClient) => async (clienteId: string): Promise<number | null> => {
  const { data, error } = await db.rpc('ia_restante_brl', { p_cliente: clienteId })
  if (error) throw error
  if (data === null || data === undefined) return null
  const n = Number(data)
  if (!Number.isFinite(n)) throw new Error('ia_restante_brl devolveu um valor inválido') // falha fechada
  return n
}

// ---------- Pexels e Pixabay ----------
// Devolvem candidatas com a URL de uma imagem de tamanho médio. Sem chave ou com erro: [] (a fonte fica de fora).

const POR_PAGINA = 15

export function criarBuscarPexels(apiKey: string | undefined, porPagina = POR_PAGINA): (tema: string, idioma?: 'pt' | 'en') => Promise<Externa[]> {
  return async (tema, idioma = 'pt') => {
    if (!apiKey || !tema.trim()) return []
    try {
      const u = new URL('https://api.pexels.com/v1/search')
      u.searchParams.set('query', tema.trim())
      u.searchParams.set('per_page', String(porPagina))
      u.searchParams.set('locale', idioma === 'en' ? 'en-US' : 'pt-BR')
      const r = await fetch(u, { headers: { Authorization: apiKey }, signal: AbortSignal.timeout(10_000) })
      if (!r.ok) { console.error('Pexels', r.status); return [] }
      const corpo = await r.json() as { photos?: { id: number, photographer?: string, alt?: string, src?: { large?: string } }[] }
      return (corpo.photos ?? []).filter((f) => f.src?.large).map((f) => ({
        id: String(f.id), url: f.src!.large!, autor: f.photographer ?? '',
        ...(f.alt ? { descricao: f.alt } : {}),
      }))
    } catch (e) {
      console.error('Pexels', e)
      return []
    }
  }
}

export function criarBuscarPixabay(apiKey: string | undefined, porPagina = POR_PAGINA): (tema: string, idioma?: 'pt' | 'en') => Promise<Externa[]> {
  return async (tema, idioma = 'pt') => {
    if (!apiKey || !tema.trim()) return []
    try {
      const u = new URL('https://pixabay.com/api/')
      u.searchParams.set('key', apiKey)
      u.searchParams.set('q', tema.trim().slice(0, 100))
      u.searchParams.set('image_type', 'photo')
      u.searchParams.set('lang', idioma)
      u.searchParams.set('safesearch', 'true')
      u.searchParams.set('per_page', String(Math.max(3, porPagina)))
      const r = await fetch(u, { signal: AbortSignal.timeout(10_000) })
      if (!r.ok) { console.error('Pixabay', r.status); return [] }
      const corpo = await r.json() as { hits?: { id: number, user?: string, tags?: string, webformatURL?: string }[] }
      return (corpo.hits ?? []).filter((f) => f.webformatURL).map((f) => ({
        id: String(f.id), url: f.webformatURL!, autor: f.user ?? '',
        ...(f.tags ? { descricao: f.tags } : {}),
      }))
    } catch (e) {
      // a URL leva a chave: não registrar a URL
      console.error('Pixabay', e instanceof Error ? e.name : 'erro')
      return []
    }
  }
}

// ---------- fal.ai (imagem gerada) ----------
// Gera uma imagem com o FLUX schnell. Sem chave: null (nada é gerado). Nunca lança erro: a fila não captura,
// e uma exceção faria o post desistir. A chave nunca vai para o log.
export function criarGerarImagem(apiKey: string | undefined) {
  if (!apiKey) return null
  return async (prompt: string, formato: 'feed' | 'vertical', timeoutMs: number) => {
    try {
      const r = await fetch('https://fal.run/fal-ai/flux/schnell', {
        method: 'POST',
        headers: { Authorization: `Key ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(corpoFal(prompt, formato)),
        signal: AbortSignal.timeout(timeoutMs),
      })
      if (!r.ok) { console.error('fal.ai', r.status); return null }
      const g = lerRespostaFal(await r.json(), formato)
      return g ? { id: crypto.randomUUID(), ...g } : null
    } catch (e) {
      console.error('fal.ai', e instanceof Error ? e.name : 'erro')
      return null
    }
  }
}
