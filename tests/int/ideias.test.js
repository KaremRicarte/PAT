// Banco de ideias: tabela só da administração, criar_mes grava as ideias do mês e o ideia_id de cada post.
import { servico, novoCliente, novaAdmin, limpar, criados } from './ajuda.js'

const s = servico()
const IDS = ['teste-ideia-1', 'teste-ideia-2']

const ideia = (id) => ({
  id, ramo: 'turismo', categoria: 'Dicas e informação', subcategoria: 'Bagagem', tema: 'Mala',
  titulo: `Ideia ${id}`, formato: 'carrossel', objetivo: 'Salvamentos', etapa_funil: 'topo', publico: 'Viajantes',
  gancho: 'Gancho', conteudo: 'Conteúdo', conexao: 'Conexão', convite: 'Convite', ativa: true,
})
const post = (ordem, ideia_id) => ({
  data: '2026-12-02', rede: ['instagram', 'facebook', 'tiktok'][ordem], tipo: 'feed', formato: 'arte', pilar: 'aprox',
  titulo: 'Título', legenda: 'Legenda', hashtags: ['#a'], horario: '19:00', roteiro: null,
  produto_id: null, ordem, ...(ideia_id ? { ideia_id } : {}),
})

const apagarIdeias = () => s.from('ideias').delete().in('id', IDS)

beforeAll(async () => {
  await apagarIdeias() // sobra de uma execução interrompida
  const r = await s.from('ideias').insert(IDS.map(ideia))
  if (r.error) throw r.error
})
afterAll(apagarIdeias)
afterEach(() => limpar(criados.splice(0)))

test('criar_mes grava meses.ideias e posts.ideia_id; apagar a ideia deixa o post sem ideia', async () => {
  const a = await novoCliente({ senha_provisoria: false, ramo: 'turismo' })
  const r = await s.rpc('criar_mes', {
    p_cliente: a.id, p_ano_mes: '2026-12', p_estrategia: 'tempo', p_origem: 'modelo',
    p_posts: [post(0, 'teste-ideia-1'), post(1, 'teste-ideia-2'), post(2)], p_ideias: IDS,
  })
  expect(r.error).toBeNull()
  const mes = await s.from('meses').select('ideias').eq('id', r.data).single()
  expect(mes.data.ideias).toEqual(IDS)
  const posts = await s.from('posts').select('ordem, ideia_id').eq('mes_id', r.data).order('ordem')
  expect(posts.data).toEqual([
    { ordem: 0, ideia_id: 'teste-ideia-1' }, { ordem: 1, ideia_id: 'teste-ideia-2' }, { ordem: 2, ideia_id: null },
  ])

  expect((await s.from('ideias').delete().eq('id', 'teste-ideia-2')).error).toBeNull()
  const depois = await s.from('posts').select('ordem, ideia_id').eq('mes_id', r.data).order('ordem')
  expect(depois.data.map((p) => p.ideia_id)).toEqual(['teste-ideia-1', null, null])
  expect((await s.from('ideias').insert(ideia('teste-ideia-2'))).error).toBeNull()
})

test('sem p_ideias, o mês fica com a lista vazia', async () => {
  const a = await novoCliente({ senha_provisoria: false })
  const r = await s.rpc('criar_mes', {
    p_cliente: a.id, p_ano_mes: '2026-12', p_estrategia: 'tempo', p_origem: 'modelo', p_posts: [post(0)],
  })
  expect(r.error).toBeNull()
  expect((await s.from('meses').select('ideias').eq('id', r.data).single()).data.ideias).toEqual([])
})

test('cliente comum não lê nem grava ideias; a administração lê', async () => {
  const a = await novoCliente({ senha_provisoria: false, ramo: 'turismo' }), adm = await novaAdmin()
  expect((await a.db.from('ideias').select('id').in('id', IDS)).data).toEqual([])
  expect((await a.db.from('ideias').insert(ideia('teste-ideia-x'))).error).not.toBeNull()
  const { data } = await adm.db.from('ideias').select('id').in('id', IDS).order('id')
  expect(data).toEqual(IDS.map((id) => ({ id })))
})

test('cliente não executa criar_mes com p_ideias', async () => {
  const a = await novoCliente({ senha_provisoria: false })
  const { error } = await a.db.rpc('criar_mes', {
    p_cliente: a.id, p_ano_mes: '2026-12', p_estrategia: 'tempo', p_origem: 'modelo', p_posts: [post(0)], p_ideias: IDS,
  })
  expect(error).not.toBeNull()
})

describe('ideias_do_meu_nicho', () => {
  const NIDS = ['teste-nicho-a', 'teste-nicho-b', 'teste-nicho-c', 'teste-nicho-d']
  const nicho = (id, extra) => ({ ...ideia(id), ramo: 'criadora', nicho: 'autoestima feminina', ...extra })
  const apagarNicho = () => s.from('ideias').delete().in('id', NIDS)
  const criadora = async (nichoTexto) => {
    const c = await novoCliente({ senha_provisoria: false, ramo: 'criadora' })
    const r = await s.from('negocios').insert({ cliente_id: c.id, nome: 'Criadora Teste', cor1: '#F2A21B', cor2: '#151925', nicho: nichoTexto })
    if (r.error) throw r.error
    return c
  }

  beforeAll(async () => {
    await apagarNicho()
    const r = await s.from('ideias').insert([
      nicho('teste-nicho-a', { sazonalidade: [3, 4] }),
      nicho('teste-nicho-b'),
      nicho('teste-nicho-c', { ativa: false }),
      nicho('teste-nicho-d', { nicho: 'moda' }),
    ])
    if (r.error) throw r.error
  })
  afterAll(apagarNicho)

  test('criadora recebe só as ideias ativas do seu nicho, sem os textos', async () => {
    const c = await criadora('Autoestima  Feminina')
    const { data, error } = await c.db.rpc('ideias_do_meu_nicho')
    expect(error).toBeNull()
    const meus = data.filter((i) => NIDS.includes(i.id)).sort((x, y) => x.id.localeCompare(y.id))
    expect(meus).toEqual([
      { id: 'teste-nicho-a', categoria: 'Dicas e informação', titulo: 'Ideia teste-nicho-a', formato: 'carrossel', sazonalidade: [3, 4], ultimo_uso: null },
      { id: 'teste-nicho-b', categoria: 'Dicas e informação', titulo: 'Ideia teste-nicho-b', formato: 'carrossel', sazonalidade: null, ultimo_uso: null },
    ])
  })

  test('a ideia usada em um mês volta com ultimo_uso', async () => {
    const c = await criadora('autoestima feminina')
    const r = await s.rpc('criar_mes', {
      p_cliente: c.id, p_ano_mes: '2026-12', p_estrategia: 'tempo', p_origem: 'modelo',
      p_posts: [post(0, 'teste-nicho-a')], p_ideias: ['teste-nicho-a'],
    })
    expect(r.error).toBeNull()
    const { data } = await c.db.rpc('ideias_do_meu_nicho')
    expect(data.find((i) => i.id === 'teste-nicho-a').ultimo_uso).toBe('2026-12')
    expect(data.find((i) => i.id === 'teste-nicho-b').ultimo_uso).toBeNull()
  })

  test('cliente de turismo recebe lista vazia', async () => {
    const c = await novoCliente({ senha_provisoria: false, ramo: 'turismo' })
    const { data, error } = await c.db.rpc('ideias_do_meu_nicho')
    expect(error).toBeNull()
    expect(data).toEqual([])
  })
})
