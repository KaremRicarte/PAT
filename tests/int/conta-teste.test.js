// Conta de teste: só o admin liga; os contadores da IA zeram; recomecar_mes só apaga o mês da própria conta de teste.
import { servico, novoCliente, novaAdmin, limpar, criados } from './ajuda.js'

afterEach(() => limpar(criados.splice(0)))

const mes = async (clienteId, ano_mes = '2026-12') => {
  const s = servico()
  const { data, error } = await s.from('meses').insert({ cliente_id: clienteId, ano_mes, estrategia: 'vender', origem: 'modelo' }).select('id').single()
  if (error) throw error
  const r = await s.from('posts').insert({
    mes_id: data.id, data: `${ano_mes}-02`, rede: 'instagram', tipo: 'feed', formato: 'arte', pilar: 'aprox',
    titulo: 'Título', legenda: 'Legenda', horario: '07:00', ordem: 0,
  })
  if (r.error) throw r.error
  return data.id
}
const existe = async (mesId) => (await servico().from('meses').select('id').eq('id', mesId)).data.length === 1
const postsDo = async (mesId) => (await servico().from('posts').select('id').eq('mes_id', mesId)).data.length

test('cliente não liga a própria chave de teste', async () => {
  const a = await novoCliente()
  await a.db.from('clientes').update({ teste: true }).eq('id', a.id)
  const { data } = await servico().from('clientes').select('teste').eq('id', a.id).single()
  expect(data.teste).toBe(false)
})

test('cota da IA: conta de teste não tem limite e, ao desligar, recomeça cheia', async () => {
  const a = await novoCliente(), adm = await novaAdmin(), s = servico()
  const linha = { cliente_id: a.id, tipo: 'post', tokens_entrada: 1, tokens_saida: 1, custo_usd: 0.01 }
  expect((await s.from('uso_ia').insert([linha, linha, linha, { ...linha, tipo: 'gerada' }])).error).toBeNull()
  // numeric chega como texto (ou número): null = sem limite
  const restante = async () => {
    const { data, error } = await s.rpc('ia_restante_brl', { p_cliente: a.id })
    expect(error).toBeNull()
    return data === null ? null : Number(data)
  }
  const cheia = Number((await s.from('cotas_ia').select('cota_brl').eq('cliente_id', a.id).single()).data.cota_brl)
  expect(await restante()).toBeLessThan(cheia)
  await adm.db.from('clientes').update({ teste: true }).eq('id', a.id)
  expect(await restante()).toBeNull()
  await adm.db.from('clientes').update({ teste: false }).eq('id', a.id)
  // ao desligar, o uso feito no teste não conta: a conta volta como um cliente real que ainda não usou nada
  expect(await restante()).toBe(cheia)
  expect((await s.from('uso_ia').insert(linha)).error).toBeNull()
  expect(await restante()).toBeLessThan(cheia)
  await s.from('uso_ia').delete().eq('cliente_id', a.id)
})

test('recomecar_mes recusa conta comum', async () => {
  const a = await novoCliente()
  const m = await mes(a.id)
  const { data } = await a.db.rpc('recomecar_mes', { p_ano_mes: '2026-12' })
  expect(data).not.toBe(true)
  expect(await existe(m)).toBe(true)
})

test('recomecar_mes apaga só o mês da própria conta de teste', async () => {
  const a = await novoCliente({ teste: true }), b = await novoCliente({ teste: true })
  const ma = await mes(a.id), mb = await mes(b.id), outro = await mes(a.id, '2027-01')
  const { data, error } = await a.db.rpc('recomecar_mes', { p_ano_mes: '2026-12' })
  expect(error).toBeNull()
  expect(data).toBe(true)
  expect(await existe(ma)).toBe(false)
  expect(await postsDo(ma)).toBe(0)
  expect(await existe(mb)).toBe(true)
  expect(await existe(outro)).toBe(true)
})

test('recomecar_mes com mês inexistente devolve false', async () => {
  const a = await novoCliente({ teste: true })
  const m = await mes(a.id)
  const { data, error } = await a.db.rpc('recomecar_mes', { p_ano_mes: '2030-05' })
  expect(error).toBeNull()
  expect(data).toBe(false)
  expect(await existe(m)).toBe(true)
})
