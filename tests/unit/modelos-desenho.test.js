// Desenho dos modelos de capa com foto (Task 5): texto dentro da arte, título inteiro, nenhum texto fixo dos
// protótipos, nada pintado por cima do texto e enfeite só no nicho que tem kit.
import { vi } from 'vitest'
import { contextoFalso, TelaFalsa, fotoFalsa } from './canvasFalso.js'
import * as comumDosModelos from '../../app/src/artes/modelos/comum.js'
import { contraste as contrasteDe } from '../../app/src/artes/familia.js'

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
}, 20000) // desenha cada modelo em 3 paletas e 3 formas: passa dos 5 s com a suíte inteira rodando junto

test('m6 no nicho autoestima desenha a flor e o ramo', () => {
  enfeitesDesenhados.length = 0
  desenhar('m6', { nicho: NICHO_AUTOESTIMA })
  expect(enfeitesDesenhados.sort()).toEqual(['flor', 'ramo'])
})

test('m14: a palavra à mão e o resto do título, sem repetir a palavra', () => {
  const { textos } = desenhar('m14', { post: POSTS[0] })
  expect(textos.some((t) => t.s === 'hoje' && /Parisienne/.test(t.font))).toBe(true)
  // a palavra só à mão (o halo a pinta mais de uma vez no mesmo lugar); o título não a repete
  expect(textos.filter((t) => /hoje/i.test(t.s)).every((t) => t.s === 'hoje' && /Parisienne/.test(t.font))).toBe(true)
})

test('m14: a palavra à mão sobre foto clara sai escura e com halo claro (sempre em destaque)', () => {
  const { destaqueSobreFoto } = comumDosModelos
  const clara = { getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(240) }) }
  const d = destaqueSobreFoto(clara, 0, 0, 20, 10, '#d9b8e6')
  expect(contrasteDe(d.cor, '#f0f0f0')).toBeGreaterThanOrEqual(4.5)
  expect(d.halo).toMatch(/255,255,255/)
  const escura = { getImageData: (x, y, w, h) => { const a = new Uint8ClampedArray(w * h * 4); for (let i = 3; i < a.length; i += 4) a[i] = 255; return { data: a } } }
  const e = destaqueSobreFoto(escura, 0, 0, 20, 10, '#d9b8e6')
  expect(contrasteDe(e.cor, '#000000')).toBeGreaterThanOrEqual(4.5)
  expect(e.halo).toMatch(/0,0,0/)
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
}, 20000)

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

// ---------- Task 6: páginas de dentro, fecho e stories ----------

const { MODELOS_COM_FOTO, PAGINAS_COM_FOTO, STORIES_COM_FOTO } = await import('../../app/src/artes/modelos/index.js')

const IDS_PAG = ['m8', 'm27', 'm33', 'm35']
const IDS_STORY = ['m9', 'm26', 'm36']
const IDS_T6 = [...IDS_PAG, ...IDS_STORY]
// textos fixos dos protótipos que nunca podem aparecer na arte
const FIXOS_T6 = ['RECIBO DO AMOR-PRÓPRIO', 'você é capaz', 'descansar não é preguiça', 'eu me escolho', 'Clica no link da bio', 'bora conversar?',
  'Me pergunte qualquer coisa sobre autoestima', 'Você já se elogiou hoje?', 'SIM', 'AINDA NÃO', 'obrigada, volte sempre', 'TOTAL', 'EU, INTEIRA',
  'Ninguém pergunta como está', 'quem cuida.', 'me conta…', 'Escreva aqui…', 'O cuidado com você também é prioridade.', 'Me conta: o que você fez por você hoje?']
const FECHO = { siga: 'Siga @clientedoteste para mais conteúdo sobre autoestima.', salve: 'Salve para reler quando precisar.', envie: 'Envie para quem precisa ouvir isso.' }
const BLOCOS = {
  gancho: 'Tem dias em que a gente acorda cansada de tentar. E tudo bem.',
  meios: ['Respira e começa de novo, no seu tempo.', 'A mulher que cuida vira estrutura. E estrutura ninguém olha.'],
  convite: 'Se ninguém te perguntou hoje, eu pergunto: como você está de verdade?',
}
const POST_PAG = { titulo: 'Você não precisa estar pronta para se sentir bem consigo mesma hoje', gancho: BLOCOS.gancho, blocos: BLOCOS, fecho: FECHO,
  itens: ['Descansar sem culpa', 'Dizer não sem explicar', 'Tomar café sozinha', 'Aceitar um elogio'] }
const POST_PAG_CURTO = { titulo: 'Volte para você', gancho: 'Uma frase curta.', blocos: { gancho: 'Uma frase curta.', meios: ['Só isso.'], convite: 'Venha.' }, fecho: { siga: 'Siga @a para mais.', salve: 'Salve.', envie: 'Envie.' },
  itens: ['Descansar', 'Dizer não', 'Respirar'] }
const POST_ENQ = { titulo: 'Você se elogiou hoje?', enquete: true, gancho: 'Enquete: Sim, muito / Ainda não', fecho: FECHO }
const POST_CX = { titulo: 'Como você está de verdade?', gancho: 'Caixinha: Me conta um sonho seu', fecho: FECHO }
// o post de cada modelo e o que ele tem de desenhar (palavras que precisam aparecer)
const POSTS_T6 = {
  m8: [POST_PAG, POST_PAG_CURTO], m27: [POST_PAG, POST_PAG_CURTO], m33: [{ ...POST_PAG, itens: POST_PAG.itens.slice(0, 3) }, POST_PAG_CURTO],
  m35: [{ ...POST_PAG, itens: [...POST_PAG.itens, 'Fechar o dia', 'Dormir bem'] }, POST_PAG_CURTO], m9: [POST_PAG, POST_PAG_CURTO],
  m26: [POST_ENQ, { ...POST_ENQ, titulo: 'Você já se deu um abraço de verdade hoje, sem pressa nenhuma?' }], m36: [POST_CX, { ...POST_CX, gancho: 'Caixinha: Qual o seu maior medo ao se mostrar nas redes sociais hoje?' }],
}
const ESPERADO = {
  m8: (p) => [p.fecho.siga, p.fecho.salve, p.fecho.envie], m27: (p, pg) => [pg === 2 ? p.blocos.gancho : p.blocos.meios[pg - 3]],
  m33: (p) => p.itens.slice(0, 3), m35: (p) => [p.titulo, ...p.itens], m9: (p) => [p.titulo],
  m26: (p) => [p.titulo], m36: (p) => [p.gancho.replace(/^Caixinha:\s*/, '')],
}
const FORMAS_T6 = [{ W: 1080, H: 1350, tipo: 'car', paginas: 5 }, { W: 1080, H: 1920, tipo: 'stories', paginas: 1 }, { W: 1080, H: 1350, tipo: 'feed', paginas: 1 }]

function desenharT6(id, { paleta = PALETAS.flor, forma = FORMAS_T6[0], post = POSTS_T6[id][0], nicho = NICHO_AUTOESTIMA, pagina = 2, assinatura = { texto: '@clientedoteste', logo: false } } = {}) {
  const { ctx, textos, ops, pilha } = contextoFalso(forma)
  TelaFalsa.criadas.length = 0; TelaFalsa.contextos.length = 0
  const pecas = { ...post, rotulo: 'Ateliê da Cliente', assinatura }
  const f = folha(ctx, { pecas, cores: paleta, estilo: 'elegante', W: forma.W, H: forma.H, tipo: forma.tipo, pagina, paginas: forma.paginas ?? 1, nicho })
  const n = modeloPorId(id).fotos.length
  const fotos = Array.from({ length: n }, (_, i) => fotoFalsa(800 + i * 100, 1000))
  MODELOS_COM_FOTO[id](f, vagasDoPost(pecas), fotos)
  expect(pilha).toEqual([])
  for (const t of TelaFalsa.criadas) expect([t.width, t.height]).toEqual([0, 0])
  return { textos, ops, fotos, telas: TelaFalsa.criadas.length, f }
}

test('registro: as páginas, o fecho e os stories com foto (29 modelos no total, cada id em um só mapa)', () => {
  expect(Object.keys(PAGINAS_COM_FOTO).sort()).toEqual([...IDS_PAG].sort())
  expect(Object.keys(STORIES_COM_FOTO).sort()).toEqual([...IDS_STORY].sort())
  expect(Object.keys(MODELOS_COM_FOTO)).toHaveLength(29)
  for (const id of Object.keys(MODELOS_COM_FOTO)) expect(modeloPorId(id), id).toBeTruthy()
  for (const id of IDS_T6) expect(Object.isFrozen(MODELOS_COM_FOTO) && typeof MODELOS_COM_FOTO[id]).toBe('function')
})

describe.each(IDS_T6)('%s (task 6)', (id) => {
  test('todo texto dentro da arte, o texto do post inteiro, nenhum texto fixo, só texto depois do primeiro texto, termina acima da assinatura', () => {
    for (const paleta of Object.values(PALETAS)) for (const forma of FORMAS_T6) for (const post of POSTS_T6[id]) {
      for (const pagina of id === 'm27' ? [2, 3] : [forma.paginas > 1 ? forma.paginas : 1]) {
        const { textos, ops } = desenharT6(id, { paleta, forma, post, pagina })
        expect(textos.length).toBeGreaterThan(0)
        for (const t of textos) {
          expect(t.esq, `${t.s} esq`).toBeGreaterThanOrEqual(-0.5)
          expect(t.dir, `${t.s} dir`).toBeLessThanOrEqual(forma.W + 0.5)
          expect(t.topo, `${t.s} topo`).toBeGreaterThanOrEqual(-0.5)
          expect(t.base, `${t.s} base`).toBeLessThanOrEqual(forma.H + 0.5)
          expect(FIXOS).not.toContain(t.s)
          expect(FIXOS_T6).not.toContain(t.s)
          expect(t.s).not.toMatch(/…$/)
          expect(t.s).toBe(t.s.normalize('NFC'))
        }
        const escrito = textos.flatMap((t) => palavras(t.s))
        for (const frase of ESPERADO[id](post, pagina)) for (const p of palavras(frase)) expect(escrito, `${id}: "${p}"`).toContain(p)
        const primeiro = ops.findIndex((o) => o.op === 'fillText')
        // m26: a pergunta e o rabisco do adesivo são pintados antes da assinatura
        if (id !== 'm26') expect(ops.slice(primeiro).filter((o) => o.op !== 'fillText')).toEqual([])
        // a assinatura é o último texto desenhado (o Siga do fecho também cita o @)
        const assin = textos.findLast((t) => t.s === '@clientedoteste')
        expect(assin).toBe(textos.at(-1))
        for (const t of textos) if (t !== assin) expect(t.base, `${id}: ${t.s} encosta na assinatura`).toBeLessThanOrEqual(assin.topo)
      }
    }
  })

  test('nicho sem kit: nenhum enfeite', () => {
    enfeitesDesenhados.length = 0
    for (const forma of FORMAS_T6) desenharT6(id, { forma, nicho: 'advocacia' })
    desenharT6(id, { nicho: null })
    expect(enfeitesDesenhados).toEqual([])
  })

  test('texto decomposto (NFD) sai composto (NFC)', () => {
    const post = JSON.parse(JSON.stringify(POSTS_T6[id][0]), (k, v) => (typeof v === 'string' ? v.normalize('NFD') : v))
    for (const forma of FORMAS_T6) for (const t of desenharT6(id, { post, forma, assinatura: { texto: '@café', logo: false } }).textos) expect(t.s).toBe(t.s.normalize('NFC'))
  })
}, 20000)

test('m27: o número da página "02 / 05" e o texto da própria página', () => {
  const p2 = desenharT6('m27', { pagina: 2 }).textos.map((t) => t.s)
  expect(p2).toContain('02 / 05')
  const p3 = desenharT6('m27', { pagina: 3 }).textos.map((t) => t.s).join(' ')
  expect(p3).toContain('03 / 05')
  expect(p3).toContain('Respira')
  expect(p3).not.toContain('cansada')
  const p4 = desenharT6('m27', { pagina: 4 }).textos.map((t) => t.s).join(' ')
  expect(p4).toContain('04 / 05')
  expect(p4).toContain('estrutura')
})

test('m8: desenha as 3 frases do fecho do post e nada fixo (nunca "Clica no link da bio"); sem Instagram, sem a frase do Siga', () => {
  const { textos } = desenharT6('m8', { pagina: 5 })
  const s = textos.map((t) => t.s).join(' ')
  for (const frase of Object.values(FECHO)) expect(s).toContain(frase)
  expect(s).not.toMatch(/clica|link da bio|florescer/i)
  // só as palavras do fecho e a assinatura
  const permitido = new Set([...Object.values(FECHO).flatMap((x) => x.split(' ')), '@clientedoteste'])
  for (const t of textos) expect(permitido.has(t.s), t.s).toBe(true)
  const sem = desenharT6('m8', { post: { ...POST_PAG, fecho: { siga: null, salve: FECHO.salve, envie: FECHO.envie } } }).textos.map((t) => t.s).join(' ')
  expect(sem).not.toContain('Siga')
  expect(sem).toContain('Salve para reler')
})

test('m35: só o título do post e os itens (4 a 6), sem coluna da direita e sem nenhum texto de recibo fixo', () => {
  for (const n of [4, 5, 6]) {
    const itens = ['Descansar sem culpa', 'Dizer não sem explicar', 'Tomar café sozinha', 'Aceitar um elogio', 'Fechar o dia', 'Dormir bem'].slice(0, n)
    for (const forma of FORMAS_T6) {
      const { textos } = desenharT6('m35', { forma, post: { ...POST_PAG, itens } })
      const permitido = new Set([...palavras(POST_PAG.titulo), ...itens.flatMap(palavras), '@clientedoteste'])
      for (const t of textos) expect(permitido.has(palavras(t.s)[0] ?? t.s) || t.s === '@clientedoteste', `${t.s}`).toBe(true)
      for (const item of itens) for (const p of palavras(item)) expect(textos.flatMap((t) => palavras(t.s)), p).toContain(p)
      // a letra é de máquina (Courier Prime); o recibo não tem uma segunda coluna: cada linha começa na margem esquerda do papel
      const corpo = textos.filter((t) => t.s !== '@clientedoteste')
      expect(corpo.every((t) => /Courier Prime/.test(t.font))).toBe(true)
      const semTitulo = textos.filter((t) => itens.some((i) => palavras(i).includes(palavras(t.s)[0])))
      expect(semTitulo.length).toBeGreaterThan(0)
      // nenhuma palavra de item fica na metade da direita do papel (a coluna do valor, que o protótipo tinha)
      for (const t of semTitulo.filter((x) => !palavras(POST_PAG.titulo).includes(palavras(x.s)[0]))) expect(t.esq, t.s).toBeLessThan(forma.W * 0.66)
    }
  }
})

test('m33: exatamente 3 bilhetes em letra cursiva com os 3 itens da lista (só o 1o ao 3o, se vier mais)', () => {
  const { textos } = desenharT6('m33', { post: POSTS_T6.m33[0] })
  expect(textos.filter((t) => /Parisienne/.test(t.font)).map((t) => t.s).join(' ')).toBe(POSTS_T6.m33[0].itens.join(' '))
  const mais = desenharT6('m33', { post: { ...POST_PAG, itens: [...POSTS_T6.m33[0].itens, 'um quarto item'] } }).textos
  expect(mais.map((t) => t.s).join(' ')).not.toContain('quarto')
  expect(mais.filter((t) => /Parisienne/.test(t.font)).map((t) => t.s).join(' ')).toBe(POSTS_T6.m33[0].itens.join(' '))
})

test('m26: a pergunta no alto, nunca as opções (o adesivo do Instagram é que leva a enquete); a assinatura por último', () => {
  const { textos } = desenharT6('m26', { forma: FORMAS_T6[1], post: POST_ENQ })
  const escritos = textos.map((t) => t.s).filter((x) => x.trim())
  expect(escritos.slice(0, -1).join(' ')).toBe(POST_ENQ.titulo)
  expect(escritos.at(-1)).toBe('@clientedoteste')
  expect(escritos.join(' ')).not.toContain('Sim, muito')
  expect(desenharT6('m26', { post: { titulo: 'Sem enquete', gancho: 'Um texto.' } }).textos.map((t) => t.s)).toEqual(['@clientedoteste'])
})

test('m36: a pergunta da caixinha vem do post; o campo de resposta fica vazio (sem texto inventado)', () => {
  const { textos } = desenharT6('m36', { forma: FORMAS_T6[1], post: POST_CX })
  expect(textos.map((t) => t.s).join(' ')).toBe('Me conta um sonho seu @clientedoteste')
  // título que é pergunta, sem linha "Caixinha:": a própria pergunta
  const so = desenharT6('m36', { post: { titulo: 'Qual é o seu sonho?', gancho: 'Um texto.' } }).textos.map((t) => t.s).join(' ')
  expect(so).toBe('Qual é o seu sonho? @clientedoteste')
})

test('m9: o título do post em cima da cor lisa; flor e ramo só no nicho que tem kit', () => {
  enfeitesDesenhados.length = 0
  desenharT6('m9', { forma: FORMAS_T6[1] })
  expect(enfeitesDesenhados.sort()).toEqual(['flor', 'flor', 'ramo'])
  for (const t of desenharT6('m9', { forma: FORMAS_T6[1] }).textos.filter((x) => x.s !== '@clientedoteste')) expect(t.topo).toBeGreaterThan(1920 * 0.6)
})

test('m27: a foto vai por filtro nos pixels (tela fora da página, solta); m26 e m36 também', () => {
  for (const id of ['m27', 'm26', 'm36']) expect(desenharT6(id, { forma: FORMAS_T6[1], post: id === 'm26' ? POST_ENQ : POSTS_T6[id][0] }).telas, id).toBeGreaterThan(0)
})

test('texto sobre foto nos stories e no m9: um véu pintado depois da última foto e antes do texto cobre a caixa de cada texto com alfa >= 0,45', () => {
  const casos = [['m9', POST_PAG], ['m36', POST_CX]] // m26 não tem texto sobre a foto, só a assinatura
  for (const [id, post] of casos) for (const forma of FORMAS_T6.slice(1)) {
    const { textos, ops } = desenharT6(id, { forma, post })
    const alvo = textos.filter((t) => t.s !== '@clientedoteste')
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
})

test('m35: o clipe fica no canto da polaroid, fora da zona do rosto (centro-alto da foto); m9 e m35 sem título não quebram; m9 só em story', async () => {
  const { clipeDoRecibo } = await import('../../app/src/artes/modelos/paginas.js')
  const u = 10.8, fw = 26 * u, fh = 32 * u, c = clipeDoRecibo(fw, fh, u)
  const m = fw * 0.06, foto = { x: -fw / 2 + m, y: -fh / 2 + m, w: fw - 2 * m, h: fh - m - fh * 0.14 }
  // zona do rosto: os 40% do meio na largura e os 60% de cima na altura
  const rosto = { x: foto.x + foto.w * 0.3, y: foto.y, w: foto.w * 0.4, h: foto.h * 0.6 }
  const cruza = c.x < rosto.x + rosto.w && c.x + c.w > rosto.x && c.y < rosto.y + rosto.h && c.y + c.h > rosto.y
  expect(cruza).toBe(false)
  for (const id of ['m9', 'm35']) expect(() => desenharT6(id, { post: { gancho: 'x' } })).not.toThrow()
  expect(modeloPorId('m9').lugares).toEqual(['story'])
})
