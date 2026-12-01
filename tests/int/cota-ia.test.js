// Cota de IA em R$: cotação do dólar, custo congelado em R$, saldo do mês e RPCs do painel.
import { servico, novoCliente, novaAdmin, limpar, criados } from './ajuda.js'

const s = servico()
const hojeSP = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const anoMesSP = () => hojeSP().slice(0, 7)
const emMin = (m) => new Date(Date.now() + m * 60000).toISOString()

let fila = [] // clientes cujos uso_ia apagar no fim
let configAntes = null // config_ia como estava (restaurada no fim)
let cotacaoInserida = null // dia da cotação de teste, só se o banco não tinha nenhuma
let amb = {} // cotação, acréscimo, cota padrão e o fator de conversão reais do banco

beforeAll(async () => {
  configAntes = (await s.from('config_ia').select('*').eq('id', 1).single()).data
  let cot = (await s.from('cotacoes').select('dia, usd_brl').order('dia', { ascending: false }).limit(1)).data?.[0]
  if (!cot) { // banco sem cotação: uma de um dia passado, removida no fim
    cotacaoInserida = '2020-01-01'
    const r = await s.from('cotacoes').insert({ dia: cotacaoInserida, usd_brl: 5 })
    if (r.error) throw r.error
    cot = { dia: cotacaoInserida, usd_brl: 5 }
  }
  const cfg = (await s.from('config_ia').select('acrescimo_cartao_pct, cota_padrao_brl').eq('id', 1).single()).data
  amb = { cot: Number(cot.usd_brl), acr: Number(cfg.acrescimo_cartao_pct), cotaPadrao: Number(cfg.cota_padrao_brl) }
  amb.fator = amb.cot * (1 + amb.acr / 100)
})

afterAll(async () => {
  if (cotacaoInserida) await s.from('cotacoes').delete().eq('dia', cotacaoInserida)
  if (configAntes) await s.from('config_ia').update(configAntes).eq('id', 1)
})

afterEach(async () => {
  for (const id of fila) await s.from('uso_ia').delete().eq('cliente_id', id)
  fila = []
  await limpar(criados.splice(0))
})

const cliente = async (dados) => { const c = await novoCliente(dados); fila.push(c.id); return c }
const uso = async (cliente_id, extra = {}) => {
  const r = await s.from('uso_ia').insert({ cliente_id, tipo: 'post', custo_usd: 1, ...extra }).select().single()
  if (r.error) throw r.error
  return r.data
}
// o gatilho sempre calcula custo_brl no insert; para fixar um valor, atualiza depois
const usoBrl = async (cliente_id, custo_brl, extra = {}) => {
  const u = await uso(cliente_id, extra)
  const r = await s.from('uso_ia').update({ custo_brl }).eq('id', u.id)
  if (r.error) throw r.error
  return u
}
const restante = async (id) => { const r = await s.rpc('ia_restante_brl', { p_cliente: id }); if (r.error) throw r.error; return r.data }

test('uso registrado recebe cotacao e custo_brl com o acréscimo', async () => {
  const a = await cliente()
  const u = await uso(a.id, { custo_usd: 1 })
  expect(Number(u.cotacao)).toBe(amb.cot)
  expect(Number(u.custo_brl)).toBeCloseTo(amb.fator, 4)
})

test('ia_restante_brl: cota 25 menos o gasto do mês', async () => {
  const a = await cliente()
  await uso(a.id); await uso(a.id)
  expect(Number(await restante(a.id))).toBeCloseTo(amb.cotaPadrao - 2 * amb.fator, 2)
})

test('ia_restante_brl: conta de teste é null', async () => {
  const a = await cliente({ teste: true })
  await usoBrl(a.id, 5)
  expect(await restante(a.id)).toBeNull()
})

test('ia_restante_brl: uso antes de teste_fim não conta', async () => {
  const a = await cliente({ teste: true }), adm = await novaAdmin()
  await usoBrl(a.id, 5)
  await adm.db.from('clientes').update({ teste: false }).eq('id', a.id)
  expect(Number(await restante(a.id))).toBe(amb.cotaPadrao)
  await usoBrl(a.id, 5)
  expect(Number(await restante(a.id))).toBe(amb.cotaPadrao - 5)
})

test('ia_restante_brl: uso sem custo_brl usa a última cotação', async () => {
  const a = await cliente()
  const u = await uso(a.id, { custo_usd: 1 })
  expect((await s.from('uso_ia').update({ custo_brl: null, cotacao: null }).eq('id', u.id)).error).toBeNull()
  expect(Number(await restante(a.id))).toBeCloseTo(amb.cotaPadrao - amb.fator, 2)
})

test('cliente novo ganha cotas_ia com a cota padrão', async () => {
  const a = await cliente()
  const { data: cfg } = await s.from('config_ia').select('cota_padrao_brl').eq('id', 1).single()
  const { data } = await s.from('cotas_ia').select('cota_brl').eq('cliente_id', a.id).single()
  expect(Number(data.cota_brl)).toBe(Number(cfg.cota_padrao_brl))
})

test('ia_do_mes_esgotada: true com gasto >= cota, false antes', async () => {
  const a = await cliente()
  expect((await s.from('cotas_ia').update({ cota_brl: 25 }).eq('cliente_id', a.id)).error).toBeNull()
  await usoBrl(a.id, 24)
  expect((await a.db.rpc('ia_do_mes_esgotada')).data).toBe(false)
  await usoBrl(a.id, 1)
  expect((await a.db.rpc('ia_do_mes_esgotada')).data).toBe(true)
})

test('marcar_aviso_cota_visto grava o ano-mês atual', async () => {
  const a = await cliente()
  const r = await a.db.rpc('marcar_aviso_cota_visto')
  expect(r.error).toBeNull()
  const { data } = await s.from('clientes').select('aviso_cota_visto').eq('id', a.id).single()
  expect(data.aviso_cota_visto).toBe(anoMesSP())
})

test('cliente não lê cotas_ia, config_ia nem cotacoes, e as RPCs do admin não devolvem nada para ele', async () => {
  const a = await cliente()
  for (const t of ['cotas_ia', 'config_ia', 'cotacoes']) {
    const r = await a.db.from(t).select('*')
    expect(r.data ?? []).toEqual([])
  }
  const p = await a.db.rpc('ia_parada')
  expect(p.data ?? []).toEqual([])
  const f = await a.db.rpc('recolocar_na_fila')
  expect(f.error || !f.data).toBeTruthy()
  const g = await a.db.rpc('gasto_anthropic_desde', { p_desde: '2020-01-01T00:00:00Z' })
  expect(g.error || !g.data).toBeTruthy()
})

test('ia_parada: 5 falhas seguidas devolvem desde e credito; um sucesso depois some', async () => {
  const a = await cliente(), adm = await novaAdmin()
  const t = [1, 2, 3, 4, 5].map(emMin)
  for (let i = 0; i < 4; i++) await uso(a.id, { criado_em: t[i], falha: 'conta' })
  await uso(a.id, { criado_em: t[4], falha: 'credito' })
  const r = await adm.db.rpc('ia_parada')
  expect(r.error).toBeNull()
  expect(r.data).toHaveLength(1)
  expect(new Date(r.data[0].desde).getTime()).toBe(new Date(t[0]).getTime())
  expect(r.data[0].credito).toBe(true)
  expect(typeof r.data[0].posts).toBe('number')
  await uso(a.id, { criado_em: emMin(6) })
  expect((await adm.db.rpc('ia_parada')).data).toEqual([])
})

test('recolocar_na_fila põe de volta só os desistiu de modelo, não postados, de hoje em diante', async () => {
  const a = await cliente(), adm = await novaAdmin()
  // posts reais já desistidos: guardados para voltar ao estado de antes (a RPC age em todo o banco)
  const antes = (await s.from('posts').select('id').eq('ia_estado', 'desistiu').eq('origem', 'modelo').is('postado_em', null)
    .gte('data', hojeSP()).in('estado', ['gerado', 'reprovado'])).data.map((p) => p.id)
  const { data: m } = await s.from('meses').insert({ cliente_id: a.id, ano_mes: '2026-12', estrategia: 'vender', origem: 'modelo' }).select('id').single()
  const futuro = new Date(Date.now() + 3 * 86400000).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
  const base = { mes_id: m.id, rede: 'instagram', tipo: 'feed', formato: 'arte', pilar: 'aprox', titulo: 'T', legenda: 'L', horario: '07:00' }
  const { data: ps, error } = await s.from('posts').insert([
    { ...base, data: futuro, ordem: 0 }, // volta
    { ...base, data: futuro, ordem: 1 }, // origem ia
    { ...base, data: '2020-01-01', ordem: 2 }, // passado
    { ...base, data: futuro, ordem: 3 }, // postado
  ]).select('id,ordem')
  expect(error).toBeNull()
  const id = (o) => ps.find((p) => p.ordem === o).id
  await s.from('posts').update({ origem: 'ia' }).eq('id', id(1))
  await s.from('posts').update({ postado_em: new Date().toISOString() }).eq('id', id(3))
  await s.from('posts').update({ ia_estado: 'desistiu' }).eq('mes_id', m.id)
  const r = await adm.db.rpc('recolocar_na_fila')
  if (antes.length) await s.from('posts').update({ ia_estado: 'desistiu' }).in('id', antes)
  expect(r.error).toBeNull()
  expect(r.data).toBeGreaterThanOrEqual(1)
  const { data: depois } = await s.from('posts').select('id,ia_estado').eq('mes_id', m.id)
  const est = (o) => depois.find((p) => p.id === id(o)).ia_estado
  expect([est(0), est(1), est(2), est(3)]).toEqual(['fila', 'desistiu', 'desistiu', 'desistiu'])
})

test('preencher_custo_brl preenche os nulos', async () => {
  const a = await cliente()
  const u = await uso(a.id, { custo_usd: 2 })
  await s.from('uso_ia').update({ custo_brl: null, cotacao: null }).eq('id', u.id)
  const r = await s.rpc('preencher_custo_brl')
  expect(r.error).toBeNull()
  expect(r.data).toBeGreaterThanOrEqual(1)
  const { data } = await s.from('uso_ia').select('cotacao,custo_brl').eq('id', u.id).single()
  expect(Number(data.cotacao)).toBe(amb.cot)
  expect(Number(data.custo_brl)).toBeCloseTo(2 * amb.fator, 3)
})
