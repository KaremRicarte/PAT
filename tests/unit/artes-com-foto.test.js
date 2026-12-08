// Task 7: os posts com foto usam os modelos aprovados (escolha no mês, fotos do post, nicho) e os sem foto seguem
// na família de hoje. Fotos falsas (nenhuma foto pessoal de cliente).
import { vi } from 'vitest'
import { contextoFalso, TelaFalsa, fotoFalsa } from './canvasFalso.js'

const enfeitesDesenhados = []
vi.mock('../../app/src/artes/modelos/enfeites.js', async (importOriginal) => {
  const orig = await importOriginal()
  return { ...orig, desenharEnfeite: (...a) => { enfeitesDesenhados.push(a[1]); return orig.desenharEnfeite(...a) } }
})

const { lugarDoPost, modelosDoPost, fotosDaMontagem } = await import('../../app/src/artes/comFoto.js')
const { fotosParaModelos, pecasDaArte } = await import('../../app/src/cliente/situacao.js')
const { desenharArte } = await import('../../app/src/artes/desenho.js')
const { LOOKS } = await import('../../app/src/artes/looks.js')
const { MODELOS, modeloPorId } = await import('../../app/src/artes/modelos/catalogo.js')
const { CAPAS_COM_FOTO } = await import('../../app/src/artes/modelos/index.js')
const { desenharDaFamilia } = await import('../../app/src/artes/familia.js')
const { desenharModelo } = await import('../../app/src/artes/modelos/desenhar.js')

const NICHO_SO = new Set(MODELOS.filter((m) => m.etiqueta !== 'todos').map((m) => m.id))
const PALAVRA_MAO = new Set(MODELOS.filter((m) => m.vagas.includes('palavraMao')).map((m) => m.id))
const negocio = { nome: 'Ateliê Teste', insta: 'ateliedoteste', assinatura: 'insta', cor1: '#9E3B55', cor2: '#FBEDE6' }
const CRIADORA = { id: 'criadora', textOnly: true }
const ADVOCACIA = { id: 'advocacia', textOnly: true }
const TURISMO = { id: 'turismo' }
const BELEZA = { id: 'beleza' }

const TITULOS = ['Você não precisa estar pronta para começar', 'Sete hábitos de mulheres que se priorizam', 'Cansada de ser forte o tempo todo',
  'O que ninguém te conta sobre recomeçar', 'Hoje eu escolho cuidar de mim', 'Pequenos gestos que mudam o seu dia', 'Você merece descanso sem culpa',
  'Antes eu me escondia nas fotos', 'Três frases para dizer no espelho', 'Quando foi a última vez que você se elogiou?']
const LEGENDA = 'Antes eu me diminuía para caber.\n\nHoje eu ocupo o meu espaço com calma.\n\n1. Respirar fundo\n2. Dizer não\n3. Dormir bem\n\nMe conta nos comentários.'

// Um mês: feed (arte e carrossel) e stories, todos com foto do banco do nicho (criadora) ou com foto_path.
function mes({ n = 30, foto = (i) => `u1/banco/f${i % 6}.jpg`, tom = (i) => (i % 3 ? 'leve' : 'intimo') } = {}) {
  return Array.from({ length: n }, (_, i) => ({
    id: `p${i}`, data: `2026-12-${String(1 + (i % 28)).padStart(2, '0')}`, ordem: i, rede: 'instagram',
    tipo: i % 5 === 4 ? 'stories' : 'feed', formato: i % 4 === 1 ? 'carrossel' : 'arte',
    titulo: TITULOS[i % TITULOS.length], legenda: LEGENDA, tom: tom(i), foto_path: foto(i),
  }))
}
// fotosInfo do banco do nicho copiado para a cliente (origem banco, com nicho e expressão)
function bancoInfo(paths, { nicho = 'autoestima feminina', expressao = (i) => ['sorrindo', 'seria', 'neutra'][i % 3] } = {}) {
  return new Map(paths.map((p, i) => [p, { serve: true, motivo: null, expressao: expressao(i), origem: 'banco', nicho }]))
}
const BANCO = Array.from({ length: 6 }, (_, i) => `u1/banco/f${i}.jpg`)

function escolhasDoMes(posts, ctx) {
  return posts.map((p) => {
    const medida = p.tipo === 'stories' ? 1 : p.formato === 'carrossel' ? 5 : 1
    return { post: p, modelos: modelosDoPost(p, { ...ctx, posts }, medida) }
  })
}

beforeAll(() => { globalThis.OffscreenCanvas = TelaFalsa })
afterAll(() => { delete globalThis.OffscreenCanvas })

describe('lugarDoPost', () => {
  const pecas = (post) => pecasDaArte(post, negocio, BELEZA, [])
  test('feed e carrossel = capa; stories = story; status = status; vídeo = nenhum (capa de vídeo como hoje)', () => {
    for (const [post, lugar] of [
      [{ tipo: 'feed', formato: 'arte', titulo: 'a' }, 'capa'],
      [{ tipo: 'feed', formato: 'carrossel', titulo: 'a', legenda: 'x\n\ny' }, 'capa'],
      [{ tipo: 'stories', formato: 'arte', titulo: 'a' }, 'story'],
      [{ tipo: 'status', formato: 'arte', titulo: 'a' }, 'status'],
      [{ tipo: 'video', formato: 'gravar', titulo: 'a' }, null],
      [{ tipo: 'video', formato: 'montagem', titulo: 'a' }, null],
    ]) expect(lugarDoPost(post, pecas(post)), JSON.stringify(post)).toBe(lugar)
  })
  test('post com preço ou de data especial (faixa no alto do feed) fica na composição de hoje', () => {
    const comPreco = { tipo: 'feed', formato: 'arte', titulo: 'a', preco_por: 99 }
    expect(lugarDoPost(comPreco, pecas(comPreco))).toBeNull()
    const data = { tipo: 'feed', formato: 'arte', titulo: 'a', ocasiao: { nome: 'Natal', data: '2026-12-25', fase: 'tema' } }
    expect(lugarDoPost(data, pecas(data))).toBeNull()
  })
  test('story de enquete pode sair no 26; de caixinha, no 36; status nunca nos dois', () => {
    const story = (i, legenda, tipo = 'stories') => ({ id: `s${i}`, tipo, formato: 'arte', data: '2026-12-01', ordem: i, rede: 'instagram', titulo: 'Qual é o seu momento do dia?', legenda, foto_path: 'u1/banco/f0.jpg' })
    const ctx = { negocio: { ...negocio, nicho: 'Autoestima feminina' }, produtos: [], ramo: CRIADORA, fotosInfo: bancoInfo(BANCO) }
    const ids = (lista) => lista.map((p) => modelosDoPost(p, { ...ctx, posts: [p] }, 1)[0]?.id)
    const enquetes = ids(Array.from({ length: 30 }, (_, i) => story(i, 'Qual é o seu momento do dia?\n\nEnquete: Manhã / Noite')))
    expect(enquetes).toContain('m26')
    expect(enquetes.every((id) => ['m9', 'm26'].includes(id))).toBe(true)
    const caixinhas = ids(Array.from({ length: 30 }, (_, i) => story(i, 'Conta pra mim.\n\nCaixinha: o que te faz bem?')))
    expect(caixinhas).toContain('m36')
    const status = ids(Array.from({ length: 30 }, (_, i) => story(i, 'Qual é o seu momento do dia?\n\nEnquete: Manhã / Noite', 'status')))
    expect(status.every((id) => id === 'm9')).toBe(true)
  })
})

describe('fotosParaModelos', () => {
  test('criadora: a foto do post primeiro, depois as do banco do mesmo nicho (nunca de outro nicho, nunca repetida)', () => {
    const info = bancoInfo(BANCO)
    info.set('u1/banco/outro.jpg', { serve: true, expressao: 'sorrindo', origem: 'banco', nicho: 'maternidade' })
    info.set('u1/banco/ruim.jpg', { serve: false, expressao: 'sorrindo', origem: 'banco', nicho: 'autoestima feminina' })
    info.set('u1/minha.jpg', { serve: true, expressao: 'sorrindo', origem: 'cliente' })
    const post = { tipo: 'feed', foto_path: 'u1/banco/f2.jpg' }
    const fotos = fotosParaModelos(post, [], CRIADORA, info, 'autoestima feminina')
    expect(fotos[0]).toEqual({ path: 'u1/banco/f2.jpg', expressao: 'neutra' })
    expect(fotos.map((f) => f.path).sort()).toEqual([...BANCO].sort())
  })
  test('criadora: foto sem rosto (de costas) leva semRosto para a escolha dos modelos', () => {
    const info = bancoInfo(BANCO)
    info.set('u1/banco/f2.jpg', { ...info.get('u1/banco/f2.jpg'), semRosto: true })
    const fotos = fotosParaModelos({ tipo: 'feed', foto_path: 'u1/banco/f2.jpg' }, [], CRIADORA, info, 'autoestima feminina')
    expect(fotos[0]).toEqual({ path: 'u1/banco/f2.jpg', expressao: 'neutra', semRosto: true })
    expect(fotos.slice(1).some((f) => 'semRosto' in f)).toBe(false)
  })
  test('criadora com foto própria escolhida: só ela (sem misturar com fotos de modelos)', () => {
    const info = bancoInfo(BANCO)
    info.set('u1/minha.jpg', { serve: true, expressao: 'sorrindo', origem: 'cliente' })
    expect(fotosParaModelos({ tipo: 'feed', foto_path: 'u1/minha.jpg' }, [], CRIADORA, info, 'autoestima feminina'))
      .toEqual([{ path: 'u1/minha.jpg', expressao: 'sorrindo' }])
  })
  test('outros ramos: post de um item só com as fotos dele; post geral com as fotos da cliente; turismo geral só a escolhida', () => {
    const produtos = [{ id: 'a', fotos: ['u2/a1.jpg', 'u2/a2.jpg'] }, { id: 'b', fotos: ['u2/b1.jpg'] }]
    const doItem = fotosParaModelos({ tipo: 'feed', produto_id: 'a', ordem: 0, data: '2026-12-01' }, produtos, BELEZA, new Map(), 'beleza')
    expect(doItem.map((f) => f.path).sort()).toEqual(['u2/a1.jpg', 'u2/a2.jpg'])
    const geral = fotosParaModelos({ tipo: 'feed', foto_path: 'u2/b1.jpg' }, produtos, BELEZA, new Map(), 'beleza')
    expect(geral.map((f) => f.path)).toEqual(['u2/b1.jpg', 'u2/a1.jpg', 'u2/a2.jpg'])
    expect(fotosParaModelos({ tipo: 'feed', foto_path: 'u3/banco/x.jpg' }, produtos, TURISMO, new Map(), 'turismo').map((f) => f.path)).toEqual(['u3/banco/x.jpg'])
    expect(fotosParaModelos({ tipo: 'feed' }, [], ADVOCACIA, new Map(), 'advocacia')).toEqual([])
  })
  test('outros ramos: foto do banco só com fotos do banco; foto da cliente só com as dela', () => {
    const produtos = [{ id: 'a', fotos: ['u2/a1.jpg', 'u2/a2.jpg'] }]
    const info = new Map([
      ['u2/banco/s1.jpg', { serve: true, expressao: 'neutra', origem: 'banco' }],
      ['u2/banco/s2.jpg', { serve: true, expressao: 'seria', origem: 'banco' }],
      ['u2/banco/s3.jpg', { serve: false, expressao: 'seria', origem: 'banco' }],
      ['u2/a1.jpg', { serve: true, expressao: 'sorrindo', origem: 'cliente' }],
    ])
    const doBanco = fotosParaModelos({ tipo: 'feed', foto_path: 'u2/banco/s1.jpg' }, produtos, BELEZA, info, 'beleza').map((f) => f.path)
    expect(doBanco).toEqual(['u2/banco/s1.jpg', 'u2/banco/s2.jpg'])
    const dela = fotosParaModelos({ tipo: 'feed', foto_path: 'u2/a2.jpg' }, produtos, BELEZA, info, 'beleza').map((f) => f.path)
    expect(dela).toEqual(['u2/a2.jpg', 'u2/a1.jpg'])
    const adv = fotosParaModelos({ tipo: 'feed', foto_path: 'u2/banco/s2.jpg' }, [], ADVOCACIA, info, 'advocacia').map((f) => f.path)
    expect(adv).toEqual(['u2/banco/s2.jpg', 'u2/banco/s1.jpg'])
  })
})

describe('fotosParaModelos: post de um item com foto do banco', () => {
  test('as outras cópias do banco do item só entram se servem', () => {
    const produtos = [{ id: 'a', fotos: ['u2/banco/s1.jpg', 'u2/banco/s2.jpg', 'u2/banco/s3.jpg'] }]
    const info = new Map([
      ['u2/banco/s1.jpg', { serve: true, expressao: 'neutra', origem: 'banco' }],
      ['u2/banco/s2.jpg', { serve: false, expressao: 'seria', origem: 'banco' }],
      ['u2/banco/s3.jpg', { serve: true, expressao: 'sorrindo', origem: 'banco' }],
    ])
    for (const ramo of [BELEZA, TURISMO]) {
      const r = fotosParaModelos({ tipo: 'feed', produto_id: 'a', foto_path: 'u2/banco/s1.jpg' }, produtos, ramo, info, ramo.id).map((f) => f.path)
      expect(r, ramo.id).not.toContain('u2/banco/s2.jpg')
      expect(r[0]).toBe('u2/banco/s1.jpg')
    }
  })
})

describe('escolha no mês (Review Focus)', () => {
  test('1. advocacia e turismo com fotos: nenhum modelo de autoestima, nem flor ou ramo no desenho', () => {
    const advPosts = mes({ foto: (i) => `u5/banco/a${i % 5}.jpg` })
    const advInfo = new Map(Array.from({ length: 5 }, (_, i) => [`u5/banco/a${i}.jpg`, { serve: true, expressao: ['sorrindo', 'seria', 'neutra'][i % 3], origem: 'banco' }]))
    const turProdutos = [{ id: 't1', fotos: ['u6/t1.jpg', 'u6/t2.jpg', 'u6/t3.jpg', 'u6/t4.jpg'] }]
    const turPosts = mes({ foto: () => null }).map((p) => ({ ...p, produto_id: 't1' }))
    const casos = [
      { posts: advPosts, ctx: { negocio, produtos: [], ramo: ADVOCACIA, fotosInfo: advInfo }, nicho: 'advocacia' },
      { posts: turPosts, ctx: { negocio, produtos: turProdutos, ramo: TURISMO, fotosInfo: new Map() }, nicho: 'turismo' },
    ]
    for (const { posts, ctx, nicho } of casos) {
      const todas = escolhasDoMes(posts, ctx).flatMap((e) => e.modelos).filter(Boolean)
      expect(todas.length, nicho).toBeGreaterThan(20)
      for (const m of todas) expect(NICHO_SO.has(m.id), `${nicho}: ${m.id}`).toBe(false)
      enfeitesDesenhados.length = 0
      for (const { id } of todas) desenharModeloDeTeste(id, { nicho })
      expect(enfeitesDesenhados, nicho).toEqual([])
    }
    // controle: o mesmo desenho no nicho da autoestima tem os enfeites (o registro funciona)
    desenharModeloDeTeste('m6', { nicho: 'autoestima feminina' })
    expect(enfeitesDesenhados).toContain('flor')
  }, 20000) // desenha o mês inteiro de dois ramos: passa dos 5 s com a suíte inteira rodando junto

  test('2. criadora com nicho "Autoestima  Feminina": o mês tem modelos do nicho', () => {
    const ctx = { negocio: { ...negocio, nicho: 'Autoestima  Feminina' }, produtos: [], ramo: CRIADORA, fotosInfo: bancoInfo(BANCO) }
    const ids = escolhasDoMes(mes(), ctx).flatMap((e) => e.modelos).filter(Boolean).map((m) => m.id)
    expect(ids.some((id) => NICHO_SO.has(id))).toBe(true)
    // sem repetir a capa no mês enquanto houver outra que caiba
    const capas = escolhasDoMes(mes(), ctx).filter((e) => e.post.tipo === 'feed').map((e) => e.modelos[0].id)
    expect(new Set(capas).size).toBeGreaterThanOrEqual(Math.min(capas.length, 15))
  })

  test('3. uma foto só: só modelos de 1 foto, nunca a mesma foto duas vezes, e a foto é a do post', () => {
    const casos = [
      { ramo: CRIADORA, info: bancoInfo(['u1/banco/f0.jpg']), posts: mes({ foto: () => 'u1/banco/f0.jpg' }), nicho: 'Autoestima feminina' },
      { ramo: BELEZA, info: new Map(), posts: mes({ foto: () => null }), produtos: [{ id: 'x', fotos: ['u2/unica.jpg'] }] },
    ]
    for (const c of casos) {
      const ctx = { negocio: { ...negocio, nicho: c.nicho }, produtos: c.produtos ?? [], ramo: c.ramo, fotosInfo: c.info }
      const todas = escolhasDoMes(c.posts, ctx).flatMap((e) => e.modelos).filter(Boolean)
      expect(todas.length).toBeGreaterThan(0)
      for (const m of todas) {
        expect(modeloPorId(m.id).fotos.length, m.id).toBe(1)
        expect(new Set(m.fotos).size).toBe(m.fotos.length)
      }
    }
    // com várias fotos: cada arte usa fotos diferentes e sempre inclui a foto do post
    const ctx = { negocio: { ...negocio, nicho: 'Autoestima feminina' }, produtos: [], ramo: CRIADORA, fotosInfo: bancoInfo(BANCO) }
    for (const { post, modelos } of escolhasDoMes(mes(), ctx)) {
      expect(modelos[0].fotos).toContain(post.foto_path)
      for (const m of modelos.filter(Boolean)) expect(new Set(m.fotos).size).toBe(m.fotos.length)
    }
  })

  test('4. post íntimo só com fotos sorrindo: nunca 25 nem 31, e ainda sai num modelo', () => {
    const ctx = (expressao) => ({ negocio: { ...negocio, nicho: 'Autoestima feminina' }, produtos: [], ramo: CRIADORA, fotosInfo: bancoInfo(BANCO, { expressao }) })
    const esc = escolhasDoMes(mes({ tom: () => 'intimo' }), ctx(() => 'sorrindo'))
    for (const { modelos } of esc) {
      expect(modelos[0]).not.toBeNull()
      expect(['m25', 'm31']).not.toContain(modelos[0].id)
    }
    // controle: o mesmo mês com fotos sérias usa o 25 ou o 31 (é a expressão que os tira)
    const ids = escolhasDoMes(mes({ tom: () => 'intimo' }), ctx(() => 'seria')).map((e) => e.modelos[0]?.id)
    expect(ids.some((id) => id === 'm25' || id === 'm31')).toBe(true)
  })

  test('carrossel: páginas de dentro e fecho não repetem a foto da capa do mês quando há outra', () => {
    const ctx = { negocio: { ...negocio, nicho: 'Autoestima feminina' }, produtos: [], ramo: CRIADORA, fotosInfo: bancoInfo(BANCO) }
    const carrosseis = escolhasDoMes(mes(), ctx).filter((e) => e.post.formato === 'carrossel' && e.post.tipo === 'feed')
    expect(carrosseis.length).toBeGreaterThan(3)
    for (const { modelos } of carrosseis) {
      const daCapa = modelos[0].fotos
      for (const m of modelos.slice(1).filter(Boolean)) for (const p of m.fotos) expect(daCapa).not.toContain(p)
    }
  })

  test('o que o calendário carrega do post (COLUNAS) basta para a escolha: mesmos modelos que o post inteiro', async () => {
    const { COLUNAS } = await import('../../app/src/cliente/calendario.js')
    const campos = COLUNAS.split(',').map((x) => x.trim())
    const doBanco = (p) => Object.fromEntries(campos.filter((c) => c in p).map((c) => [c, p[c]]))
    // post como vem da tabela (todas as colunas que a escolha pode ler), mês íntimo com fotos sérias
    const inteiros = mes({ tom: () => 'intimo' }).map((p) => ({ ...p, produto_id: null, ocasiao: null, preco_de: null, preco_por: null, sem_foto: false, origem: 'ideia' }))
    const ctx = { negocio: { ...negocio, nicho: 'Autoestima feminina' }, produtos: [], ramo: CRIADORA, fotosInfo: bancoInfo(BANCO, { expressao: () => 'seria' }) }
    const carregados = inteiros.map(doBanco)
    expect(escolhasDoMes(carregados, ctx).map((e) => e.modelos)).toEqual(escolhasDoMes(inteiros, ctx).map((e) => e.modelos))
    expect(campos).toContain('tom')
  }, 20000)

  test('vídeo: nenhum modelo e nem passa pelos posts do mês', () => {
    const posts = new Proxy([], { get: () => { throw new Error('leu os posts do mês') } })
    const video = { id: 'v1', tipo: 'video', formato: 'gravar', titulo: 'a', foto_path: 'u1/banco/f0.jpg', rede: 'instagram' }
    expect(modelosDoPost(video, { negocio, produtos: [], ramo: CRIADORA, fotosInfo: bancoInfo(BANCO), posts }, 1)).toEqual([null])
  })

  test('5. título curto ou última palavra longa: nenhum modelo de palavra à mão', () => {
    const ctx = { negocio: { ...negocio, nicho: 'Autoestima feminina' }, produtos: [], ramo: CRIADORA, fotosInfo: bancoInfo(BANCO) }
    for (const titulo of ['Volte agora', 'Um caminho de autoconhecimento']) {
      const posts = mes().map((p) => ({ ...p, titulo }))
      for (const { modelos } of escolhasDoMes(posts, ctx)) for (const m of modelos.filter(Boolean)) expect(PALAVRA_MAO.has(m.id), `${titulo}: ${m.id}`).toBe(false)
    }
  }, 20000)

  test('5. título longo: a letra diminui e nenhum texto sai da arte, em todas as capas (feed e carrossel) e stories', () => {
    const titulo = 'Você não precisa estar pronta, perfeita ou resolvida para começar a cuidar de si mesma com carinho e paciência todos os dias'
    for (const id of Object.keys(CAPAS_COM_FOTO)) {
      for (const forma of [{ W: 1080, H: 1350, paginas: 1 }, { W: 1080, H: 1350, paginas: 5 }, { W: 1080, H: 1920, paginas: 1 }]) {
        const { textos } = desenharModeloDeTeste(id, { titulo, ...forma })
        for (const t of textos) {
          expect(t.esq, `${id} ${t.s}`).toBeGreaterThanOrEqual(-0.5)
          expect(t.dir, `${id} ${t.s}`).toBeLessThanOrEqual(forma.W + 0.5)
          expect(t.topo, `${id} ${t.s}`).toBeGreaterThanOrEqual(-0.5)
          expect(t.base, `${id} ${t.s}`).toBeLessThanOrEqual(forma.H + 0.5)
        }
      }
    }
 }, 20000) // desenha todas as capas em 3 formas
})

// Desenha o modelo `id` pela desenharArte (o caminho do app), com fotos falsas.
function desenharModeloDeTeste(id, { nicho = 'autoestima feminina', titulo = TITULOS[0], W = 1080, H = 1350, paginas = 1, pagina = 1 } = {}) {
  const { ctx, textos, pilha } = contextoFalso({ W, H })
  const post = { tipo: H > W ? 'stories' : 'feed', formato: paginas > 1 ? 'carrossel' : 'arte', titulo, legenda: LEGENDA }
  const pecas = { ...pecasDaArte(post, negocio, BELEZA, []), assinatura: { texto: '@ateliedoteste', logo: false } }
  const fotos = Array.from({ length: modeloPorId(id).fotos.length }, (_, i) => fotoFalsa(800 + i * 10, 1000))
  const modelos = Array(paginas).fill(null)
  modelos[pagina - 1] = { id, fotos }
  desenharArte(ctx, { pecas, look: LOOKS.elegante, cores: { cor1: negocio.cor1, cor2: negocio.cor2 }, foto: fotos[0], W, H, pagina, paginas, arte: 'papel', modelos, nicho })
  expect(pilha).toEqual([])
  return { textos }
}

// O que um desenho pinta (textos e operações), para comparar dois caminhos.
function pintado(desenho, { W = 1080, H = 1350 } = {}) {
  const { ctx, ops, pilha } = contextoFalso({ W, H })
  desenho(ctx)
  expect(pilha).toEqual([])
  return JSON.stringify(ops.map(({ img, ...o }) => ({ ...o, img: img ? [img.width, img.height] : undefined })))
}

describe('desenharArte com modelos', () => {
  const post = { tipo: 'feed', formato: 'arte', titulo: TITULOS[0], legenda: LEGENDA }
  const pecas = { ...pecasDaArte(post, negocio, BELEZA, []), assinatura: { texto: '@ateliedoteste', logo: false } }
  const cores = { cor1: negocio.cor1, cor2: negocio.cor2 }
  const opcoes = { pecas, look: LOOKS.elegante, cores, W: 1080, H: 1350, arte: 'papel', nicho: 'beleza' }
  const familia = (extra = {}) => (ctx) => desenharDaFamilia(ctx, { arte: 'papel', estilo: 'elegante', pecas, cores, W: 1080, H: 1350, tipo: 'stories', ...extra })
  const modelo = (id, foto, extra = {}) => (ctx) => desenharModelo(ctx, { modelo: { id, fotos: [foto] }, estilo: 'elegante', pecas, cores, W: 1080, H: 1350, tipo: 'feed', nicho: 'beleza', ...extra })

  test('post sem foto: exatamente a família de hoje, mesmo com um modelo na lista', () => {
    const hoje = pintado(familia())
    expect(pintado((ctx) => desenharArte(ctx, { ...opcoes, foto: null }))).toBe(hoje)
    expect(pintado((ctx) => desenharArte(ctx, { ...opcoes, foto: null, modelos: [{ id: 'm13', fotos: [fotoFalsa()] }] }))).toBe(hoje)
  })
  test('post com foto e modelo: o modelo; com foto e sem modelo: a família com a foto; capa de vídeo: a família', () => {
    const foto = fotoFalsa()
    const comModelo = pintado((ctx) => desenharArte(ctx, { ...opcoes, foto, modelos: [{ id: 'm13', fotos: [foto] }] }))
    expect(comModelo).toBe(pintado(modelo('m13', foto)))
    expect(comModelo).not.toBe(pintado(familia({ foto })))
    expect(pintado((ctx) => desenharArte(ctx, { ...opcoes, foto, modelos: [null] }))).toBe(pintado(familia({ foto })))
    const video = { W: 1080, H: 1920 }
    expect(pintado((ctx) => desenharArte(ctx, { ...opcoes, ...video, foto, capaDeVideo: true, modelos: [{ id: 'm13', fotos: [foto] }] }), video))
      .toBe(pintado(familia({ foto, ...video, tipo: 'capa' }), video))
  })
  test('carrossel: página sem modelo (null) usa a família; com modelo, o modelo', () => {
    const foto = fotoFalsa()
    const modelos = [{ id: 'm13', fotos: [foto] }, null, { id: 'm27', fotos: [foto] }, null, { id: 'm8', fotos: [foto] }]
    for (let pagina = 1; pagina <= 5; pagina++) {
      const arte = pintado((ctx) => desenharArte(ctx, { ...opcoes, foto, paginas: 5, pagina, modelos }))
      const m = modelos[pagina - 1]
      const esperado = m ? modelo(m.id, foto, { tipo: 'car', pagina, paginas: 5 }) : familia({ foto, tipo: 'car', pagina, paginas: 5 })
      expect(arte, `página ${pagina}`).toBe(pintado(esperado))
    }
  })
  test('registro de tempo do desenho só com a chave pat.tempoDasArtes ligada', () => {
    const foto = fotoFalsa()
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const guardado = new Map()
    vi.stubGlobal('localStorage', { getItem: (k) => guardado.get(k) ?? null })
    try {
      pintado((ctx) => desenharArte(ctx, { ...opcoes, foto, modelos: [{ id: 'm13', fotos: [foto] }] }))
      expect(info).not.toHaveBeenCalled()
      guardado.set('pat.tempoDasArtes', '1')
      pintado((ctx) => desenharArte(ctx, { ...opcoes, foto, modelos: [{ id: 'm13', fotos: [foto] }] }))
      expect(info).toHaveBeenCalledTimes(1)
      expect(info.mock.calls[0][0]).toMatch(/^\[PAT tempo\] m13 feed p1: \d+ ms$/)
    } finally {
      info.mockRestore(); vi.unstubAllGlobals()
    }
  })
})

describe('fotosDaMontagem (vídeo da criadora)', () => {
  const NICHO = 'autoestima feminina'
  const info = new Map([
    ['u1/banco/dia.jpg', { serve: true, expressao: 'neutra', origem: 'banco', nicho: NICHO }],
    ['u1/banco/s1.jpg', { serve: true, expressao: 'sorrindo', origem: 'banco', nicho: NICHO }],
    ['u1/banco/s2.jpg', { serve: true, expressao: 'sorrindo', origem: 'banco', nicho: NICHO }],
    ['u1/banco/s3.jpg', { serve: true, expressao: 'sorrindo', origem: 'banco', nicho: NICHO }],
    ['u1/banco/r1.jpg', { serve: true, expressao: 'seria', origem: 'banco', nicho: NICHO }],
  ])
  const ctxDados = { negocio: { nicho: 'Autoestima feminina' }, produtos: [], ramo: CRIADORA, fotosInfo: info }
  test('a foto do dia primeiro e mais 2 que combinam com o tom; sempre as mesmas para o mesmo post', () => {
    const post = { id: 'v1', tipo: 'video', tom: 'leve', foto_path: 'u1/banco/dia.jpg' }
    const f = fotosDaMontagem(post, ctxDados)
    expect(f).toHaveLength(3)
    expect(f[0]).toBe('u1/banco/dia.jpg')
    expect(f.slice(1).every((p) => /\/s\d\.jpg$/.test(p))).toBe(true)
    expect(fotosDaMontagem(post, ctxDados)).toEqual(f)
  })
  test('sem foto no post: nenhuma', () => {
    expect(fotosDaMontagem({ id: 'v2', tipo: 'video', tom: 'leve', foto_path: null, sem_foto: true }, ctxDados)).toEqual([])
  })
})
