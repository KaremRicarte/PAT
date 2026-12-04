// Modelos de capa com foto, parte B (20–25, 28–32, 34), aprovados pela Karem em 2026-12-04 (protótipo modelos-floresca.html).
// Mesmo contrato da parte A (capas.js): (f, vagas, fotos) => void, medidas em u = W/100, sem ctx.filter (filtros nos pixels),
// só texto depois do primeiro texto, texto só das vagas do post, tudo termina acima do pé (PE) da assinatura.
import { montar, pintar, misturar, alfa, marcaDagua } from '../familia.js'
import { pretoBranco, reticula, desfocar, tela } from './filtros.js'
import { bordaRasgada } from './pecas.js'
import { enfeitesDoNicho, desenharEnfeite } from './enfeites.js'
import { dividirTitulo } from './capas.js'
import {
  FONTE_MAO, PE, grau, ehVertical, maiusculas, corpo, legivel, coresDoModelo, cobrir, desenharFiltrada, comFotoFiltrada, soltarTela,
  veu, granulado, assinatura,
} from './comum.js'

const mao = (s) => `400 ${s}px ${FONTE_MAO}`
const ROSTO = [0.5, 0.22]
const fim = (f) => f.H - (PE + 1) * f.u // onde o texto termina (acima da assinatura)

// Bloco "imagem + título": no feed o título fica encostado no fim; no story o conjunto desce para o meio.
// visH = até onde vai a imagem (a partir do alto), b = o título montado. Devolve o deslocamento da imagem e o y do título.
function bloco(f, visH, b, gap) {
  if (!ehVertical(f)) return { yo: 0, yT: fim(f) - b.h }
  const yo = Math.max(0, (fim(f) - (visH + gap + b.h)) * 0.4)
  return { yo, yT: yo + visH + gap }
}

// Véu atrás do texto sobre foto: do alto do texto (yTexto) até o pé fica com pelo menos `a` de alfa (lê em foto clara).
function faixa(f, yTexto, a, cor = '#000000') {
  veu(f, yTexto - 14 * f.u, yTexto, 0, a, cor); veu(f, yTexto, f.H, a, a, cor)
}

const claro = (f) => misturar(f.c1, '#ffffff', 0.9)

// Caminho da flor (5 círculos + miolo do protótipo, caixa de lado `s` com o canto em x, y).
function caminhoFlor(ctx, x, y, s) {
  const k = s / 100
  ctx.beginPath()
  for (const [cx, cy, r] of [[50, 27, 23], [71.9, 42.9, 23], [63.5, 68.6, 23], [36.5, 68.6, 23], [28.1, 42.9, 23], [50, 50, 26]]) {
    ctx.moveTo(x + (cx + r) * k, y + cy * k); ctx.arc(x + cx * k, y + cy * k, r * k, 0, Math.PI * 2)
  }
}

// 20. Foto em forma de flor (nicho autoestima): a foto recortada como a flor do perfil e o título embaixo.
function m20(f, v, [foto]) {
  const { ctx, W, H, u } = f, k = coresDoModelo(f)
  ctx.fillStyle = k.pessego; ctx.fillRect(0, 0, W, H)
  const s = 76 * u, larg = W - 14 * u
  const b = montar(ctx, v.titulo, { tam: 10 * u, min: 0.4, largura: larg, altura: fim(f) - (6 + 76 + 4) * u, fonte: f.forte, lh: 1.05, italicoFinal: 2 })
  const { yo, yT } = bloco(f, 82 * u, b, 6 * u), y = 6 * u + yo, x = (W - s) / 2
  ctx.save(); caminhoFlor(ctx, x, y, s); ctx.clip(); cobrir(ctx, foto, x, y, s, s, { foco: ROSTO }); ctx.restore()
  const kit = enfeitesDoNicho(f.nicho)
  if (kit.includes('ramo')) desenharEnfeite(ctx, 'ramo', x + s - 8 * u, y + s - 14 * u, 16 * u, f.c1)
  granulado(f, 0.06)
  pintar(ctx, b, 7 * u, yT, f.tinta, { alinhar: 'center', largura: larg, corItalico: legivel(f.c1, k.pessego, 3) })
  assinatura(f, f.tinta)
}

// 21. Dupla exposição (nicho autoestima): o rosto em preto e branco multiplicado e a segunda foto (outra do post) clareada por cima (screen), com a cor do perfil por cima de tudo.
function m21(f, v, fotos) {
  const { ctx, W, H, u } = f, k = coresDoModelo(f)
  const [a, b2 = a] = fotos
  ctx.fillStyle = k.creme; ctx.fillRect(0, 0, W, H)
  try {
    ctx.globalCompositeOperation = 'multiply'
    desenharFiltrada(ctx, a, 0, 0, W, H, (d) => pretoBranco(d, 1.15), { foco: [0.5, 0.25] })
    ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.85
    cobrir(ctx, b2, 0, 0, W, H, { foco: [0.08, 0.4] })
    // a tinta na cor do perfil também em screen a .35, como o protótipo (.tinta: mix-blend-mode screen, opacity .35)
    ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.35; ctx.fillStyle = f.c1; ctx.fillRect(0, 0, W, H)
  } finally { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1 }
  granulado(f, 0.06)
  const b = montar(ctx, v.titulo, { tam: 11 * u, min: 0.4, largura: W - 14 * u, altura: 40 * u, fonte: f.forte, lh: 1.0, italicoFinal: 2 })
  const yT = fim(f) - b.h
  faixa(f, yT - 3 * u, 0.7, k.creme)
  pintar(ctx, b, 7 * u, yT, f.tinta, { corItalico: legivel(f.c1, k.creme, 4.5) })
  assinatura(f, f.tinta)
}

// Foto muito apagada e escura (as três fotos sérias da folha de contato).
const apagada = (d) => {
  pretoBranco(d, 1); const p = d.data
  for (let i = 0; i < p.length; i += 4) { p[i] *= 0.7; p[i + 1] *= 0.7; p[i + 2] *= 0.7 }
  return d
}

// 22. Folha de contato: 4 fotos como num negativo revelado; as três sérias apagadas e a que sorri circulada à mão.
function m22(f, v, fotos) {
  const { ctx, W, H, u } = f, k = coresDoModelo(f)
  ctx.fillStyle = k.creme; ctx.fillRect(0, 0, W, H)
  const palavra = v.palavraMao ?? '', titulo = palavra ? v.tituloSemPalavra : v.titulo
  const sw = 80 * u, pad = 3 * u, gap = 2.4 * u, cel = (sw - 2 * pad - gap) / 2, sx = (W - sw) / 2
  // a palavra à mão ao lado do título (encolhe se for longa)
  let tam = 11 * u, wm = 0
  if (palavra) {
    ctx.font = mao(tam); wm = ctx.measureText(palavra).width
    if (wm > 28 * u) { tam *= 28 * u / wm; ctx.font = mao(tam); wm = ctx.measureText(palavra).width }
  }
  const larg = W - 14 * u - (palavra ? wm + 4 * u : 0)
  const b = montar(ctx, titulo, { tam: 8.4 * u, min: 0.4, largura: larg, altura: fim(f) - (7 + 80 + 5) * u, fonte: f.forte, lh: 1.08 })
  const { yo, yT } = bloco(f, 87 * u, b, 5 * u), sy = 7 * u + yo
  ctx.fillStyle = misturar(k.noite, '#000000', 0.5); ctx.fillRect(sx, sy, sw, sw)
  const caixas = [0, 1, 2, 3].map((i) => [sx + pad + (i % 2) * (cel + gap), sy + pad + Math.floor(i / 2) * (cel + gap)])
  caixas.forEach(([x, y], i) => {
    const foto = fotos[i] ?? fotos[0]
    if (i < 3) desenharFiltrada(ctx, foto, x, y, cel, cel, apagada, { foco: [0.5, 0.3] })
    else cobrir(ctx, foto, x, y, cel, cel, { foco: [0.5, 0.3] })
  })
  // a elipse feita à mão em volta da que sorri
  const [cx0, cy0] = caixas[3], d = cel * 1.18, ox = cx0 + cel / 2 - d / 2, oy = cy0 + cel / 2 - d / 2, p = (a, b) => [ox + a * d / 100, oy + b * d / 100]
  ctx.save(); ctx.strokeStyle = misturar(f.c1, '#ffffff', 0.25); ctx.lineWidth = 0.9 * u; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  ctx.beginPath(); ctx.moveTo(...p(12, 52))
  for (const [c1, c2, e] of [[[10, 22], [48, 8], [74, 16]], [[96, 24], [94, 70], [66, 86]], [[40, 98], [8, 82], [10, 50]], [[11, 40], [20, 30], [30, 26]]]) ctx.bezierCurveTo(...p(...c1), ...p(...c2), ...p(...e))
  ctx.stroke(); ctx.restore()
  granulado(f, 0.05)
  pintar(ctx, b, 7 * u, yT, f.tinta, { largura: larg })
  if (palavra) {
    ctx.save(); ctx.translate(W - 7 * u - wm / 2, yT + Math.max(b.h, tam * 0.9) - tam * 0.1); ctx.rotate(grau(-6))
    ctx.font = mao(tam); ctx.fillStyle = legivel(f.c1, k.creme, 3); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'
    ctx.fillText(palavra, 0, 0); ctx.restore()
  }
  assinatura(f, f.tinta)
}

// Caminho do arco com base de cantos de `rb` (como a janela do protótipo: topo redondo, pé quase reto).
function caminhoJanela(ctx, x, y, w, h, rb) {
  const r = w / 2
  ctx.beginPath(); ctx.moveTo(x, y + h - rb); ctx.lineTo(x, y + r); ctx.arc(x + r, y + r, r, Math.PI, 0)
  ctx.lineTo(x + w, y + h - rb); ctx.arcTo(x + w, y + h, x + w - rb, y + h, rb); ctx.lineTo(x + rb, y + h); ctx.arcTo(x, y + h, x, y + h - rb, rb); ctx.closePath()
}

// 23. Fundo desfocado: a mesma foto desfocada no fundo e nítida numa janela de topo redondo com borda clara.
function m23(f, v, [foto]) {
  const { ctx, W, H, u } = f
  ctx.fillStyle = '#222222'; ctx.fillRect(0, 0, W, H)
  desfocar(ctx, foto, -0.08 * W, -0.08 * H, 1.16 * W, 1.16 * H, 14)
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(0, 0, W, H)
  const jw = 56 * u, jh = 72 * u, b = 1 * u, larg = W - 14 * u
  const t = montar(ctx, v.titulo, { tam: 9.6 * u, min: 0.4, largura: larg, altura: fim(f) - (9 + 72 + 4) * u, fonte: f.forte, lh: 1.05, italicoFinal: 2 })
  const { yo, yT } = bloco(f, 81 * u, t, 6 * u), jx = (W - jw) / 2, jy = 9 * u + yo
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 6 * u; ctx.shadowOffsetY = 3 * u
  ctx.fillStyle = 'rgba(255,255,255,.85)'; caminhoJanela(ctx, jx, jy, jw, jh, 4 * u); ctx.fill(); ctx.restore()
  ctx.save(); caminhoJanela(ctx, jx + b, jy + b, jw - 2 * b, jh - 2 * b, 3 * u); ctx.clip()
  cobrir(ctx, foto, jx + b, jy + b, jw - 2 * b, jh - 2 * b, { foco: [0.5, 0.15] }); ctx.restore()
  faixa(f, yT - 3 * u, 0.5)
  pintar(ctx, t, 7 * u, yT, '#ffffff', { alinhar: 'center', largura: larg, corItalico: misturar(f.c1, '#ffffff', 0.7) })
  assinatura(f, '#ffffff', { sombra: true })
}

// 24. Retícula de gráfica: a foto em preto e branco e, por cima, pontinhos que crescem onde ela é escura, na cor do perfil.
function m24(f, v, [foto]) {
  const { ctx, W, H, u } = f, k = coresDoModelo(f), vert = ehVertical(f)
  ctx.fillStyle = k.rosa; ctx.fillRect(0, 0, W, H)
  const fx = 6 * u, fw = 88 * u, fh = (vert ? 100 : 78) * u, cor = legivel(f.c1, k.rosa, 4.5), larg = W - 12 * u
  const b = montar(ctx, maiusculas(v.titulo), { tam: 7.6 * u, min: 0.35, largura: larg, altura: fim(f) - (6 + (vert ? 100 : 78) + 3) * u, fonte: corpo(f, 800), lh: 1.0 })
  const { yo, yT } = bloco(f, 6 * u + fh, b, 4 * u), fy = 6 * u + yo
  try {
    ctx.globalCompositeOperation = 'multiply'
    desenharFiltrada(ctx, foto, fx, fy, fw, fh, (d) => pretoBranco(d, 1.3), { foco: [0.5, 0.3] })
    ctx.globalAlpha = 0.85
    comFotoFiltrada(foto, fw, fh, (d) => reticula(pretoBranco(d, 1.3), cor, Math.max(6, Math.round(1.1 * u))), { foco: [0.5, 0.3] },
      (c) => ctx.drawImage(c, fx + 0.8 * u, fy + 0.8 * u, fw, fh))
  } finally { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1 }
  pintar(ctx, b, 6 * u, yT, cor, { largura: larg })
  assinatura(f, cor)
}

// 25. Luz e sombra: tudo escurece em volta e a luz fica só no rosto (vinheta em elipse); o título no escuro.
function m25(f, v, [foto]) {
  const { ctx, W, H, u } = f
  cobrir(ctx, foto, 0, 0, W, H, { foco: [0.5, 0.3] })
  ctx.save(); ctx.translate(W * 0.5, H * 0.3); ctx.scale(W * 0.48, H * 0.34)
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, 'rgba(18,10,13,0)'); g.addColorStop(0.35, 'rgba(18,10,13,0)'); g.addColorStop(0.85, 'rgba(18,10,13,.92)'); g.addColorStop(1, 'rgba(18,10,13,.92)')
  ctx.fillStyle = g; ctx.fillRect(-W, -H, 2 * W, 2 * H); ctx.restore()
  const larg = W - 16 * u
  const b = montar(ctx, v.titulo, { tam: 10 * u, min: 0.4, largura: larg, altura: 40 * u, fonte: f.forte, lh: 1.04, italicoFinal: 2 })
  const yT = fim(f) - b.h
  faixa(f, yT - 3 * u, 0.55, '#120a0d')
  pintar(ctx, b, 8 * u, yT, claro(f), { alinhar: 'center', largura: larg, corItalico: misturar(f.c1, '#ffffff', 0.7) })
  assinatura(f, claro(f), { sombra: true })
}

// 28. Espelho oval (nicho autoestima): a foto dentro de um espelho de moldura dourada.
function m28(f, v, [foto]) {
  const { ctx, W, H, u } = f, k = coresDoModelo(f)
  ctx.fillStyle = misturar(k.pessego, '#d9b8a8', 0.45); ctx.fillRect(0, 0, W, H)
  const ow = 66 * u, oh = 86 * u, larg = W - 12 * u
  const b = montar(ctx, v.titulo, { tam: 8.6 * u, min: 0.4, largura: larg, altura: fim(f) - (6 + 86 + 3) * u, fonte: f.forte, lh: 1.05, italicoFinal: 2 })
  const { yo, yT } = bloco(f, 92 * u, b, 5 * u), ox = (W - ow) / 2, oy = 6 * u + yo, pad = 2.8 * u
  const oval = (x, y, w, h) => { ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2) }
  const ouro = ctx.createLinearGradient(ox, oy, ox + ow, oy + oh)
  ;[[0, '#f3dca2'], [0.3, '#b8893a'], [0.5, '#f6e6b8'], [0.72, '#a87a2e'], [1, '#eccf8a']].forEach(([p, c]) => ouro.addColorStop(p, c))
  ctx.save(); ctx.shadowColor = alfa(f.tinta, 0.3); ctx.shadowBlur = 5 * u; ctx.shadowOffsetY = 2 * u
  ctx.fillStyle = ouro; oval(ox, oy, ow, oh); ctx.fill(); ctx.restore()
  const iw = ow - 2 * pad, ih = oh - 2 * pad, ix = ox + pad, iy = oy + pad
  ctx.save(); oval(ix, iy, iw, ih); ctx.clip()
  cobrir(ctx, foto, ix, iy, iw, ih, { foco: [0.5, 0.3] })
  // a sombra de dentro do espelho
  ctx.translate(ix + iw / 2, iy + ih / 2); ctx.scale(iw / 2, ih / 2)
  const g = ctx.createRadialGradient(0, 0, 0.72, 0, 0, 1)
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.35)')
  ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore()
  granulado(f, 0.06)
  pintar(ctx, b, 6 * u, yT, f.tinta, { alinhar: 'center', largura: larg, corItalico: legivel(f.c1, k.pessego, 3) })
  assinatura(f, f.tinta)
}

// Contorno do papel rasgado do m29 (% da caixa do protótipo): o rim branco e a abertura onde a foto aparece.
const RIM = [[16, 9], [30, 5], [38, 11], [52, 3], [64, 10], [78, 6], [87, 17], [83, 30], [91, 42], [85, 55], [89, 69], [80, 81], [66, 77], [55, 85], [42, 79], [29, 85], [17, 77], [11, 62], [16, 50], [9, 38], [14, 24]]
const ABERTURA = [[18, 12], [30, 8], [38, 14], [52, 6], [63, 13], [76, 9], [84, 18], [80, 30], [88, 42], [82, 55], [86, 68], [78, 78], [66, 74], [55, 82], [42, 76], [30, 82], [20, 74], [14, 62], [19, 50], [12, 38], [17, 26]]

// 29. Papel rasgado no meio: a primeira parte do título em letra cursiva no alto (mesma regra do m6) e o resto embaixo,
// com o rasgo no papel mostrando a foto, com a borda branca do papel.
function m29(f, v, [foto]) {
  const { ctx, W, H, u } = f, k = coresDoModelo(f)
  ctx.fillStyle = k.creme; ctx.fillRect(0, 0, W, H)
  const { mao: cursiva, resto } = dividirTitulo(v.titulo), larg = W - 14 * u
  const bm = cursiva ? montar(ctx, cursiva, { tam: 9 * u, min: 0.45, largura: W - 14 * u, altura: 2 * 9 * u * 1.05, fonte: mao, lh: 1.05 }) : null
  const br = montar(ctx, resto, { tam: 9 * u, min: 0.4, largura: larg, altura: H * 0.2, fonte: f.forte, lh: 1.05, italicoFinal: 2 })
  const yT = fim(f) - br.h, y0 = bm ? 6 * u + bm.h * 0.8 : 3 * u, alto = yT - 2 * u - y0
  const pts = (lista) => lista.map(([a, b]) => [a * W / 100, y0 + b * alto / 100])
  bordaRasgada(ctx, pts(RIM), 3, 0.5 * u)
  ctx.save(); ctx.shadowColor = alfa(f.tinta, 0.2); ctx.shadowBlur = 2 * u; ctx.shadowOffsetY = 0.8 * u; ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.restore()
  ctx.save(); bordaRasgada(ctx, pts(ABERTURA), 5, 0.5 * u); ctx.clip()
  cobrir(ctx, foto, 0, y0, W, alto, { foco: [0.4, 0.3] }); ctx.restore()
  granulado(f, 0.04)
  if (bm) { ctx.save(); ctx.translate(6 * u, 6 * u); ctx.rotate(grau(-4)); pintar(ctx, bm, 0, 0, legivel(f.c1, k.creme, 3)); ctx.restore() }
  pintar(ctx, br, 7 * u, yT, f.tinta, { alinhar: 'center', largura: larg, corItalico: legivel(f.c1, k.creme, 3) })
  assinatura(f, f.tinta)
}

// A palavra gigante do m30: a mais longa do título com até 9 letras (se nenhuma, a mais curta); o resto do título sobra.
export function palavraGigante(titulo) {
  const ps = String(titulo ?? '').trim().split(/\s+/).filter(Boolean)
  const limpa = (p) => p.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
  let i = -1
  ps.forEach((p, j) => { const n = limpa(p).length; if (n && n <= 9 && (i < 0 || n > limpa(ps[i]).length)) i = j })
  if (i < 0) ps.forEach((p, j) => { const n = limpa(p).length; if (n && (i < 0 || n < limpa(ps[i]).length)) i = j })
  if (i < 0) return { palavra: '', resto: '' }
  return { palavra: limpa(ps[i]), resto: ps.filter((_, j) => j !== i).join(' ') }
}

// 30. Palavra gigante com foto dentro: a palavra do título em letras enormes preenchidas pela foto; o resto do título
// numa linha pequena em cima. A palavra vai numa tela fora da página (source-in) e a tela é solta depois.
function m30(f, v, [foto]) {
  const { ctx, W, H, u } = f, k = coresDoModelo(f)
  ctx.fillStyle = k.creme; ctx.fillRect(0, 0, W, H)
  const { palavra: p, resto } = palavraGigante(v.titulo), palavra = maiusculas(p), maxW = W - 10 * u, larg = W - 14 * u
  const fonte = (t) => `900 ${t}px ${f.voz.fb}`, mede = (t, s) => { ctx.font = fonte(t); if ('letterSpacing' in ctx) ctx.letterSpacing = `${-0.04 * t}px`; const w = ctx.measureText(s).width; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; return w }
  let tam = 25 * u, linhas = [palavra]
  const w0 = mede(tam, palavra)
  if (w0 > maxW) {
    if (tam * maxW / w0 >= 14 * u || palavra.length < 4) tam = tam * maxW / w0
    else {
      const c = Math.ceil(palavra.length / 2)
      linhas = [palavra.slice(0, c), palavra.slice(c)]
      tam = Math.min(tam, tam * maxW / Math.max(...linhas.map((s) => mede(tam, s))))
    }
  }
  // altura: respiro em cima, a linha (0,78) e a descida embaixo (cedilha, caudas), mais as linhas seguintes
  const hh = Math.ceil(tam * (0.2 + 0.78 + 0.22 + (linhas.length - 1) * 0.9))
  const pequeno = resto ? montar(ctx, resto, { tam: 4.8 * u, min: 0.6, largura: larg, altura: 16 * u, fonte: (s) => `italic 600 ${s}px ${f.voz.fd}`, lh: 1.25 }) : null
  const total = (pequeno?.h ?? 0) + (pequeno ? 3 * u : 0) + hh
  const y0 = Math.max(4 * u, (fim(f) - total) / 2), yW = y0 + (pequeno ? pequeno.h + 3 * u : 0)
  if (palavra) {
    const c = tela(W, Math.max(1, hh)), cc = c.getContext('2d')
    try {
      cc.font = fonte(tam); cc.textAlign = 'center'; cc.textBaseline = 'alphabetic'
      if ('letterSpacing' in cc) cc.letterSpacing = `${-0.04 * tam}px`
      cc.fillStyle = '#000000'
      linhas.forEach((s, i) => cc.fillText(s, W / 2, tam * (0.2 + 0.78 + i * 0.9)))
      cc.globalCompositeOperation = 'source-in'
      cobrir(cc, foto, 0, 0, c.width, c.height, { foco: [0.5, 0.3] })
      cc.globalCompositeOperation = 'source-over'
      ctx.drawImage(c, 0, yW, W, c.height)
    } finally { soltarTela(c) }
  }
  granulado(f, 0.04)
  if (pequeno) pintar(ctx, pequeno, 7 * u, y0, f.tinta, { alinhar: 'center', largura: larg })
  assinatura(f, f.tinta)
}

// 31. Carta sobre a foto: a legenda do post em letra cursiva numa folha pautada, levemente girada, sobre a foto escurecida.
// O título fica logo acima da carta (o rosto fica livre no alto); a assinatura da carta é o @ (ou o nome) do perfil.
function m31(f, v, [foto]) {
  const { ctx, W, H, u } = f
  cobrir(ctx, foto, 0, 0, W, H, { foco: [0.5, 0.2] })
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(0, 0, W, H)
  granulado(f, 0.05)
  const principal = (f.insta || (f.temLogo ? null : f.nome))?.normalize('NFC')
  const texto = v.legenda ?? v.titulo, sx = 9 * u, sw = W - 18 * u, pad = 6 * u, larg = sw - 2 * pad
  const assH = principal ? 9 * u : 0
  const l = montar(ctx, texto, { tam: 6.4 * u, min: 0.4, largura: larg, altura: Math.max(14 * u, fim(f) - H * 0.42 - 18 * u - pad - assH - 5 * u), fonte: mao, lh: 1.03 })
  const sh = pad + l.h + assH + 5 * u, sy = fim(f) - sh
  // o título logo acima da carta, abaixo do rosto (que fica no alto da foto); só quando a carta leva a legenda
  const t = v.legenda ? montar(ctx, v.titulo, { tam: 9 * u, min: 0.4, largura: W - 14 * u, altura: sy - 4 * u - H * 0.42, fonte: f.forte, lh: 1.05, italicoFinal: 2 }) : null
  const yTit = t ? sy - 4 * u - t.h : 0
  if (t) faixa(f, yTit - 2 * u, 0.55)
  ctx.save(); ctx.translate(W / 2, sy + sh / 2); ctx.rotate(grau(-2))
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 5 * u; ctx.shadowOffsetY = 2 * u
  ctx.fillStyle = '#FFFBF4'; ctx.fillRect(-sw / 2, -sh / 2, sw, sh)
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0
  ctx.fillStyle = '#ecdcd6'
  for (let y = -sh / 2 + pad + 6.6 * u; y < sh / 2 - 1 * u; y += 6.6 * u) ctx.fillRect(-sw / 2, y, sw, 0.2 * u)
  const corTexto = f.tinta
  pintar(ctx, l, -sw / 2 + pad, -sh / 2 + pad, corTexto, { alinhar: 'center', largura: larg })
  if (principal) {
    ctx.font = mao(5 * u); ctx.fillStyle = legivel(f.c1, '#FFFBF4', 4.5); ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'
    ctx.fillText(principal, sw / 2 - pad, sh / 2 - 4.2 * u, larg)
  }
  ctx.restore()
  if (t) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 2 * u; pintar(ctx, t, 7 * u, yTit, '#ffffff', { alinhar: 'center', largura: W - 14 * u, corItalico: misturar(f.c1, '#ffffff', 0.7) }); ctx.restore() }
  if (f.temLogo) marcaDagua(ctx, f.logo, W - 4 * u, H - 3 * u, u * 0.7)
}

// 32. Antes e depois (nicho autoestima): duas fotos separadas por uma diagonal; a que está sentindo em preto e branco e a
// que sorri em cores (cada rosto fica do seu lado da diagonal: as fotos entram ampliadas e deslocadas). Os dois textos vêm do post (antes / hoje), no máximo 2 linhas cada, sem rótulo (os textos já começam com "Antes…" / "Hoje…").
function m32(f, v, fotos) {
  const { ctx, W, H, u } = f
  const zoom = ehVertical(f) ? 1 : 1.5 // no story a foto já sobra na largura
  const [a, b2 = a] = fotos, P = (x, y) => [x * W / 100, y * H / 100]
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H)
  const poli = (pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => { const q = P(x, y); if (i) ctx.lineTo(...q); else ctx.moveTo(...q) }); ctx.closePath() }
  ctx.save(); poli([[0, 0], [62, 0], [38, 100], [0, 100]]); ctx.clip()
  desenharFiltrada(ctx, a, 0, 0, W, H, (d) => pretoBranco(d, 1.1), { foco: [0.8, 0.3], zoom }); ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(0, 0, W, H); ctx.restore()
  ctx.save(); poli([[63.5, 0], [100, 0], [100, 100], [39.5, 100]]); ctx.clip()
  cobrir(ctx, b2, 0, 0, W, H, { foco: [0.2, 0.3], zoom }); ctx.restore()
  const larg = 42 * u, fonteTt = (z) => `600 ${z}px ${f.voz.fd}`
  // o texto em 2 linhas: a letra encolhe de 6u até 2u; se ainda não couber, uma 3ª linha (nunca corta com "…").
  // A escolha já barra textos com mais de VAGA_MAX letras, então a 3ª linha é só rede de segurança.
  const tt = (txt) => {
    for (let tam = 6 * u; tam >= 2 * u * 0.999; tam *= 0.96) {
      const b = montar(ctx, txt ?? '', { tam, min: 1, largura: larg, altura: 2 * tam * 1.08 * 1.001, fonte: fonteTt, lh: 1.08 })
      if (!b.linhas.flat().at(-1)?.p.endsWith('…')) return b
    }
    return montar(ctx, txt ?? '', { tam: 2 * u, min: 1, largura: larg, altura: 1e6, fonte: fonteTt, lh: 1.08 })
  }
  const tit = montar(ctx, v.titulo, { tam: 7 * u, min: 0.4, largura: W - 14 * u, altura: 22 * u, fonte: f.forte, lh: 1.05, italicoFinal: 2 })
  const yTit = fim(f) - tit.h, ba = tt(v.antes), bh = tt(v.hoje)
  const yH = yTit - 4 * u - bh.h, yA = 6 * u
  // véus: no alto (antes) e embaixo (hoje e título), nunca abaixo do mínimo sobre os textos
  // o véu do alto fica em 0,5 em todo o bloco "antes" e só então some
  veu(f, 0, yA + ba.h + 2 * u, 0.5, 0.5); veu(f, yA + ba.h + 2 * u, yA + ba.h + 14 * u, 0.5, 0)
  faixa(f, Math.min(yH - 8 * u, yTit - 3 * u), 0.5)
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 2 * u; ctx.shadowOffsetY = 0.4 * u
  if (v.antes) pintar(ctx, ba, 5 * u, yA, '#ffffff', { largura: larg })
  if (v.hoje) { pintar(ctx, bh, W - 5 * u - larg, yH, '#ffffff', { alinhar: 'right', largura: larg }) }
  pintar(ctx, tit, 7 * u, yTit, '#ffffff', { alinhar: 'center', largura: W - 14 * u, corItalico: misturar(f.c1, '#ffffff', 0.7) })
  ctx.restore()
  assinatura(f, '#ffffff', { sombra: true })
}

// 34. Cor só no rosto: a foto inteira em preto e branco e só um círculo em volta do rosto (no alto) em cores.
function m34(f, v, [foto]) {
  const { ctx, W, H, u } = f
  desenharFiltrada(ctx, foto, 0, 0, W, H, (d) => pretoBranco(d, 1.15), { foco: [0.5, 0.2] })
  ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(0, 0, W, H)
  const r = 0.24 * Math.sqrt((W * W + H * H) / 2), cx = W / 2, cy = H * 0.3
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip()
  cobrir(ctx, foto, 0, 0, W, H, { foco: [0.5, 0.2] }); ctx.restore()
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 0.7 * u; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke()
  granulado(f, 0.05)
  const larg = W - 14 * u
  const b = montar(ctx, v.titulo, { tam: 9.6 * u, min: 0.4, largura: larg, altura: 40 * u, fonte: f.forte, lh: 1.04, italicoFinal: 2 })
  const yT = fim(f) - b.h
  faixa(f, yT - 3 * u, 0.55)
  pintar(ctx, b, 7 * u, yT, '#ffffff', { alinhar: 'center', largura: larg, corItalico: misturar(f.c1, '#ffffff', 0.7) })
  assinatura(f, '#ffffff', { sombra: true })
}

export const CAPAS2 = Object.freeze({ m20, m21, m22, m23, m24, m25, m28, m29, m30, m31, m32, m34 })
