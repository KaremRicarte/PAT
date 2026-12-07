// Filtros de foto feitos nos pixels (ImageData), sem ctx.filter (o Safari do iPhone não garante).
// Todos mudam o `d` no lugar e devolvem o próprio `d`. O desfoque é por redução e ampliação da imagem.
import { rgb, cobrirEm } from '../familia.js'

const lum = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255

// Preto e branco; `contraste` > 1 afasta os tons do meio (1 = só tirar a cor).
export function pretoBranco(d, contraste = 1) {
  const p = d.data
  for (let i = 0; i < p.length; i += 4) {
    const v = (0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2] - 128) * contraste + 128
    p[i] = p[i + 1] = p[i + 2] = v
  }
  return d
}

// Sépia: mistura a cor original com o tom sépia na força k (0 = nada, 1 = sépia cheio).
export function sepia(d, k = 1) {
  const p = d.data
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], g = p[i + 1], b = p[i + 2]
    const sr = 0.393 * r + 0.769 * g + 0.189 * b, sg = 0.349 * r + 0.686 * g + 0.168 * b, sb = 0.272 * r + 0.534 * g + 0.131 * b
    p[i] = r + (sr - r) * k; p[i + 1] = g + (sg - g) * k; p[i + 2] = b + (sb - b) * k
  }
  return d
}

// Duotone: luminância 0 vira a cor `escura` e 1 vira a `clara` (hex), linear no meio.
export function duotone(d, escura, clara) {
  const e = rgb(escura), c = rgb(clara), p = d.data
  for (let i = 0; i < p.length; i += 4) {
    const l = lum(p[i], p[i + 1], p[i + 2])
    p[i] = e[0] + (c[0] - e[0]) * l; p[i + 1] = e[1] + (c[1] - e[1]) * l; p[i + 2] = e[2] + (c[2] - e[2]) * l
  }
  return d
}

// Retícula de pontos: numa grade de lado `passo`, um ponto da `cor` por célula, maior onde a foto é mais escura.
// A saída só tem pixels da `cor` (alfa 255) ou transparentes.
export function reticula(d, cor, passo = 10) {
  const { width: W, height: H, data: p } = d
  const [cr, cg, cb] = rgb(cor), src = new Uint8ClampedArray(p)
  p.fill(0)
  for (let gy = 0; gy < H; gy += passo) {
    for (let gx = 0; gx < W; gx += passo) {
      const x1 = Math.min(W, gx + passo), y1 = Math.min(H, gy + passo)
      let soma = 0, n = 0
      for (let y = gy; y < y1; y++) for (let x = gx; x < x1; x++) { const i = (y * W + x) * 4; soma += lum(src[i], src[i + 1], src[i + 2]); n++ }
      const escuro = 1 - soma / n
      const r = passo * 0.72 * Math.sqrt(escuro), cx = gx + passo / 2, cy = gy + passo / 2
      if (r < 0.4) continue
      for (let y = gy; y < y1; y++) for (let x = gx; x < x1; x++) {
        if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) { const i = (y * W + x) * 4; p[i] = cr; p[i + 1] = cg; p[i + 2] = cb; p[i + 3] = 255 }
      }
    }
  }
  return d
}

// Tom quente: um pouco mais de vermelho, menos azul e um toque de contraste (a "foto de verão" dos modelos).
export function quente(d) {
  const p = d.data
  for (let i = 0; i < p.length; i += 4) {
    p[i] = (p[i] - 128) * 1.05 + 128 + 14
    p[i + 1] = (p[i + 1] - 128) * 1.05 + 128 + 4
    p[i + 2] = (p[i + 2] - 128) * 1.05 + 128 - 14
  }
  return d
}

// Uma tela fora da página (OffscreenCanvas; sem ele, um <canvas> do documento).
export const tela = (w, h) => typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h)
  : Object.assign(document.createElement('canvas'), { width: w, height: h })

// A foto desfocada cobrindo (x, y, w, h): desenha pequena e amplia de volta (duas vezes, para ficar suave).
// `raio` é o fator de redução (maior = mais borrado).
export function desfocar(ctx, img, x, y, w, h, raio = 8) {
  const k = Math.max(1, raio)
  let pequena = null, meia = null
  try {
    pequena = tela(Math.max(1, Math.round(w / k)), Math.max(1, Math.round(h / k)))
    const pc = pequena.getContext('2d')
    pc.imageSmoothingEnabled = true; pc.imageSmoothingQuality = 'high'
    cobrirEm(pc, img, 0, 0, pequena.width, pequena.height)
    meia = tela(Math.max(1, Math.round(w / Math.sqrt(k))), Math.max(1, Math.round(h / Math.sqrt(k))))
    const mc = meia.getContext('2d')
    mc.imageSmoothingEnabled = true; mc.imageSmoothingQuality = 'high'
    mc.drawImage(pequena, 0, 0, meia.width, meia.height)
    ctx.save()
    try {
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(meia, x, y, w, h)
    } finally { ctx.restore() }
  } finally {
    // solta a memória das duas telas mesmo se o desenho falhar (o iPhone segura o canvas até ele ficar 0 x 0)
    for (const c of [pequena, meia]) if (c) { c.width = 0; c.height = 0 }
  }
}
