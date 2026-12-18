import { refazerPostsDoCliente, postsDoModo, type DepsRefazer, type PostQueFalta } from '../../supabase/functions/refazer-posts/acoes.ts'
import { refazerPosts } from '../../supabase/functions/_shared/modelos/refazer.ts'
import { gerarMes, type Pacote } from '../../supabase/functions/_shared/modelos/gerar.ts'
import type { Ideia } from '../../supabase/functions/_shared/modelos/ideias.ts'

const NEGOCIO = { nome: 'Viagens Teste', insta: null, tom: 'proximo' as const, horario: '19:00' }
const ANTIGOS = [{ id: 'p1', nome: 'Bonito', descricao: null, preco: null, preco_promo: null, pacote: { ativo: true } }]
const NOVOS = [
  { id: 'p2', nome: 'Gramado', descricao: null, preco: 2199, preco_promo: 1799, pacote: { ativo: true } },
  { id: 'p3', nome: 'Portugal', descricao: null, preco: null, preco_promo: null, pacote: { ativo: true } },
]
const pacote = (produtos: Pacote['produtos']): Pacote =>
  ({ ramo: 'turismo', estrategia: 'vender', anoMes: '2026-12', inicio: '2026-12-01', negocio: NEGOCIO, produtos })

// O mês "antigo", como se tivesse sido gerado com os itens de antes.
const mesAntigo = gerarMes(pacote(ANTIGOS))
const comoNoBanco = (extra: (i: number) => Partial<PostQueFalta> = () => ({})): PostQueFalta[] =>
  mesAntigo.map((p, i) => ({ id: `id${i}`, data: p.data, rede: p.rede, tipo: p.tipo, formato: p.formato, horario: '08:00',
    ordem: p.ordem, estado: 'gerado', postado_em: null, ano_mes: '2026-12', estrategia: 'vender', ...extra(i) }))

describe('refazerPosts', () => {
  test('cada lugar ganha o post dos itens novos e mantém data, rede, tipo, formato e horário', () => {
    const lugares = comoNoBanco()
    const novos = refazerPosts(pacote(NOVOS), lugares)
    expect(novos).toHaveLength(lugares.length)
    novos.forEach((n, i) => {
      expect(n).toMatchObject({ data: lugares[i].data, rede: lugares[i].rede, tipo: lugares[i].tipo,
        formato: lugares[i].formato, horario: '08:00', ordem: lugares[i].ordem })
      expect(n!.produto_id === null || ['p2', 'p3'].includes(n!.produto_id)).toBe(true)
    })
    // o post de oferta do Gramado aparece com o preço
    expect(novos.some((n) => n!.preco_de === 2199 && n!.preco_por === 1799)).toBe(true)
  })
  test('sem o lugar exato (mês gerado a partir do meio), usa a data mais próxima da mesma rede e tipo', () => {
    const feed = mesAntigo.find((p) => p.rede === 'instagram' && p.tipo === 'feed')!
    const [novo] = refazerPosts(pacote(NOVOS), [{ ...feed, data: '2026-12-31', horario: '08:00' }])
    expect(novo).toMatchObject({ data: '2026-12-31', rede: 'instagram', tipo: 'feed' })
  })
})

describe('postsDoModo', () => {
  const posts = [
    { data: '2026-12-01', estado: 'gerado', postado_em: null },
    { data: '2026-12-10', estado: 'gerado', postado_em: null },
    { data: '2026-12-10', estado: 'reprovado', postado_em: null },
    { data: '2026-12-10', estado: 'aprovado', postado_em: null },
    { data: '2026-12-10', estado: 'aprovado', postado_em: '2026-12-09T10:00:00Z' },
  ]
  test('não aprovados: pendentes e descartados de hoje em diante', () => {
    expect(postsDoModo(posts, 'nao_aprovados', '2026-12-05')).toEqual([posts[1], posts[2]])
  })
  test('todos: também os aprovados que faltam postar; nunca os postados nem os dias passados', () => {
    expect(postsDoModo(posts, 'todos', '2026-12-05')).toEqual([posts[1], posts[2], posts[3]])
  })
})

describe('refazerPostsDoCliente', () => {
  const falsos = (extra: Partial<DepsRefazer> = {}): DepsRefazer => ({
    cliente: async () => ({ id: 'c1', situacao: 'ativo', senha_provisoria: false, ramo: 'turismo' }),
    negocio: async () => NEGOCIO,
    produtos: async () => NOVOS,
    hoje: () => '2026-12-10', ideiasDoMes: async () => [],
    postsQueFaltam: async () => comoNoBanco((i) => (i % 3 === 0 ? { estado: 'aprovado' } : {})).filter((p) => p.data >= '2026-12-10'),
    gravar: vi.fn(async () => {}),
    ...extra,
  })

  test.each([
    ['sem cliente', { cliente: async () => null }],
    ['bloqueado', { cliente: async () => ({ id: 'c1', situacao: 'bloqueado', senha_provisoria: false, ramo: 'turismo' }) }],
  ])('%s → 403', async (_, extra) => {
    const deps = falsos(extra as Partial<DepsRefazer>)
    expect((await refazerPostsDoCliente({ modo: 'todos' }, deps)).status).toBe(403)
    expect(deps.gravar).not.toHaveBeenCalled()
  })
  test.each([[{}], [{ modo: 'tudo' }], [null]])('modo inválido %j → 400', async (entrada) => {
    expect(await refazerPostsDoCliente(entrada, falsos())).toEqual({ status: 400, corpo: { erro: 'Escolha o que refazer.' } })
  })
  test('sem itens → 400', async () => {
    expect((await refazerPostsDoCliente({ modo: 'todos' }, falsos({ produtos: async () => [] }))).status).toBe(400)
  })
  test('não aprovados: grava só os não aprovados, voltando a pendente e sem foto escolhida', async () => {
    const deps = falsos()
    const todos = await deps.postsQueFaltam('2026-12-10')
    const esperados = todos.filter((p) => p.estado !== 'aprovado').map((p) => p.id)
    const r = await refazerPostsDoCliente({ modo: 'nao_aprovados' }, deps)
    expect(r).toEqual({ status: 200, corpo: { refeitos: esperados.length } })
    const gravados = (deps.gravar as ReturnType<typeof vi.fn>).mock.calls[0][0]
    expect(gravados.map((m: { id: string }) => m.id)).toEqual(esperados)
    for (const m of gravados) expect(m.campos).toMatchObject({ estado: 'gerado', foto_path: null, sem_foto: false, origem: 'modelo', ia_estado: 'fila' })
    expect(gravados.every((m: { campos: { produto_id: string | null } }) => m.campos.produto_id !== 'p1')).toBe(true)
  })
  test('todos: grava também os aprovados', async () => {
    const deps = falsos()
    const total = (await deps.postsQueFaltam('2026-12-10')).length
    expect((await refazerPostsDoCliente({ modo: 'todos' }, deps)).corpo).toEqual({ refeitos: total })
  })
  test('nada para refazer: não grava', async () => {
    const deps = falsos({ postsQueFaltam: async () => [] })
    expect((await refazerPostsDoCliente({ modo: 'todos' }, deps)).corpo).toEqual({ refeitos: 0 })
    expect(deps.gravar).not.toHaveBeenCalled()
  })
})

describe('Refazer este post (só um)', () => {
  // o mês atual, gerado com Gramado em promoção para o Natal; o cliente corrige o preço promocional
  const ATUAIS: Pacote['produtos'] = [
    { id: 'p2', nome: 'Gramado', descricao: null, preco: 2199, preco_promo: 1799, promo_data: '2026-12-25', pacote: { ativo: true } },
    { id: 'p3', nome: 'Portugal', descricao: null, preco: 10299, preco_promo: null, pacote: { ativo: true } },
  ]
  const CORRIGIDOS = ATUAIS.map((p) => (p.id === 'p2' ? { ...p, preco_promo: 1599 } : p))
  const mes = gerarMes(pacote(ATUAIS))
  const noBanco: PostQueFalta[] = mes.map((p, i) => ({ id: `x${i}`, data: p.data, rede: p.rede, tipo: p.tipo, formato: p.formato,
    horario: '08:00', ordem: p.ordem, estado: 'aprovado', postado_em: null, ano_mes: '2026-12', estrategia: 'vender',
    produto_id: p.produto_id, pilar: p.pilar, ocasiao: p.ocasiao, foto_path: p.produto_id ? 'c1/produtos/p2/a.jpg' : null, sem_foto: false }))
  const deps = (extra: Partial<DepsRefazer> = {}): DepsRefazer => ({
    cliente: async () => ({ id: 'c1', situacao: 'ativo', senha_provisoria: false, ramo: 'turismo' }),
    negocio: async () => NEGOCIO, produtos: async () => CORRIGIDOS, hoje: () => '2026-12-01', ideiasDoMes: async () => [],
    postsQueFaltam: async () => noBanco, gravar: vi.fn(async () => {}), ...extra,
  })

  test('refaz só o post escolhido, com o preço corrigido, o mesmo item e a mesma fase da data', async () => {
    const i = mes.findIndex((p) => p.rede === 'instagram' && p.tipo === 'feed' && p.ocasiao?.fase === 'aquecimento')
    const d = deps()
    expect(await refazerPostsDoCliente({ post_id: '00000000-0000-4000-8000-00000000000' + 'a' }, d)).toMatchObject({ status: 404 })
    const id = '11111111-1111-4111-8111-111111111111'
    const d2 = deps({ postsQueFaltam: async () => noBanco.map((p, j) => (j === i ? { ...p, id } : p)) })
    expect(await refazerPostsDoCliente({ post_id: id }, d2)).toEqual({ status: 200, corpo: { refeitos: 1 } })
    const [[mudancas]] = (d2.gravar as ReturnType<typeof vi.fn>).mock.calls
    expect(mudancas).toHaveLength(1)
    expect(mudancas[0].id).toBe(id)
    expect(mudancas[0].campos).toMatchObject({ produto_id: 'p2', preco_de: 2199, preco_por: 1599, ocasiao: { nome: 'Natal', fase: 'aquecimento' },
      estado: 'gerado', origem: 'modelo', ia_estado: 'fila', foto_path: 'c1/produtos/p2/a.jpg' })
    expect(mudancas[0].campos.legenda).toContain('de R$ 2.199 por R$ 1.599')
  })
  test('post que já foi postado ou de dia passado (fora dos que faltam) → 404, nada gravado', async () => {
    const d = deps({ postsQueFaltam: async () => [] })
    const r = await refazerPostsDoCliente({ post_id: '11111111-1111-4111-8111-111111111111' }, d)
    expect(r.status).toBe(404)
    expect(d.gravar).not.toHaveBeenCalled()
  })
  test('id inválido → 404', async () => {
    expect((await refazerPostsDoCliente({ post_id: 'abc' }, deps())).status).toBe(404)
  })
})

describe('Refazer com versão nova: foto escolhida e o dia inteiro', () => {
  const ITENS: Pacote['produtos'] = [
    { id: 'p2', nome: 'Gramado', descricao: null, preco: 2199, preco_promo: 1799, promo_data: '2026-12-25', pacote: { ativo: true } },
    { id: 'p3', nome: 'Portugal', descricao: null, preco: 10299, preco_promo: null, pacote: { ativo: true } },
  ]
  const mes = gerarMes(pacote(ITENS))
  const ID = '11111111-1111-4111-8111-111111111111'
  // o dia com mais posts; o primeiro dele é o post clicado
  const contagem = new Map<string, number>()
  for (const p of mes) contagem.set(p.data, (contagem.get(p.data) ?? 0) + 1)
  const DIA = [...contagem].sort((a, b) => b[1] - a[1])[0][0]
  const noBanco: PostQueFalta[] = mes.map((p, i) => ({ id: `x${i}`, data: p.data, rede: p.rede, tipo: p.tipo, formato: p.formato,
    horario: '08:00', ordem: p.ordem, estado: 'aprovado', postado_em: null, ano_mes: '2026-12', estrategia: 'vender',
    titulo: `Título ${i}`, produto_id: p.produto_id, pilar: p.pilar, ocasiao: p.ocasiao,
    foto_path: p.produto_id ? `c1/produtos/${p.produto_id}/f${i}.jpg` : `c1/banco/g${i}.jpg`, sem_foto: false }))
  const iClicado = noBanco.findIndex((p) => p.data === DIA)
  noBanco[iClicado] = { ...noBanco[iClicado], id: ID }
  // um post geral (sem item) no mesmo dia, com imagem do banco
  const iGeral = noBanco.findIndex((p, j) => p.data === DIA && j !== iClicado)
  noBanco[iGeral] = { ...noBanco[iGeral], produto_id: null, foto_path: 'c1/banco/geral.jpg' }
  const doDia = noBanco.filter((p) => p.data === DIA)
  const deps = (extra: Partial<DepsRefazer> = {}): DepsRefazer => ({
    cliente: async () => ({ id: 'c1', situacao: 'ativo', senha_provisoria: false, ramo: 'turismo' }),
    negocio: async () => NEGOCIO, produtos: async () => ITENS, hoje: () => '2026-12-01', ideiasDoMes: async () => [],
    postsQueFaltam: async () => noBanco, gravar: vi.fn(async () => {}), marcarUsadas: vi.fn(async () => {}), ...extra,
  })
  const gravados = (d: DepsRefazer) => (d.gravar as ReturnType<typeof vi.fn>).mock.calls[0][0] as { id: string, campos: Record<string, unknown> }[]

  test('dia: refaz os posts do mesmo dia que faltam, com titulo_anterior, e volta para "para aprovar"', async () => {
    expect(doDia.length).toBeGreaterThan(1)
    const d = deps()
    expect(await refazerPostsDoCliente({ post_id: ID, dia: true }, d)).toEqual({ status: 200, corpo: { refeitos: doDia.length } })
    const g = gravados(d)
    expect(g.map((x) => x.id).sort()).toEqual(doDia.map((p) => p.id).sort())
    for (const x of g) {
      const antes = doDia.find((p) => p.id === x.id)!
      expect(x.campos).toMatchObject({ titulo_anterior: antes.titulo, estado: 'gerado', origem: 'modelo', ia_estado: 'fila' })
    }
  })
  test('foto escolhida vai para o post clicado; os outros do dia ficam sem foto e as fotos antigas são marcadas como usadas', async () => {
    const d = deps()
    await refazerPostsDoCliente({ post_id: ID, dia: true, foto_path: 'c1/produtos/p2/nova.jpg' }, d)
    const g = gravados(d)
    expect(g.find((x) => x.id === ID)!.campos.foto_path).toBe('c1/produtos/p2/nova.jpg')
    for (const x of g.filter((y) => y.id !== ID)) expect(x.campos.foto_path).toBeNull()
    const marcadas = (d.marcarUsadas as ReturnType<typeof vi.fn>).mock.calls[0][0] as string[]
    expect(marcadas.sort()).toEqual([...doDia.map((p) => p.foto_path!), 'c1/produtos/p2/nova.jpg'].sort())
  })
  test('manter a foto (sem foto_path): o post clicado mantém a foto e não marca o uso dela', async () => {
    const d = deps()
    await refazerPostsDoCliente({ post_id: ID }, d)
    const g = gravados(d)
    expect(g).toHaveLength(1)
    expect(g[0].campos).toMatchObject({ foto_path: noBanco[iClicado].foto_path, titulo_anterior: noBanco[iClicado].titulo })
    expect(d.marcarUsadas).not.toHaveBeenCalled()
  })
  test('foto de outro cliente: 400 Foto inválida.', async () => {
    const d = deps()
    expect(await refazerPostsDoCliente({ post_id: ID, foto_path: 'c2/produtos/p2/x.jpg' }, d)).toEqual({ status: 400, corpo: { erro: 'Foto inválida.' } })
    expect(d.gravar).not.toHaveBeenCalled()
  })
  test('post geral no modo dia: foto_path null e a imagem antiga marcada como usada', async () => {
    const geral = doDia.find((p) => !p.produto_id && p.id !== ID)
    expect(geral).toBeDefined() // o dia de teste tem post geral
    const d = deps()
    await refazerPostsDoCliente({ post_id: ID, dia: true }, d)
    expect(gravados(d).find((x) => x.id === geral.id)!.campos.foto_path).toBeNull()
    expect((d.marcarUsadas as ReturnType<typeof vi.fn>).mock.calls[0][0]).toContain(geral.foto_path)
  })
  test('item (Editar pacote → todos): refaz o texto de todos os posts do pacote que faltam, mantendo as fotos', async () => {
    const clicado = noBanco[iClicado]
    const doItem = noBanco.filter((p) => p.produto_id && p.produto_id === clicado.produto_id)
    expect(doItem.length).toBeGreaterThan(1)
    const d = deps()
    expect(await refazerPostsDoCliente({ post_id: ID, item: true }, d)).toEqual({ status: 200, corpo: { refeitos: doItem.length } })
    const g = gravados(d)
    expect(g.map((x) => x.id).sort()).toEqual(doItem.map((p) => p.id).sort())
    for (const x of g) {
      const antes = doItem.find((p) => p.id === x.id)!
      expect(x.campos).toMatchObject({ foto_path: antes.foto_path, titulo_anterior: antes.titulo, estado: 'gerado' })
    }
    expect(d.marcarUsadas).not.toHaveBeenCalled()
  })
  test('item num post geral (sem pacote): igual a refazer só o post', async () => {
    const geral = noBanco[iGeral]
    const a = deps(), b = deps()
    const ra = await refazerPostsDoCliente({ post_id: geral.id, item: true }, a)
    const rb = await refazerPostsDoCliente({ post_id: geral.id }, b)
    expect(ra).toEqual(rb)
    expect((a.gravar as ReturnType<typeof vi.fn>).mock.calls).toEqual((b.gravar as ReturnType<typeof vi.fn>).mock.calls)
  })
  test('erro ao marcar as fotos usadas não derruba o refazer', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const d = deps({ marcarUsadas: vi.fn(async () => { throw new Error('rede') }) })
    expect((await refazerPostsDoCliente({ post_id: ID, dia: true }, d)).status).toBe(200)
    log.mockRestore()
  })
})

describe('Refazer com versão nova: correções da revisão', () => {
  const ITENS: Pacote['produtos'] = [
    { id: 'p2', nome: 'Gramado', descricao: null, preco: 2199, preco_promo: 1799, promo_data: '2026-12-25', pacote: { ativo: true } },
    { id: 'p3', nome: 'Portugal', descricao: null, preco: 10299, preco_promo: null, pacote: { ativo: true } },
  ]
  const mes = gerarMes(pacote(ITENS))
  const ID = '11111111-1111-4111-8111-111111111111'
  const i = mes.findIndex((p) => p.produto_id)
  const base: PostQueFalta = { id: ID, data: mes[i].data, rede: mes[i].rede, tipo: mes[i].tipo, formato: mes[i].formato, horario: '08:00',
    ordem: mes[i].ordem, estado: 'gerado', postado_em: null, ano_mes: '2026-12', estrategia: 'vender', titulo: 'T',
    produto_id: mes[i].produto_id, pilar: mes[i].pilar, ocasiao: mes[i].ocasiao, foto_path: `c1/produtos/${mes[i].produto_id}/a.jpg`, sem_foto: false }
  const deps = (post: PostQueFalta, extra: Partial<DepsRefazer> = {}): DepsRefazer => ({
    cliente: async () => ({ id: 'c1', situacao: 'ativo', senha_provisoria: false, ramo: 'turismo' }),
    negocio: async () => NEGOCIO, produtos: async () => ITENS, hoje: () => '2026-12-01', ideiasDoMes: async () => [],
    postsQueFaltam: async () => [post], gravar: vi.fn(async () => {}), marcarUsadas: vi.fn(async () => {}), ...extra,
  })

  test('a foto escolhida também é marcada como usada (outro post do dia não pega a mesma), antes de gravar', async () => {
    const ordem: string[] = []
    const d = deps(base, { gravar: vi.fn(async () => { ordem.push('gravar') }), marcarUsadas: vi.fn(async () => { ordem.push('marcar') }) })
    await refazerPostsDoCliente({ post_id: ID, foto_path: `c1/produtos/${base.produto_id}/b.jpg` }, d)
    const marcadas = (d.marcarUsadas as ReturnType<typeof vi.fn>).mock.calls[0][0] as string[]
    expect(marcadas).toContain(`c1/produtos/${base.produto_id}/b.jpg`)
    expect(marcadas).toContain(base.foto_path)
    expect(ordem).toEqual(['marcar', 'gravar'])
  })
  test('foto escolhida tira o "sem foto"', async () => {
    const d = deps({ ...base, sem_foto: true })
    await refazerPostsDoCliente({ post_id: ID, foto_path: `c1/produtos/${base.produto_id}/b.jpg` }, d)
    const [[[m]]] = (d.gravar as ReturnType<typeof vi.fn>).mock.calls
    expect(m.campos).toMatchObject({ foto_path: `c1/produtos/${base.produto_id}/b.jpg`, sem_foto: false })
  })
  test('caminho torto dentro da pasta do cliente também é recusado', async () => {
    for (const p of ['c1//x.jpg', 'c1/./x.jpg', 'c1/../c2/x.jpg']) {
      expect((await refazerPostsDoCliente({ post_id: ID, foto_path: p }, deps(base))).status).toBe(400)
    }
  })
})

describe('Refazer com o banco de ideias', () => {
  const ITENS: Pacote['produtos'] = [
    { id: 'p2', nome: 'Gramado', descricao: null, preco: null, preco_promo: null, pacote: { ativo: true } },
    { id: 'p3', nome: 'Portugal', descricao: null, preco: null, preco_promo: null, pacote: { ativo: true } },
  ]
  const ideia = (k: number): Ideia & { ativa: boolean } => ({
    id: `i${k}`, ramo: 'agencia-viagens', categoria: 'Dicas e informação', titulo: `Dica de viagem número ${k}`, formato: 'carrossel',
    sazonalidade: null, quadro: null, destino: null, gancho: `Gancho da dica ${k}`, conteudo: `Conteúdo da dica ${k}`,
    conexao: `Conexão da dica ${k}`, convite: `Convite da dica ${k}`, enquete: null, pede_material: false,
    // desativada depois de usada: continua valendo para o mês que já a usa
    ativa: false,
  })
  const LINHAS = Array.from({ length: 6 }, (_, k) => ideia(k + 1))
  const mes = gerarMes({ ...pacote(ITENS), ideias: LINHAS })
  const ID = '11111111-1111-4111-8111-111111111111'
  const i = mes.findIndex((p) => p.rede === 'instagram' && p.tipo === 'feed' && p.ideia_id === 'i3')
  const post: PostQueFalta = { id: ID, mes_id: 'm1', data: mes[i].data, rede: mes[i].rede, tipo: mes[i].tipo, formato: mes[i].formato,
    horario: '08:00', ordem: mes[i].ordem, estado: 'gerado', postado_em: null, ano_mes: '2026-12', estrategia: 'vender', titulo: mes[i].titulo,
    produto_id: mes[i].produto_id, pilar: mes[i].pilar, ocasiao: mes[i].ocasiao, foto_path: null, sem_foto: false, ideia_id: 'i3' }
  const deps = (extra: Partial<DepsRefazer> = {}): DepsRefazer => ({
    cliente: async () => ({ id: 'c1', situacao: 'ativo', senha_provisoria: false, ramo: 'turismo' }),
    negocio: async () => NEGOCIO, produtos: async () => ITENS, hoje: () => '2026-12-01',
    postsQueFaltam: async () => [post], gravar: vi.fn(async () => {}), marcarUsadas: vi.fn(async () => {}),
    ideiasDoMes: vi.fn(async () => LINHAS), ...extra,
  })

  test('"Refazer este post" mantém a ideia do post quando ela está nas ideias do mês', async () => {
    expect(i).toBeGreaterThanOrEqual(0)
    const d = deps()
    expect(await refazerPostsDoCliente({ post_id: ID }, d)).toEqual({ status: 200, corpo: { refeitos: 1 } })
    expect(d.ideiasDoMes).toHaveBeenCalledWith('m1')
    const [[mudancas]] = (d.gravar as ReturnType<typeof vi.fn>).mock.calls
    expect(mudancas[0].campos).toMatchObject({ ideia_id: 'i3', titulo: mes[i].titulo, legenda: mes[i].legenda, ia_estado: 'fila' })
  })
  test('sem as ideias do mês (apagadas do banco), o post refeito fica sem ideia: ideia_id null', async () => {
    const d = deps({ ideiasDoMes: async () => [] })
    expect((await refazerPostsDoCliente({ post_id: ID }, d)).status).toBe(200)
    const [[mudancas]] = (d.gravar as ReturnType<typeof vi.fn>).mock.calls
    expect(mudancas[0].campos.ideia_id).toBeNull()
  })
  test('story de enquete do banco refeito volta para a fila (ia_estado fila): a fila só escolhe a foto', async () => {
    const linhas = LINHAS.map((l) => ({ ...l, enquete_pergunta: `Pergunta ${l.id}?`, enquete: ['Sim', 'Não'] as [string, string] }))
    const m2 = gerarMes({ ...pacote(ITENS), ideias: linhas })
    const k = m2.findIndex((p) => p.enquete_do_banco)
    expect(k).toBeGreaterThanOrEqual(0)
    const alvo = { ...post, data: m2[k].data, rede: m2[k].rede, tipo: m2[k].tipo, formato: m2[k].formato, ordem: m2[k].ordem,
      titulo: m2[k].titulo, produto_id: m2[k].produto_id, pilar: m2[k].pilar, ocasiao: m2[k].ocasiao, ideia_id: m2[k].ideia_id ?? null }
    const d = deps({ postsQueFaltam: async () => [alvo], ideiasDoMes: vi.fn(async () => linhas) })
    expect((await refazerPostsDoCliente({ post_id: ID }, d)).status).toBe(200)
    const [[mudancas]] = (d.gravar as ReturnType<typeof vi.fn>).mock.calls
    expect(mudancas[0].campos).toMatchObject({ ia_estado: 'fila' })
  })
  test('refazer o mês (modo todos) também usa as ideias do mês', async () => {
    const d = deps()
    expect((await refazerPostsDoCliente({ modo: 'todos' }, d)).status).toBe(200)
    expect(d.ideiasDoMes).toHaveBeenCalledWith('m1')
    const [[mudancas]] = (d.gravar as ReturnType<typeof vi.fn>).mock.calls
    expect(mudancas[0].campos.ideia_id).toBe('i3')
  })
})
