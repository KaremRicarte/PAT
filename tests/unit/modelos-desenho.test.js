// Desenho dos modelos de capa com foto (Task 5): texto dentro da arte, título inteiro, nenhum texto fixo dos
// protótipos, nada pintado por cima do texto e enfeite só no nicho que tem kit.
import { vi } from 'vitest'
import { contextoFalso, TelaFalsa, fotoFalsa } from './canvasFalso.js'

const enfeitesDesenhados = []
vi.mock('../../app/src/artes/modelos/enfeites.js', async (importOriginal) => {
  const orig = await importOriginal()
  return { ...orig, desenharEnfeite: (...a) => { enfeitesDesenhados.push(a[1]); return orig.desenharEnfeite(...a) } }
})

const { CAPAS_COM_FOTO } = await import('../../app/src/artes/modelos/index.js')
const { dividirTitulo } = await import('../../app/src/artes/modelos/capas.js')
const { palavraGigante } = await import('../../app/src/artes/modelos/capas2.js')
const { folha } = await import('../../app/src/artes/familia.js')
const { vagasDoPost } = await import('../../app/src/artes/modelos/vagas.js')
const { NICHO_AUTOESTIMA, modeloPorId } = await import('../../app/src/artes/modelos/catalogo.js')

const IDS_A = ['m1', 'm4', 'm6', 'm13', 'm14', 'm15', 'm16', 'm17', 'm18', 'm19']
const IDS_B = ['m20', 'm21', 'm22', 'm23', 'm24', 'm25', 'm28', 'm29', 'm30', 'm31', 'm32', 'm34']
const IDS = [...IDS_A, ...IDS_B]
const PALETAS = {
  flor: { cor1: '#9E3B55', cor2: '#FBEDE6' },
  malibu: { cor1: '#0056d6', cor2: '#ebebeb' },
  edna: { cor1: '#B76E79', cor2: '#F6EFEA' },
}
const FORMAS = [{ W: 1080, H: 1350, tipo: 'feed' }, { W: 1080, H: 1920, tipo: 'stories' }, { W: 1080, H: 1350, tipo: 'car', paginas: 6 }]
const POSTS = [
  { titulo: 'Você não precisa estar pronta para se sentir bem consigo mesma hoje', gancho: 'Tem dias em que a gente acorda cansada de tentar. E tudo bem. Respira e começa de novo, no seu tempo.' },
  { titulo: 'Volte para você agora', gancho: 'Uma frase curta.' },
]
// textos fixos dos protótipos: nunca podem aparecer na arte
const FIXOS = ['esta.', 'inteira.', 'dia de me escolher', 'Eu me escolhi', 'e foi a primeira vez.', 'sem pedir licença', 'um pouco', 'sobre mim',
  'Floresça por você', 'Arraste para ler', 'nº 12 · dezembro', "'26 12 04", 'Hoje eu me arrumei pra mim. Não pra foto, não pra ninguém.',
  'deixa…', '…a luz', 'entrar.', 'Querida eu…', 'com carinho, eu', 'INTEIRA', 'Florescer também é', 'se olhar com calma.', 'Tem coisa brotando em mim.',
  'De todas as versões, escolhi a que sorri.', 'Segurança não é barulho.', 'É presença.', 'Eu não volto mais para o lugar onde me diminuí',
  'Às vezes a luz chega', 'só para você.', 'Você é a mulher que', 'estava esperando.', 'Cor só no que importa:', 'você.']

const palavras = (s) => String(s).toLocaleLowerCase('pt-BR').split(/\s+/).map((p) => p.replace(/[.,;:!?…"“”]+/g, '')).filter(Boolean)

function desenhar(id, { paleta = PALETAS.flor, forma = FORMAS[0], post = POSTS[0], nicho = NICHO_AUTOESTIMA, assinatura = { texto: '@clientedoteste', logo: false } } = {}) {
  const { ctx, textos, ops, pilha } = contextoFalso(forma)
  TelaFalsa.criadas.length = 0; TelaFalsa.contextos.length = 0
  const pecas = { ...post, rotulo: 'Ateliê da Cliente', assinatura }
  const f = folha(ctx, { pecas, cores: paleta, estilo: 'elegante', W: forma.W, H: forma.H, tipo: forma.tipo, pagina: 1, paginas: forma.paginas ?? 1, nicho })
  const n = modeloPorId(id).fotos.length
  const fotos = Array.from({ length: n }, (_, i) => fotoFalsa(800 + i * 100, 1000))
  CAPAS_COM_FOTO[id](f, vagasDoPost(pecas), fotos)
  // todo save tem o seu restore, e as telas fora da página foram soltas
  expect(pilha).toEqual([])
  for (const t of TelaFalsa.criadas) expect([t.width, t.height]).toEqual([0, 0])
  // o texto desenhado em telas fora da página (a palavra gigante do m30) também conta
  const fora = TelaFalsa.contextos.flatMap((c) => c.textos.map((t) => t.s))
  return { textos, ops, fora, fotos, telas: TelaFalsa.criadas.length, ctxsFora: [...TelaFalsa.contextos], criadas: [...TelaFalsa.criadas] }
}

beforeAll(() => { globalThis.OffscreenCanvas = TelaFalsa })
afterAll(() => { delete globalThis.OffscreenCanvas })

test('CAPAS_COM_FOTO tem os 22 modelos de capa (partes A e B)', () => {
  for (const id of IDS) expect(typeof CAPAS_COM_FOTO[id]).toBe('function')
})

describe.each(IDS)('%s', (id) => {
  test('todo texto dentro da arte, título inteiro, sem texto fixo, nada por cima do texto (3 paletas, feed, story, carrossel)', () => {
    for (const paleta of Object.values(PALETAS)) {
      for (const forma of FORMAS) {
        for (const post of POSTS) {
          const { textos, ops, fora } = desenhar(id, { paleta, forma, post })
          expect(textos.length).toBeGreaterThan(0)
          for (const t of textos) {
            expect(t.esq, `${t.s} esq`).toBeGreaterThanOrEqual(-0.5)
            expect(t.dir, `${t.s} dir`).toBeLessThanOrEqual(forma.W + 0.5)
            expect(t.topo, `${t.s} topo`).toBeGreaterThanOrEqual(-0.5)
            expect(t.base, `${t.s} base`).toBeLessThanOrEqual(forma.H + 0.5)
            expect(FIXOS).not.toContain(t.s)
            expect(t.s).not.toMatch(/…$/)
          }
          for (const t of fora) expect(FIXOS).not.toContain(t)
          const escrito = [...textos.map((t) => t.s), ...fora, fora.join('')].flatMap((t) => palavras(t))
          for (const p of palavras(post.titulo)) expect(escrito, `"${p}" do título`).toContain(p)
          const primeiro = ops.findIndex((o) => o.op === 'fillText')
          expect(ops.slice(primeiro).filter((o) => o.op !== 'fillText')).toEqual([])
          const assin = textos.find((t) => t.s === '@clientedoteste')
          expect(assin).toBeTruthy()
          // o texto do post termina acima da assinatura
          for (const t of textos) if (t !== assin) expect(t.base, `${t.s} encosta na assinatura`).toBeLessThanOrEqual(assin.topo)
        }
      }
    }
  })

  test('nicho sem kit: nenhum enfeite; nunca enfeite de outro nicho', () => {
    enfeitesDesenhados.length = 0
    for (const forma of FORMAS) desenhar(id, { forma, nicho: 'advocacia' })
    desenhar(id, { nicho: null })
    expect(enfeitesDesenhados).toEqual([])
  })
})

test('m6 no nicho autoestima desenha a flor e o ramo', () => {
  enfeitesDesenhados.length = 0
  desenhar('m6', { nicho: NICHO_AUTOESTIMA })
  expect(enfeitesDesenhados.sort()).toEqual(['flor', 'ramo'])
})

test('m14: a palavra à mão e o resto do título, sem repetir a palavra', () => {
  const { textos } = desenhar('m14', { post: POSTS[0] })
  expect(textos.some((t) => t.s === 'hoje' && /Parisienne/.test(t.font))).toBe(true)
  expect(textos.filter((t) => /hoje/i.test(t.s))).toHaveLength(1)
})

test('m16: a legenda à mão vem do gancho e o título em letra de máquina', () => {
  const { textos } = desenhar('m16', { post: POSTS[0] })
  const mao = textos.filter((t) => /Parisienne/.test(t.font)).map((t) => t.s).join(' ')
  expect(mao).toContain('cansada')
  expect(textos.some((t) => /Courier Prime/.test(t.font) && /pronta/.test(t.s))).toBe(true)
})

test('título e gancho decompostos (NFD): todo texto desenhado sai composto (NFC)', () => {
  const post = { titulo: 'Você não precisa estar pronta'.normalize('NFD'), gancho: 'Não é sobre perfeição. É sobre você.'.normalize('NFD') }
  expect(post.titulo).not.toBe(post.titulo.normalize('NFC'))
  for (const id of IDS_A) {
    for (const forma of FORMAS) {
      const { textos } = desenhar(id, { post, forma, assinatura: { texto: '@café', logo: false } })
      for (const t of textos) expect(t.s, `${id}: ${t.s}`).toBe(t.s.normalize('NFC'))
    }
  }
})

test('canvasFalso: restore sem save é erro', () => {
  const { ctx } = contextoFalso()
  expect(() => ctx.restore()).toThrow()
})

describe('dividirTitulo (m6): a primeira parte em letra cursiva, o resto na letra forte', () => {
  test.each([
    ['um pouco sobre mim', 'um pouco', 'sobre mim'],
    ['Volte para você', 'Volte', 'para você'],
    ['Autoestima', '', 'Autoestima'],
    ['Cuidar de si', 'Cuidar', 'de si'],
    ['Você não precisa estar pronta para se sentir bem', 'Você não precisa', 'estar pronta para se sentir bem'],
    ['Florescer também é se olhar com calma', 'Florescer também é', 'se olhar com calma'],
    ['Inconstitucionalissimamente maravilhosamente bonita hoje', 'Inconstitucionalissimamente', 'maravilhosamente bonita hoje'],
  ])('%s', (titulo, mao, resto) => {
    expect(dividirTitulo(titulo)).toEqual({ mao, resto })
  })
})

test('as fontes dos modelos (cursiva e de máquina) carregam com as do estilo', async () => {
  const { fontesDoLook, LOOKS } = await import('../../app/src/artes/looks.js')
  for (const look of Object.values(LOOKS)) {
    const fontes = fontesDoLook(look).join('|')
    expect(fontes).toContain('Parisienne')
    expect(fontes).toContain('Courier Prime')
  }
})

test('m4: o selo fica na parte de baixo da arte (o rosto no alto fica livre)', () => {
  for (const forma of FORMAS.slice(0, 2)) {
    for (const post of POSTS) {
      const { textos } = desenhar('m4', { forma, post })
      for (const t of textos) expect(t.topo, t.s).toBeGreaterThanOrEqual(forma.H * 0.4)
    }
  }
})

test('os modelos com filtro nos pixels usam telas fora da página e soltam todas', () => {
  for (const id of ['m13', 'm14', 'm15', 'm16', 'm19']) expect(desenhar(id).telas).toBeGreaterThan(0)
})

// ---------- parte B ----------

test('m20, m21, m28 e m32 (só autoestima): ornamento só pelo kit do nicho; m20 leva o ramo', () => {
  enfeitesDesenhados.length = 0
  desenhar('m20', { nicho: NICHO_AUTOESTIMA })
  expect(enfeitesDesenhados).toEqual(['ramo'])
  enfeitesDesenhados.length = 0
  for (const id of ['m21', 'm28', 'm32']) desenhar(id, { nicho: NICHO_AUTOESTIMA })
  for (const id of IDS_B) desenhar(id, { nicho: 'advocacia' })
  expect(enfeitesDesenhados).toEqual([])
})

test('m22: a palavra à mão em letra cursiva e o título sem ela', () => {
  const { textos } = desenhar('m22', { post: POSTS[0] })
  expect(textos.filter((t) => /Parisienne/.test(t.font)).map((t) => t.s)).toEqual(['hoje'])
  expect(textos.some((t) => !/Parisienne/.test(t.font) && /pronta/.test(t.s))).toBe(true)
  expect(textos.filter((t) => /hoje/i.test(t.s))).toHaveLength(1)
})

test('m22: as três sérias vão filtradas e apagadas; a quarta (a que sorri, fotos[3]) vai nítida na grade', () => {
  const { fotos, ops, ctxsFora } = desenhar('m22')
  // as três telas dos filtros receberam fotos[0..2], na ordem
  expect(ctxsFora.map((c) => c.ops.find((o) => o.op === 'drawImage')?.img)).toEqual(fotos.slice(0, 3))
  // na arte, a foto desenhada direto é a quarta, e só ela; a elipse (stroke) vem depois dela
  const direto = ops.map((o, i) => [o, i]).filter(([o]) => o.op === 'drawImage' && fotos.includes(o.img))
  expect(direto.map(([o]) => o.img)).toEqual([fotos[3]])
  expect(ops.findIndex((o, i) => o.op === 'stroke' && i > direto[0][1])).toBeGreaterThan(direto[0][1])
  expect(modeloPorId('m22').fotos[3]).toBe('sorrindo')
})

test('m29: o começo do título em letra cursiva (regra do m6) e o resto na letra forte', () => {
  const { textos } = desenhar('m29', { post: { titulo: 'Deixa a luz entrar' } })
  expect(textos.filter((t) => /Parisienne/.test(t.font)).map((t) => t.s).join(' ')).toBe('Deixa a')
  expect(textos.filter((t) => !/Parisienne/.test(t.font) && t.s !== '@clientedoteste').map((t) => t.s).join(' ')).toBe('luz entrar')
})

describe('palavraGigante (m30)', () => {
  test.each([
    ['Segurança não é barulho', 'Segurança', 'não é barulho'],
    ['Eu me escolhi', 'escolhi', 'Eu me'],
    ['Você não precisa estar pronta', 'precisa', 'Você não estar pronta'],
    ['Autoestima', 'Autoestima', ''],
    ['Desenvolvimento pessoal', 'pessoal', 'Desenvolvimento'],
    ['Inconstitucionalissimamente institucionalizada', 'institucionalizada', 'Inconstitucionalissimamente'],
    ['Floresça, sempre!', 'Floresça', 'sempre!'],
  ])('%s', (titulo, palavra, resto) => expect(palavraGigante(titulo)).toEqual({ palavra, resto }))
})

test('m30: a palavra gigante sai em maiúsculas na tela fora da página (inteira, ou em duas linhas) e o resto do título em cima', () => {
  const um = desenhar('m30', { post: { titulo: 'Segurança não é barulho' } })
  expect(um.fora).toEqual(['SEGURANÇA'])
  expect(um.textos.map((t) => t.s).filter((s) => s !== '@clientedoteste').join(' ')).toBe('não é barulho')
  expect(um.telas).toBe(1)
  // 9 letras em duas linhas quando não cabe em uma só com tamanho bom
  const dois = desenhar('m30', { post: { titulo: 'Desenvolvimento' } })
  expect(dois.fora.join('')).toBe('DESENVOLVIMENTO')
  const curta = desenhar('m30', { post: { titulo: 'Floresça' } })
  expect(curta.fora).toEqual(['FLORESÇA'])
  expect(curta.textos.map((t) => t.s)).toEqual(['@clientedoteste'])
})

test('m31: a legenda em letra cursiva na carta e a assinatura é o @ do perfil (sem texto fixo)', () => {
  const { textos } = desenhar('m31', { post: POSTS[0] })
  const mao = textos.filter((t) => /Parisienne/.test(t.font)).map((t) => t.s)
  expect(mao.join(' ')).toContain('cansada')
  expect(mao.at(-1)).toBe('@clientedoteste')
  expect(textos.filter((t) => t.s === '@clientedoteste')).toHaveLength(1)
  // sem @ e sem logo: assina com o nome
  const nome = desenhar('m31', { post: POSTS[0], assinatura: { texto: '', logo: false } })
  expect(nome.textos.every((t) => !/carinho/i.test(t.s))).toBe(true)
})

test('m32: antes e hoje vêm do post, sem rótulos, no máximo 2 linhas cada e longe do rosto', () => {
  const longo = { titulo: 'Eu me vi de outro jeito', gancho: 'Antes eu me escondia nas fotos e evitava qualquer espelho. Hoje eu apareço inteira e gosto do que vejo.' }
  for (const post of [{ titulo: 'Eu me vi de outro jeito', gancho: 'Antes eu me escondia nas fotos. Hoje eu apareço inteira.' }, longo]) {
    for (const forma of FORMAS.slice(0, 2)) {
      const { textos } = desenhar('m32', { post, forma })
      const s = textos.map((t) => t.s).join(' ')
      expect(s).toContain('Antes eu me escondia')
      expect(s).toContain('Hoje eu apareço')
      expect(textos.map((t) => t.s)).not.toContain('antes')
      expect(textos.map((t) => t.s)).not.toContain('hoje')
      // o bloco "antes" (alto) tem no máximo 2 linhas e termina no alto da arte
      const linhasDe = (ts) => new Set(ts.map((t) => Math.round(t.topo))).size // um fillText por palavra
      const alto = textos.filter((t) => t.topo < forma.H * 0.3)
      expect(linhasDe(alto)).toBeLessThanOrEqual(2)
      for (const t of alto) expect(t.base).toBeLessThanOrEqual(forma.H * 0.17)
      // o bloco "hoje": no máximo 2 linhas, na metade de baixo
      const meio = textos.filter((t) => /^(Hoje|eu apareço|inteira|gosto|e gosto|do que vejo)/i.test(t.s) || t.s.includes('Hoje') || t.s.includes('apareço') || t.s.includes('vejo'))
      expect(linhasDe(meio)).toBeLessThanOrEqual(2)
      for (const t of meio) expect(t.topo).toBeGreaterThan(forma.H * 0.5)
    }
  }
  expect(desenhar('m32', { post: POSTS[1] }).textos.map((t) => t.s).some((s) => /^(antes|hoje)$/.test(s))).toBe(false)
})

test('m30: a tela da palavra tem espaço para a cedilha e as caudas (altura >= 1,15 do tamanho da letra)', () => {
  for (const titulo of ['Segurança não é barulho', 'Floresça', 'Desenvolvimento']) {
    const { ctxsFora, criadas } = desenhar('m30', { post: { titulo } })
    const tam = Number(/([\d.]+)px/.exec(ctxsFora[0].textos[0].font)[1])
    expect(criadas[0].altura0, titulo).toBeGreaterThanOrEqual(tam * 1.15)
  }
})

// alfa de um preenchimento (cor sólida rgba ou degradê vertical) na altura y; null se não for um véu
function alfaEm(op, y) {
  const a = (c) => Number(/rgba?\([^)]*?,\s*([\d.]+)\)\s*$/.exec(c)?.[1] ?? 1)
  const fill = op.fill
  if (typeof fill === 'string') return a(fill) * op.alpha
  if (fill?.stops?.length >= 2) {
    const t = Math.min(1, Math.max(0, (y - fill.y0) / ((fill.y1 - fill.y0) || 1)))
    const [[p0, c0], [p1, c1]] = [fill.stops[0], fill.stops.at(-1)]
    return (a(c0) + (a(c1) - a(c0)) * Math.min(1, Math.max(0, (t - p0) / ((p1 - p0) || 1)))) * op.alpha
  }
  return null
}

test('modelos com texto sobre foto: um véu pintado DEPOIS da última foto e antes do texto cobre a caixa de cada texto com alfa >= 0,45', () => {
  const postAH = { titulo: 'Eu me vi de outro jeito', gancho: 'Antes eu me escondia nas fotos. Hoje eu apareço inteira.' }
  const casos = [['m21', null, /^(precisa|pronta|estar|sentir|inteira|Você|não|para|se)$/], ['m23', null, /^(precisa|pronta|estar|sentir|inteira|Você|não|para|se)$/],
    ['m25', null, /^(precisa|pronta|estar|sentir|inteira|Você|não|para|se)$/], ['m31', null, /^(precisa|pronta|estar|sentir|inteira|Você|não|para|se)$/],
    ['m34', null, /^(precisa|pronta|estar|sentir|inteira|Você|não|para|se)$/],
    ['m32', postAH, /^(Antes|eu|me|escondia|nas|fotos|Hoje|apareço|inteira|vi|de|outro|jeito)$/]]
  for (const [id, post, re] of casos) {
    for (const forma of FORMAS.slice(0, 2)) {
      const { textos, ops } = desenhar(id, { forma, ...(post ? { post } : {}) })
      const alvo = textos.filter((t) => re.test(t.s.replace(/[.,]/g, '')))
      expect(alvo.length, id).toBeGreaterThan(0)
      const primeiro = ops.findIndex((o) => o.op === 'fillText')
      const ultimaFoto = ops.slice(0, primeiro).map((o) => o.op).lastIndexOf('drawImage')
      expect(ultimaFoto, `${id} tem foto`).toBeGreaterThanOrEqual(0)
      const veus = ops.slice(ultimaFoto + 1, primeiro).filter((o) => o.op === 'fillRect')
      for (const t of alvo) for (const y of [t.topo, t.base]) {
        const cobre = veus.some((o) => o.x <= t.esq + 0.5 && o.x + o.w >= t.dir - 0.5 && o.y <= y && o.y + o.h >= y && (alfaEm(o, y) ?? 0) >= 0.45)
        expect(cobre, `${id} ${forma.tipo}: "${t.s}" em y=${Math.round(y)}`).toBe(true)
      }
    }
  }
})

test('m32: antes e hoje de até 45 letras (inclusive palavras longas) nunca são cortados e ficam longe do rosto; 46 ou mais: o modelo não é escolhido', async () => {
  const pares = [
    ['Antes eu me escondia nas fotos e nos espelhos', 'Hoje eu me reconheço inteira nas fotos aqui'], // 45 e 43 letras
    ['Antes extraordinariamente inconstitucional', 'Hoje internacionalizadamente desconhecida'], // palavras longas: precisam de mais encolhimento
  ]
  for (const [antes, hoje] of pares) {
    expect(Math.max(antes.length, hoje.length)).toBeLessThanOrEqual(45)
    for (const forma of FORMAS.slice(0, 2)) {
      const { textos } = desenhar('m32', { forma, post: { titulo: 'Eu me vi de outro jeito', gancho: `${antes}. ${hoje}.` } })
      expect(textos.every((t) => !t.s.endsWith('…'))).toBe(true)
      const palavrasDe = (frase) => frase.split(' ')
      const escritas = textos.map((t) => t.s)
      for (const p of [...palavrasDe(antes), ...palavrasDe(hoje)]) expect(escritas, p).toContain(p)
      // antes: no alto, acima do rosto; hoje: na metade de baixo
      for (const t of textos.filter((x) => palavrasDe(antes).includes(x.s) && x.topo < forma.H * 0.3)) expect(t.base, t.s).toBeLessThanOrEqual(forma.H * 0.17)
      for (const t of textos.filter((x) => palavrasDe(hoje).includes(x.s) && x.topo > forma.H * 0.5)) expect(t.topo).toBeGreaterThan(forma.H * 0.5)
    }
  }
  const { escolherModelos } = await import('../../app/src/artes/modelos/escolha.js')
  const fotos = [{ path: 'a', expressao: 'seria' }, { path: 'b', expressao: 'sorrindo' }]
  const ids = (gancho) => { const r = new Set(); for (let i = 0; i < 40; i++) r.add(escolherModelos([{ id: `p${i}`, lugar: 'capa', tom: 'intimo', pecas: { titulo: 'Eu me vi', gancho } }], { nicho: NICHO_AUTOESTIMA, fotos })[0]?.id); return r }
  const antes45 = 'Antes eu me escondia nas fotos e nos espelhos', antes46 = `${antes45}!`.replace('!', 's')
  expect(antes46.length).toBe(46)
  expect(ids(`${antes45}. Hoje eu apareço.`).has('m32')).toBe(true)
  expect(ids(`${antes46}. Hoje eu apareço.`).has('m32')).toBe(false)
  expect(ids('Antes eu me escondia. Hoje eu apareço inteira e feliz nas fotos de agora.').has('m32')).toBe(false)
})

test('os modelos B com filtro nos pixels usam telas fora da página e soltam todas', () => {
  for (const id of ['m21', 'm22', 'm23', 'm24', 'm30', 'm32', 'm34']) expect(desenhar(id).telas, id).toBeGreaterThan(0)
})

test('m31: o título fica abaixo do rosto (o alto da foto fica livre)', () => {
  for (const forma of FORMAS.slice(0, 2)) for (const post of POSTS) {
    for (const t of desenhar('m31', { forma, post }).textos) expect(t.topo, t.s).toBeGreaterThanOrEqual(forma.H * 0.4)
  }
})
