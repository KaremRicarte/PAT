// Story de enquete: a arte desenha a pergunta no alto (nunca as opções) e deixa um espaço livre no terço de baixo
// para o cliente colar o adesivo Enquete do Instagram (com a pergunta em branco), com um rabisco à mão apontando para ele.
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

// A pergunta da enquete no alto da arte, sempre legível: texto branco sobre uma placa escura semitransparente
// (lê em foto clara ou escura e em qualquer cor de fundo). Quebra em linhas e encolhe para terminar acima do rabisco
// e do espaço do adesivo. `fonte(tam)` devolve a fonte CSS; `tam` é o tamanho preferido (em px).
export function perguntaDaEnquete(f, pergunta, fonte, { topo = 17 * f.u, tam = 6.4 * f.u } = {}) {
  const texto = String(pergunta ?? '').trim()
  if (!texto) return null
  const { ctx, u, W } = f, e = espacoDoAdesivo(f)
  const pad = 3.5 * u, larg = W - 24 * u, limite = e.y - 32 * u // acima do rabisco, que sobe ~28u do espaço
  ctx.save()
  const quebrar = (tm) => {
    ctx.font = fonte(tm)
    const linhas = []; let atual = ''
    for (const p of texto.split(/\s+/)) {
      const prova = atual ? `${atual} ${p}` : p
      if (atual && ctx.measureText(prova).width > larg - 2 * pad) { linhas.push(atual); atual = p } else atual = prova
    }
    return [...linhas, atual]
  }
  let tm = tam, linhas = quebrar(tm)
  while (topo + linhas.length * tm * 1.2 + 2 * pad > limite && tm > tam * 0.4) { tm *= 0.92; linhas = quebrar(tm) }
  // no tamanho mínimo e ainda alta demais: corta as linhas que não cabem e termina a última com "…"
  const cabem = Math.max(1, Math.floor((limite - topo - 2 * pad) / (tm * 1.2)))
  if (linhas.length > cabem) {
    linhas = linhas.slice(0, cabem)
    let ultima = linhas[cabem - 1]
    while (ultima && ctx.measureText(`${ultima}…`).width > larg - 2 * pad) ultima = ultima.slice(0, -1).trimEnd()
    linhas[cabem - 1] = `${ultima}…`
  }
  const lh = tm * 1.2, h = linhas.length * lh + 2 * pad
  const largTexto = Math.max(...linhas.map((l) => ctx.measureText(l).width)), pw = Math.min(larg, largTexto + 2 * pad)
  ctx.fillStyle = 'rgba(0,0,0,.6)'
  cantos(ctx, (W - pw) / 2, topo, pw, h, 3 * u); ctx.fill()
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'
  ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 0.8 * u
  linhas.forEach((l, i) => ctx.fillText(l, W / 2, topo + pad + i * lh + (lh - tm) / 2, larg - 2 * pad))
  ctx.restore()
  return { y: topo, h }
}

// O espaço do adesivo: só o contorno (na prévia). Sem seta: a mesma seta rabiscada em todo story deixava os stories
// repetidos (pedido da Karem, 2026-12-23). `fonte(tam)` devolve a fonte CSS do texto pequeno.
// `corContorno`: a cor do contorno e do texto (precisa ler no fundo). `cor` fica por compatibilidade.
export function adesivoDaEnquete(f, cor, fonte, corContorno = cor) {
  contornoDoAdesivo(f, corContorno, fonte)
}
