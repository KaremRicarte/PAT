import { vi } from 'vitest'

vi.mock('../../app/src/comum.js', () => ({ aviso: vi.fn(), invocar: (sb, nome, o) => sb.functions.invoke(nome, o) }))
const { MOTIVOS, limparDetalhe, acoesDoMotivo, linhaDaReprovacao, gravarReprovacao } = await import('../../app/src/cliente/reprovacao.js')
const { gerarOutro } = await import('../../app/src/cliente/acoesPost.js')

test('os quatro motivos', () => {
  expect(MOTIVOS).toEqual(['incompleta', 'imagem', 'nicho', 'outro'])
})

test('acoesDoMotivo: imagem com como trocar leva a trocar a imagem', () => {
  expect(acoesDoMotivo('imagem', { podeTrocarImagem: true })).toEqual(['imagem', 'descartar'])
  expect(acoesDoMotivo('imagem', { podeTrocarImagem: false })).toEqual(['gerar', 'descartar'])
  for (const m of ['incompleta', 'nicho', 'outro']) {
    expect(acoesDoMotivo(m, { podeTrocarImagem: true })).toEqual(['gerar', 'descartar'])
  }
})

test('limparDetalhe: tira espaços, corta em 300 e vazio vira null', () => {
  expect(limparDetalhe('  ')).toBeNull()
  expect(limparDetalhe(null)).toBeNull()
  expect(limparDetalhe(undefined)).toBeNull()
  expect(limparDetalhe('a'.repeat(1000)).length).toBe(300)
  expect(limparDetalhe(' oi ')).toBe('oi')
})

const post = {
  id: 'p1', titulo: 'T', legenda: 'L', rede: 'instagram', tipo: 'feed', formato: 'arte', pilar: 'dica',
  origem: 'ideia', ideia_id: 'i1', foto_path: 'u/f.jpg', produto_id: 'pr1', estado: 'gerado',
}

test('linhaDaReprovacao: copia o retrato do post e só guarda o detalhe no motivo outro', () => {
  const linha = linhaDaReprovacao(post, { motivo: 'incompleta', detalhe: 'x', acao: 'gerar', ramo: 'criadora', nicho: 'autoestima' })
  expect(linha).toEqual({
    post_id: 'p1', motivo: 'incompleta', detalhe: null, acao: 'gerar', ramo: 'criadora', nicho: 'autoestima',
    rede: 'instagram', tipo: 'feed', formato: 'arte', pilar: 'dica', origem: 'ideia', ideia_id: 'i1',
    titulo: 'T', legenda: 'L', foto_path: 'u/f.jpg', produto_id: 'pr1',
  })
  expect(linhaDaReprovacao(post, { motivo: 'outro', detalhe: ' ficou estranho ', acao: 'descartar', ramo: 'a', nicho: 'b' }).detalhe).toBe('ficou estranho')
})

test('gravarReprovacao: insere em reprovacoes; erro vira sem conexão', async () => {
  const inseridos = []
  const sb = (error) => ({ from: (t) => ({ insert: async (l) => { inseridos.push({ t, l }); return { error } } }) })
  expect(await gravarReprovacao({ supabase: sb(null), linha: { motivo: 'nicho' } })).toEqual({ ok: true })
  expect(inseridos).toEqual([{ t: 'reprovacoes', l: { motivo: 'nicho' } }])
  vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(await gravarReprovacao({ supabase: sb({ message: 'x' }), linha: {} })).toEqual({ erro: 'Sem conexão. Tente de novo.' })
  expect(console.error).toHaveBeenCalled()
})

test('gerarOutro com motivo envia motivo (e detalhe só se vier)', async () => {
  const chamadas = []
  const supabase = { functions: { invoke: async (nome, o) => { chamadas.push({ nome, o }); return { data: { post: {} }, error: null } } } }
  await gerarOutro({ supabase, post: { id: 'q1' }, motivo: 'nicho' })
  await gerarOutro({ supabase, post: { id: 'q1' }, motivo: 'outro', detalhe: 'd' })
  await gerarOutro({ supabase, post: { id: 'q1' } })
  expect(chamadas.map((c) => c.o.body)).toEqual([
    { post_id: 'q1', motivo: 'nicho' }, { post_id: 'q1', motivo: 'outro', detalhe: 'd' }, { post_id: 'q1' }])
})

test('COLUNAS carrega todo campo do post que linhaDaReprovacao copia', async () => {
  const { COLUNAS } = await import('../../app/src/cliente/calendario.js')
  const lista = COLUNAS.split(',').map((c) => c.trim())
  for (const c of ['titulo', 'legenda', 'rede', 'tipo', 'formato', 'pilar', 'origem', 'ideia_id', 'foto_path', 'produto_id']) expect(lista).toContain(c)
})
