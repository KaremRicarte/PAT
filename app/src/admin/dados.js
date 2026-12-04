import supabase from '../supabase.js'
import { invocar } from '../comum.js'
import { t } from '../textos.js'
import { normalizarNicho } from '../../../supabase/functions/_shared/modelos/ideias.ts'
import { linhaNovaDoNegocio, caminhoDoLogo } from './negocio.js'

// Cada cliente vem com o negócio (nome, Instagram e logo) em c.negocio, ou null.
export async function listarClientes() {
  const [c, n, q, i] = await Promise.all([
    supabase.from('clientes')
      .select('id, nome, email, telefone, idioma, ramo, redes, frequencia, situacao, senha_provisoria, teste, teste_fim, ideias_sem_ia')
      .order('nome'),
    supabase.from('negocios').select('cliente_id, nome, insta, logo_path, nicho'),
    supabase.from('cotas_ia').select('cliente_id, cota_brl'),
    // ideias ativas da criadora, só o nicho (para contar por cliente)
    supabase.from('ideias').select('nicho').eq('ramo', 'criadora').eq('ativa', true),
  ])
  if (c.error) throw c.error
  if (n.error) throw n.error
  const porId = new Map(n.data.map((x) => [x.cliente_id, x]))
  // a cota é extra: se não carregar, a lista continua, mas sem cota própria e marcada cotasCarregadas: false
  if (q.error) console.error('cotas_ia', q.error)
  const cotasCarregadas = !q.error
  const cotas = new Map((q.data ?? []).map((x) => [x.cliente_id, x.cota_brl == null ? null : Number(x.cota_brl)]))
  // a contagem de ideias também é extra: sem ela, a linha do nicho da criadora mostra só o nicho
  if (i.error) console.error('ideias', i.error)
  const porNicho = new Map()
  for (const x of i.data ?? []) porNicho.set(x.nicho, (porNicho.get(x.nicho) ?? 0) + 1)
  return c.data.map((x) => {
    const negocio = porId.get(x.id) ?? null
    const extra = x.ramo === 'criadora'
      ? { ideiasAtivas: i.error ? null : (porNicho.get(normalizarNicho(negocio?.nicho)) ?? 0) } : {}
    return { ...x, negocio, cota_brl: cotas.get(x.id) ?? null, cotasCarregadas, ...extra }
  })
}

// Grava nome, Instagram e logo do negócio (dados já validados). cliente: { id, ramo, negocio }.
// Logo novo vai para um caminho novo (sem cache velho); o antigo é apagado depois de salvar.
export async function salvarNegocioDoAdmin(cliente, dados, logoBlob = null) {
  const marcas = supabase.storage.from('marcas')
  const antigo = cliente.negocio?.logo_path ?? null
  let logo_path = antigo
  if (logoBlob) {
    logo_path = caminhoDoLogo(cliente.id)
    const { error } = await marcas.upload(logo_path, logoBlob, { contentType: 'image/png' })
    if (error) return { erro: t('erro.geral') }
  }
  const agora = new Date().toISOString()
  const r = cliente.negocio
    ? await supabase.from('negocios').update({ ...dados, logo_path, atualizado_em: agora }).eq('cliente_id', cliente.id)
    : await supabase.from('negocios').insert(linhaNovaDoNegocio(cliente, dados, logo_path))
  if (r.error) {
    if (logoBlob) { try { await marcas.remove([logo_path]) } catch { /* melhor esforço */ } }
    return { erro: t('erro.geral') }
  }
  if (logoBlob && antigo) { try { await marcas.remove([antigo]) } catch { /* melhor esforço */ } }
  return {}
}

// Chama a função admin-clientes; quando o status não é 2xx, devolve { erro } com a mensagem do corpo.
async function chamarFuncao(body) {
  const { data, error } = await invocar(supabase, 'admin-clientes', { body })
  if (!error) return data
  try {
    const corpo = await error.context.json()
    return { erro: corpo.erro ?? t('erro.geral') }
  } catch {
    return { erro: t('erro.geral') }
  }
}

export const criarCliente = (dados) => chamarFuncao({ acao: 'criar', ...dados })

export const redefinirSenha = (id) => chamarFuncao({ acao: 'redefinir_senha', id })

export async function definirSituacao(id, situacao) {
  const { error } = await supabase.from('clientes').update({ situacao }).eq('id', id)
  return error ? { erro: t('erro.geral') } : {}
}

export async function definirRamo(id, ramo) {
  const { error } = await supabase.from('clientes').update({ ramo }).eq('id', id)
  return error ? { erro: t('erro.geral') } : {}
}

// Dias de post do cliente (plano): todos, seg_sab, uteis ou seg_sex.
export async function definirFrequencia(id, frequencia) {
  const { error } = await supabase.from('clientes').update({ frequencia }).eq('id', id)
  return error ? { erro: t('erro.geral') } : {}
}

// Conta de teste: IA e trocas sem limite e "Recomeçar o mês" no app.
export async function definirTeste(id, teste) {
  const { error } = await supabase.from('clientes').update({ teste }).eq('id', id)
  return error ? { erro: t('erro.geral') } : {}
}

// Chave "Usar o texto das ideias como está": só o admin altera (RLS clientes_admin_altera).
export async function definirIdeiasSemIa(id, ligado) {
  const { error } = await supabase.from('clientes').update({ ideias_sem_ia: ligado }).eq('id', id)
  return error ? { erro: t('erro.geral') } : {}
}

// Cota de IA do cliente em R$ por mês (a linha existe para todo cliente; 0 linhas alteradas é erro).
export async function definirCota(id, cota) {
  const { data, error } = await supabase.from('cotas_ia').update({ cota_brl: cota }).eq('cliente_id', id).select('cliente_id')
  return error || !data?.length ? { erro: t('erro.geral') } : {}
}

// Config da IA (acréscimo do cartão, cota padrão, saldo) e a cotação mais recente do dólar.
export async function carregarConfigIA() {
  const [c, q] = await Promise.all([
    supabase.from('config_ia').select('acrescimo_cartao_pct, cota_padrao_brl, saldo_informado_usd, saldo_informado_em').eq('id', 1).single(),
    supabase.from('cotacoes').select('dia, usd_brl').order('dia', { ascending: false }).limit(1),
  ])
  if (c.error) throw c.error
  const cot = q.error ? null : q.data?.[0] ?? null
  return {
    acrescimo: Number(c.data.acrescimo_cartao_pct),
    cotaPadrao: Number(c.data.cota_padrao_brl),
    saldoUsd: c.data.saldo_informado_usd == null ? null : Number(c.data.saldo_informado_usd),
    saldoEm: c.data.saldo_informado_em ?? null,
    cotacao: cot ? Number(cot.usd_brl) : null,
    cotacaoDia: cot?.dia ?? null,
  }
}

// Linhas de uso_ia do mês corrente (horário de São Paulo); o admin lê uso_ia pela política uso_ia_ler.
export async function carregarUsoDoMes(agora = new Date()) {
  const sp = new Date(agora.getTime() - 3 * 3600 * 1000) // São Paulo é UTC-3 (sem horário de verão)
  const inicio = `${sp.toISOString().slice(0, 7)}-01T00:00:00-03:00`
  const linhas = []
  for (let de = 0; ; de += 1000) { // o PostgREST devolve no máximo 1000 por vez
    const { data, error } = await supabase.from('uso_ia').select('cliente_id, custo_usd, custo_brl, tipo, criado_em')
      .gte('criado_em', inicio).order('id').range(de, de + 999)
    if (error) throw error
    linhas.push(...data)
    if (data.length < 1000) return linhas
  }
}

// Salva o acréscimo do cartão (%) e a cota padrão (R$) para cliente novo.
export async function salvarConfigIA({ acrescimo, cotaPadrao }) {
  const { data, error } = await supabase.from('config_ia')
    .update({ acrescimo_cartao_pct: acrescimo, cota_padrao_brl: cotaPadrao }).eq('id', 1).select('id')
  return error || !data?.length ? { erro: t('erro.geral') } : {}
}

// Saldo da Anthropic em US$, com a data e a hora de agora.
export async function informarSaldo(usd) {
  const { data, error } = await supabase.from('config_ia')
    .update({ saldo_informado_usd: usd, saldo_informado_em: new Date().toISOString() }).eq('id', 1).select('id')
  return error || !data?.length ? { erro: t('erro.geral') } : {}
}

// Faixa "IA parada": { desde, credito, posts } ou null quando a IA está bem.
export async function iaParada() {
  const { data, error } = await supabase.rpc('ia_parada')
  if (error) throw error
  const l = data?.[0]
  return l ? { desde: l.desde, credito: Boolean(l.credito), posts: Number(l.posts) } : null
}

// Põe de volta na fila os posts que desistiram da IA; devolve quantos foram.
export async function recolocarNaFila() {
  const { data, error } = await supabase.rpc('recolocar_na_fila')
  if (error) throw error
  return Number(data) || 0
}

// Gasto da Anthropic (sem imagens geradas) em US$ desde um instante; o numeric chega como texto.
export async function gastoAnthropicDesde(desde) {
  const { data, error } = await supabase.rpc('gasto_anthropic_desde', { p_desde: desde })
  if (error) throw error
  return Number(data) || 0
}

export async function definirRedes(id, redes) {
  const { error } = await supabase.from('clientes').update({ redes }).eq('id', id)
  return error ? { erro: t('erro.geral') } : {}
}

// ===== Banco de imagens =====
export async function listarBanco(ramo) {
  const { data, error } = await supabase.from('fotos_ia')
    .select('path, descricao, serve, motivo, nicho')
    .eq('origem', 'banco').eq('ramo', ramo).is('cliente_id', null).order('path')
  if (error) throw error
  return data
}

// Arquivos que já estão no bucket (inclusive os ainda sem linha em fotos_ia).
export async function listarArquivosDoBanco(ramo) {
  const { data, error } = await supabase.storage.from('banco').list(ramo, { limit: 1000 })
  if (error) throw error
  return (data ?? []).filter((f) => f.name && f.id).map((f) => `${ramo}/${f.name}`)
}

export async function enviarParaBanco(ramo, blob) {
  const caminho = `${ramo}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage.from('banco').upload(caminho, blob, { contentType: 'image/jpeg' })
  return error ? null : caminho
}

// A função aceita até 30 fotos por chamada.
// `nicho` só na criadora (o banco dela é dividido por nicho; a função exige).
export async function descreverBanco(paths, ramo, nicho) {
  for (let i = 0; i < paths.length; i += 30) {
    try { await invocar(supabase, 'descrever-fotos', { body: { paths: paths.slice(i, i + 30), ramo, ...(nicho ? { nicho } : {}) } }) } catch { /* segue sem descrição */ }
  }
}

export async function urlDaFoto(path) {
  const { data } = await supabase.storage.from('banco').createSignedUrl(path, 3600)
  return data?.signedUrl ?? null
}

export async function removerDoBanco(path) {
  const a = await supabase.storage.from('banco').remove([path])
  if (a.error) return { erro: t('erro.geral') }
  const b = await supabase.from('fotos_ia').delete().eq('path', path)
  return b.error ? { erro: t('erro.geral') } : {}
}
