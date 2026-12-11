import { servico, novoCliente, novaAdmin, limpar, criados } from './ajuda.js'

afterEach(() => limpar(criados.splice(0)))

// Cria um mês com 1 post para o cliente (chave de serviço) e devolve o id do post.
async function novoPost(cliente) {
  const s = servico()
  const r = await s.rpc('criar_mes', {
    p_cliente: cliente.id, p_ano_mes: '2026-12', p_estrategia: 'vender', p_origem: 'modelo',
    p_posts: [{
      data: '2026-12-02', rede: 'instagram', tipo: 'feed', formato: 'arte', pilar: 'demo',
      titulo: 'Título', legenda: 'Legenda', hashtags: ['#a'], horario: '19:00', roteiro: null, produto_id: null, ordem: 0,
    }],
  })
  if (r.error) throw r.error
  const { data, error } = await s.from('posts').select('id').eq('mes_id', r.data).single()
  if (error) throw error
  return data.id
}

const base = { motivo: 'incompleta', acao: 'gerar' }

test('cliente insere reprovação do próprio post', async () => {
  const a = await novoCliente({ senha_provisoria: false })
  const post = await novoPost(a)
  const r = await a.db.from('reprovacoes').insert({ ...base, post_id: post, titulo: 'Título' })
  expect(r.error).toBeNull()
  const { data } = await a.db.from('reprovacoes').select('cliente_id, post_id, motivo')
  expect(data).toEqual([{ cliente_id: a.id, post_id: post, motivo: 'incompleta' }])
})

test('cliente não insere reprovação de post de outro cliente', async () => {
  const a = await novoCliente({ senha_provisoria: false }), b = await novoCliente({ senha_provisoria: false })
  const postB = await novoPost(b)
  const r = await a.db.from('reprovacoes').insert({ ...base, post_id: postB })
  expect(r.error?.code).toBe('42501')
})

test('cliente não insere com cliente_id de outro', async () => {
  const a = await novoCliente({ senha_provisoria: false }), b = await novoCliente({ senha_provisoria: false })
  const r = await a.db.from('reprovacoes').insert({ ...base, cliente_id: b.id })
  expect(r.error?.code).toBe('42501')
})

test('cliente não lê reprovações de outro cliente', async () => {
  const a = await novoCliente({ senha_provisoria: false }), b = await novoCliente({ senha_provisoria: false })
  expect((await servico().from('reprovacoes').insert({ ...base, cliente_id: b.id })).error).toBeNull()
  expect((await a.db.from('reprovacoes').select('*')).data).toEqual([])
})

test('admin lê todas', async () => {
  const a = await novoCliente({ senha_provisoria: false }), b = await novoCliente({ senha_provisoria: false })
  const adm = await novaAdmin()
  expect((await a.db.from('reprovacoes').insert(base)).error).toBeNull()
  expect((await b.db.from('reprovacoes').insert({ ...base, motivo: 'imagem' })).error).toBeNull()
  const { data } = await adm.db.from('reprovacoes').select('cliente_id').in('cliente_id', [a.id, b.id])
  expect(data.map((x) => x.cliente_id).sort()).toEqual([a.id, b.id].sort())
})

test('detalhe com 301 caracteres é recusado e motivo desconhecido também', async () => {
  const a = await novoCliente({ senha_provisoria: false })
  expect((await a.db.from('reprovacoes').insert({ ...base, detalhe: 'x'.repeat(300) })).error).toBeNull()
  expect((await a.db.from('reprovacoes').insert({ ...base, detalhe: 'x'.repeat(301) })).error).not.toBeNull()
  expect((await a.db.from('reprovacoes').insert({ ...base, motivo: 'xpto' })).error).not.toBeNull()
})

test('cliente não altera nem apaga', async () => {
  const a = await novoCliente({ senha_provisoria: false })
  expect((await a.db.from('reprovacoes').insert(base)).error).toBeNull()
  await a.db.from('reprovacoes').update({ motivo: 'outro' }).eq('cliente_id', a.id)
  await a.db.from('reprovacoes').delete().eq('cliente_id', a.id)
  const { data } = await servico().from('reprovacoes').select('motivo').eq('cliente_id', a.id)
  expect(data).toEqual([{ motivo: 'incompleta' }])
})
