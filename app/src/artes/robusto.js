// Estilo das lojas de ferragens (pedido da Karem em 2026-12-23, com as referências de lojas de ferramentas):
// fundos fortes que se alternam no feed (cor da loja, escuro e claro), cunhas na diagonal, colmeia discreta ao fundo,
// chaves, parafusos e porcas metálicos saindo pelos cantos, letra bem pesada (Montserrat 900) e tarjas de destaque.
// Tudo desenhado aqui (sem IA). Mesmos dados de desenharArte (desenho.js); a variação do dia vem de pat.js
// (variacaoDoPost): o fundo e o lado se alternam na grade e todas as mídias do dia saem com a mesma arte.
import { hashTexto, sorte, postDoDia, sequenciaDosDias } from './familia.js'
import { FONTE_MAO } from './modelos/comum.js'
import { conviteSemPedidos } from './texto.js'
import { fechoEmLinhas } from './desenho.js'
import { espacoDoAdesivo, contornoDoAdesivo } from './adesivo.js'
import { logoNaCor } from './logoBranca.js'
import { fotoRecortada } from './pat.js'
import { t } from '../textos.js'

export const FONTE_ROBUSTO = '"Montserrat","Segoe UI",sans-serif'
export const FONTES_ROBUSTO = [900, 800, 700, 600].map((p) => `${p} 40px ${FONTE_ROBUSTO}`)
const fonte = (peso) => (s) => `${peso} ${s}px ${FONTE_ROBUSTO}`

const dimensoes = (img) => [img?.videoWidth || img?.naturalWidth || img?.width || 0, img?.videoHeight || img?.naturalHeight || img?.height || 0]
const lum = (h) => { const n = parseInt(String(h ?? '#888888').slice(1, 7), 16) || 0; return (0.2126 * (n >> 16 & 255) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255)) / 255 }
const emPe = ({ W, H }) => H > W * 1.3
const arredondado = (ctx, x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h) }

// As cores: o acento é a cor viva da loja (ou um amarelo de obra); o escuro, a cor escura da loja (ou quase preto).
export function paletaRobusta(cores) {
  const cand = [cores?.cor1, cores?.cor2]
  return { acento: cand.find((c) => c && lum(c) > 0.42) ?? '#F5B400', escuro: cand.find((c) => c && lum(c) < 0.16) ?? '#141414', claro: '#F2F1ED' }
}
// O fundo do dia (pat.js sorteia escuro/claro/verde na grade; aqui "verde" é a cor da loja).
const FUNDO = { escuro: 'escuro', claro: 'claro', verde: 'acento' }
function tinta(p, fundo) {
  if (fundo === 'acento') return { fundo: p.acento, texto: p.escuro, destaque: p.acento, tarja: p.escuro, cunha: p.escuro, linha: 'rgba(0,0,0,0.10)', suave: 'rgba(0,0,0,0.75)' }
  if (fundo === 'claro') return { fundo: p.claro, texto: p.escuro, destaque: p.escuro, tarja: p.acento, cunha: p.acento, linha: 'rgba(0,0,0,0.07)', suave: 'rgba(0,0,0,0.70)' }
  return { fundo: p.escuro, texto: '#FFFFFF', destaque: p.acento, tarja: null, cunha: p.acento, linha: 'rgba(255,255,255,0.06)', suave: 'rgba(255,255,255,0.80)' }
}

// ---------- fundo ----------
function colmeia(ctx, W, H, u, cor) {
  const r = 6 * u, h = Math.sqrt(3) * r
  ctx.save(); ctx.strokeStyle = cor; ctx.lineWidth = 0.28 * u
  for (let c = 0; c * 1.5 * r < W + r * 2; c++) {
    const x = c * 1.5 * r
    for (let y = (c % 2) * h / 2 - h; y < H + h; y += h) {
      ctx.beginPath()
      for (let i = 0; i < 6; i++) ctx.lineTo(x + r * Math.cos(i * Math.PI / 3), y + r * Math.sin(i * Math.PI / 3))
      ctx.closePath(); ctx.stroke()
    }
  }
  ctx.restore()
}
function fundo(ctx, f) {
  const { W, H, u, c } = f
  ctx.fillStyle = c.fundo; ctx.fillRect(0, 0, W, H)
  colmeia(ctx, W, H, u, c.linha)
  // luz de estúdio vindo do alto
  const g = ctx.createRadialGradient(W * 0.3, 0, 0, W * 0.3, 0, Math.hypot(W, H) * 0.8)
  g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
  if (f.fundo === 'escuro') {
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.hypot(W, H) * 0.62)
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.45)')
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H)
  }
}
// cunha na diagonal, no rodapé do lado do enfeite, com um filete paralelo
function cunha(ctx, f, { altura, lado, cor = f.c.cunha }) {
  const { W, H, u } = f, d = lado === 'd', k = 4.2 * u
  const pts = d ? [[W * 0.28, H], [W, H - altura], [W, H]] : [[W * 0.72, H], [0, H - altura], [0, H]]
  ctx.save(); ctx.fillStyle = cor; ctx.beginPath(); pts.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.closePath(); ctx.fill()
  ctx.strokeStyle = cor; ctx.lineWidth = 1.1 * u; ctx.beginPath()
  if (d) { ctx.moveTo(W * 0.28 - k * 1.6, H); ctx.lineTo(W, H - altura - k) } else { ctx.moveTo(W * 0.72 + k * 1.6, H); ctx.lineTo(0, H - altura - k) }
  ctx.stroke(); ctx.restore()
}

// ---------- peças metálicas ----------
function aco(ctx, a) {
  const g = ctx.createLinearGradient(0, -a, 0, a)
  g.addColorStop(0, '#41464c'); g.addColorStop(0.28, '#eef0f2'); g.addColorStop(0.5, '#8d939a'); g.addColorStop(0.7, '#d5d9dd'); g.addColorStop(1, '#4b5056')
  return g
}
function sombra(ctx, u, k = 1) { ctx.shadowColor = 'rgba(0,0,0,0.42)'; ctx.shadowBlur = 2.4 * u * k; ctx.shadowOffsetX = 1 * u * k; ctx.shadowOffsetY = 1.8 * u * k }
// chave combinada: boca aberta numa ponta, estrela fechada na outra (L = comprimento, ang em graus)
export function chave(ctx, u, x, y, L, ang) {
  const w = L * 0.1, R = L * 0.12, R2 = L * 0.14, j = R2 * 0.48, hw = w / 2
  const x1 = Math.sqrt(R2 * R2 - hw * hw), x2 = L - Math.sqrt(R * R - hw * hw)
  const b1 = Math.atan2(hw, x1), beta = Math.asin(j / R2), xj = Math.sqrt(R2 * R2 - j * j)
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang * Math.PI / 180); sombra(ctx, u, L / (40 * u))
  ctx.beginPath()
  ctx.moveTo(x1, -hw); ctx.lineTo(x2, -hw)
  ctx.arc(L, 0, R, Math.atan2(-hw, x2 - L), Math.atan2(hw, x2 - L))
  ctx.lineTo(x1, hw)
  ctx.arc(0, 0, R2, b1, Math.PI - beta)
  ctx.lineTo(0, j); ctx.arc(0, 0, j, Math.PI / 2, -Math.PI / 2, true); ctx.lineTo(-xj, -j)
  ctx.arc(0, 0, R2, -Math.PI + beta, -b1)
  ctx.closePath()
  // o furo da estrela (no sentido contrário: vira furo)
  ctx.moveTo(L + R * 0.52, 0)
  for (let i = 12; i >= 0; i--) { const a = i * Math.PI / 6, r = i % 2 ? R * 0.42 : R * 0.52; ctx.lineTo(L + r * Math.cos(a), r * Math.sin(a)) }
  ctx.closePath()
  ctx.fillStyle = aco(ctx, R2); ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.14 * u; ctx.stroke()
  // vinco no cabo
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = w * 0.12
  ctx.beginPath(); ctx.moveTo(x1 + R2 * 0.4, -w * 0.12); ctx.lineTo(x2 - R * 0.4, -w * 0.12); ctx.stroke()
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'
  ctx.beginPath(); ctx.moveTo(x1 + R2 * 0.4, w * 0.2); ctx.lineTo(x2 - R * 0.4, w * 0.2); ctx.stroke()
  ctx.restore()
}
// parafuso sextavado visto de lado: cabeça com facetas e a rosca
export function parafuso(ctx, u, x, y, L, ang) {
  const hl = L * 0.2, hh = L * 0.36, sh = L * 0.19
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang * Math.PI / 180); sombra(ctx, u, L / (40 * u))
  ctx.fillStyle = aco(ctx, sh / 2)
  ctx.beginPath(); ctx.moveTo(hl, -sh / 2); ctx.lineTo(L - sh * 0.25, -sh / 2); ctx.lineTo(L, -sh * 0.25); ctx.lineTo(L, sh * 0.25); ctx.lineTo(L - sh * 0.25, sh / 2); ctx.lineTo(hl, sh / 2); ctx.closePath(); ctx.fill()
  ctx.fillStyle = aco(ctx, hh / 2)
  ctx.beginPath(); ctx.moveTo(hl * 0.08, -hh / 2); ctx.lineTo(hl, -hh / 2); ctx.lineTo(hl, hh / 2); ctx.lineTo(hl * 0.08, hh / 2); ctx.quadraticCurveTo(-hl * 0.08, 0, hl * 0.08, -hh / 2); ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.fillStyle = 'rgba(0,0,0,0.16)'
  ctx.fillRect(hl * 0.08, -hh / 2 + hh * 0.3, hl * 0.92, hh * 0.06); ctx.fillRect(hl * 0.08, hh / 2 - hh * 0.36, hl * 0.92, hh * 0.06)
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(hl - hl * 0.12, -hh / 2, hl * 0.12, hh)
  ctx.save(); ctx.beginPath(); ctx.rect(hl + sh * 0.6, -sh / 2, L - hl - sh * 0.6, sh); ctx.clip()
  const passo = sh * 0.32
  for (let s = hl + sh * 0.6; s < L + sh; s += passo) {
    ctx.strokeStyle = 'rgba(0,0,0,0.38)'; ctx.lineWidth = passo * 0.34
    ctx.beginPath(); ctx.moveTo(s, -sh / 2); ctx.lineTo(s - sh * 0.3, sh / 2); ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = passo * 0.16
    ctx.beginPath(); ctx.moveTo(s + passo * 0.4, -sh / 2); ctx.lineTo(s + passo * 0.4 - sh * 0.3, sh / 2); ctx.stroke()
  }
  ctx.restore(); ctx.restore()
}
// porca vista de cima
export function porca(ctx, u, cx, cy, r, giro = 0) {
  ctx.save(); sombra(ctx, u, r / (6 * u))
  const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r)
  g.addColorStop(0, '#f4f5f6'); g.addColorStop(0.45, '#9da3a9'); g.addColorStop(0.6, '#cfd3d7'); g.addColorStop(1, '#5d6268')
  ctx.fillStyle = g; ctx.beginPath()
  for (let i = 0; i < 6; i++) { const a = giro + i * Math.PI / 3; ctx.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)) }
  ctx.closePath()
  ctx.moveTo(cx + r * 0.46, cy); ctx.arc(cx, cy, r * 0.46, 0, Math.PI * 2, true)
  ctx.fill(); ctx.shadowColor = 'transparent'
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = r * 0.05
  for (const k of [0.5, 0.58]) { ctx.beginPath(); ctx.arc(cx, cy, r * k, 0, Math.PI * 2); ctx.stroke() }
  ctx.restore()
}
// os enfeites saindo pelos cantos (cortados pela borda, como nas peças de loja de ferramentas)
function enfeites(ctx, f, { lado, topo = true, baixo = true, rnd, vez = 0 }) {
  const { W, H, u } = f, d = lado === 'd'
  if (baixo && vez % 2 === 0) {
    // a chave entra pelo canto de baixo com a boca aberta à mostra
    chave(ctx, u, d ? W - 30 * u : 30 * u, H - 24 * u, 60 * u, d ? 32 : 148)
    porca(ctx, u, d ? W - 44 * u : 44 * u, H - 9 * u, 4.6 * u, rnd() * 2)
  } else if (baixo) {
    parafuso(ctx, u, d ? W - 30 * u : 30 * u, H - 20 * u, 44 * u, d ? 24 : 156)
    porca(ctx, u, d ? W - 40 * u : 40 * u, H - 7 * u, 4.2 * u, rnd() * 2)
  }
  // no alto, sempre à direita (o nome da loja fica à esquerda)
  if (topo) parafuso(ctx, u, W - 3 * u, -7 * u, 30 * u, 116)
}

// ---------- texto ----------
function quebrar(ctx, frase, largura) {
  const linhas = []
  for (const p of String(frase ?? '').split(/\s+/).filter(Boolean)) {
    const tent = linhas.length ? `${linhas[linhas.length - 1]} ${p}` : p
    if (linhas.length && ctx.measureText(tent).width <= largura) linhas[linhas.length - 1] = tent
    else linhas.push(p)
  }
  return linhas
}
function caber(ctx, frase, { tam, largura, altura, peso = 900, lh = 1.1, min = 0.42 }) {
  let s = tam, linhas = []
  for (; s >= tam * min; s *= 0.94) {
    ctx.font = fonte(peso)(s)
    linhas = quebrar(ctx, frase, largura)
    if (linhas.length * s * lh <= altura && linhas.every((l) => ctx.measureText(l).width <= largura)) break
  }
  return { linhas, s, lh, h: linhas.length * s * lh, peso }
}
// Título: a primeira metade na cor do texto, o fim em destaque (na cor da loja, ou numa tarja quando o fundo pede).
function pintarTitulo(ctx, tit, x, y, f) {
  const { c, u } = f, n = tit.linhas.length, corte = Math.max(1, Math.floor(n * 0.5))
  ctx.save(); ctx.font = fonte(tit.peso)(tit.s); ctx.textBaseline = 'top'
  tit.linhas.forEach((l, i) => {
    const yy = y + i * tit.s * tit.lh, destaque = n > 1 && i >= corte
    if (destaque && c.tarja) {
      const w = ctx.measureText(l).width
      ctx.fillStyle = c.tarja; ctx.fillRect(x - 1.6 * u, yy - tit.s * 0.04, w + 3.2 * u, tit.s * 1.08)
      ctx.fillStyle = f.fundo === 'acento' ? f.p.acento : f.p.escuro
    } else ctx.fillStyle = destaque ? c.destaque : c.texto
    ctx.fillText(l, x, yy + tit.s * 0.04)
  })
  ctx.restore()
}
// texto de apoio numa caixa de cantos arredondados com contorno (como nas referências)
function caixa(ctx, f, frase, { x, y, largura, tam = 4.2 * f.u, maxLinhas = 3 }) {
  const { u, c } = f
  ctx.save(); ctx.font = fonte(600)(tam)
  let linhas = quebrar(ctx, frase, largura - 6 * u)
  if (linhas.length > maxLinhas) { linhas = linhas.slice(0, maxLinhas); linhas[maxLinhas - 1] = linhas[maxLinhas - 1].replace(/\s*\S*$/, '…') }
  const w = Math.min(largura, Math.max(0, ...linhas.map((l) => ctx.measureText(l).width)) + 6 * u), h = linhas.length * tam * 1.3 + 3.6 * u
  ctx.strokeStyle = f.fundo === 'escuro' ? f.p.acento : c.texto; ctx.lineWidth = 0.4 * u
  arredondado(ctx, x, y, w, h, 2.4 * u); ctx.stroke()
  ctx.fillStyle = c.suave; ctx.textBaseline = 'top'
  linhas.forEach((l, i) => ctx.fillText(l, x + 3 * u, y + 1.8 * u + i * tam * 1.3 + tam * 0.08))
  ctx.restore()
  return h
}
// botão em pílula ("Arraste para o lado →")
function pilula(ctx, f, texto, x, y) {
  const { u } = f, tam = 3.6 * u, cor = f.fundo === 'escuro' ? f.p.acento : f.p.escuro
  ctx.save(); ctx.font = fonte(800)(tam)
  const w = ctx.measureText(texto).width + 6 * u, h = tam * 2.1
  ctx.fillStyle = cor; arredondado(ctx, x, y, w, h, h / 2); ctx.fill()
  ctx.fillStyle = lum(cor) > 0.5 ? '#111111' : '#FFFFFF'; ctx.textBaseline = 'middle'
  ctx.fillText(texto, x + 3 * u, y + h / 2 + tam * 0.04)
  ctx.restore()
  return h
}
// nome da loja (ou a logo) no alto, à esquerda, com a barrinha da cor da loja
function cabecalho(ctx, f, pecas, logo, { cor = f.c.texto, barra = f.fundo === 'acento' ? f.p.escuro : f.p.acento } = {}) {
  const { u } = f, y = (emPe(f) ? 19 : 6.5) * u, x = 7 * u
  ctx.save()
  ctx.fillStyle = barra; ctx.fillRect(x, y, 1.1 * u, 4.6 * u)
  if (pecas.assinatura?.logo && logo) {
    const marca = logoNaCor(logo, cor), [iw, ih] = dimensoes(marca)
    if (iw && ih) { const k = Math.min((5 * u) / ih, (30 * u) / iw); ctx.drawImage(marca, x + 2.6 * u, y + (4.6 * u - ih * k) / 2, iw * k, ih * k) }
  } else {
    ctx.font = fonte(800)(3.3 * u); ctx.fillStyle = cor; ctx.textBaseline = 'middle'
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${0.3 * u}px`
    ctx.fillText(String(pecas.rotulo ?? '').toUpperCase(), x + 2.6 * u, y + 2.4 * u, 52 * u)
  }
  ctx.restore()
}
function arroba(ctx, f, pecas, cor, y) {
  if (!pecas.assinatura?.texto) return
  const { u } = f
  ctx.save(); ctx.font = fonte(700)(3.2 * u); ctx.fillStyle = cor; ctx.textBaseline = 'alphabetic'
  ctx.fillText(pecas.assinatura.texto, 7 * u, y, 40 * u); ctx.restore()
}

// foto cobrindo a área (o corte guarda o terço de cima, onde costuma estar o rosto)
function fotoCobrindo(ctx, foto, x, y, w, h, foco = 0.3) {
  const [iw, ih] = dimensoes(foto); if (!iw || !ih) return
  const k = Math.max(w / iw, h / ih), sw = w / k, sh = h / k
  ctx.drawImage(foto, (iw - sw) / 2, Math.max(0, Math.min(ih - sh, ih * foco - sh * 0.3)), sw, sh, x, y, w, h)
}

// ---------- mais peças: conjunto de ferramentas, sombra no chão, ornamentos ----------
// duas chaves cruzadas, um parafuso e porcas: o "produto" das artes sem foto (centro em cx, cy; s = tamanho)
function conjunto(ctx, u, cx, cy, s, rnd) {
  chaoSombra(ctx, u, cx, cy + s * 0.5, s * 0.55)
  chave(ctx, u, cx - s * 0.42, cy + s * 0.3, s, -36)
  chave(ctx, u, cx + s * 0.42, cy + s * 0.3, s, 216)
  parafuso(ctx, u, cx - s * 0.3, cy + s * 0.42, s * 0.48, -6)
  porca(ctx, u, cx + s * 0.34, cy + s * 0.44, s * 0.07, rnd() * 2)
  porca(ctx, u, cx + s * 0.5, cy + s * 0.36, s * 0.05, rnd() * 2)
}
function chaoSombra(ctx, u, cx, cy, rx) {
  ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.3)'; if ('filter' in ctx) ctx.filter = `blur(${2 * u}px)`
  ctx.beginPath(); if (ctx.ellipse) ctx.ellipse(cx, cy, rx, 2.6 * u, 0, 0, Math.PI * 2); else ctx.rect(cx - rx, cy - u, rx * 2, 2 * u)
  ctx.fill(); ctx.restore()
}
function zigue(ctx, u, x, y, w, cor) {
  ctx.save(); ctx.strokeStyle = cor; ctx.lineWidth = 0.7 * u; ctx.lineJoin = 'round'; ctx.beginPath()
  for (let i = 0, n = Math.max(2, Math.round(w / (2.4 * u))); i <= n; i++) ctx.lineTo(x + (w * i) / n, y + (i % 2 ? -1 : 1) * 1.1 * u)
  ctx.stroke(); ctx.restore()
}
// o fim do título em letra cursiva (como "estão aqui!"): as últimas palavras, se forem curtas
function partirCursiva(frase) {
  const p = String(frase ?? '').trim().split(/\s+/)
  if (p.length < 4) return [frase, '']
  for (const n of [3, 2]) { const fim = p.slice(-n).join(' '); if (fim.length <= 22) return [p.slice(0, -n).join(' '), fim] }
  return [frase, '']
}
function centrado(ctx, linhas, cx, y, s, lh, cor, f) {
  ctx.save(); ctx.font = f; ctx.fillStyle = cor; ctx.textAlign = 'center'; ctx.textBaseline = 'top'
  linhas.forEach((l, i) => ctx.fillText(l, cx, y + i * s * lh)); ctx.restore()
}
function pilulaCentro(ctx, f, y) {
  ctx.save(); ctx.font = fonte(800)(3.6 * f.u); const w = ctx.measureText(t('arte.arraste')).width + 6 * f.u; ctx.restore()
  return pilula(ctx, f, t('arte.arraste'), (f.W - w) / 2, y)
}
function nomeEmbaixo(ctx, f, pecas, logo, cor) {
  const { W, H, u } = f, y = H - (emPe(f) ? 16 : 7) * u
  if (pecas.assinatura?.logo && logo) {
    const marca = logoNaCor(logo, cor), [iw, ih] = dimensoes(marca)
    if (iw && ih) { const k = Math.min((6 * u) / ih, (34 * u) / iw); ctx.drawImage(marca, (W - iw * k) / 2, y - ih * k / 2, iw * k, ih * k) }
    return
  }
  ctx.save(); ctx.font = fonte(900)(4.2 * u); ctx.fillStyle = cor; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${0.4 * u}px`
  ctx.fillText(String(pecas.rotulo ?? '').toUpperCase(), W / 2, y, 70 * u); ctx.restore()
}
function escurecerAlto(ctx, f) {
  const { W, u } = f, sg = ctx.createLinearGradient(0, 0, 0, 20 * u + (emPe(f) ? 14 * u : 0))
  sg.addColorStop(0, 'rgba(0,0,0,0.55)'); sg.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = sg; ctx.fillRect(0, 0, W, 34 * u)
}

// ---------- capas sem foto ----------
// 1. cunha: título no alto, caixa de apoio, cunha na diagonal e as ferramentas saindo pelos cantos
function cunhaCapa(ctx, f, { pecas, logo, apoio, rnd, lado, carrossel }) {
  const { H, u } = f, vertical = emPe(f)
  fundo(ctx, f)
  if (!f.enquete) cunha(ctx, f, { altura: H * (vertical ? 0.22 : 0.3), lado })
  enfeites(ctx, f, { lado, rnd, baixo: !f.enquete })
  cabecalho(ctx, f, pecas, logo)
  const topo = (vertical ? 30 : 17) * u
  const limite = f.enquete ? espacoDoAdesivo(f).y - 5 * u : H * (vertical ? 0.68 : 0.64)
  const tit = caber(ctx, pecas.titulo, { tam: (vertical ? 11 : 9.6) * u, largura: 72 * u, altura: limite - topo - (apoio ? 15 * u : 0) - (carrossel ? 9 * u : 0) })
  pintarTitulo(ctx, tit, 7 * u, topo, f)
  let y = topo + tit.h + 4 * u
  if (apoio) y += caixa(ctx, f, apoio, { x: 7 * u, y, largura: 66 * u }) + 3 * u
  if (carrossel) pilula(ctx, f, t('arte.arraste'), 7 * u, y)
  if (!f.enquete) arroba(ctx, f, pecas, f.c.texto, H - (vertical ? 14 : 5) * u)
}
// 2. faixa: uma faixa larga atravessando a arte na diagonal, com as chaves cruzadas em cima dela
function faixaCapa(ctx, f, { pecas, logo, apoio, rnd, lado, carrossel }) {
  const { W, H, u, c } = f, vertical = emPe(f), d = lado === 'd'
  fundo(ctx, f)
  const yb = H * (vertical ? 0.7 : 0.72), alt = 20 * u, incl = 14 * u * (d ? 1 : -1)
  ctx.save(); ctx.fillStyle = c.cunha; ctx.beginPath()
  ctx.moveTo(0, yb + incl); ctx.lineTo(W, yb - incl); ctx.lineTo(W, yb - incl + alt); ctx.lineTo(0, yb + incl + alt); ctx.closePath(); ctx.fill()
  ctx.restore()
  conjunto(ctx, u, d ? W * 0.66 : W * 0.34, yb - 2 * u, vertical ? 46 * u : 40 * u, rnd)
  cabecalho(ctx, f, pecas, logo)
  const topo = (vertical ? 30 : 17) * u
  const tit = caber(ctx, pecas.titulo, { tam: (vertical ? 10.5 : 9) * u, largura: 86 * u, altura: yb - topo - 26 * u - (carrossel ? 8 * u : 0) })
  pintarTitulo(ctx, tit, 7 * u, topo, f)
  const y = topo + tit.h + 3 * u
  if (carrossel) pilula(ctx, f, t('arte.arraste'), 7 * u, y)
  else if (apoio && y + 14 * u < yb - 22 * u) caixa(ctx, f, apoio, { x: 7 * u, y, largura: 60 * u, maxLinhas: 2 })
}
// 3. centro: título centrado em caixa alta, o fim em letra cursiva, o conjunto de ferramentas no meio, o nome embaixo
function centroCapa(ctx, f, { pecas, logo, rnd, carrossel }) {
  const { W, H, u, c } = f, vertical = emPe(f)
  fundo(ctx, f)
  const [forte, cursiva] = partirCursiva(pecas.titulo)
  const topo = (vertical ? 24 : 10) * u
  const tit = caber(ctx, String(forte).toLocaleUpperCase('pt-BR'), { tam: (vertical ? 9.5 : 8.4) * u, largura: 84 * u, altura: H * 0.3, lh: 1.02 })
  centrado(ctx, tit.linhas, W / 2, topo, tit.s, tit.lh, c.texto, fonte(900)(tit.s))
  let y = topo + tit.h
  if (cursiva) {
    const s = Math.min(tit.s * 1.7, 15 * u)
    ctx.save(); ctx.font = `400 ${s}px ${FONTE_MAO}`; ctx.fillStyle = f.fundo === 'acento' ? f.p.escuro : f.p.acento; ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    ctx.fillText(cursiva, W / 2, y - s * 0.1, 86 * u); ctx.restore()
    y += s * 1.1
  }
  if (carrossel) y += pilulaCentro(ctx, f, y + 2 * u) + 4 * u
  const fim = H - (vertical ? 24 : 13) * u, s = Math.min(48 * u, (fim - y) * 1.1)
  if (s > 18 * u) conjunto(ctx, u, W / 2, y + (fim - y) * 0.42, s, rnd)
  nomeEmbaixo(ctx, f, pecas, logo, c.texto)
}
// 4. citação: aspas grandes na cor da loja, a frase em destaque e o nome da loja em letra cursiva
function citacaoCapa(ctx, f, { pecas, rnd, lado, carrossel }) {
  const { W, H, u, c, p } = f, vertical = emPe(f)
  fundo(ctx, f)
  const cor = f.fundo === 'acento' ? p.escuro : p.acento
  const topo = H * (vertical ? 0.24 : 0.14)
  ctx.save(); ctx.font = `900 ${40 * u}px Georgia,serif`; ctx.fillStyle = cor; ctx.textBaseline = 'top'; ctx.fillText('“', 5 * u, topo - 6 * u); ctx.restore()
  const tit = caber(ctx, pecas.titulo, { tam: (vertical ? 9 : 8) * u, largura: 82 * u, altura: H * 0.42, peso: 800, lh: 1.18 })
  const y0 = topo + 24 * u
  ctx.save(); ctx.font = fonte(800)(tit.s); ctx.fillStyle = c.texto; ctx.textBaseline = 'top'
  tit.linhas.forEach((l, i) => ctx.fillText(l, 9 * u, y0 + i * tit.s * tit.lh)); ctx.restore()
  const y = y0 + tit.h + 3 * u
  ctx.save(); ctx.fillStyle = cor; ctx.fillRect(9 * u, y, 14 * u, 0.8 * u); ctx.restore()
  ctx.save(); ctx.font = `400 ${7.5 * u}px ${FONTE_MAO}`; ctx.fillStyle = c.texto; ctx.textBaseline = 'top'
  ctx.fillText(String(pecas.rotulo ?? ''), 9 * u, y + 2.5 * u, 70 * u); ctx.restore()
  if (carrossel) pilula(ctx, f, t('arte.arraste'), 9 * u, y + 14 * u)
  parafuso(ctx, u, lado === 'd' ? W - 24 * u : 24 * u, H - 9 * u, 40 * u, lado === 'd' ? -22 : 202)
  porca(ctx, u, lado === 'd' ? W - 40 * u : 40 * u, H - 6 * u, 3.8 * u, rnd() * 2)
}
// 5. dicas: o nome da loja entre zigue-zagues, o título centrado e uma chave grande atravessando embaixo
function dicasCapa(ctx, f, { pecas, apoio, rnd, lado, carrossel }) {
  const { W, H, u, c, p } = f, vertical = emPe(f)
  fundo(ctx, f)
  const cor = f.fundo === 'acento' ? p.escuro : p.acento
  const topo = (vertical ? 24 : 11) * u
  ctx.save(); ctx.font = fonte(800)(3.4 * u); if ('letterSpacing' in ctx) ctx.letterSpacing = `${0.4 * u}px`
  const nome = String(pecas.rotulo ?? '').toUpperCase(), nw = Math.min(ctx.measureText(nome).width, 56 * u)
  ctx.fillStyle = c.texto; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(nome, W / 2, topo, 56 * u); ctx.restore()
  zigue(ctx, u, W / 2 - nw / 2 - 14 * u, topo, 10 * u, cor); zigue(ctx, u, W / 2 + nw / 2 + 4 * u, topo, 10 * u, cor)
  const tit = caber(ctx, String(pecas.titulo).toLocaleUpperCase('pt-BR'), { tam: (vertical ? 9.5 : 8.6) * u, largura: 84 * u, altura: H * 0.36, lh: 1.04 })
  const n = tit.linhas.length, corte = Math.max(1, Math.ceil(n / 2))
  centrado(ctx, tit.linhas.slice(0, corte), W / 2, topo + 6 * u, tit.s, tit.lh, c.texto, fonte(900)(tit.s))
  centrado(ctx, tit.linhas.slice(corte), W / 2, topo + 6 * u + corte * tit.s * tit.lh, tit.s, tit.lh, f.fundo === 'claro' ? p.escuro : cor, fonte(900)(tit.s * 0.86))
  const y = topo + 6 * u + tit.h + 3 * u
  if (carrossel) pilulaCentro(ctx, f, y)
  else if (apoio) { ctx.save(); ctx.font = fonte(600)(4.2 * u); ctx.fillStyle = c.suave; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; quebrar(ctx, apoio, 76 * u).slice(0, 2).forEach((l, i) => ctx.fillText(l, W / 2, y + i * 5.4 * u)); ctx.restore() }
  const d = lado === 'd'
  chave(ctx, u, d ? 16 * u : W - 16 * u, H - (vertical ? 36 : 20) * u, 94 * u, d ? -14 : 194)
  porca(ctx, u, d ? W - 16 * u : 16 * u, H - (vertical ? 20 : 8) * u, 4.4 * u, rnd() * 2)
}
// 6. etiqueta: uma etiqueta na cor da loja no canto com o nome, o título e o jogo de chaves deitado embaixo
function etiquetaCapa(ctx, f, { pecas, apoio, rnd, carrossel }) {
  const { W, H, u, p } = f, vertical = emPe(f)
  fundo(ctx, f)
  const y0 = (vertical ? 17 : 5) * u
  ctx.save(); ctx.font = fonte(900)(3.8 * u)
  const nome = String(pecas.rotulo ?? '').toUpperCase(), w = Math.min(ctx.measureText(nome).width, 60 * u) + 9 * u
  ctx.fillStyle = f.fundo === 'acento' ? p.escuro : p.acento
  ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(w, y0); ctx.lineTo(w - 2.6 * u, y0 + 4.6 * u); ctx.lineTo(w, y0 + 9.2 * u); ctx.lineTo(0, y0 + 9.2 * u); ctx.closePath(); ctx.fill()
  ctx.fillStyle = f.fundo === 'acento' ? p.acento : p.escuro; ctx.textBaseline = 'middle'; ctx.fillText(nome, 4 * u, y0 + 4.8 * u, 60 * u); ctx.restore()
  const topo = y0 + 16 * u
  const tit = caber(ctx, pecas.titulo, { tam: (vertical ? 10 : 8.8) * u, largura: 84 * u, altura: H * 0.34 })
  pintarTitulo(ctx, tit, 7 * u, topo, f)
  const y = topo + tit.h + 3 * u
  if (carrossel) pilula(ctx, f, t('arte.arraste'), 7 * u, y)
  else if (apoio) caixa(ctx, f, apoio, { x: 7 * u, y, largura: 70 * u, maxLinhas: 2 })
  // o jogo de chaves: três chaves deitadas, da menor para a maior
  const base = H - (vertical ? 30 : 12) * u
  chaoSombra(ctx, u, W / 2, base + 3 * u, 40 * u)
  ;[[50, -22], [60, -10], [70, 2]].forEach(([L, dy]) => chave(ctx, u, W / 2 - (L * u) / 2 + 4 * u, base + dy * u, L * u, 0))
  porca(ctx, u, 14 * u, base - 22 * u, 4 * u, rnd() * 2)
}

// ---------- capas com foto ----------
// 7. painel: a foto no alto com a borda de baixo na diagonal (o rosto livre); o texto embaixo
function painelCapa(ctx, f, { pecas, logo, foto, apoio, rnd, lado, carrossel }) {
  const { W, H, u, p } = f, vertical = emPe(f), d = lado === 'd'
  fundo(ctx, f)
  const hf = H * (vertical ? 0.52 : 0.54), k = 10 * u
  const [a, b] = d ? [hf, hf - k] : [hf - k, hf]
  ctx.save(); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, b); ctx.lineTo(0, a); ctx.closePath(); ctx.clip()
  fotoCobrindo(ctx, foto, 0, 0, W, hf)
  escurecerAlto(ctx, f)
  ctx.restore()
  ctx.save(); ctx.fillStyle = f.fundo === 'acento' ? p.escuro : p.acento
  ctx.beginPath(); ctx.moveTo(0, a - 0.2 * u); ctx.lineTo(W, b - 0.2 * u); ctx.lineTo(W, b + 2.2 * u); ctx.lineTo(0, a + 2.2 * u); ctx.closePath(); ctx.fill()
  ctx.restore()
  porca(ctx, u, d ? W - 12 * u : 12 * u, (d ? b : a) + 1 * u, 5 * u, rnd() * 2)
  cabecalho(ctx, f, pecas, logo, { cor: '#FFFFFF', barra: p.acento })
  const topo = Math.max(a, b) + 6 * u
  const fim = H - (vertical ? 22 : 9) * u - (carrossel ? 9 * u : 0)
  const tit = caber(ctx, pecas.titulo, { tam: (vertical ? 9.5 : 8.6) * u, largura: 84 * u, altura: fim - topo - (apoio && !carrossel ? 13 * u : 0) })
  pintarTitulo(ctx, tit, 7 * u, topo, f)
  const y = topo + tit.h + 3 * u
  if (carrossel) pilula(ctx, f, t('arte.arraste'), 7 * u, y)
  else if (apoio) caixa(ctx, f, apoio, { x: 7 * u, y, largura: 80 * u, maxLinhas: 2 })
}
// 8. cartão: a foto num cartão inclinado com borda branca; o título embaixo
function cartaoCapa(ctx, f, { pecas, logo, foto, apoio, lado, carrossel }) {
  const { W, H, u } = f, vertical = emPe(f), d = lado === 'd'
  fundo(ctx, f)
  cunha(ctx, f, { altura: H * 0.2, lado: d ? 'e' : 'd' })
  const cw = W * 0.74, ch = H * (vertical ? 0.42 : 0.48), cx = d ? W - cw / 2 - 6 * u : cw / 2 + 6 * u, cy = (vertical ? 28 : 16) * u + ch / 2
  ctx.save(); ctx.translate(cx, cy); ctx.rotate((d ? -3 : 3) * Math.PI / 180)
  ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 4 * u; ctx.shadowOffsetY = 2 * u
  ctx.fillStyle = '#FFFFFF'; arredondado(ctx, -cw / 2 - 1.4 * u, -ch / 2 - 1.4 * u, cw + 2.8 * u, ch + 2.8 * u, 3 * u); ctx.fill()
  ctx.shadowColor = 'transparent'
  arredondado(ctx, -cw / 2, -ch / 2, cw, ch, 2.2 * u); ctx.clip()
  fotoCobrindo(ctx, foto, -cw / 2, -ch / 2, cw, ch)
  ctx.restore()
  parafuso(ctx, u, d ? 12 * u : W - 12 * u, cy + ch / 2 - 2 * u, 22 * u, d ? 200 : -20)
  cabecalho(ctx, f, pecas, logo)
  const topo = cy + ch / 2 + 7 * u
  const fim = H - (vertical ? 20 : 6) * u
  const tit = caber(ctx, pecas.titulo, { tam: (vertical ? 9.5 : 8.2) * u, largura: 84 * u, altura: fim - topo - (carrossel || apoio ? 10 * u : 0) })
  pintarTitulo(ctx, tit, 7 * u, topo, f)
  const y = topo + tit.h + 2.6 * u
  if (carrossel) pilula(ctx, f, t('arte.arraste'), 7 * u, y)
  else if (apoio && y + 9 * u < fim + 4 * u) caixa(ctx, f, apoio, { x: 7 * u, y, largura: 80 * u, maxLinhas: 1 })
}
// 9. tingida: a foto inteira em tom da loja e um painel claro com a borda na diagonal e um traço na cor da loja
function tingidaCapa(ctx, f, { pecas, logo, foto, apoio, rnd, lado, carrossel }) {
  const { W, H, u, p } = f, vertical = emPe(f), d = lado === 'd'
  ctx.fillStyle = p.escuro; ctx.fillRect(0, 0, W, H)
  ctx.save(); if ('filter' in ctx) ctx.filter = 'grayscale(1) contrast(1.15)'
  fotoCobrindo(ctx, foto, 0, 0, W, H * (vertical ? 0.62 : 0.66)); ctx.restore()
  ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = p.escuro; ctx.fillRect(0, 0, W, H); ctx.restore()
  ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = 0.7; ctx.fillStyle = p.acento; ctx.fillRect(0, 0, W, H); ctx.restore()
  escurecerAlto(ctx, f)
  const g = { ...f, fundo: 'claro', c: tinta(p, 'claro') }
  const ya = H * (vertical ? 0.56 : 0.58), yb = ya - 12 * u, [e, dd] = d ? [ya, yb] : [yb, ya]
  ctx.save(); ctx.fillStyle = p.acento; ctx.beginPath(); ctx.moveTo(0, e - 3.2 * u); ctx.lineTo(W, dd - 3.2 * u); ctx.lineTo(W, dd + 1 * u); ctx.lineTo(0, e + 1 * u); ctx.closePath(); ctx.fill(); ctx.restore()
  ctx.save(); ctx.beginPath(); ctx.moveTo(0, e); ctx.lineTo(W, dd); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.clip()
  fundo(ctx, g); ctx.restore()
  cabecalho(ctx, f, pecas, logo, { cor: '#FFFFFF', barra: p.acento })
  const topo = Math.max(e, dd) + 5 * u, fim = H - (vertical ? 20 : 7) * u
  const tit = caber(ctx, pecas.titulo, { tam: (vertical ? 9.5 : 8.4) * u, largura: 84 * u, altura: fim - topo - 11 * u })
  pintarTitulo(ctx, tit, 7 * u, topo, g)
  const y = topo + tit.h + 2.6 * u
  if (carrossel) pilula(ctx, g, t('arte.arraste'), 7 * u, y)
  else if (apoio) caixa(ctx, g, apoio, { x: 7 * u, y, largura: 80 * u, maxLinhas: 1 })
  porca(ctx, u, d ? W - 12 * u : 12 * u, Math.min(e, dd) - 1 * u, 4.6 * u, rnd() * 2)
}
// 10. tarja: a foto inteira e uma tarja larga na cor da loja embaixo, com uma aba escura com o nome
function tarjaCapa(ctx, f, { pecas, foto, apoio, carrossel }) {
  const { W, H, u, p } = f, vertical = emPe(f)
  ctx.fillStyle = p.acento; ctx.fillRect(0, 0, W, H)
  const ht = H * (vertical ? 0.3 : 0.34), yt = H - ht - (vertical ? 10 * u : 0)
  fotoCobrindo(ctx, foto, 0, 0, W, yt)
  escurecerAlto(ctx, f)
  colmeia(ctx, W, H, u, 'rgba(0,0,0,0)')
  ctx.save(); ctx.font = fonte(900)(3.6 * u)
  const nome = String(pecas.rotulo ?? '').toUpperCase(), w = Math.min(ctx.measureText(nome).width, 60 * u) + 8 * u
  ctx.fillStyle = p.escuro; ctx.beginPath(); ctx.moveTo(4 * u, yt + 0.5); ctx.lineTo(6.5 * u, yt - 7 * u); ctx.lineTo(6.5 * u + w, yt - 7 * u); ctx.lineTo(9 * u + w, yt + 0.5); ctx.closePath(); ctx.fill()
  ctx.fillStyle = p.acento; ctx.textBaseline = 'middle'; ctx.fillText(nome, 10.5 * u, yt - 3.4 * u, 60 * u); ctx.restore()
  const g = { ...f, fundo: 'acento', c: tinta(p, 'acento') }
  const tit = caber(ctx, pecas.titulo, { tam: (vertical ? 9 : 8) * u, largura: 86 * u, altura: ht - (carrossel || apoio ? 15 : 9) * u })
  ctx.save(); ctx.font = fonte(900)(tit.s); ctx.fillStyle = p.escuro; ctx.textBaseline = 'top'
  tit.linhas.forEach((l, i) => ctx.fillText(l, 7 * u, yt + 4.5 * u + i * tit.s * tit.lh)); ctx.restore()
  const y = yt + 4.5 * u + tit.h + 2 * u
  if (carrossel) pilula(ctx, g, t('arte.arraste'), 7 * u, y)
  else if (apoio) { ctx.save(); ctx.font = fonte(600)(3.9 * u); ctx.fillStyle = 'rgba(0,0,0,0.78)'; ctx.textBaseline = 'top'; ctx.fillText(quebrar(ctx, apoio, 86 * u)[0] ?? '', 7 * u, y + 0.6 * u); ctx.restore() }
}
// produto recortado (PNG sem fundo): o produto grande sobre a cunha, com sombra no chão; o título no alto
function vitrineCapa(ctx, f, { pecas, logo, foto, apoio, rnd, lado, carrossel }) {
  const { W, H, u } = f, vertical = emPe(f)
  fundo(ctx, f)
  cunha(ctx, f, { altura: H * 0.45, lado })
  enfeites(ctx, f, { lado: lado === 'd' ? 'e' : 'd', rnd, baixo: false })
  cabecalho(ctx, f, pecas, logo)
  const topo = (vertical ? 30 : 17) * u
  const tit = caber(ctx, pecas.titulo, { tam: (vertical ? 10.5 : 9) * u, largura: 76 * u, altura: H * 0.3 })
  pintarTitulo(ctx, tit, 7 * u, topo, f)
  let y = topo + tit.h + 3 * u
  if (carrossel) y += pilula(ctx, f, t('arte.arraste'), 7 * u, y) + 2 * u
  else if (apoio) y += caixa(ctx, f, apoio, { x: 7 * u, y, largura: 70 * u, maxLinhas: 2 }) + 2 * u
  const [iw, ih] = dimensoes(foto)
  const altoMax = H - y - (vertical ? 22 : 8) * u, largoMax = W * 0.8
  if (!iw || !ih || altoMax < 10 * u) return
  const k = Math.min(largoMax / iw, altoMax / ih), w = iw * k, h = ih * k, x = (W - w) / 2, yy = y + (altoMax - h)
  chaoSombra(ctx, u, W / 2, yy + h, w * 0.42)
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 3 * u; ctx.shadowOffsetY = 2 * u
  ctx.drawImage(foto, x, yy, w, h); ctx.restore()
}

// ---------- páginas de dentro ----------
function blocosDe(pecas, pagina) {
  const b = pecas.blocos ?? { gancho: pecas.gancho ?? '', meios: pecas.meio ? [pecas.meio] : [], convite: pecas.convite ?? '' }
  const tipos = ['gancho', ...b.meios.map(() => 'meio'), ...(b.convite ? ['convite'] : []), 'fecho']
  const tipo = tipos[pagina - 2] ?? 'fecho'
  const frase = tipo === 'gancho' ? (b.gancho || pecas.titulo) : tipo === 'meio' ? b.meios[pagina - 3] : tipo === 'convite' ? conviteSemPedidos(b.convite) : ''
  return { tipo, frase }
}
function textoEsquerda(ctx, tit, x, y, cor) {
  ctx.save(); ctx.font = fonte(tit.peso)(tit.s); ctx.textBaseline = 'top'; ctx.fillStyle = cor
  tit.linhas.forEach((l, i) => ctx.fillText(l, x, y + i * tit.s * tit.lh)); ctx.restore()
}
function interna(ctx, f, { pecas, logo, pagina, paginas, rnd, lado, interna: estilo }) {
  const { W, H, u, p } = f
  const { tipo, frase } = blocosDe(pecas, pagina)
  if (tipo === 'convite') {
    const g = { ...f, fundo: 'acento', c: tinta(p, 'acento') }
    fundo(ctx, g); cunha(ctx, g, { altura: H * 0.24, lado }); enfeites(ctx, g, { lado, rnd, topo: false }); cabecalho(ctx, g, pecas, logo)
    const tit = caber(ctx, frase, { tam: 10 * u, largura: 84 * u, altura: H * 0.5 })
    textoEsquerda(ctx, tit, 7 * u, (H - tit.h) / 2 - 8 * u, p.escuro)
    return
  }
  const contraste = f.fundo === 'acento' ? p.escuro : p.acento
  const sobre = f.fundo === 'acento' ? p.acento : p.escuro
  const num = String(pagina).padStart(2, '0')
  if (estilo === 'meio' && tipo !== 'fecho') {
    // a parte de cima numa cor forte com o número enorme; o texto embaixo
    fundo(ctx, f)
    const hb = H * 0.38, [a, b] = lado === 'd' ? [hb, hb - 8 * u] : [hb - 8 * u, hb]
    ctx.save(); ctx.fillStyle = contraste; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, b); ctx.lineTo(0, a); ctx.closePath(); ctx.fill(); ctx.restore()
    cabecalho(ctx, f, pecas, logo, { cor: sobre, barra: sobre })
    ctx.save(); ctx.font = fonte(900)(24 * u); ctx.fillStyle = sobre; ctx.textBaseline = 'alphabetic'; ctx.fillText(num, 6 * u, Math.min(a, b) - 4 * u); ctx.restore()
    parafuso(ctx, u, lado === 'd' ? W - 34 * u : W - 8 * u, Math.min(a, b) - 18 * u, 30 * u, lado === 'd' ? -30 : 210)
    const tit = caber(ctx, frase, { tam: 8.4 * u, largura: 84 * u, altura: H - hb - 22 * u, peso: 800, lh: 1.16, min: 0.5 })
    textoEsquerda(ctx, tit, 7 * u, hb + 8 * u, f.c.texto)
    return
  }
  fundo(ctx, f)
  cabecalho(ctx, f, pecas, logo)
  ctx.save(); ctx.font = fonte(700)(3.2 * u); ctx.fillStyle = f.c.suave; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'
  ctx.fillText(`${pagina}/${paginas}`, W - 7 * u, 8.8 * u); ctx.restore()
  if (tipo === 'fecho') {
    cunha(ctx, f, { altura: H * 0.22, lado })
    enfeites(ctx, f, { lado, rnd, topo: false })
    const bloco = fechoEmLinhas(ctx, pecas.fecho ?? {}, { cx: W / 2, largura: W - 20 * u, altura: H - 60 * u, tam: 6.6 * u, fonte: fonte(700) })
    bloco.desenhar(Math.max(22 * u, (H - bloco.h) / 2 - 10 * u), f.fundo === 'escuro' ? p.acento : p.escuro, f.c.texto)
    return
  }
  if (estilo === 'gigante') {
    // número enorme vazado ao fundo, à direita; o texto pesado embaixo à esquerda
    ctx.save(); ctx.font = fonte(900)(60 * u); ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.strokeStyle = contraste; ctx.lineWidth = 0.6 * u
    ctx.strokeText(num, W - 4 * u, 12 * u); ctx.restore()
    const tit = caber(ctx, frase, { tam: 8.8 * u, largura: 84 * u, altura: H * 0.42, peso: 900, lh: 1.12, min: 0.5 })
    const y = H - 20 * u - tit.h
    ctx.save(); ctx.fillStyle = contraste; ctx.fillRect(7 * u, y - 5 * u, 16 * u, 1.2 * u); ctx.restore()
    textoEsquerda(ctx, tit, 7 * u, y, f.c.texto)
    porca(ctx, u, lado === 'd' ? W - 12 * u : 12 * u, H - 10 * u, 4.4 * u, rnd() * 2)
    return
  }
  if (estilo === 'lista') {
    // o texto numa caixa com contorno e um selo de "ok" na cor da loja
    const tit = caber(ctx, frase, { tam: 7.6 * u, largura: 70 * u, altura: H * 0.46, peso: 800, lh: 1.18, min: 0.5 })
    const bh = tit.h + 12 * u, by = Math.max(26 * u, (H - bh) / 2 - 8 * u)
    ctx.save(); ctx.strokeStyle = contraste; ctx.lineWidth = 0.6 * u; arredondado(ctx, 7 * u, by, 86 * u, bh, 4 * u); ctx.stroke(); ctx.restore()
    ctx.save(); ctx.fillStyle = contraste; ctx.beginPath(); ctx.arc(7 * u, by, 6 * u, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = sobre; ctx.lineWidth = 1.2 * u; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(4.4 * u, by); ctx.lineTo(6.4 * u, by + 2 * u); ctx.lineTo(9.8 * u, by - 2 * u); ctx.stroke(); ctx.restore()
    ctx.save(); ctx.font = fonte(900)(5 * u); ctx.fillStyle = contraste; ctx.textBaseline = 'top'; ctx.fillText(num, 15 * u, by - 9 * u); ctx.restore()
    textoEsquerda(ctx, tit, 15 * u, by + 6 * u, f.c.texto)
    enfeites(ctx, f, { lado, rnd, topo: false, vez: pagina })
    return
  }
  // placa: o número numa placa e o texto grande
  ctx.save(); ctx.font = fonte(900)(9 * u)
  const nw = ctx.measureText(num).width + 6 * u
  ctx.fillStyle = contraste; arredondado(ctx, 7 * u, 18 * u, nw, 13 * u, 2.4 * u); ctx.fill()
  ctx.fillStyle = sobre; ctx.textBaseline = 'middle'; ctx.fillText(num, 10 * u, 24.9 * u)
  ctx.restore()
  const tit = caber(ctx, frase, { tam: tipo === 'gancho' ? 9 * u : 8.2 * u, largura: 84 * u, altura: H - 78 * u, peso: 800, lh: 1.16, min: 0.5 })
  textoEsquerda(ctx, tit, 7 * u, 38 * u, f.c.texto)
  enfeites(ctx, f, { lado, rnd, topo: false, vez: pagina + 1 })
}

// ---------- mais modelos (rodada 2, 2026-12-23) ----------
// cabeça de parafuso vista de cima (fenda)
function cabecaParafuso(ctx, u, cx, cy, r) {
  ctx.save(); sombra(ctx, u, r / (4 * u))
  const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r)
  g.addColorStop(0, '#f2f3f5'); g.addColorStop(0.5, '#a1a7ad'); g.addColorStop(1, '#575c62')
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.shadowColor = 'transparent'
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = r * 0.26; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(cx - r * 0.55, cy + r * 0.18); ctx.lineTo(cx + r * 0.55, cy - r * 0.18); ctx.stroke()
  ctx.restore()
}
// chapa de aço escovado
function chapaAco(ctx, x, y, w, h, r, rnd) {
  ctx.save(); arredondado(ctx, x, y, w, h, r); ctx.clip()
  const g = ctx.createLinearGradient(x, y, x, y + h)
  g.addColorStop(0, '#e4e7ea'); g.addColorStop(0.4, '#b3b8bd'); g.addColorStop(0.6, '#eef0f2'); g.addColorStop(1, '#9aa0a6')
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h)
  for (let i = 0; i < h * 1.2; i++) {
    ctx.fillStyle = rnd() < 0.5 ? `rgba(255,255,255,${rnd() * 0.2})` : `rgba(0,0,0,${rnd() * 0.08})`
    ctx.fillRect(x + rnd() * w * 0.3, y + rnd() * h, w * (0.4 + rnd() * 0.7), 1)
  }
  ctx.restore()
}
// linha de medida técnica (cota) com a medida no meio
function cota(ctx, u, x0, y0, x1, y1, cor, rotulo) {
  const a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a) * 1.6 * u, ny = Math.cos(a) * 1.6 * u
  ctx.save(); ctx.strokeStyle = cor; ctx.fillStyle = cor; ctx.lineWidth = 0.3 * u
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1)
  for (const [x, y] of [[x0, y0], [x1, y1]]) { ctx.moveTo(x - nx, y - ny); ctx.lineTo(x + nx, y + ny) }
  ctx.stroke()
  ctx.translate((x0 + x1) / 2, (y0 + y1) / 2); ctx.rotate(a)
  ctx.font = fonte(700)(2.8 * u); ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(rotulo, 0, -0.8 * u)
  ctx.restore()
}
// o número do começo do título ("3 dicas…", "Top 5…"): [número, resto] ou null
export function numeroDoTitulo(titulo) {
  const m = String(titulo ?? '').trim().match(/^(?:top\s+)?(\d{1,2})\s+(.+)$/i)
  return m ? [m[1], m[2]] : null
}
// 11. número: o número do título enorme, em 3D, e o resto do título ao lado
function numeroCapa(ctx, f, { pecas, logo, apoio, rnd, lado, carrossel }) {
  const { W, H, u, p, c } = f, vertical = emPe(f)
  const [num, resto] = numeroDoTitulo(pecas.titulo) ?? ['1', pecas.titulo]
  fundo(ctx, f)
  cunha(ctx, f, { altura: H * 0.2, lado })
  cabecalho(ctx, f, pecas, logo)
  const topo = (vertical ? 30 : 16) * u, s = (vertical ? 70 : 66) * u
  ctx.save(); ctx.font = fonte(900)(s); ctx.textBaseline = 'top'
  const nw = ctx.measureText(num).width
  const frente = f.fundo === 'acento' ? '#FFFFFF' : p.acento, lado3d = f.fundo === 'escuro' ? '#000000' : p.escuro
  for (let k = 14; k > 0; k--) { ctx.fillStyle = lado3d; ctx.fillText(num, 6 * u + k * 0.18 * u, topo + k * 0.18 * u) }
  const g = ctx.createLinearGradient(0, topo, 0, topo + s); g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.45, frente); g.addColorStop(1, frente)
  ctx.fillStyle = g; ctx.fillText(num, 6 * u, topo); ctx.restore()
  const xl = 6 * u + nw + 5 * u, largura = W - xl - 6 * u
  const lateral = largura >= 38 * u
  const x = lateral ? xl : 7 * u, y0 = lateral ? topo + 6 * u : topo + s * 0.9
  const tit = caber(ctx, String(resto).toLocaleUpperCase('pt-BR'), { tam: (vertical ? 9.4 : 8.6) * u, largura: lateral ? largura : 86 * u, altura: lateral ? s * 0.85 : H * 0.28, lh: 1.04 })
  pintarTitulo(ctx, tit, x, y0, f)
  let y = Math.max(y0 + tit.h, lateral ? topo + s * 0.95 : 0) + 4 * u
  if (carrossel) pilula(ctx, f, t('arte.arraste'), 7 * u, y)
  else if (apoio) caixa(ctx, f, apoio, { x: 7 * u, y, largura: 70 * u, maxLinhas: 2 })
  enfeites(ctx, f, { lado, rnd, topo: false, vez: 1 })
  void c
}
// 12. pergunta: um ponto de interrogação gigante na cor da loja, cortado pela borda; o título ao lado
function perguntaCapa(ctx, f, { pecas, logo, apoio, rnd, lado, carrossel }) {
  const { W, H, u, p } = f, vertical = emPe(f), d = lado === 'd'
  fundo(ctx, f)
  ctx.save(); ctx.font = fonte(900)(Math.min(H * 0.78, W * 1.05)); ctx.fillStyle = f.fundo === 'acento' ? p.escuro : p.acento; ctx.textBaseline = 'middle'; ctx.textAlign = 'center'
  ctx.translate(d ? W * 0.9 : W * 0.1, H * 0.58); ctx.rotate((d ? 10 : -10) * Math.PI / 180); sombra(ctx, u, 1.2); ctx.fillText('?', 0, 0); ctx.restore()
  cabecalho(ctx, f, pecas, logo)
  const x = d ? 7 * u : 38 * u, topo = (vertical ? 32 : 18) * u
  const tit = caber(ctx, pecas.titulo, { tam: (vertical ? 9.6 : 8.6) * u, largura: 54 * u, altura: H * 0.5 })
  pintarTitulo(ctx, tit, x, topo, f)
  let y = topo + tit.h + 4 * u
  if (carrossel) pilula(ctx, f, t('arte.arraste'), x, y)
  else if (apoio) caixa(ctx, f, apoio, { x, y, largura: 54 * u, maxLinhas: 3 })
  porca(ctx, u, d ? 14 * u : W - 14 * u, H - 12 * u, 5 * u, rnd() * 2)
  parafuso(ctx, u, d ? 26 * u : W - 26 * u, H - 5 * u, 26 * u, d ? -8 : 188)
}
// 13. dividido: um bloco na cor da loja com o título e, do outro lado, o fundo escuro com as ferramentas em pé
function divididoCapa(ctx, f, { pecas, logo, apoio, rnd, lado, carrossel }) {
  // o bloco do título fica sempre à esquerda, junto com o nome da loja
  const { W, H, u, p } = f, vertical = emPe(f), d = true
  const g = { ...f, fundo: 'escuro', c: tinta(p, 'escuro') }
  fundo(ctx, g)
  const a = W * 0.7, b = W * 0.58
  const bloco = { ...f, fundo: 'acento', c: tinta(p, 'acento') }
  ctx.save(); ctx.beginPath()
  if (d) { ctx.moveTo(0, 0); ctx.lineTo(a, 0); ctx.lineTo(b, H); ctx.lineTo(0, H) } else { ctx.moveTo(W, 0); ctx.lineTo(W - a, 0); ctx.lineTo(W - b, H); ctx.lineTo(W, H) }
  ctx.closePath(); ctx.clip(); fundo(ctx, bloco); ctx.restore()
  // ferramentas em pé do lado escuro
  const cx = W * 0.83
  chaoSombra(ctx, u, cx, H * 0.86, 14 * u)
  chave(ctx, u, cx - 3 * u, H * 0.84, H * 0.5, -96)
  parafuso(ctx, u, cx + 6 * u, H * 0.84, H * 0.26, -86)
  porca(ctx, u, cx - 9 * u, H * 0.86, 3.4 * u, rnd() * 2)
  cabecalho(ctx, d ? bloco : g, pecas, logo)
  const x = d ? 7 * u : W - b + 4 * u, largura = b - 12 * u, topo = (vertical ? 30 : 17) * u
  const tit = caber(ctx, pecas.titulo, { tam: (vertical ? 9 : 8) * u, largura, altura: H * 0.5 })
  pintarTitulo(ctx, tit, x, topo, bloco)
  let y = topo + tit.h + 4 * u
  if (carrossel) pilula(ctx, bloco, t('arte.arraste'), x, y)
  else if (apoio) caixa(ctx, bloco, apoio, { x, y, largura, maxLinhas: 4, tam: 3.8 * u })
}
// 14. placa: uma chapa de aço escovado presa por quatro parafusos, com o título gravado
function placaCapa(ctx, f, { pecas, logo, apoio, rnd, lado, carrossel }) {
  const { W, H, u, p } = f, vertical = emPe(f)
  fundo(ctx, f)
  cunha(ctx, f, { altura: H * 0.26, lado })
  cabecalho(ctx, f, pecas, logo)
  const pw = W * 0.84, px = (W - pw) / 2, py = (vertical ? 34 : 18) * u
  const tit = caber(ctx, pecas.titulo, { tam: (vertical ? 9 : 8) * u, largura: pw - 16 * u, altura: H * 0.42 })
  const extra = carrossel ? 10 * u : apoio ? 14 * u : 0
  const ph = tit.h + 20 * u + extra
  ctx.save(); sombra(ctx, u, 1.4); ctx.fillStyle = '#9aa0a6'; arredondado(ctx, px, py, pw, ph, 2 * u); ctx.fill(); ctx.restore()
  chapaAco(ctx, px, py, pw, ph, 2 * u, rnd)
  ctx.save(); ctx.fillStyle = p.acento; ctx.fillRect(px, py, pw, 2.2 * u); ctx.restore()
  for (const [x, y] of [[px + 4 * u, py + 5 * u], [px + pw - 4 * u, py + 5 * u], [px + 4 * u, py + ph - 4 * u], [px + pw - 4 * u, py + ph - 4 * u]]) cabecaParafuso(ctx, u, x, y, 1.8 * u)
  // texto gravado: claro deslocado embaixo, escuro por cima
  ctx.save(); ctx.font = fonte(900)(tit.s); ctx.textBaseline = 'top'
  tit.linhas.forEach((l, i) => {
    const y = py + 10 * u + i * tit.s * tit.lh
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillText(l, px + 8 * u, y + 0.25 * u)
    ctx.fillStyle = '#1d2024'; ctx.fillText(l, px + 8 * u, y)
  }); ctx.restore()
  const y = py + 10 * u + tit.h + 3 * u
  if (carrossel) pilula(ctx, { ...f, fundo: 'claro' }, t('arte.arraste'), px + 8 * u, y)
  else if (apoio) { ctx.save(); ctx.font = fonte(600)(4 * u); ctx.fillStyle = '#2a2e33'; ctx.textBaseline = 'top'; quebrar(ctx, apoio, pw - 16 * u).slice(0, 2).forEach((l, i) => ctx.fillText(l, px + 8 * u, y + i * 5.2 * u)); ctx.restore() }
  enfeites(ctx, f, { lado, rnd, topo: false, vez: 0 })
}
// 15. técnico: fundo de prancheta com grade fina, a chave grande com linhas de medida e o título no alto
function tecnicoCapa(ctx, f, { pecas, logo, apoio, rnd, lado, carrossel }) {
  const { W, H, u, p } = f, vertical = emPe(f), d = lado === 'd'
  fundo(ctx, f)
  const linha = f.fundo === 'escuro' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'
  ctx.save(); ctx.strokeStyle = linha; ctx.lineWidth = 0.15 * u
  for (let x = 0; x < W; x += 5 * u) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke() }
  for (let y = 0; y < H; y += 5 * u) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke() }
  ctx.restore()
  cabecalho(ctx, f, pecas, logo)
  const topo = (vertical ? 30 : 16) * u
  const tit = caber(ctx, pecas.titulo, { tam: (vertical ? 9.4 : 8.4) * u, largura: 86 * u, altura: H * 0.3 })
  pintarTitulo(ctx, tit, 7 * u, topo, f)
  let y = topo + tit.h + 3 * u
  if (carrossel) y += pilula(ctx, f, t('arte.arraste'), 7 * u, y) + 2 * u
  else if (apoio) y += caixa(ctx, f, apoio, { x: 7 * u, y, largura: 70 * u, maxLinhas: 2 }) + 2 * u
  const cor = f.fundo === 'acento' ? p.escuro : p.acento
  const cy = Math.max(y + 18 * u, H * (vertical ? 0.66 : 0.7)), L = 62 * u, x0 = (W - L) / 2
  chave(ctx, u, x0, cy, L, 0)
  cota(ctx, u, x0 - L * 0.14, cy + 12 * u, x0 + L + L * 0.12, cy + 12 * u, cor, '150 mm')
  cota(ctx, u, x0 + L + L * 0.17, cy - L * 0.12, x0 + L + L * 0.17, cy + L * 0.12, cor, '19')
  cota(ctx, u, x0 - L * 0.2, cy - L * 0.14, x0 - L * 0.2, cy + L * 0.14, cor, '17')
  porca(ctx, u, d ? W - 12 * u : 12 * u, H - 9 * u, 4 * u, rnd() * 2)
}
// 16. círculo: a foto num círculo grande com um anel da cor da loja; o título embaixo
function circuloCapa(ctx, f, { pecas, logo, foto, apoio, rnd, lado, carrossel }) {
  const { W, H, u, p } = f, vertical = emPe(f), d = lado === 'd'
  fundo(ctx, f)
  const r = W * (vertical ? 0.4 : 0.34), cx = d ? W * 0.6 : W * 0.4, cy = (vertical ? 30 : 14) * u + r
  ctx.save(); ctx.strokeStyle = f.fundo === 'acento' ? p.escuro : p.acento; ctx.lineWidth = 2.4 * u
  ctx.beginPath(); ctx.arc(cx + (d ? 3 : -3) * u, cy + 3 * u, r + 1 * u, 0, Math.PI * 2); ctx.stroke(); ctx.restore()
  ctx.save(); sombra(ctx, u, 1.2); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.restore()
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r - 1 * u, 0, Math.PI * 2); ctx.clip(); fotoCobrindo(ctx, foto, cx - r, cy - r, r * 2, r * 2); ctx.restore()
  parafuso(ctx, u, d ? 14 * u : W - 14 * u, cy - r * 0.3, 26 * u, d ? 60 : 120)
  cabecalho(ctx, f, pecas, logo)
  const topo = cy + r + 7 * u, fim = H - (vertical ? 20 : 6) * u
  const tit = caber(ctx, pecas.titulo, { tam: (vertical ? 9.4 : 8.2) * u, largura: 86 * u, altura: fim - topo - (carrossel || apoio ? 10 * u : 0) })
  pintarTitulo(ctx, tit, 7 * u, topo, f)
  const y = topo + tit.h + 2.6 * u
  if (carrossel) pilula(ctx, f, t('arte.arraste'), 7 * u, y)
  else if (apoio && y + 9 * u < fim + 4 * u) caixa(ctx, f, apoio, { x: 7 * u, y, largura: 80 * u, maxLinhas: 1 })
  void rnd
}
// 17. lateral: a foto ocupando um lado inteiro com a borda na diagonal; o texto do outro lado
function lateralCapa(ctx, f, { pecas, logo, foto, apoio, rnd, lado, carrossel }) {
  const { W, H, u, p } = f, vertical = emPe(f), d = lado === 'd'
  fundo(ctx, f)
  const a = W * (vertical ? 0.34 : 0.36), b = W * (vertical ? 0.42 : 0.46)
  ctx.save(); ctx.beginPath()
  if (d) { ctx.moveTo(W - a, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H); ctx.lineTo(W - b, H) } else { ctx.moveTo(0, 0); ctx.lineTo(a, 0); ctx.lineTo(b, H); ctx.lineTo(0, H) }
  ctx.closePath(); ctx.clip(); fotoCobrindo(ctx, foto, d ? W - b : 0, 0, b, H); escurecerAlto(ctx, f); ctx.restore()
  ctx.save(); ctx.strokeStyle = f.fundo === 'acento' ? p.escuro : p.acento; ctx.lineWidth = 2 * u; ctx.beginPath()
  if (d) { ctx.moveTo(W - a, 0); ctx.lineTo(W - b, H) } else { ctx.moveTo(a, 0); ctx.lineTo(b, H) }
  ctx.stroke(); ctx.restore()
  porca(ctx, u, d ? W - (a + b) / 2 : (a + b) / 2, H * 0.62, 4.4 * u, rnd() * 2)
  cabecalho(ctx, f, pecas, logo, d ? {} : { cor: '#FFFFFF', barra: p.acento })
  const topo = (vertical ? 30 : 18) * u, largura = W - b - 9 * u, x = d ? 6 * u : b + 3 * u
  const tit = caber(ctx, pecas.titulo, { tam: (vertical ? 8.4 : 7.4) * u, largura, altura: H * 0.58, min: 0.38 })
  pintarTitulo(ctx, tit, x, topo, f)
  const y = topo + tit.h + 4 * u
  if (carrossel) pilula(ctx, f, t('arte.arraste'), x, y)
  else if (apoio) caixa(ctx, f, apoio, { x, y, largura, maxLinhas: 4, tam: 3.6 * u })
}

// ---------- escolha da arte do dia ----------
// As composições se revezam na grade do feed (dia a dia, sem repetir a vizinha); o fundo gira de um jeito que
// nem a vizinha do lado nem a de cima (3 posições antes) fiquem iguais.
export const CAPAS_SEM_FOTO = Object.freeze(['cunha', 'centro', 'placa', 'faixa', 'citacao', 'dividido', 'dicas', 'tecnico', 'etiqueta'])
export const CAPAS_COM_FOTO = Object.freeze(['painel', 'cartao', 'circulo', 'tarja', 'lateral', 'tingida'])
export const INTERNAS = Object.freeze(['placa', 'gigante', 'lista', 'meio'])
const FUNDOS = ['escuro', 'acento', 'claro']
export function variacaoRobustaDoIndice(i) {
  const n = Math.max(0, i)
  return { indice: n, fundo: FUNDOS[(n + Math.floor(n / 3)) % 3], lado: n % 2 ? 'e' : 'd', interna: INTERNAS[n % INTERNAS.length] }
}
// A variação de um post: a da arte principal do dia, pela posição do dia na sequência do mês.
export function variacaoRobusta(post, posts = []) {
  const dia = postDoDia(post, posts)
  const i = sequenciaDosDias(post, posts).findIndex((p) => p.id === dia.id)
  return variacaoRobustaDoIndice(i >= 0 ? i : hashTexto(post?.titulo ?? '') % 12)
}
// Qual composição: página de dentro, story de enquete, produto recortado, foto com fundo ou sem foto.
// Sem foto, o título manda quando pede: começa com número ("3 dicas…") = número gigante; pergunta, um dia sim
// outro não, = interrogação gigante.
export function composicaoRobusta({ foto, enquete, pagina, indice = 0, titulo = '' }) {
  if (pagina > 1) return 'interna'
  if (enquete) return 'cunha'
  if (!foto && numeroDoTitulo(titulo)) return 'numero'
  if (!foto && /\?\s*$/.test(String(titulo)) && indice % 2 === 0) return 'pergunta'
  if (!foto) return CAPAS_SEM_FOTO[indice % CAPAS_SEM_FOTO.length]
  return fotoRecortada(foto) ? 'vitrine' : CAPAS_COM_FOTO[indice % CAPAS_COM_FOTO.length]
}
const CAPAS = { cunha: cunhaCapa, faixa: faixaCapa, centro: centroCapa, citacao: citacaoCapa, dicas: dicasCapa, etiqueta: etiquetaCapa, painel: painelCapa, cartao: cartaoCapa, tingida: tingidaCapa, tarja: tarjaCapa, vitrine: vitrineCapa, numero: numeroCapa, pergunta: perguntaCapa, dividido: divididoCapa, placa: placaCapa, tecnico: tecnicoCapa, circulo: circuloCapa, lateral: lateralCapa }

export function desenharRobusto(ctx, { pecas, cores, foto = null, logo = null, W, H, pagina = 1, paginas = 1, capaDeVideo = false, previa = false, variacao = null }) {
  const enquete = Boolean(pecas.enquete && H > W && paginas <= 1 && !capaDeVideo)
  const rnd = sorte(hashTexto(`robusto:${pecas.titulo ?? ''}:${pagina}`))
  const p = paletaRobusta(cores)
  const v = variacao?.indice != null ? variacao : variacaoRobustaDoIndice(hashTexto(pecas.titulo ?? '') % 12)
  const f = { ctx, W, H, u: W / 100, p, fundo: v.fundo, c: tinta(p, v.fundo), previa, enquete }
  const carrossel = paginas > 1
  const dados = { pecas, logo, foto, rnd, lado: v.lado, interna: v.interna, carrossel, pagina, paginas, apoio: capaDeVideo || enquete ? '' : pecas.gancho }
  const comp = composicaoRobusta({ foto, enquete, pagina: carrossel ? pagina : 1, indice: v.indice, titulo: pecas.titulo })
  ctx.save(); ctx.clearRect(0, 0, W, H)
  if (comp === 'interna') interna(ctx, f, dados)
  else CAPAS[comp](ctx, f, dados)
  if (enquete) contornoDoAdesivo(f, f.fundo === 'escuro' ? '#FFFFFF' : '#111111', fonte(700))
  ctx.restore()
}
