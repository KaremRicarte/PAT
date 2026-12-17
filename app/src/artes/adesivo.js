// Story de enquete: a arte não desenha a enquete nem a pergunta. Deixa um espaço livre no terço de baixo
// para o cliente colar o adesivo Enquete do Instagram, com um rabisco à mão apontando para ele.
// Na tela (`f.previa`) o espaço aparece com um contorno tracejado; no arquivo baixado, nunca.
import { t } from '../textos.js'

// O espaço do adesivo: faixa centrada, ~72% da largura e ~22% da altura, acima da assinatura.
// Só precisa de { W, H, u } (serve para a folha das artes de família, dos modelos e das artes únicas).
export function espacoDoAdesivo({ W, H, u }) {
  const w = W * 0.72, h = H * 0.22
  return { x: (W - w) / 2, y: H - 20 * u - h, w, h }
}

// Caminho de retângulo de cantos arredondados (sem depender de roundRect).
function cantos(ctx, x, y, w, h, r) {
  ctx.beginPath()
  if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return }
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y)
}

// O rabisco à mão em cima do espaço, apontando para ele.
export function rabiscoDoAdesivo(f, cor) {
  const { ctx, u } = f, e = espacoDoAdesivo(f)
  const kx = e.x + 4 * u, ky = e.y - 2 * u - 25.6 * u, p = (a, b) => [kx + a * 0.64 * u, ky + b * 0.64 * u]
  ctx.save(); ctx.strokeStyle = cor; ctx.lineWidth = 1.5 * u; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  ctx.beginPath(); ctx.moveTo(...p(4, 30))
  ctx.bezierCurveTo(...p(20, 8), ...p(34, 36), ...p(50, 16)); ctx.bezierCurveTo(...p(62, 2), ...p(72, 30), ...p(92, 10))
  ctx.moveTo(...p(84, 6)); ctx.lineTo(...p(92, 10)); ctx.lineTo(...p(88, 18)); ctx.stroke(); ctx.restore()
}

// O contorno tracejado com "Adesivo da enquete aqui": só na prévia da tela, nunca no arquivo.
export function contornoDoAdesivo(f, cor, fonte) {
  if (!f.previa) return
  const { ctx, u } = f, e = espacoDoAdesivo(f), tam = 3.4 * u
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2
  ctx.save()
  ctx.setLineDash([2.2 * u, 1.6 * u])
  // sob o traço, um traço escuro e mais grosso: o contorno lê em fundo claro e escuro
  ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 1.4 * u
  cantos(ctx, e.x, e.y, e.w, e.h, 4 * u); ctx.stroke()
  ctx.strokeStyle = cor; ctx.lineWidth = 0.6 * u
  cantos(ctx, e.x, e.y, e.w, e.h, 4 * u); ctx.stroke()
  ctx.setLineDash([])
  // o texto sobre uma pílula escura semitransparente
  ctx.font = fonte(tam); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  const tw = Math.min(ctx.measureText(t('arte.enquete.espaco')).width, e.w - 10 * u), ph = tam * 1.9, pw = tw + 4 * u
  ctx.fillStyle = 'rgba(0,0,0,.45)'
  cantos(ctx, cx - pw / 2, cy - ph / 2, pw, ph, ph / 2); ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.fillText(t('arte.enquete.espaco'), cx, cy, e.w - 10 * u)
  ctx.restore()
}

// O conjunto: rabisco + (na prévia) contorno. `fonte(tam)` devolve a fonte CSS do texto pequeno.
// `corContorno`: a cor do contorno e do texto (precisa ler no fundo; o rabisco pode ser da cor da marca).
export function adesivoDaEnquete(f, cor, fonte, corContorno = cor) {
  rabiscoDoAdesivo(f, cor)
  contornoDoAdesivo(f, corContorno, fonte)
}
