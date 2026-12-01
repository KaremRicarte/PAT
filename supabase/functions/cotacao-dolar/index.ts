// Função cotacao-dolar: busca a PTAX (venda) dos últimos 7 dias no Banco Central, guarda em `cotacoes` e preenche
// o custo em R$ dos usos ainda sem cotação. Chamada pelo pg_cron, sem usuário: só aceita o cabeçalho
// x-melhorar-secret igual ao segredo MELHORAR_POSTS_SECRET; qualquer outro -> 401.
// BCB fora do ar ou sem dados -> 200 com { dias: 0 }, sem apagar nada.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { hojeEmSaoPaulo } from '../_shared/modelos/calendario.ts'
import { lerPtax, urlPtax } from '../_shared/ia/ptax.ts'

const responder = (status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } })

const URL_PROJETO = Deno.env.get('SUPABASE_URL')!
const CHAVE = Deno.env.get('PAT_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const SEGREDO = Deno.env.get('MELHORAR_POSTS_SECRET') ?? ''

Deno.serve(async (req) => {
  if (req.method !== 'POST') return responder(405, { erro: 'Método não permitido.' })
  if (!SEGREDO || req.headers.get('x-melhorar-secret') !== SEGREDO) return responder(401, { erro: 'Não autorizado.' })

  let cotacoes: { dia: string, usd_brl: number }[] = []
  try {
    const r = await fetch(urlPtax(hojeEmSaoPaulo()), { signal: AbortSignal.timeout(15_000) })
    if (r.ok) cotacoes = lerPtax(await r.json())
    else console.error('PTAX', r.status)
  } catch (e) {
    console.error('PTAX', e instanceof Error ? e.name : 'erro')
  }
  if (!cotacoes.length) return responder(200, { dias: 0, preenchidos: 0 })

  const db = createClient(URL_PROJETO, CHAVE, { auth: { persistSession: false, autoRefreshToken: false } })
  const agora = new Date().toISOString()
  const { error } = await db.from('cotacoes').upsert(cotacoes.map((c) => ({ ...c, buscada_em: agora })), { onConflict: 'dia' })
  if (error) { console.error('cotacoes: upsert', error); return responder(500, { erro: 'Não consegui guardar as cotações.' }) }

  const { data, error: erroRpc } = await db.rpc('preencher_custo_brl')
  if (erroRpc) console.error('preencher_custo_brl', erroRpc)
  return responder(200, { dias: cotacoes.length, preenchidos: Number(data ?? 0) })
})
