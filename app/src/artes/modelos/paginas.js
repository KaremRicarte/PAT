// Páginas de dentro, fecho e stories com foto (27, 33, 35, 8, 9, 26, 36), aprovados pela Karem em 2026-12-04 (protótipo
// modelos-floresca.html). Mesmo contrato das capas: (f, vagas, fotos) => void, medidas em u = W/100, sem ctx.filter,
// formas primeiro e só texto depois do primeiro texto, texto só do post (vagas, blocos ou fecho do post), tudo acima
// do pé (PE) da assinatura. Quem decide qual modelo entra em qual página é modelosDoCarrossel (Task 7); aqui só desenha.
import { montar, pintar, misturar, alfa, paginaDaVez } from '../familia.js'
import { pretoBranco, sepia, quente } from './filtros.js'
import { bordaRasgada, polaroid } from './pecas.js'
import { enfeitesDoNicho, desenharEnfeite } from './enfeites.js'
import {
  FONTE_MAO, FONTE_MAQUINA, PE, grau, ehVertical, corpo, legivel, coresDoModelo, cobrir, desenharFiltrada, veu, granulado, assinatura,
} from './comum.js'

const fim = (f) => f.H - (PE + 1) * f.u // onde o texto termina (acima da assinatura)
const pad2 = (n) => String(n).padStart(2, '0')
const mao = (s) => `400 ${s}px ${FONTE_MAO}`
const maquina = (peso) => (s) => `${peso} ${s}px ${FONTE_MAQUINA}`

// Caminho do retângulo de cantos redondos (sem roundRect, cantos retos).
function cantos(ctx, x, y, w, h, r) {
  ctx.beginPath()
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h)
}

// Um texto solto numa fonte e cor, sem mexer no estado do ctx.
function escrever(ctx, s, x, y, font, cor, { alinhar = 'left', base = 'top', max } = {}) {
  ctx.save(); ctx.font = font; ctx.fillStyle = cor; ctx.textAlign = alinhar; ctx.textBaseline = base
  ctx.fillText(s, x, y, max); ctx.restore()
}

// Escurece o rodapé para a assinatura ler em cima da foto.
const pe = (f) => veu(f, f.H - 24 * f.u, f.H, 0, 0.45)

// ---------- 27. Página de dentro com um pedaço de foto rasgada no canto ----------
const RASGO = [[0, 0], [100, 0], [100, 100], [88, 97], [76, 100], [63, 96], [50, 100], [37, 97], [25, 100], [12, 96], [0, 99], [3, 82], [0, 64], [4, 46], [0, 30], [3, 14]]

function m27(f, v, [foto]) {
  const { ctx, W, H, u } = f, k = coresDoModelo(f)
  ctx.fillStyle = k.creme; ctx.fillRect(0, 0, W, H)
  // o pedaço de foto: gira 6 graus e sai um pouco da arte no canto de cima
  const pw = 50 * u, ph = 54 * u
  const pontos = RASGO.map(([a, b]) => [a * pw / 100 - pw / 2, b * ph / 100 - ph / 2])
  ctx.save(); ctx.translate(W - 21 * u, 23 * u); ctx.rotate(grau(6))
  ctx.shadowColor = 'rgba(58,31,40,.25)'; ctx.shadowBlur = 3 * u; ctx.shadowOffsetY = 1.5 * u
  bordaRasgada(ctx, pontos, 3, 0.4 * u); ctx.fillStyle = '#ffffff'; ctx.fill()
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0
  bordaRasgada(ctx, pontos, 3, 0.4 * u); ctx.clip()
  desenharFiltrada(ctx, foto, -pw / 2, -ph / 2, pw, ph, (d) => sepia(d, 0.2), { foco: [0.5, 0.2] })
  ctx.restore()
  const kit = enfeitesDoNicho(f.nicho)
  if (kit.includes('ramo')) desenharEnfeite(ctx, 'ramo', 8 * u, 24 * u, 22 * u, f.c1)
  // o texto da própria página (gancho em letra de título; os blocos do meio e o convite em texto corrido)
  const vez = paginaDaVez(f), texto = vez.texto || f.titulo, topo = 60 * u, larg = W - 16 * u
  const titulo = vez.tipo === 'gancho'
  const b = titulo
    ? montar(ctx, texto, { tam: 10.4 * u, min: 0.4, largura: larg, altura: fim(f) - topo, fonte: f.leve, lh: 1.12, italicoFinal: 2 })
    : montar(ctx, texto, { tam: 6.4 * u, min: 0.4, largura: larg, altura: fim(f) - topo, fonte: corpo(f, 500), lh: 1.4 })
  const y = topo + Math.max(0, fim(f) - topo - b.h) * 0.3
  ctx.fillStyle = k.forte; ctx.fillRect(8 * u, y - 4.5 * u, 12 * u, 0.5 * u)
  if (f.total > 1) escrever(ctx, `${pad2(f.pagina)} / ${pad2(f.total)}`, 8 * u, 8 * u, `700 ${3 * u}px ${FONTE_MAQUINA}`, k.forte)
  pintar(ctx, b, 8 * u, y, f.tinta, { corItalico: legivel(f.c1, k.creme, 4.5) })
  assinatura(f, f.tinta)
}

// ---------- 33. Espelho com post-its (nicho autoestima): a foto no espelho e os 3 itens da lista em bilhetes ----------
const BILHETES = [['#F6C9C2', -8], ['#FFF1B8', 6], ['#E3D4F0', 4]]

function m33(f, v, [foto]) {
  const { ctx, W, H, u } = f
  ctx.fillStyle = '#E9DCD4'; ctx.fillRect(0, 0, W, H)
  const itens = (v.itens ?? []).slice(0, 3)
  const mw = 72 * u, mh = 92 * u, mx = (W - mw) / 2, bw = 2.2 * u
  const yo = ehVertical(f) ? Math.max(0, (fim(f) - (10 + 92 + 8) * u) * 0.45) : 0, my = 10 * u + yo
  ctx.save(); ctx.shadowColor = 'rgba(58,31,40,.25)'; ctx.shadowBlur = 4 * u; ctx.shadowOffsetY = 2 * u
  ctx.fillStyle = '#ffffff'; ctx.fillRect(mx, my, mw, mh); ctx.restore()
  cobrir(ctx, foto, mx + bw, my + bw, mw - 2 * bw, mh - 2 * bw, { foco: [0.5, 0.25] })
  // os bilhetes: um no alto à esquerda, um à direita no meio e um embaixo à esquerda (longe do rosto, que fica no alto do centro)
  const nw = 28 * u, tinta = (cor) => legivel(f.tinta, cor, 4.5)
  const bil = itens.map((t, i) => {
    const b = montar(ctx, t, { tam: 5.6 * u, min: 0.5, largura: nw - 5 * u, altura: 24 * u, fonte: mao, lh: 1.05 })
    return { b, nh: b.h + 6 * u, cor: BILHETES[i][0], ang: grau(BILHETES[i][1]) }
  })
  const lugar = (i, nh) => [
    [5 * u + nw / 2, my + 4 * u + nh / 2], [W - 4 * u - nw / 2, my + 34 * u + nh / 2],
    [8 * u + nw / 2, Math.min(my + mh + 10 * u, fim(f) - 1.5 * u) - nh / 2],
  ][i]
  bil.forEach((n, i) => {
    const [cx, cy] = lugar(i, n.nh)
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(n.ang)
    ctx.shadowColor = 'rgba(58,31,40,.2)'; ctx.shadowBlur = 2 * u; ctx.shadowOffsetY = 1 * u
    ctx.fillStyle = n.cor; ctx.fillRect(-nw / 2, -n.nh / 2, nw, n.nh); ctx.restore()
  })
  granulado(f, 0.04)
  bil.forEach((n, i) => {
    const [cx, cy] = lugar(i, n.nh)
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(n.ang)
    pintar(ctx, n.b, -nw / 2 + 2.5 * u, -n.nh / 2 + 3 * u, tinta(n.cor))
    ctx.restore()
  })
  assinatura(f, f.tinta)
}

// O clipe do m35, em coordenadas do centro da polaroid (fw x fh): no canto de cima à esquerda, quase todo na borda
// branca, longe do rosto (que fica no alto, no centro da foto).
export const clipeDoRecibo = (fw, fh, u) => ({ x: -fw / 2 + 1.2 * u, y: -fh / 2 - 3 * u, w: 4 * u, h: 10 * u })

// ---------- 35. Recibo (nicho autoestima): o título do post e os itens, a foto presa no alto por um clipe ----------
function m35(f, v, [foto]) {
  const { ctx, W, H, u } = f, k = coresDoModelo(f)
  ctx.fillStyle = k.rosa; ctx.fillRect(0, 0, W, H)
  const itens = (v.itens ?? []).slice(0, 6)
  const rw = 64 * u, iw = rw - 10 * u, fw = 26 * u, fh = 32 * u, topoFoto = 2 * u, sobra = 17 * u // quanto a foto cobre do alto do recibo
  const fim0 = fim(f), disp = fim0 - topoFoto - 2 * u
  // encolhe tudo junto até o recibo caber entre a foto e a assinatura
  let L
  for (let esc = 1; esc >= 0.4; esc -= 0.05) {
    const titulo = montar(ctx, (v.titulo ?? '').toLocaleUpperCase('pt-BR'), { tam: 5.6 * u * esc, min: 1, largura: iw, altura: 1e6, fonte: maquina(700), lh: 1.2 })
    const linhas = itens.map((t) => montar(ctx, t, { tam: 4.6 * u * esc, min: 1, largura: iw, altura: 1e6, fonte: maquina(400), lh: 1.25 }))
    const alturas = linhas.map((b) => b.h + 2.2 * u * esc)
    const topoTexto = fh - sobra + 7 * u, rh = topoTexto + titulo.h + 3 * u + alturas.reduce((a, c) => a + c, 0) + 5 * u
    L = { titulo, linhas, alturas, topoTexto, rh, esc }
    if (fh + rh - sobra <= disp) break
  }
  const bloco = fh + L.rh - sobra
  const yo = ehVertical(f) ? Math.max(0, (disp - bloco) * 0.4) : 0
  const ry = topoFoto + yo + fh - sobra
  // o papel: cantos de cima retos e o pé em dentes de serra, girado 2 graus
  ctx.save(); ctx.translate(W / 2, ry + L.rh / 2); ctx.rotate(grau(2))
  ctx.shadowColor = 'rgba(58,31,40,.25)'; ctx.shadowBlur = 4 * u; ctx.shadowOffsetY = 2 * u
  ctx.fillStyle = '#fffdf9'; ctx.beginPath(); ctx.moveTo(-rw / 2, -L.rh / 2); ctx.lineTo(rw / 2, -L.rh / 2)
  const dentes = 12, dh = 1.4 * u, base = L.rh / 2 - dh
  ctx.lineTo(rw / 2, base)
  for (let i = dentes - 1; i >= 0; i--) { const x = -rw / 2 + rw * i / dentes; ctx.lineTo(x + rw / dentes / 2, base + dh); ctx.lineTo(x, base) }
  ctx.closePath(); ctx.fill()
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0
  // o tracejado entre os itens
  ctx.strokeStyle = '#bbbbbb'; ctx.lineWidth = 0.25 * u; ctx.setLineDash?.([0.8 * u, 0.8 * u])
  let y = -L.rh / 2 + L.topoTexto + L.titulo.h + 3 * u
  for (const h of L.alturas) { y += h; ctx.beginPath(); ctx.moveTo(-iw / 2, y - 0.8 * u * L.esc); ctx.lineTo(iw / 2, y - 0.8 * u * L.esc); ctx.stroke() }
  ctx.setLineDash?.([])
  ctx.restore()
  // a foto presa com um clipe, por cima do alto do recibo
  const fx = W / 2 - fw / 2 - 3 * u, fy = topoFoto + yo
  polaroid(ctx, foto, fx, fy, fw, fh, grau(-7), fh * 0.14)
  ctx.save(); ctx.translate(fx + fw / 2, fy + fh / 2); ctx.rotate(grau(-7))
  ctx.strokeStyle = '#9aa0a6'; ctx.lineWidth = 0.6 * u; const c = clipeDoRecibo(fw, fh, u); cantos(ctx, c.x, c.y, c.w, c.h, 2 * u); ctx.stroke(); ctx.restore()
  granulado(f, 0.04)
  // os textos, no mesmo giro do papel
  ctx.save(); ctx.translate(W / 2, ry + L.rh / 2); ctx.rotate(grau(2))
  let ty = -L.rh / 2 + L.topoTexto
  pintar(ctx, L.titulo, -iw / 2, ty, '#2a2a2a', { alinhar: 'center', largura: iw })
  ty += L.titulo.h + 3 * u
  L.linhas.forEach((b, i) => { pintar(ctx, b, -iw / 2, ty + 0.6 * u * L.esc, '#2a2a2a'); ty += L.alturas[i] })
  ctx.restore()
  assinatura(f, f.tinta)
}

// ---------- 8. Fecho (última página): a chamada do post e a foto da cliente num círculo ----------
function m8(f, v, [foto]) {
  const { ctx, W, H, u } = f, k = coresDoModelo(f)
  ctx.fillStyle = k.creme; ctx.fillRect(0, 0, W, H)
  // Siga, Salve e Envie: as frases do fecho (artes/fecho.js), nada fixo; sem Instagram a frase do Siga não existe
  const frases = (f.fecho?.proprio ? [f.fecho.proprio] : ['siga', 'salve', 'envie'].map((a) => f.fecho?.[a])).filter(Boolean).map((x) => x.normalize('NFC'))
  const d = (ehVertical(f) ? 84 : 64) * u, cx = W / 2, cy = H - 8.5 * u - d / 2
  const topo = 9 * u, disp = cy - d / 2 - 5 * u - topo, larg = W - 18 * u
  let L
  for (let esc = 1; esc >= 0.35; esc -= 0.05) {
    const blocos = frases.map((t) => montar(ctx, t, { tam: 6.6 * u * esc, min: 1, largura: larg, altura: 1e6, fonte: corpo(f, 700), lh: 1.25 }))
    const gap = 4.5 * u * esc, total = blocos.reduce((a, b) => a + b.h, 0) + gap * Math.max(0, blocos.length - 1)
    L = { blocos, gap, total }
    if (total <= disp) break
  }
  const y0 = topo + Math.max(0, disp - L.total) * 0.35
  // o círculo com a foto, e as frases separadas por um risquinho
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, d / 2, 0, Math.PI * 2); ctx.fillStyle = k.rosa; ctx.fill(); ctx.clip()
  cobrir(ctx, foto, cx - d / 2, cy - d / 2, d, d, { foco: [0.5, 0.2] }); ctx.restore()
  ctx.strokeStyle = f.c1; ctx.lineWidth = 0.8 * u; ctx.beginPath(); ctx.arc(cx, cy, d / 2, 0, Math.PI * 2); ctx.stroke()
  ctx.fillStyle = alfa(f.c1, 0.5)
  let y = y0
  L.blocos.forEach((b, i) => { y += b.h; if (i < L.blocos.length - 1) { ctx.fillRect(W / 2 - 5 * u, y + L.gap / 2 - 0.2 * u, 10 * u, 0.4 * u); y += L.gap } })
  granulado(f, 0.04)
  y = y0
  L.blocos.forEach((b, i) => { pintar(ctx, b, 9 * u, y, i === 0 ? k.forte : f.tinta, { alinhar: 'center', largura: larg }); y += b.h + L.gap })
  assinatura(f, f.tinta)
}

// ---------- 9. Story: a foto em cima que se desfaz na cor do perfil e o título embaixo ----------
function m9(f, v, [foto]) {
  const { ctx, W, H, u } = f, k = coresDoModelo(f), vert = ehVertical(f)
  ctx.fillStyle = k.forte; ctx.fillRect(0, 0, W, H)
  const fh = H * (vert ? 0.6 : 0.5)
  cobrir(ctx, foto, 0, 0, W, fh, { foco: [0.5, 0.22] })
  // o degradê da foto para a cor, e a cor lisa por baixo (o título fica sempre sobre ela)
  veu(f, fh - 0.25 * H, fh, 0, 1, k.forte)
  ctx.fillStyle = k.forte; ctx.fillRect(0, fh, W, H - fh)
  const base = H - (PE + 7) * u, larg = W - 18 * u
  const b = montar(ctx, v.titulo ?? '', { tam: 12 * u, min: 0.4, largura: larg, altura: base - fh - 18 * u, fonte: f.forte, lh: 1.05, italicoFinal: 2 })
  const yT = base - b.h
  // os enfeites do nicho acima do título (nicho sem kit: nenhum)
  const kit = enfeitesDoNicho(f.nicho)
  if (kit.includes('ramo')) desenharEnfeite(ctx, 'ramo', 9 * u, yT - 15 * u, 12 * u, k.creme)
  if (kit.includes('flor')) { desenharEnfeite(ctx, 'flor', W - 9 * u - 14 * u, yT - 15 * u, 14 * u, k.rosa); desenharEnfeite(ctx, 'flor', W - 9 * u - 25 * u, yT - 9 * u, 8 * u, k.creme) }
  granulado(f, 0.05)
  pintar(ctx, b, 9 * u, yT, '#ffffff', { corItalico: legivel(k.rosa, k.forte, 4.5) })
  assinatura(f, '#ffffff')
}

// ---------- 26. Story com enquete: foto em preto e branco, rabisco à mão e a enquete do post ----------
function m26(f, v, [foto]) {
  const { ctx, W, H, u } = f, k = coresDoModelo(f)
  desenharFiltrada(ctx, foto, 0, 0, W, H, (d) => pretoBranco(d, 1.15), { foco: [0.5, 0.3] })
  granulado(f, 0.07)
  pe(f)
  const enq = v.enquete
  if (enq) {
    const sw = 72 * u, sx = (W - sw) / 2, pad = 5 * u, [o1, o2] = enq.opcoes
    const q = montar(ctx, enq.pergunta, { tam: 4.8 * u, min: 0.5, largura: sw - 8 * u, altura: 30 * u, fonte: corpo(f, 700), lh: 1.2 })
    const op = [o1, o2].map((t) => montar(ctx, t, { tam: 5.4 * u, min: 0.4, largura: sw / 2 - 5 * u, altura: 14 * u, fonte: corpo(f, 800), lh: 1.1 }))
    const oh = Math.max(op[0].h, op[1].h) + 5 * u, sh = pad + q.h + 4 * u + oh
    const y = Math.min(H - 22 * u, fim(f) - 2 * u) - sh, yDiv = y + pad + q.h + 4 * u
    // o rabisco à mão em cima da enquete, apontando para ela
    const kx = 18 * u, ky = y - 2 * u - 25.6 * u, p = (a, b) => [kx + a * 0.64 * u, ky + b * 0.64 * u]
    ctx.save(); ctx.strokeStyle = k.rosa; ctx.lineWidth = 1.5 * u; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.beginPath(); ctx.moveTo(...p(4, 30))
    ctx.bezierCurveTo(...p(20, 8), ...p(34, 36), ...p(50, 16)); ctx.bezierCurveTo(...p(62, 2), ...p(72, 30), ...p(92, 10))
    ctx.moveTo(...p(84, 6)); ctx.lineTo(...p(92, 10)); ctx.lineTo(...p(88, 18)); ctx.stroke(); ctx.restore()
    // o cartão da enquete
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 5 * u; ctx.shadowOffsetY = 2 * u
    cantos(ctx, sx, y, sw, sh, 4 * u); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.restore()
    ctx.save(); cantos(ctx, sx, y, sw, sh, 4 * u); ctx.clip()
    ctx.fillStyle = '#ffffff'; ctx.fillRect(sx, y, sw, sh)
    ctx.fillStyle = '#eeeeee'; ctx.fillRect(sx, yDiv, sw, 0.3 * u); ctx.fillRect(sx + sw / 2 - 0.15 * u, yDiv, 0.3 * u, sh - (yDiv - y))
    ctx.restore()
    pintar(ctx, q, sx + 4 * u, y + pad, '#111111', { alinhar: 'center', largura: sw - 8 * u })
    pintar(ctx, op[0], sx + 2.5 * u, yDiv + 3 * u, k.forte, { alinhar: 'center', largura: sw / 2 - 5 * u })
    pintar(ctx, op[1], sx + sw / 2 + 2.5 * u, yDiv + 3 * u, legivel('#c07a2c', '#ffffff', 4.5), { alinhar: 'center', largura: sw / 2 - 5 * u })
  }
  assinatura(f, '#ffffff', { sombra: true })
}

// ---------- 36. Story com caixinha de perguntas: foto de tom quente e a pergunta do post na caixinha ----------
function m36(f, v, [foto]) {
  const { ctx, W, H, u } = f, k = coresDoModelo(f)
  desenharFiltrada(ctx, foto, 0, 0, W, H, quente, { foco: [0.5, 0.3] })
  granulado(f, 0.05)
  pe(f)
  if (v.pergunta) {
    const bx = 12 * u, bw = W - 24 * u, pad = 5 * u, tira = 11.5 * u
    const q = montar(ctx, v.pergunta, { tam: 4.8 * u, min: 0.5, largura: bw - 8 * u, altura: 30 * u, fonte: corpo(f, 700), lh: 1.25 })
    const qh = q.h + 2 * pad, y = Math.min(H * 0.54, fim(f) - qh - tira - 2 * u)
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 5 * u; ctx.shadowOffsetY = 2 * u
    cantos(ctx, bx, y, bw, qh + tira, 4 * u); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.restore()
    // a pergunta em cima da cor do perfil e, embaixo, o campo branco da resposta (vazio: a pessoa é que escreve)
    ctx.save(); cantos(ctx, bx, y, bw, qh + tira, 4 * u); ctx.clip()
    ctx.fillStyle = k.forte; ctx.fillRect(bx, y, bw, qh)
    ctx.fillStyle = '#ffffff'; ctx.fillRect(bx, y + qh, bw, tira)
    ctx.restore()
    pintar(ctx, q, bx + 4 * u, y + pad, '#ffffff', { alinhar: 'center', largura: bw - 8 * u })
  }
  assinatura(f, '#ffffff', { sombra: true })
}

// Por lugar: as páginas de dentro e o fecho do carrossel, e os stories.
export const PAGINAS = { m27, m33, m35, m8 }
export const STORIES = { m9, m26, m36 }
