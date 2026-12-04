// Canvas falso que grava o que é desenhado (para os testes de arte): cada fillText vira uma caixa já na posição da
// tela (com translate/rotate/scale e save/restore), e `ops` guarda a ordem das chamadas que pintam.
// Métodos que o teste não precisa existem e não fazem nada (Proxy).
const tamanho = (font) => Number(/([\d.]+)px/.exec(font)?.[1] ?? 10)

// [a, b, c, d, e, f]: x' = a x + c y + e; y' = b x + d y + f
const mult = (m, n) => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
]
const aplicar = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]

export function contextoFalso({ W = 1080, H = 1350 } = {}) {
  const textos = [], ops = []
  let m = [1, 0, 0, 1, 0, 0]
  const pilha = []
  const alvo = {
    canvas: { width: W, height: H },
    font: '10px x', textAlign: 'left', textBaseline: 'alphabetic', fillStyle: '', strokeStyle: '', globalAlpha: 1, lineWidth: 1,
    measureText(s) { return { width: String(s).length * tamanho(this.font) * 0.6 } },
    fillText(s, x, y, max) {
      const tam = tamanho(this.font), w = Math.min(this.measureText(s).width, max ?? Infinity)
      const esq = this.textAlign === 'center' ? x - w / 2 : this.textAlign === 'right' ? x - w : x
      const topo = this.textBaseline === 'middle' ? y - tam / 2 : this.textBaseline === 'bottom' ? y - tam
        : this.textBaseline === 'alphabetic' ? y - tam * 0.8 : y
      const cantos = [[esq, topo], [esq + w, topo], [esq, topo + tam], [esq + w, topo + tam]].map(([a, b]) => aplicar(m, a, b))
      const xs = cantos.map((c) => c[0]), ys = cantos.map((c) => c[1])
      const caixa = { s: String(s), font: this.font, cor: this.fillStyle, esq: Math.min(...xs), dir: Math.max(...xs), topo: Math.min(...ys), base: Math.max(...ys) }
      textos.push(caixa); ops.push({ op: 'fillText', ...caixa })
    },
    save() { pilha.push({ m, font: this.font, textAlign: this.textAlign, textBaseline: this.textBaseline }) },
    restore() {
      if (!pilha.length) throw new Error('restore sem save (pilha vazia)')
      const p = pilha.pop(); if (p) { m = p.m; this.font = p.font; this.textAlign = p.textAlign; this.textBaseline = p.textBaseline } },
    translate(x, y) { m = mult(m, [1, 0, 0, 1, x, y]) },
    rotate(a) { const c = Math.cos(a), s = Math.sin(a); m = mult(m, [c, s, -s, c, 0, 0]) },
    scale(x, y) { m = mult(m, [x, 0, 0, y, 0, 0]) },
    setTransform(a, b, c, d, e, f) { m = [a, b, c, d, e, f] },
    fill() { ops.push({ op: 'fill' }) }, fillRect(x, y, w, h) { ops.push({ op: 'fillRect', x, y, w, h, fill: this.fillStyle, alpha: this.globalAlpha }) }, stroke() { ops.push({ op: 'stroke' }) },
    strokeRect() { ops.push({ op: 'strokeRect' }) }, drawImage(img) { ops.push({ op: 'drawImage', img }) }, putImageData() { ops.push({ op: 'putImageData' }) },
    createLinearGradient: (x0, y0, x1, y1) => ({ y0, y1, stops: [], addColorStop(p, c) { this.stops.push([p, c]) } }), createRadialGradient: () => ({ addColorStop() {} }),
    getImageData(x, y, w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } },
  }
  const ctx = new Proxy(alvo, { get: (t, k) => (k in t ? t[k] : () => {}) })
  alvo.measureText = alvo.measureText.bind(ctx)
  return { ctx, textos, ops, pilha }
}

// OffscreenCanvas falso para os filtros nos pixels (getImageData devolve pixels transparentes do tamanho pedido).
export class TelaFalsa {
  static criadas = []
  static contextos = [] // o que foi desenhado em cada tela fora da página (textos, ops)
  constructor(w, h) { this.width = w; this.height = h; this.altura0 = h; TelaFalsa.criadas.push(this) }
  getContext() {
    const r = contextoFalso({ W: this.width, H: this.height })
    TelaFalsa.contextos.push(r)
    return r.ctx
  }
}

// Imagem falsa (foto retrato).
export const fotoFalsa = (w = 800, h = 1000) => ({ width: w, height: h, naturalWidth: w, naturalHeight: h })
