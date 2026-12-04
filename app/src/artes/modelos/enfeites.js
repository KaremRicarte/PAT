// Enfeites por nicho (kit de desenhos), feitos só com caminhos do canvas. Nicho sem kit não tem enfeite.
import { NICHO_AUTOESTIMA } from './catalogo.js'

export const ENFEITES = Object.freeze({ [NICHO_AUTOESTIMA]: Object.freeze(['flor', 'ramo']) })

// Os enfeites do nicho ([] para nicho sem kit).
export const enfeitesDoNicho = (nicho) => [...(Object.prototype.hasOwnProperty.call(ENFEITES, nicho) ? ENFEITES[nicho] : [])]

// Flor: 5 pétalas elípticas e miolo amarelado (caixa de lado `tam`, canto em x, y).
function flor(ctx, x, y, tam, cor) {
  ctx.translate(x, y); ctx.scale(tam / 100, tam / 100)
  ctx.globalAlpha *= 0.9; ctx.fillStyle = cor
  for (let i = 0; i < 5; i++) {
    ctx.save(); ctx.translate(50, 50); ctx.rotate(i * 72 * Math.PI / 180)
    ctx.beginPath(); ctx.ellipse(0, -24, 14, 24, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore()
  }
  ctx.globalAlpha /= 0.9; ctx.fillStyle = '#F6D7A7'
  ctx.beginPath(); ctx.arc(50, 50, 9, 0, Math.PI * 2); ctx.fill()
}

// Ramo: haste curva com 3 folhas (caixa de lado `tam`, canto em x, y).
function ramo(ctx, x, y, tam, cor) {
  ctx.translate(x, y); ctx.scale(tam / 100, tam / 100)
  ctx.strokeStyle = cor; ctx.fillStyle = cor; ctx.lineWidth = 2.2; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(10, 95); ctx.bezierCurveTo(40, 70, 60, 50, 90, 8); ctx.stroke()
  ctx.globalAlpha *= 0.55
  // as 3 folhas do desenho aprovado: ponto de partida e duas curvas (cp1, cp2, fim)
  const folha = (ini, c1, c2) => {
    ctx.beginPath(); ctx.moveTo(...ini)
    ctx.bezierCurveTo(...c1[0], ...c1[1], ...c1[2]); ctx.bezierCurveTo(...c2[0], ...c2[1], ...c2[2])
    ctx.closePath(); ctx.fill()
  }
  folha([30, 78], [[18, 74], [12, 64], [14, 54]], [[24, 56], [31, 66], [30, 78]])
  folha([48, 60], [[60, 62], [68, 54], [70, 44]], [[59, 44], [50, 50], [48, 60]])
  folha([62, 40], [[52, 35], [49, 25], [52, 16]], [[61, 19], [65, 29], [62, 40]])
}

const DESENHOS = { flor, ramo }

// Desenha o enfeite `nome` na caixa quadrada de lado `tam` com o canto em (x, y); nome desconhecido não desenha.
export function desenharEnfeite(ctx, nome, x, y, tam, cor) {
  const f = DESENHOS[nome]
  if (!f) return
  ctx.save(); f(ctx, x, y, tam, cor); ctx.restore()
}
