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
const { folha } = await import('../../app/src/artes/familia.js')
const { vagasDoPost } = await import('../../app/src/artes/modelos/vagas.js')
const { NICHO_AUTOESTIMA, modeloPorId } = await import('../../app/src/artes/modelos/catalogo.js')

const IDS_A = ['m1', 'm4', 'm6', 'm13', 'm14', 'm15', 'm16', 'm17', 'm18', 'm19']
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
  'Floresça por você', 'Arraste para ler', 'nº 12 · dezembro', "'26 12 04", 'Hoje eu me arrumei pra mim. Não pra foto, não pra ninguém.']

const palavras = (s) => String(s).toLocaleLowerCase('pt-BR').split(/\s+/).map((p) => p.replace(/[.,;:!?…"“”]+/g, '')).filter(Boolean)

function desenhar(id, { paleta = PALETAS.flor, forma = FORMAS[0], post = POSTS[0], nicho = NICHO_AUTOESTIMA, assinatura = { texto: '@clientedoteste', logo: false } } = {}) {
  const { ctx, textos, ops, pilha } = contextoFalso(forma)
  TelaFalsa.criadas.length = 0
  const pecas = { ...post, rotulo: 'Ateliê da Cliente', assinatura }
  const f = folha(ctx, { pecas, cores: paleta, estilo: 'elegante', W: forma.W, H: forma.H, tipo: forma.tipo, pagina: 1, paginas: forma.paginas ?? 1, nicho })
  const n = modeloPorId(id).fotos.length
  const fotos = Array.from({ length: n }, (_, i) => fotoFalsa(800 + i * 100, 1000))
  CAPAS_COM_FOTO[id](f, vagasDoPost(pecas), fotos)
  // todo save tem o seu restore, e as telas fora da página foram soltas
  expect(pilha).toEqual([])
  for (const t of TelaFalsa.criadas) expect([t.width, t.height]).toEqual([0, 0])
  return { textos, ops, telas: TelaFalsa.criadas.length }
}

beforeAll(() => { globalThis.OffscreenCanvas = TelaFalsa })
afterAll(() => { delete globalThis.OffscreenCanvas })

test('CAPAS_COM_FOTO tem os 10 modelos da parte A', () => {
  for (const id of IDS_A) expect(typeof CAPAS_COM_FOTO[id]).toBe('function')
})

describe.each(IDS_A)('%s', (id) => {
  test('todo texto dentro da arte, título inteiro, sem texto fixo, nada por cima do texto (3 paletas, feed, story, carrossel)', () => {
    for (const paleta of Object.values(PALETAS)) {
      for (const forma of FORMAS) {
        for (const post of POSTS) {
          const { textos, ops } = desenhar(id, { paleta, forma, post })
          expect(textos.length).toBeGreaterThan(0)
          for (const t of textos) {
            expect(t.esq, `${t.s} esq`).toBeGreaterThanOrEqual(-0.5)
            expect(t.dir, `${t.s} dir`).toBeLessThanOrEqual(forma.W + 0.5)
            expect(t.topo, `${t.s} topo`).toBeGreaterThanOrEqual(-0.5)
            expect(t.base, `${t.s} base`).toBeLessThanOrEqual(forma.H + 0.5)
            expect(FIXOS).not.toContain(t.s)
            expect(t.s).not.toMatch(/…$/)
          }
          const escrito = textos.flatMap((t) => palavras(t.s))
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
