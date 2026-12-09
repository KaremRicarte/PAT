// Peças de desenho dos modelos com foto: papel rasgado, selo (picote), fita, papel pautado, letra à mão,
// polaroid, tiras, furos de filme e foto em forma. Tudo em caminhos do canvas; cada peça deixa o ctx como achou.
import { cobrirEm, sorte, arco } from '../familia.js'

export { cobrirEm }

// Caminho (sem pintar) de um polígono `pontos` [[x, y], ...] com a borda rasgada: cada lado é cortado em pedaços
// de ~6px e cada ponto balança até `amp` px. Mesma semente, mesmo rasgo.
export function bordaRasgada(ctx, pontos, semente = 1, amp = 3) {
  const rnd = sorte(semente)
  ctx.beginPath()
  pontos.forEach((p, i) => {
    const q = pontos[(i + 1) % pontos.length]
    const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 6))
    for (let k = 0; k < n; k++) {
      const t = k / n, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t
      // os cantos ficam onde estão; só o meio dos lados balança
      const j = k === 0 ? 0 : amp
      const px = x + (rnd() * 2 - 1) * j, py = y + (rnd() * 2 - 1) * j
      if (i === 0 && k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py)
    }
  })
  ctx.closePath()
}

// Caminho (sem pintar) do retângulo com a borda de selo postal: meios-círculos de diâmetro ~`d` cavados para dentro.
export function picote(ctx, x, y, w, h, d = 12) {
  const r = d / 2
  ctx.beginPath(); ctx.moveTo(x, y)
  const lado = (x0, y0, x1, y1) => {
    const comp = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(comp / d)), passo = comp / n
    const dx = (x1 - x0) / comp, dy = (y1 - y0) / comp, a = Math.atan2(dy, dx), rr = Math.min(r, passo / 2)
    for (let i = 0; i < n; i++) {
      const c = (i + 0.5) * passo
      ctx.lineTo(x0 + dx * (c - rr), y0 + dy * (c - rr))
      ctx.arc(x0 + dx * c, y0 + dy * c, rr, a + Math.PI, a, true)
    }
    ctx.lineTo(x1, y1)
  }
  lado(x, y, x + w, y); lado(x + w, y, x + w, y + h); lado(x + w, y + h, x, y + h); lado(x, y + h, x, y)
  ctx.closePath()
}

// Fita adesiva: retângulo translúcido da `cor`, girado `ang` (rad) em volta do próprio centro.
export function fita(ctx, x, y, w, h, ang = 0, cor = '#e8d9a0') {
  ctx.save()
  ctx.translate(x + w / 2, y + h / 2); ctx.rotate(ang)
  ctx.globalAlpha *= 0.78; ctx.fillStyle = cor
  ctx.fillRect(-w / 2, -h / 2, w, h)
  ctx.globalAlpha *= 0.5; ctx.fillStyle = '#ffffff'
  ctx.fillRect(-w / 2, -h / 2, w, h * 0.22)
  ctx.restore()
}

// Folha de caderno pautado: papel, linhas horizontais a cada `passo` e a margem vertical.
export function papelPautado(ctx, x, y, w, h, { papel = '#fffdf5', linha = '#b9cde8', margem = '#e58f8f', passo = 32, recuo = 0.14 } = {}) {
  ctx.save()
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip()
  ctx.fillStyle = papel; ctx.fillRect(x, y, w, h)
  ctx.fillStyle = linha
  const e = Math.max(1, passo / 22)
  for (let ly = y + passo * 1.5; ly < y + h; ly += passo) ctx.fillRect(x, ly, w, e)
  ctx.fillStyle = margem; ctx.fillRect(x + w * recuo, y, e, h)
  ctx.restore()
}

// Texto "escrito à mão" (fonte cursiva) com a base em (x, y), levemente girado. `f` = { ctx, u }.
// `halo` (texto sobre foto): a cor de um brilho em volta das letras, pintado duas vezes para firmar o contorno.
export function letraMao(f, texto, x, y, tam, cor, ang = 0, fonte = '"Parisienne",cursive', halo = null) {
  const { ctx } = f
  ctx.save()
  ctx.translate(x, y); ctx.rotate(ang)
  ctx.font = `400 ${tam}px ${fonte}`; ctx.fillStyle = cor; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'
  if (halo) {
    ctx.shadowColor = halo; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0
    ctx.shadowBlur = tam * 0.18; ctx.fillText(texto, 0, 0)
    ctx.shadowBlur = tam * 0.06
  }
  ctx.fillText(texto, 0, 0)
  ctx.restore()
}

// Polaroid: moldura branca com sombra e a foto no alto (margem fina e pé grosso), girada `ang` em volta do centro.
// `pe`: a altura do pé (onde vai a legenda); sem ele, 20% da altura.
export function polaroid(ctx, img, x, y, w, h, ang = 0, pe = h * 0.2) {
  const m = w * 0.06
  ctx.save()
  ctx.translate(x + w / 2, y + h / 2); ctx.rotate(ang)
  ctx.shadowColor = 'rgba(0,0,0,.28)'; ctx.shadowBlur = w * 0.04; ctx.shadowOffsetY = w * 0.015
  ctx.fillStyle = '#fbfaf6'; ctx.fillRect(-w / 2, -h / 2, w, h)
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0
  ctx.save()
  ctx.beginPath(); ctx.rect(-w / 2 + m, -h / 2 + m, w - 2 * m, h - m - pe); ctx.clip()
  cobrirEm(ctx, img, -w / 2 + m, -h / 2 + m, w - 2 * m, h - m - pe)
  ctx.restore()
  ctx.restore()
}

// `n` tiras verticais da mesma foto (cada uma mostra o seu pedaço), separadas por `folga` px.
export function tiras(ctx, img, x, y, w, h, n = 3, folga = 8) {
  const tw = (w - folga * (n - 1)) / n
  if (!(n >= 1) || !(tw > 0) || !(h > 0)) return
  for (let i = 0; i < n; i++) {
    const tx = x + i * (tw + folga)
    ctx.save()
    ctx.beginPath(); ctx.rect(tx, y, tw, h); ctx.clip()
    cobrirEm(ctx, img, x, y, w, h)
    ctx.restore()
  }
}

// Furos de filme: duas colunas de furinhos arredondados (borda esquerda e direita) da `cor`, na caixa dada.
export function furosDeFilme(ctx, x, y, w, h, cor = '#111111') {
  const fw = Math.min(w, h) * 0.035, fh = fw * 1.4, passo = fh * 2.2, m = fw * 1.2
  if (!(fw > 0) || !(w > 2 * (m + fw))) return
  ctx.save(); ctx.fillStyle = cor
  for (let fy = y + m; fy + fh <= y + h - m + 0.01; fy += passo) {
    for (const fx of [x + m, x + w - m - fw]) {
      ctx.beginPath()
      if (ctx.roundRect) ctx.roundRect(fx, fy, fw, fh, fw * 0.25); else ctx.rect(fx, fy, fw, fh)
      ctx.fill()
    }
  }
  ctx.restore()
}

// Caminho da forma dentro de (x, y, w, h): 'arco' (topo arredondado), 'circulo', 'oval', 'flor' (5 círculos + miolo).
function caminhoDaForma(ctx, forma, x, y, w, h) {
  const cx = x + w / 2, cy = y + h / 2
  if (forma === 'arco') { arco(ctx, x, y, w, h); return }
  if (forma === 'circulo') { const r = Math.min(w, h) / 2; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); return }
  if (forma === 'oval') { ctx.beginPath(); ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2); return }
  if (forma === 'flor') {
    const s = Math.min(w, h), r = s * 0.27, d = s * 0.23
    ctx.beginPath()
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 5, px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d; ctx.moveTo(px + r, py); ctx.arc(px, py, r, 0, Math.PI * 2) }
    ctx.moveTo(cx + r, cy); ctx.arc(cx, cy, r, 0, Math.PI * 2)
    return
  }
  ctx.beginPath(); ctx.rect(x, y, w, h)
}

// A foto cobrindo a forma ('arco', 'circulo', 'oval' ou 'flor'; outra = retângulo) dentro de (x, y, w, h).
export function fotoEmForma(ctx, img, forma, x, y, w, h) {
  ctx.save()
  caminhoDaForma(ctx, forma, x, y, w, h)
  ctx.clip()
  cobrirEm(ctx, img, x, y, w, h)
  ctx.restore()
}
