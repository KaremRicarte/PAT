import { readFileSync, readdirSync } from 'node:fs'
import { pretoBranco, desfocar, sepia, duotone, reticula, quente } from '../../app/src/artes/modelos/filtros.js'
import { fotoEmForma, bordaRasgada, picote, fita, papelPautado, letraMao, polaroid, tiras, furosDeFilme } from '../../app/src/artes/modelos/pecas.js'
import { ENFEITES, desenharEnfeite, enfeitesDoNicho } from '../../app/src/artes/modelos/enfeites.js'
import { NICHO_AUTOESTIMA } from '../../app/src/artes/modelos/catalogo.js'

const imagem = (w, h, px) => {
  const data = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) data.set(px(i), i * 4)
  return { width: w, height: h, data }
}
const pixel = (d, i) => [...d.data.slice(i * 4, i * 4 + 4)]

describe('filtros nos pixels', () => {
  test('pretoBranco deixa R=G=B e devolve o mesmo objeto', () => {
    const d = imagem(2, 2, (i) => [200 - i * 40, 30 + i * 50, 90, 255])
    expect(pretoBranco(d, 1.3)).toBe(d)
    for (let i = 0; i < 4; i++) { const [r, g, b, a] = pixel(d, i); expect(r).toBe(g); expect(g).toBe(b); expect(a).toBe(255) }
  })
  test('pretoBranco com mais contraste afasta os tons do meio', () => {
    const meio = [150, 150, 150, 255]
    const a = pretoBranco(imagem(1, 1, () => meio), 1), b = pretoBranco(imagem(1, 1, () => meio), 2)
    expect(b.data[0]).toBeGreaterThan(a.data[0])
  })
  test('sepia k=0 não muda e k=1 deixa quente (R >= G >= B)', () => {
    const base = [100, 150, 200, 255]
    expect(pixel(sepia(imagem(1, 1, () => base), 0), 0)).toEqual(base)
    const [r, g, b] = pixel(sepia(imagem(1, 1, () => base), 1), 0)
    expect(r).toBeGreaterThanOrEqual(g); expect(g).toBeGreaterThanOrEqual(b)
  })
  test('duotone leva o preto à cor escura e o branco à clara, o meio fica entre elas', () => {
    const d = duotone(imagem(3, 1, (i) => [[0, 0, 0, 255], [255, 255, 255, 255], [128, 128, 128, 255]][i]), '#102030', '#f0e0d0')
    expect(pixel(d, 0)).toEqual([0x10, 0x20, 0x30, 255])
    expect(pixel(d, 1)).toEqual([0xf0, 0xe0, 0xd0, 255])
    const [r] = pixel(d, 2)
    expect(r).toBeGreaterThan(0x10); expect(r).toBeLessThan(0xf0)
  })
  test('reticula só usa a cor dada ou transparente; escuro enche mais que claro', () => {
    const conta = (v) => {
      const d = reticula(imagem(32, 32, () => [v, v, v, 255]), '#ff0000', 8)
      let cheios = 0
      for (let i = 0; i < 32 * 32; i++) {
        const [r, g, b, a] = pixel(d, i)
        if (a === 0) continue
        expect([r, g, b]).toEqual([255, 0, 0]); cheios++
      }
      return cheios
    }
    const escuro = conta(20), claro = conta(235)
    expect(escuro).toBeGreaterThan(claro)
    expect(escuro).toBeGreaterThan(0)
  })
  test('quente puxa o vermelho para cima e o azul para baixo', () => {
    const [r, , b] = pixel(quente(imagem(1, 1, () => [120, 120, 120, 255])), 0)
    expect(r).toBeGreaterThan(120); expect(b).toBeLessThan(120)
  })
})

// ctx falso que grava as chamadas e confere save/restore e clip
function ctxGravador() {
  const log = [], nivel = { v: 0, min: 0 }
  const pontos = []
  const reg = (nome) => (...a) => { log.push([nome, ...a]); if (['moveTo', 'lineTo', 'rect', 'arc', 'ellipse', 'fillRect', 'drawImage', 'quadraticCurveTo', 'bezierCurveTo'].includes(nome)) pontos.push(a) }
  const ctx = new Proxy({ font: '', fillStyle: '', strokeStyle: '', globalAlpha: 1, lineWidth: 1 }, {
    get(alvo, k) {
      if (k in alvo) return alvo[k]
      if (k === 'save') return () => { nivel.v++; log.push(['save']) }
      if (k === 'restore') return () => { nivel.v--; nivel.min = Math.min(nivel.min, nivel.v); log.push(['restore']) }
      if (k === 'measureText') return (s) => ({ width: s.length * 6 })
      if (k === 'createLinearGradient') return () => ({ addColorStop() {} })
      return reg(String(k))
    },
    set(alvo, k, v) { alvo[k] = v; return true },
  })
  return { ctx, log, nivel, pontos, chamou: (n) => log.some((l) => l[0] === n) }
}
const img = { width: 400, height: 300 }

describe('peças de desenho', () => {
  test.each(['arco', 'circulo', 'oval', 'flor'])('fotoEmForma %s: clip + foto, save/restore balanceados', (forma) => {
    const g = ctxGravador()
    fotoEmForma(g.ctx, img, forma, 100, 200, 300, 400)
    expect(g.chamou('clip')).toBe(true)
    expect(g.chamou('drawImage')).toBe(true)
    expect(g.nivel.v).toBe(0); expect(g.nivel.min).toBe(0)
    expect(g.log.findIndex((l) => l[0] === 'clip')).toBeLessThan(g.log.findIndex((l) => l[0] === 'drawImage'))
  })
  test('fotoEmForma com forma desconhecida cai no retângulo', () => {
    const g = ctxGravador()
    fotoEmForma(g.ctx, img, 'xyz', 0, 0, 100, 100)
    expect(g.chamou('drawImage')).toBe(true); expect(g.nivel.v).toBe(0)
  })
  test('bordaRasgada faz um caminho fechado e é determinística por semente', () => {
    const roda = (s) => { const g = ctxGravador(); bordaRasgada(g.ctx, [[0, 0], [100, 0], [100, 100], [0, 100]], s); return g }
    const a = roda(3), b = roda(3), c = roda(4)
    expect(a.chamou('closePath')).toBe(true)
    expect(a.log).toEqual(b.log); expect(a.log).not.toEqual(c.log)
  })
  test('bordaRasgada não foge muito dos pontos dados', () => {
    const g = ctxGravador(); bordaRasgada(g.ctx, [[10, 10], [210, 10], [210, 110], [10, 110]], 5, 4)
    for (const [x, y] of g.pontos) { expect(x).toBeGreaterThanOrEqual(10 - 4.01); expect(x).toBeLessThanOrEqual(210 + 4.01); expect(y).toBeGreaterThanOrEqual(10 - 4.01); expect(y).toBeLessThanOrEqual(110 + 4.01) }
  })
  test('picote fica dentro da caixa (o centro dos furos nas bordas)', () => {
    const g = ctxGravador(); picote(g.ctx, 50, 60, 200, 120, 12)
    expect(g.chamou('closePath')).toBe(true)
    for (const [x, y] of g.pontos.filter((p) => p.length === 2)) { expect(x).toBeGreaterThanOrEqual(50 - 0.01); expect(x).toBeLessThanOrEqual(250.01); expect(y).toBeGreaterThanOrEqual(60 - 0.01); expect(y).toBeLessThanOrEqual(180.01) }
  })
  test('fita, papelPautado, polaroid, tiras, furosDeFilme, letraMao: save/restore balanceados e desenham', () => {
    const casos = [
      (c) => fita(c, 10, 10, 80, 24, 0.2, '#e8d9a0'),
      (c) => papelPautado(c, 10, 10, 300, 400, { papel: '#fffdf5', linha: '#a9c4e6', margem: '#e07a7a', passo: 30 }),
      (c) => polaroid(c, img, 100, 100, 300, 380, -0.05),
      (c) => tiras(c, img, 0, 0, 400, 300, 3, 8),
      (c) => furosDeFilme(c, 0, 0, 300, 400, '#111'),
      (c) => letraMao({ ctx: c, u: 10 }, 'Oi, tudo bem?', 50, 50, 40, '#333', -0.05),
    ]
    for (const roda of casos) {
      const g = ctxGravador(); roda(g.ctx)
      expect(g.nivel.v).toBe(0); expect(g.nivel.min).toBe(0)
      expect(g.log.length).toBeGreaterThan(0)
    }
  })
  test('polaroid desenha a foto com clip dentro da própria caixa', () => {
    const g = ctxGravador(); polaroid(g.ctx, img, 100, 100, 300, 380, 0)
    expect(g.chamou('clip')).toBe(true); expect(g.chamou('drawImage')).toBe(true)
  })
  test('tiras desenha uma foto recortada por tira', () => {
    const g = ctxGravador(); tiras(g.ctx, img, 0, 0, 400, 300, 4, 6)
    expect(g.log.filter((l) => l[0] === 'clip').length).toBe(4)
    expect(g.log.filter((l) => l[0] === 'drawImage').length).toBe(4)
  })
})

describe('enfeites por nicho', () => {
  test('só autoestima feminina tem kit', () => {
    expect(ENFEITES[NICHO_AUTOESTIMA]).toEqual(['flor', 'ramo'])
    expect(enfeitesDoNicho(NICHO_AUTOESTIMA)).toEqual(['flor', 'ramo'])
    expect(enfeitesDoNicho('advocacia')).toEqual([])
    expect(enfeitesDoNicho(undefined)).toEqual([])
    for (const n of ['__proto__', 'constructor', 'toString']) expect(enfeitesDoNicho(n)).toEqual([])
  })
  test.each(['flor', 'ramo'])('desenharEnfeite %s desenha com save/restore balanceados dentro da caixa', (nome) => {
    const g = ctxGravador(); desenharEnfeite(g.ctx, nome, 100, 200, 80, '#c2185b')
    expect(g.nivel.v).toBe(0); expect(g.nivel.min).toBe(0)
    expect(g.chamou('fill') || g.chamou('stroke')).toBe(true)
  })
  test('enfeite desconhecido não desenha nada', () => {
    const g = ctxGravador(); desenharEnfeite(g.ctx, 'xyz', 0, 0, 50, '#000')
    expect(g.log.some((l) => l[0] === 'fill' || l[0] === 'stroke')).toBe(false)
    expect(g.nivel.v).toBe(0)
  })
})

describe('proteções', () => {
  test('nenhum arquivo de modelos usa ctx.filter', () => {
    const dir = new URL('../../app/src/artes/modelos/', import.meta.url)
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.js'))) expect(readFileSync(new URL(f, dir), 'utf8')).not.toMatch(/\.filter\s*=[^=]/)
  })
  test('tiras e furosDeFilme não desenham com n < 1 ou largura degenerada', () => {
    for (const roda of [(c) => tiras(c, img, 0, 0, 400, 300, 0, 8), (c) => tiras(c, img, 0, 0, 10, 300, 3, 8), (c) => furosDeFilme(c, 0, 0, 0, 400), (c) => furosDeFilme(c, 0, 0, 400, 0)]) {
      const g = ctxGravador(); roda(g.ctx); expect(g.log.length).toBe(0)
    }
  })
  test('desfocar reduz e amplia duas vezes com suavização e termina dentro da caixa', () => {
    const telas = []
    class Fake { constructor(w, h) { this.width = w; this.height = h; this.g = ctxGravador(); telas.push(this) } getContext() { return this.g.ctx } }
    vi.stubGlobal('OffscreenCanvas', Fake)
    try {
      const g = ctxGravador()
      desfocar(g.ctx, img, 100, 200, 300, 400, 9)
      expect(telas.length).toBe(2)
      for (const t of telas) { expect(t.g.ctx.imageSmoothingEnabled).toBe(true); expect(t.g.chamou('drawImage')).toBe(true) }
      expect(telas[0].width).toBeLessThan(300); expect(telas[1].width).toBeLessThan(300)
      const finais = g.log.filter((l) => l[0] === 'drawImage')
      expect(finais.length).toBe(1)
      expect(finais[0].slice(2)).toEqual([100, 200, 300, 400])
      expect(g.ctx.imageSmoothingEnabled).toBe(true)
      expect(g.nivel.v).toBe(0); expect(g.nivel.min).toBe(0)
    } finally { vi.unstubAllGlobals() }
  })
  test('desfocar solta as duas telas (0 x 0) mesmo quando o desenho final falha', () => {
    const telas = []
    class Fake { constructor(w, h) { this.width = w; this.height = h; this.g = ctxGravador(); telas.push(this) } getContext() { return this.g.ctx } }
    vi.stubGlobal('OffscreenCanvas', Fake)
    try {
      const g = ctxGravador()
      g.ctx.drawImage = () => { throw new Error('sem memória') }
      expect(() => desfocar(g.ctx, img, 0, 0, 300, 400, 9)).toThrow('sem memória')
      expect(telas).toHaveLength(2)
      for (const t of telas) { expect(t.width).toBe(0); expect(t.height).toBe(0) }
      expect(g.nivel.v).toBe(0)
    } finally { vi.unstubAllGlobals() }
  })
})
