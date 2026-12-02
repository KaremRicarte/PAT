// Perfil de criadora: nicho do negócio, chave das ideias (só o admin liga) e ideias por nicho.
import { servico, novoCliente, novaAdmin, limpar, criados } from './ajuda.js'

afterEach(() => limpar(criados.splice(0)))
// cliente liberado (ativo e sem senha provisória): a política de negocios só deixa gravar assimconst liberado = async () => {  const a = await novoCliente()  const r = await servico().from('clientes').update({ senha_provisoria: false }).eq('id', a.id)  if (r.error) throw r.error  return a}

// cliente liberado (ativo e sem senha provisória): a política de negocios só deixa gravar assim
const liberado = async () => {
  const a = await novoCliente()
  const r = await servico().from('clientes').update({ senha_provisoria: false }).eq('id', a.id)
  if (r.error) throw r.error
  return a
}

// o negócio nasce no painel (administração); o cliente só altera as escolhas dele, como o nicho
const comNegocio = async () => {
  const a = await liberado()
  const r = await servico().from('negocios').insert({ cliente_id: a.id, nome: 'Perfil Teste' })
  if (r.error) throw r.error
  return a
}
const grava = (a, nicho) => a.db.from('negocios').update({ nicho }).eq('cliente_id', a.id).select('nicho')

test('cliente grava o nicho do negócio e lê de volta', async () => {
  const a = await comNegocio()
  const { data, error } = await grava(a, 'Autoestima feminina')
  expect(error).toBeNull()
  expect(data).toEqual([{ nicho: 'Autoestima feminina' }])
  const lido = await a.db.from('negocios').select('nicho').eq('cliente_id', a.id).single()
  expect(lido.data.nicho).toBe('Autoestima feminina')
})

test('nicho com 1 ou 61 caracteres é recusado; 2 e 60 passam', async () => {
  const a = await comNegocio()
  for (const ruim of ['a', 'a'.repeat(61), ' a ']) expect((await grava(a, ruim)).error).not.toBeNull()
  expect((await grava(a, 'ab')).error).toBeNull()
  expect((await grava(a, 'a'.repeat(60))).error).toBeNull()
})

test('cliente não liga a própria chave ideias_sem_ia; o admin liga', async () => {
  const a = await novoCliente(), adm = await novaAdmin(), s = servico()
  const ler = async () => (await s.from('clientes').select('ideias_sem_ia').eq('id', a.id).single()).data.ideias_sem_ia
  expect(await ler()).toBe(false)
  await a.db.from('clientes').update({ ideias_sem_ia: true }).eq('id', a.id)
  expect(await ler()).toBe(false)
  const r = await adm.db.from('clientes').update({ ideias_sem_ia: true }).eq('id', a.id)
  expect(r.error).toBeNull()
  expect(await ler()).toBe(true)
  const lido = await a.db.from('clientes').select('ideias_sem_ia').eq('id', a.id).single()
  expect(lido.data.ideias_sem_ia).toBe(true)
})

test('ideias aceitam nicho', async () => {
  const s = servico()
  const id = `teste-nicho-${Date.now()}`
  const r = await s.from('ideias').insert({
    id, ramo: 'criadora', nicho: 'autoestima feminina', categoria: 'c', subcategoria: 's', tema: 't', titulo: 'T',
    formato: 'estatico', objetivo: 'o', etapa_funil: 'topo', publico: 'p', gancho: 'g', conteudo: 'c', conexao: 'x', convite: 'v',
  })
  try {
    expect(r.error).toBeNull()
    const { data } = await s.from('ideias').select('nicho').eq('id', id).single()
    expect(data.nicho).toBe('autoestima feminina')
  } finally {
    await s.from('ideias').delete().eq('id', id)
  }
})
