// Modelos de capa com foto, parte A (1, 4, 6, 13–19), aprovados pela Karem em 2026-12-04 (protótipo modelos-floresca.html).
// Cada modelo: (f, vagas, fotos) => void. f = a folha de familia.js (com f.nicho), vagas = vagasDoPost(pecas),
// fotos = as imagens já carregadas, na ordem do catálogo. Medidas em u = W/100 (as "cqw" do protótipo).
// Regras: sem ctx.filter (filtros nos pixels), nada pintado depois do texto (só texto depois do primeiro texto),
// texto só das vagas do post, o texto termina acima do pé (PE) onde vai a assinatura.
import { montar, pintar, rotulo, misturar, alfa, arco } from '../familia.js'
import { pretoBranco, sepia, duotone, quente } from './filtros.js'
import { bordaRasgada, picote, fita, polaroid, letraMao } from './pecas.js'
import { enfeitesDoNicho, desenharEnfeite } from './enfeites.js'
import {
  FONTE_MAO, FONTE_MAQUINA, PE, grau, ehVertical, maiusculas, corpo, legivel, coresDoModelo, cobrir, desenharFiltrada, destaqueSobreFoto, comFotoFiltrada, veu,
  granulado, assinatura,
} from './comum.js'

const mao = (s) => `400 ${s}px ${FONTE_MAO}`
const ROSTO = [0.5, 0.22] // o rosto fica no alto dos retratos

// m6: a primeira parte do título vai em letra cursiva e o resto na letra forte ("um pouco / sobre mim").
// Regra: metade das palavras (para baixo), no máximo 3; se passar de 20 letras, uma palavra a menos (mínimo 1).
// Título de uma palavra fica todo na letra forte.
export function dividirTitulo(titulo) {
  const p = String(titulo ?? '').trim().split(/\s+/).filter(Boolean)
  let k = Math.min(3, Math.floor(p.length / 2))
  while (k > 1 && p.slice(0, k).join(' ').length > 20) k--
  return { mao: p.slice(0, k).join(' '), resto: p.slice(k).join(' ') }
}

// 1. Capa com foto e papel rasgado: o título forte em cima; a foto embaixo, com a borda de papel rasgado.
function m1(f, v, [foto]) {
  const { ctx, W, H, u } = f, k = coresDoModelo(f)
  const yRasgo = H * 0.49, yFoto = H * 0.52, car = f.tipo === 'car'
  ctx.fillStyle = k.creme; ctx.fillRect(0, 0, W, H)
  cobrir(ctx, foto, 0, yFoto, W, H - yFoto, { foco: ROSTO })
  veu(f, H - 26 * u, H, 0, 0.5)
  // a beirada do papel (os mesmos dentes do protótipo, em % da largura e da faixa de 6u)
  const dentes = [[0, 0], [100, 0], [100, 40], [94, 70], [88, 45], [81, 80], [74, 50], [66, 85], [58, 55], [50, 90], [42, 60], [34, 85], [26, 50], [18, 80], [10, 55], [4, 75], [0, 50]]
  ctx.fillStyle = k.creme; ctx.beginPath()
  dentes.forEach(([px, py], i) => { const x = -0.02 * W + px / 100 * 1.04 * W, y = yRasgo + py / 100 * 6 * u; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y) })
  ctx.closePath(); ctx.fill()
  if (car) {
    // carrossel: a bolinha com a seta, chamando para arrastar
    const r = 5.5 * u, cx = W - 7 * u - r, cy = H - (PE + 4) * u - r
    ctx.fillStyle = k.forte; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.7 * u; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.beginPath(); ctx.moveTo(cx - 2.2 * u, cy); ctx.lineTo(cx + 2.2 * u, cy)
    ctx.moveTo(cx + 0.6 * u, cy - 1.7 * u); ctx.lineTo(cx + 2.2 * u, cy); ctx.lineTo(cx + 0.6 * u, cy + 1.7 * u); ctx.stroke()
  }
  const cor = legivel(f.c1, k.creme), larg = W - 14 * u, limite = yRasgo - 4 * u
  const apoio = car ? maiusculas(f.apoio) : ''
  const hNome = f.nome ? 5.7 * u : 0, hApoio = apoio ? 6.4 * u : 0
  const b = montar(ctx, maiusculas(v.titulo), { tam: 9.4 * u, min: 0.45, largura: larg, altura: limite - 9 * u - hNome - hApoio, fonte: corpo(f, 800), lh: 1.02 })
  let y = 9 * u + Math.max(0, (limite - 9 * u - hNome - b.h - hApoio) / 2)
  if (f.nome) { rotulo(f, maiusculas(f.nome), W / 2, y, 3.2 * u, cor, { alinhar: 'center', espacamento: 0.2, peso: 700, maxW: larg }); y += hNome }
  pintar(ctx, b, 7 * u, y, cor, { alinhar: 'center', largura: larg })
  if (apoio) rotulo(f, apoio, W / 2, y + b.h + 3 * u, 3.4 * u, f.tinta, { alinhar: 'center', espacamento: 0.06, peso: 600, maxW: larg })
  assinatura(f, '#ffffff', { sombra: true })
}

// 4. Selo picotado sobre a foto: a foto inteira e a frase num selo de borda picotada, levemente inclinado.
function m4(f, v, [foto]) {
  const { ctx, W, H, u } = f, k = coresDoModelo(f)
  // a foto presa no alto (o rosto fica livre) e o selo na parte de baixo da arte
  cobrir(ctx, foto, 0, 0, W, H, { foco: [0.5, 0] })
  veu(f, H - 22 * u, H, 0, 0.45)
  const sw = 68 * u, d = 2 * u, pad = 5 * u, vao = 6 * u, larg = sw - 2 * d - 2 * pad, selo = k.forte
  const topo = H * (ehVertical(f) ? 0.45 : 0.42), fundo = H - (PE + 3) * u, maxH = fundo - topo - 3 * u
  const titulo = (alt) => montar(ctx, v.titulo, { tam: 9 * u, min: 0.4, largura: larg, altura: alt, fonte: f.forte, lh: 1.0, italicoFinal: 2 })
  const cortado = (x) => Boolean(x?.linhas.flat().at(-1)?.p.endsWith('…'))
  let l = v.legenda ? montar(ctx, v.legenda, { tam: 3.3 * u, min: 0.8, largura: larg, altura: 3 * 3.3 * u * 1.4, fonte: corpo(f, 500), lh: 1.4 }) : null
  if (cortado(l)) l = null // legenda que não cabe inteira não entra
  const livre = (x) => maxH - 2 * d - 2 * vao - (x?.h ? 3 * u + x.h : 0)
  let b = titulo(livre(l))
  // sem lugar para os dois, o título fica e a legenda sai
  if (l?.h && (b.s < 5 * u || cortado(b))) { l = null; b = titulo(livre(null)) }
  const sh = 2 * d + 2 * vao + b.h + (l?.h ? 3 * u + l.h : 0), cy = fundo - sh / 2 - 1.5 * u // encostado no pé: o máximo de foto livre em cima
  ctx.save()
  ctx.translate(W / 2, cy); ctx.rotate(grau(-3))
  ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 2.5 * u; ctx.shadowOffsetY = 1.5 * u
  ctx.fillStyle = selo; picote(ctx, -sw / 2, -sh / 2, sw, sh, d); ctx.fill()
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0
  const o = d + 2.4 * u
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 0.3 * u; ctx.setLineDash?.([1 * u, 0.8 * u])
  ctx.strokeRect(-sw / 2 + o, -sh / 2 + o, sw - 2 * o, sh - 2 * o); ctx.setLineDash?.([])
  const yT = -sh / 2 + d + vao
  pintar(ctx, b, -larg / 2, yT, '#ffffff', { alinhar: 'center', largura: larg, corItalico: f.voz.italico ? undefined : legivel(misturar(f.c1, '#ffffff', 0.6), selo, 3) })
  if (l?.h) pintar(ctx, l, -larg / 2, yT + b.h + 3 * u, '#ffffff', { alinhar: 'center', largura: larg })
  ctx.restore()
  assinatura(f, '#ffffff', { sombra: true })
}

// 6. Foto no arco + letra cursiva: o começo do título em letra cursiva, o resto na letra forte; enfeites do nicho.
function m6(f, v, [foto]) {
  const { ctx, W, H, u } = f, k = coresDoModelo(f), vert = ehVertical(f)
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, k.pessego); g.addColorStop(1, misturar(k.pessego, f.c1, 0.07))
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
  const { mao: cursiva, resto } = dividirTitulo(v.titulo), larg = W - 16 * u
  const bm = cursiva ? montar(ctx, cursiva, { tam: 12 * u, min: 0.45, largura: larg, altura: 2 * 12 * u * 1.05, fonte: mao, lh: 1.05 }) : null
  const br = montar(ctx, resto, { tam: 10 * u, min: 0.45, largura: larg, altura: H * 0.26, fonte: corpo(f, 800), lh: 1.0 })
  const junta = bm ? bm.h - 1 * u : 0, topoTexto = H - 14 * u - junta - br.h
  const aw = (vert ? 72 : 64) * u, ax = (W - aw) / 2, ay = (vert ? 14 : 9) * u, ah = topoTexto - 8 * u - ay
  ctx.save(); arco(ctx, ax, ay, aw, ah); ctx.clip(); cobrir(ctx, foto, ax, ay, aw, ah, { foco: [0.5, 0.3] }); ctx.restore()
  ctx.strokeStyle = f.c1; ctx.lineWidth = 0.5 * u; arco(ctx, ax - 2 * u, ay - 2 * u, aw + 4 * u, ah + 4 * u); ctx.stroke()
  // enfeites só do nicho da cliente (nicho sem kit: nenhum)
  const kit = enfeitesDoNicho(f.nicho)
  if (kit.includes('flor')) desenharEnfeite(ctx, 'flor', ax - 12 * u, Math.min(ay + ah * 0.745, topoTexto - 20 * u), 18 * u, k.rosa)
  if (kit.includes('ramo')) desenharEnfeite(ctx, 'ramo', ax + aw - 4 * u, ay - 1 * u, 14 * u, f.c1)
  if (bm) pintar(ctx, bm, 8 * u, topoTexto, legivel(f.c1, k.pessego, 3), { alinhar: 'center', largura: larg })
  pintar(ctx, br, 8 * u, topoTexto + junta, f.tinta, { alinhar: 'center', largura: larg })
  assinatura(f, f.tinta)
}

// 13. Foto tingida na cor do perfil (duotone: o escuro vira a cor forte, o claro vira quase branco).
function m13(f, v, [foto]) {
  const { ctx, W, H, u } = f
  const escura = legivel(f.c1, '#ffffff', 6), clara = misturar(f.c1, '#ffffff', 0.9)
  desenharFiltrada(ctx, foto, 0, 0, W, H, (d) => duotone(pretoBranco(d, 1.15), escura, clara), { foco: [0.5, 0.2] })
  granulado(f, 0.07)
  const b = montar(ctx, v.titulo, { tam: 15 * u, min: 0.45, largura: W - 14 * u, altura: H * 0.5, fonte: f.forte, lh: 0.92, italicoFinal: 2 })
  const yT = H - (PE + 1) * u - b.h, yNome = yT - 5 * u
  // véu na cor forte embaixo: o texto branco lê em qualquer parte da foto
  veu(f, yNome - 22 * u, yNome, 0, 0.82, escura); veu(f, yNome, H, 0.82, 0.88, escura)
  if (f.nome) rotulo(f, maiusculas(f.nome), 7 * u, yNome, 3 * u, 'rgba(255,255,255,.9)', { espacamento: 0.25, peso: 700, maxW: W - 14 * u })
  pintar(ctx, b, 7 * u, yT, '#ffffff', { corItalico: f.voz.italico ? undefined : misturar(f.c1, '#ffffff', 0.7) })
  assinatura(f, '#ffffff')
}

// 14. Preto e branco granulado + palavra à mão: o título (sem a última palavra) em maiúsculas no alto e a palavra
// em letra cursiva na cor do perfil, embaixo à direita.
function m14(f, v, [foto]) {
  const { ctx, W, H, u } = f
  desenharFiltrada(ctx, foto, 0, 0, W, H, (d) => pretoBranco(d, 1.25), { foco: [0.4, 0.35] })
  ctx.fillStyle = 'rgba(0,0,0,.1)'; ctx.fillRect(0, 0, W, H)
  granulado(f, 0.1)
  const palavra = v.palavraMao ?? '', titulo = maiusculas(palavra ? v.tituloSemPalavra : v.titulo)
  const b = montar(ctx, titulo, { tam: 6.2 * u, min: 0.5, largura: 60 * u, altura: H * 0.42, fonte: corpo(f, 800), lh: 1.1 })
  let tam = 22 * u
  ctx.font = mao(tam)
  const w0 = ctx.measureText(palavra).width
  if (w0 > W - 16 * u) tam *= (W - 16 * u) / w0
  ctx.font = mao(tam)
  const w = ctx.measureText(palavra).width, base = H - 12 * u - tam * 0.25
  // véus: escuro no alto (título) e no pé (palavra e assinatura)
  // o véu do alto não fica abaixo de 0,25 em todo o título (as últimas linhas leem em foto clara)
  veu(f, 0, 8 * u + b.h, 0.55, 0.25); veu(f, 8 * u + b.h, 8 * u + b.h + 16 * u, 0.25, 0)
  veu(f, base - tam - 14 * u, H, 0, 0.55)
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 2 * u; ctx.shadowOffsetY = 0.4 * u
  pintar(ctx, b, 7 * u, 8 * u, '#ffffff')
  ctx.restore()
  // a palavra à mão sempre em destaque: a cor vem do fundo de verdade atrás dela (foto clara -> cor escura) e um halo
  if (palavra) {
    const xp = W - 5 * u - w, d = destaqueSobreFoto(ctx, xp, base - tam * 0.85, w, tam * 1.05, misturar(f.c1, '#ffffff', 0.5))
    letraMao(f, palavra, xp, base, tam, d.cor, grau(-8), FONTE_MAO, d.halo)
  }
  assinatura(f, '#ffffff', { sombra: true })
}

// 15. Colagem rasgada com fita: duas fotos (uma de borda rasgada, outra com moldura), fitas e o título em tiras.
function m15(f, v, fotos) {
  const { ctx, W, H, u } = f, k = coresDoModelo(f)
  const [a, b2 = fotos[0]] = fotos, yo = ehVertical(f) ? (H - 125 * u) * 0.5 : 0
  ctx.fillStyle = misturar(k.pessego, '#efe6dc', 0.5); ctx.fillRect(0, 0, W, H)
  const sombra = () => { ctx.shadowColor = alfa(f.tinta, 0.25); ctx.shadowBlur = 3 * u; ctx.shadowOffsetY = 1.2 * u }
  const semSombra = () => { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0 }
  // foto 1: borda rasgada, um toque de sépia
  const w1 = 62 * u, h1 = 70 * u
  ctx.save(); ctx.translate(6 * u + w1 / 2, 6 * u + yo + h1 / 2); ctx.rotate(grau(-4))
  bordaRasgada(ctx, [[-w1 / 2, -h1 / 2], [w1 / 2, -h1 / 2], [w1 / 2, h1 / 2], [-w1 / 2, h1 / 2]], 5, 0.4 * u)
  sombra(); ctx.fillStyle = k.creme; ctx.fill(); semSombra(); ctx.clip()
  desenharFiltrada(ctx, a, -w1 / 2, -h1 / 2, w1, h1, (d) => sepia(d, 0.25), { foco: ROSTO })
  ctx.restore()
  // foto 2: moldura branca
  const w2 = 40 * u, h2 = 50 * u, bw = 1.6 * u
  ctx.save(); ctx.translate(W - 5 * u - w2 / 2, 38 * u + yo + h2 / 2); ctx.rotate(grau(5))
  sombra(); ctx.fillStyle = '#ffffff'; ctx.fillRect(-w2 / 2, -h2 / 2, w2, h2); semSombra()
  cobrir(ctx, b2, -w2 / 2 + bw, -h2 / 2 + bw, w2 - 2 * bw, h2 - 2 * bw, { foco: ROSTO })
  ctx.restore()
  fita(ctx, 50 * u, 3 * u + yo, 18 * u, 5 * u, grau(12), k.rosa)
  fita(ctx, W - 28 * u, 36 * u + yo, 18 * u, 5 * u, grau(-8), k.rosa)
  // o título em tiras de papel: as tiras primeiro, os textos depois (nada por cima do texto)
  const yT = 80 * u + yo, padX = 2.4 * u, padY = 1.2 * u
  const t = montar(ctx, v.titulo, { tam: 6.4 * u, min: 0.45, largura: 70 * u, altura: H - (PE + 1) * u - yT, fonte: f.forte, lh: 1.875 })
  const fonteDa = (i) => `${i % 2 && f.voz.italico ? 'italic ' : ''}${f.voz.forte} ${t.s}px ${f.voz.fd}`
  const tiras = t.linhas.map((l, i) => {
    const texto = l.map((x) => x.p).join(' ')
    ctx.font = fonteDa(i)
    const w = ctx.measureText(texto).width + 2 * padX, h = t.s + 2 * padY
    return { texto, i, w, h, x: [6, 14, 9][i % 3] * u, y: yT + i * t.s * t.lh, ang: grau([-2, 1.5, -1][i % 3]) }
  })
  const emTira = (p, fn) => { ctx.save(); ctx.translate(p.x + p.w / 2, p.y + p.h / 2); ctx.rotate(p.ang); fn(); ctx.restore() }
  for (const p of tiras) emTira(p, () => {
    ctx.shadowColor = 'rgba(0,0,0,.12)'; ctx.shadowBlur = 1.5 * u; ctx.shadowOffsetY = 0.6 * u
    ctx.fillStyle = p.i % 2 ? k.forte : '#ffffff'; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h)
  })
  for (const p of tiras) emTira(p, () => {
    ctx.font = fonteDa(p.i); ctx.fillStyle = p.i % 2 ? '#ffffff' : f.tinta; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText(p.texto, -p.w / 2 + padX, -p.h / 2 + padY)
  })
  assinatura(f, f.tinta)
}

// 16. Polaroid com legenda à mão: a legenda (gancho) em letra cursiva no pé da polaroid e o título embaixo,
// em letra de máquina de escrever.
function m16(f, v, [foto]) {
  const { ctx, W, H, u } = f
  ctx.fillStyle = misturar(f.c1, '#ffffff', 0.92); ctx.fillRect(0, 0, W, H)
  ctx.save(); ctx.rotate(grau(45)); ctx.fillStyle = misturar(f.c1, '#ffffff', 0.885)
  for (let x = -2 * H; x < 2 * (W + H); x += 2.4 * u) ctx.fillRect(x, -2 * (W + H), 1.2 * u, 4 * (W + H))
  ctx.restore()
  const tt = montar(ctx, v.titulo, { tam: 4.4 * u, min: 0.7, largura: W - 16 * u, altura: 26 * u, fonte: (s) => `400 ${s}px ${FONTE_MAQUINA}`, lh: 1.4 })
  const yT = H - (PE + 1) * u - tt.h
  const yo = ehVertical(f) ? (H - 125 * u) * 0.3 : 0, py = 9 * u + yo, livre = yT - 6 * u - py
  // a legenda à mão: o pé cresce para ela caber; a foto encolhe se faltar lugar
  const pw0 = 70 * u, m0 = pw0 * 0.06
  const l = montar(ctx, v.legenda ?? '', { tam: 8 * u, min: 0.45, largura: pw0 - 2 * m0 - 2 * u, altura: 24 * u, fonte: mao, lh: 1.05 })
  const pe = Math.max(16 * u, l.h + 7 * u), lado = Math.min(pw0 - 2 * m0, (livre - pe) / 1.07)
  const pw = lado / 0.88, m = pw * 0.06, ph = m + lado + pe, px = (W - pw) / 2 - 1 * u
  // no story, a polaroid e o título descem juntos para o meio (sem buraco entre eles)
  const desce = ehVertical(f) ? Math.max(0, (yT - (py + ph + 8 * u)) / 2) : 0, y0 = py + desce, yTit = ehVertical(f) ? y0 + ph + 8 * u : yT
  comFotoFiltrada(foto, lado, lado, (d) => sepia(d, 0.12), { foco: ROSTO }, (c) => polaroid(ctx, c, px, y0, pw, ph, grau(-5), pe))
  fita(ctx, px + pw * 0.39, y0 - 3 * u, 20 * u, 6 * u, grau(3), misturar(f.c1, '#ffffff', 0.45))
  if (l.h) {
    ctx.save(); ctx.translate(px + pw / 2, y0 + ph / 2); ctx.rotate(grau(-5))
    pintar(ctx, l, -pw / 2 + m + 1 * u, ph / 2 - pe + (pe - l.h) / 2, legivel(f.c1, '#fbfaf6'), { alinhar: 'center', largura: lado - 2 * u })
    ctx.restore()
  }
  pintar(ctx, tt, 8 * u, yTit, f.tinta)
  assinatura(f, f.tinta)
}

// 17. Close de revista: um corte bem fechado da foto numa faixa e o título grande embaixo, como página de revista.
function m17(f, v, [foto]) {
  const { ctx, W, H, u } = f, k = coresDoModelo(f)
  ctx.fillStyle = k.creme; ctx.fillRect(0, 0, W, H)
  const fy = 10 * u, fh = (ehVertical(f) ? 62 : 40) * u, cor = legivel(f.c1, k.creme)
  cobrir(ctx, foto, 0, fy, W, fh, { foco: [0.5, 0.28], zoom: 2.2 })
  const p = v.legenda ? montar(ctx, v.legenda, { tam: 3.2 * u, min: 0.85, largura: 52 * u, altura: 5 * 3.2 * u * 1.45, fonte: corpo(f, 500), lh: 1.45 }) : null
  const yP = H - (PE + 1) * u - (p?.h ?? 0), yT = fy + fh + 6 * u
  const b = montar(ctx, v.titulo, { tam: 13 * u, min: 0.45, largura: W - 14 * u, altura: (p?.h ? yP - 5 * u : H - (PE + 1) * u) - yT, fonte: f.forte, lh: 0.95, italicoFinal: 2 })
  if (f.nome) rotulo(f, maiusculas(f.nome), 7 * u, 4 * u, 2.6 * u, cor, { espacamento: 0.2, peso: 700, maxW: W - 14 * u })
  pintar(ctx, b, 7 * u, yT, f.tinta, { corItalico: legivel(f.c1, k.creme, 3) })
  if (p?.h) pintar(ctx, p, 7 * u, yP, f.tinta)
  assinatura(f, f.tinta)
}

// 18. Foto em tiras: a foto cortada em três tiras desencontradas e o título na vertical ao lado.
function m18(f, v, [foto]) {
  const { ctx, W, H, u } = f
  const fundo = misturar(f.c1, '#ffffff', 0.6)
  ctx.fillStyle = fundo; ctx.fillRect(0, 0, W, H)
  const tx = 6 * u, ty = 6 * u, tw = 60 * u, th = H - 37 * u, folga = 2 * u, cw = (tw - 2 * folga) / 3
  ;[-3, 3, -1].forEach((off, i) => {
    ctx.save(); ctx.beginPath(); ctx.rect(tx + i * (cw + folga), ty + off * u, cw, th); ctx.clip()
    cobrir(ctx, foto, tx, ty + off * u, tw, th, { foco: [0.5, 0.2] })
    ctx.restore()
  })
  granulado(f, 0.06)
  // o título lido de baixo para cima, numa coluna entre as tiras e a borda
  const colX = tx + tw + 4 * u, colW = W - 5 * u - colX, topo = 10 * u, pe = H - PE * u, L = pe - topo
  const b = montar(ctx, v.titulo, { tam: 11 * u, min: 0.35, largura: L, altura: colW, fonte: f.forte, lh: 1.0, italicoFinal: 2 })
  ctx.save(); ctx.translate(colX + (colW - b.h) / 2, pe); ctx.rotate(grau(-90))
  pintar(ctx, b, 0, 0, f.tinta, { alinhar: 'center', largura: L, corItalico: legivel(f.c1, fundo, 3) })
  ctx.restore()
  assinatura(f, f.tinta)
}

// 19. Fotograma de filme: a foto em tom quente de filme antigo numa faixa com furinhos e o título embaixo.
// (A data laranja do protótipo não entra: seria texto inventado.)
function m19(f, v, [foto]) {
  const { ctx, W, H, u } = f, k = coresDoModelo(f), vert = ehVertical(f)
  ctx.fillStyle = k.noite; ctx.fillRect(0, 0, W, H)
  const ft = (vert ? 16 : 10) * u, fh = (vert ? 96 : 66) * u
  ctx.fillStyle = misturar(k.noite, '#000000', 0.35); ctx.fillRect(0, ft, W, fh)
  desenharFiltrada(ctx, foto, 0, ft + 6 * u, W, fh - 12 * u, (d) => quente(sepia(d, 0.3)), { foco: [0.5, 0.25] })
  ctx.fillStyle = 'rgba(233,223,214,.85)'
  for (const y of [ft + 1.5 * u, ft + fh - 4.5 * u]) for (let x = 2 * u; x < W; x += 7 * u) ctx.fillRect(x, y, 3 * u, 3 * u)
  granulado(f, 0.08)
  const claro = misturar(f.c1, '#ffffff', 0.9), yLivre = ft + fh + 6 * u
  const b = montar(ctx, v.titulo, { tam: 9.5 * u, min: 0.45, largura: W - 14 * u, altura: H - (PE + 1) * u - yLivre, fonte: f.forte, lh: 1.02, italicoFinal: 3 })
  pintar(ctx, b, 7 * u, H - (PE + 1) * u - b.h, claro, { corItalico: legivel(misturar(f.c1, '#ffffff', 0.6), k.noite) })
  assinatura(f, claro)
}

export const CAPAS = Object.freeze({ m1, m4, m6, m13, m14, m15, m16, m17, m18, m19 })
