// Estilo exclusivo do perfil do PAT (ramo marketing), aprovado pela Karem em 2026-12-21 (docs/marca/previa-estilo-pat.html).
// Só três cores (verde-limão, preto e branco), letra Plus Jakarta Sans, fotos em preto e branco e o arco verde do "P".
// Nada aqui vale para outro ramo: desenho.js só chama desenharPat quando o estilo do ramo é 'pat' (looks.js).
//
// Composições (a mesma arte sai sempre igual para o mesmo título: sorteio com semente):
// - sem foto: fundo preto, verde ou claro, com o arco;
// - foto com fundo (lojista na loja): a foto em P&B sumindo no alto, o arco saindo de trás dela e o título no alto;
// - foto recortada (PNG sem fundo, a fundadora): fundo claro, formas verdes atrás da pessoa à direita, texto à esquerda.
// Destaque do título: a última linha em verde no fundo preto, numa tarja verde no fundo claro (verde sobre branco
// não se lê) e numa tarja branca no fundo verde.
import { quebrarLinhas, encaixarTexto, conviteSemPedidos } from './texto.js'
import { hashTexto, sorte, postDoDia, sequenciaDosDias } from './familia.js'
import { logoNaCor } from './logoBranca.js'
import { pretoBranco, tela } from './modelos/filtros.js'
import { fechoEmLinhas } from './desenho.js'
import { espacoDoAdesivo, contornoDoAdesivo } from './adesivo.js'
import { t } from '../textos.js'

export const PAT = Object.freeze({ verde: '#87F106', preto: '#0A0A0A', claro: '#FAFAF7', cinza: '#3A3A3A' })
export const FONTE_PAT = '"Plus Jakarta Sans","Nunito Sans","Segoe UI",sans-serif'
const FUNDOS = ['escuro', 'claro', 'verde']

const dimensoes = (img) => [img?.videoWidth || img?.naturalWidth || img?.width || 0, img?.videoHeight || img?.naturalHeight || img?.height || 0]
const fonte = (peso) => (s) => `${peso} ${s}px ${FONTE_PAT}`

// Cores de cada fundo: o fundo, a tinta do texto, a do texto de apoio, o destaque e a cor do arco.
export function paletaDoFundo(fundo, verde = PAT.verde) {
  if (fundo === 'escuro') return { fundo: PAT.preto, tinta: '#FFFFFF', apoio: '#D9D9D9', destaque: 'cor', corDestaque: verde, tarja: null, arco: verde, logo: '#FFFFFF' }
  if (fundo === 'verde') return { fundo: verde, tinta: PAT.preto, apoio: PAT.preto, destaque: 'tarja', corDestaque: PAT.preto, tarja: '#FFFFFF', arco: '#FFFFFF', logo: PAT.preto }
  return { fundo: PAT.claro, tinta: PAT.preto, apoio: PAT.cinza, destaque: 'tarja', corDestaque: PAT.preto, tarja: verde, arco: verde, logo: null }
}

// Qual composição e qual fundo: pela foto (recortada ou não) e, entre os fundos, por sorteio com o título.
export function escolhaDoPat({ titulo, foto, recortada, pagina = 1, variacao = null }) {
  const rnd = sorte(hashTexto(`pat:${titulo ?? ''}`))
  const sorteado = FUNDOS[Math.floor(rnd() * FUNDOS.length)]
  const fundo = variacao?.fundo ?? sorteado
  if (pagina > 1) return { composicao: 'interna', fundo }
  if (foto && recortada) return { composicao: 'recorte', fundo: 'claro' }
  if (foto) return { composicao: 'cena', fundo }
  return { composicao: 'semFoto', fundo }
}

// ---------- variação do feed ----------
// As formas vêm da logo (o arco e a bolinha do "P"): meio arco, bola cheia, anel, anéis um dentro do outro, pontos e
// o sinal de wi-fi (a bolinha com os arcos saindo dela: o PAT sempre conectado). Pedidas pela Karem (2026-12-23):
// meia-lua, arco de pontas arredondadas, cápsula, círculos sobrepostos, quadrado arredondado (o ícone do app) e onda.
// Cada post do mês leva uma forma, um lado e um fundo; um post nunca repete a forma dos 3 anteriores nem o fundo
// do vizinho (nem o do post de cima na grade, se der), para a grade do feed ficar dinâmica. Mesma sequência = mesma escolha (sorteio com semente).
export const FORMAS = Object.freeze(['arco', 'bola', 'anel', 'aneis', 'pontos', 'wifi',
  'meiaLua', 'arcoRedondo', 'capsula', 'sobrepostos', 'quadrado', 'onda'])
// `vertical`: stories e status, vistos um depois do outro (não em grade): o fundo evita os 2 anteriores.
export function variacoesDoPat(sequencia, { vertical = false } = {}) {
  const usadas = []
  return sequencia.map((p) => {
    const rnd = sorte(hashTexto(`pat-forma:${p.id ?? p.titulo ?? ''}`))
    // na grade de 3 colunas, o post de cima é o de 3 posições antes: nenhuma das 3 últimas formas se repete
    const ult = usadas.slice(-3)
    const formas = FORMAS.filter((x) => !ult.some((v) => v.forma === x))
    // fundo diferente do vizinho e, se der, do post de cima
    const evitar = [usadas.at(-1)?.fundo, usadas.at(vertical ? -2 : -3)?.fundo]
    let fundos = FUNDOS.filter((x) => !evitar.includes(x))
    if (!fundos.length) fundos = FUNDOS.filter((x) => x !== usadas.at(-1)?.fundo)
    const v = { forma: formas[Math.floor(rnd() * formas.length)], lado: rnd() < 0.5 ? 'd' : 'e', fundo: fundos[Math.floor(rnd() * fundos.length)] }
    usadas.push(v)
    return v
  })
}
// A variação de um post: a da arte principal do dia (todas as mídias do dia iguais), escolhida na sequência dos dias
// do mês (a grade do feed).
export function variacaoDoPost(post, posts = []) {
  const dia = postDoDia(post, posts)
  const seq = sequenciaDosDias(post, posts)
  const i = seq.findIndex((p) => p.id === dia.id)
  return variacoesDoPat(seq)[i] ?? variacaoSolta(post.titulo)
}
// Sem a sequência do mês (prévias, testes): pela semente do título.
export const variacaoSolta = (titulo) => variacoesDoPat([{ titulo }])[0]

// PNG sem fundo: algum canto da foto é transparente. Sem canvas (testes), a foto pode dizer por `recortada`.
const recortes = new WeakMap()
export function fotoRecortada(img) {
  if (!img) return false
  if (typeof img.recortada === 'boolean') return img.recortada
  if (recortes.has(img)) return recortes.get(img)
  let sim = false
  try {
    const c = tela(16, 16), cx = c.getContext('2d')
    cx.drawImage(img, 0, 0, 16, 16)
    const p = cx.getImageData(0, 0, 16, 16).data
    sim = [0, 15, 240, 255].some((i) => p[i * 4 + 3] < 200)
  } catch { sim = false }
  recortes.set(img, sim)
  return sim
}

// A foto em preto e branco (um pouco mais de contraste), guardada para não refazer a cada página.
const emPB = new WeakMap()
function fotoPB(img) {
  if (emPB.has(img)) return emPB.get(img)
  let pb = img
  try {
    const [w, h] = dimensoes(img)
    const k = Math.min(1, 1600 / Math.max(w, h))
    const c = tela(Math.round(w * k), Math.round(h * k)), cx = c.getContext('2d')
    cx.drawImage(img, 0, 0, c.width, c.height)
    const d = cx.getImageData(0, 0, c.width, c.height)
    cx.putImageData(pretoBranco(d, 1.08), 0, 0)
    pb = c
  } catch { pb = img }
  emPB.set(img, pb)
  return pb
}

// ---------- peças ----------

function bola(ctx, u, cx, cy, r, cor) {
  ctx.save(); ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(cx * u, cy * u, r * u, 0, Math.PI * 2); ctx.fill(); ctx.restore()
}
function anel(ctx, u, cx, cy, r, largura, cor) { arco(ctx, u, cx, cy, r, largura, 0, 360, cor) }
// Meia-lua: o semicírculo de cima (base reta embaixo, em cy).
function meiaLua(ctx, u, cx, cy, r, cor) {
  ctx.save(); ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(cx * u, cy * u, r * u, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill(); ctx.restore()
}
// Arco grosso de pontas arredondadas.
function arcoRedondo(ctx, u, cx, cy, r, largura, de, ate, cor) {
  ctx.save(); ctx.strokeStyle = cor; ctx.lineWidth = largura * u; ctx.lineCap = 'round'; ctx.beginPath()
  ctx.arc(cx * u, cy * u, r * u, (de * Math.PI) / 180, (ate * Math.PI) / 180); ctx.stroke(); ctx.restore()
}
// Retângulo de cantos arredondados (cápsula com raio = metade do lado menor), girado `giro` graus em volta do centro.
function caixa(ctx, u, cx, cy, w, h, raio, giro, cor, { contorno = 0 } = {}) {
  ctx.save(); ctx.translate(cx * u, cy * u); ctx.rotate((giro * Math.PI) / 180); ctx.beginPath()
  const x = (-w / 2) * u, y = (-h / 2) * u, r = Math.min(raio, w / 2, h / 2) * u
  if (ctx.roundRect) ctx.roundRect(x, y, w * u, h * u, r)
  else { ctx.moveTo(x + r, y); ctx.arcTo(x + w * u, y, x + w * u, y + h * u, r); ctx.arcTo(x + w * u, y + h * u, x, y + h * u, r); ctx.arcTo(x, y + h * u, x, y, r); ctx.arcTo(x, y, x + w * u, y, r); ctx.closePath() }
  if (contorno) { ctx.strokeStyle = cor; ctx.lineWidth = contorno * u; ctx.stroke() } else { ctx.fillStyle = cor; ctx.fill() }
  ctx.restore()
}
const capsula = (ctx, u, cx, cy, w, h, giro, cor) => caixa(ctx, u, cx, cy, w, h, Math.min(w, h) / 2, giro, cor)
// Onda suave: de x0 a x1 em y, com `ondas` voltas de altura `amp`, traço de pontas redondas.
function onda(ctx, u, x0, x1, y, amp, ondas, largura, cor) {
  ctx.save(); ctx.strokeStyle = cor; ctx.lineWidth = largura * u; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath()
  const passos = 48
  for (let i = 0; i <= passos; i++) {
    const k = i / passos, x = x0 + (x1 - x0) * k, yy = y + Math.sin(k * ondas * Math.PI * 2) * amp
    if (i) ctx.lineTo(x * u, yy * u); else ctx.moveTo(x * u, yy * u)
  }
  ctx.stroke(); ctx.restore()
}
// Círculos sobrepostos: um cheio e um anel cruzando por cima.
function sobrepostos(ctx, u, x1, y1, x2, y2, r, largura, cor) { bola(ctx, u, x1, y1, r, cor); anel(ctx, u, x2, y2, r, largura, cor) }

// Sinal de wi-fi: a bolinha e 3 arcos saindo dela, na direção `dir` (graus; 270 = para cima). `t` = tamanho.
function wifi(ctx, u, cx, cy, t, dir, cor) {
  bola(ctx, u, cx, cy, t * 0.14, cor)
  for (const k of [0.42, 0.7, 0.98]) {
    ctx.save(); ctx.lineCap = 'round'
    ctx.strokeStyle = cor; ctx.lineWidth = t * 0.15 * u; ctx.beginPath()
    ctx.arc(cx * u, cy * u, t * k * u, ((dir - 45) * Math.PI) / 180, ((dir + 45) * Math.PI) / 180); ctx.stroke(); ctx.restore()
  }
}

// Pedaço de anel grosso (o arco do "P"), em unidades u; ângulos em graus.
function arco(ctx, u, cx, cy, r, largura, de, ate, cor) {
  ctx.save()
  ctx.strokeStyle = cor
  ctx.lineWidth = largura * u
  ctx.lineCap = 'butt'
  ctx.beginPath()
  ctx.arc(cx * u, cy * u, r * u, (de * Math.PI) / 180, (ate * Math.PI) / 180)
  ctx.stroke()
  ctx.restore()
}

// O símbolo do logo, sem as sobras transparentes em volta. Logo quase quadrado (um ícone): ele mesmo; logo largo
// (símbolo + nome): a parte da esquerda, até a primeira faixa vazia de colunas; sem faixa vazia, null.
// `icone`: o símbolo tem fundo próprio (ex.: quadrado verde), então vai nas cores dele. Guardado por logo.
const simbolos = new WeakMap()
export function simboloDoLogo(logo) {
  if (!logo) return null
  if (simbolos.has(logo)) return simbolos.get(logo)
  let simbolo = null
  try {
    const [iw, ih] = dimensoes(logo)
    const k = Math.min(1, 400 / Math.max(iw, ih)), w = Math.max(1, Math.round(iw * k)), h = Math.max(1, Math.round(ih * k))
    const c = tela(w, h), cx = c.getContext('2d')
    cx.drawImage(logo, 0, 0, w, h)
    const d = cx.getImageData(0, 0, w, h).data
    const a = (x, y) => d[(y * w + x) * 4 + 3]
    const coluna = (x) => { for (let y = 0; y < h; y++) if (a(x, y) > 40) return true; return false }
    const linha = (y) => { for (let x = 0; x < w; x++) if (a(x, y) > 40) return true; return false }
    let x0 = 0; while (x0 < w && !coluna(x0)) x0++
    let x1 = w - 1; while (x1 > x0 && !coluna(x1)) x1--
    let y0 = 0; while (y0 < h && !linha(y0)) y0++
    let y1 = h - 1; while (y1 > y0 && !linha(y1)) y1--
    if (x0 < w && y0 < h) {
      let fimX = x1 + 1
      const largo = (x1 - x0 + 1) / (y1 - y0 + 1) > 1.4
      if (largo) {
        let fim = x0; while (fim <= x1 && coluna(fim)) fim++
        let vazio = fim; while (vazio <= x1 && !coluna(vazio)) vazio++
        fimX = fim > x0 && vazio - fim >= w * 0.015 && vazio <= x1 ? fim : -1
      }
      if (fimX > 0) {
        let cheios = 0, total = 0
        for (let y = y0; y <= y1; y += 2) for (let x = x0; x < fimX; x += 2) { total++; if (a(x, y) > 200) cheios++ }
        const sx = Math.floor(x0 / k), sy = Math.floor(y0 / k), sw = Math.ceil((fimX - x0) / k), sh = Math.ceil((y1 - y0 + 1) / k)
        const s = tela(sw, sh)
        s.getContext('2d').drawImage(logo, sx, sy, sw, sh, 0, 0, sw, sh)
        s.icone = cheios / Math.max(1, total) > 0.6
        simbolo = s
      }
    }
  } catch { simbolo = null }
  simbolos.set(logo, simbolo)
  return simbolo
}

// Só a letra do ícone (o "P" preto de dentro do quadrado verde), recortada, para pintar na cor que lê em cada fundo:
// o quadrado verde some no fundo verde. Os pixels escuros do ícone viram a letra. Sem letra (ícone claro): null.
const letras = new WeakMap()
export function letraDoIcone(icone) {
  if (!icone) return null
  if (letras.has(icone)) return letras.get(icone)
  let letra = null
  try {
    const [w, h] = dimensoes(icone)
    const c = tela(w, h), cx = c.getContext('2d')
    cx.drawImage(icone, 0, 0)
    const img = cx.getImageData(0, 0, w, h), d = img.data
    let x0 = w, y0 = h, x1 = -1, y1 = -1
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const lum = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255
      // escuro e opaco = letra (a borda suave vira transparência)
      const a = d[i + 3] > 128 ? Math.max(0, Math.min(1, (0.45 - lum) / 0.25)) : 0
      d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = Math.round(a * 255)
      if (a > 0.5) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }
    }
    if (x1 >= x0 && (x1 - x0) * (y1 - y0) > w * h * 0.04) {
      cx.putImageData(img, 0, 0)
      const s = tela(x1 - x0 + 1, y1 - y0 + 1)
      s.getContext('2d').drawImage(c, x0, y0, x1 - x0 + 1, y1 - y0 + 1, 0, 0, x1 - x0 + 1, y1 - y0 + 1)
      letra = s
    }
  } catch { letra = null }
  letras.set(icone, letra)
  return letra
}

// Logo no alto à esquerda como na prévia aprovada: o "P" e o nome PAT grande ao lado (sem a linha miúda de baixo).
// Logo sem símbolo separável: o logo inteiro. Sem logo, o nome do negócio. O @ fica no alto à direita.
// Em pé (story, status, capa de vídeo), o Instagram e o TikTok cobrem o alto da tela (barra e nome do perfil):
// o logo desce para fora dessa faixa.
const emPe = ({ W, H }) => H > W * 1.3
function cabecalho(ctx, { u, W, H }, pecas, logo, pal) {
  const y = (emPe({ W, H }) ? 22 : 7) * u, alt = 7.5 * u
  const simbolo = pecas.assinatura?.logo && logo ? simboloDoLogo(logo) : null
  // só o "P" (sem o quadrado e sem o nome ao lado), na cor que lê no fundo: verde no escuro, preto no claro e no verde
  const letra = simbolo?.icone && pecas.logoSoP !== false ? letraDoIcone(simbolo) : null
  if (letra) {
    const marca = logoNaCor(letra, pal.fundo === PAT.preto ? pal.arco : PAT.preto)
    const [iw, ih] = dimensoes(marca)
    const lh = 8 * u, k = lh / ih
    ctx.drawImage(marca, 7 * u, y, iw * k, lh)
  } else if (simbolo) {
    // ícone com fundo próprio (quadrado verde): nas cores dele; só o "P" solto: na cor que lê no fundo
    const marca = simbolo.icone || !pal.logo || pal.logo === '#FFFFFF' ? simbolo : logoNaCor(simbolo, pal.logo)
    const [iw, ih] = dimensoes(marca)
    const k = alt / ih, x = 7 * u
    ctx.drawImage(marca, x, y, iw * k, ih * k)
    ctx.save(); ctx.font = fonte(800)(7.2 * u); ctx.fillStyle = pal.tinta; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${-0.15 * u}px`
    ctx.fillText('PAT', x + iw * k + 1.2 * u, y + alt * 0.54); ctx.restore()
  } else if (pecas.assinatura?.logo && logo) {
    const marca = pal.logo ? logoNaCor(logo, pal.logo) : logo
    const [iw, ih] = dimensoes(marca)
    if (iw && ih) {
      const k = Math.min(alt / ih, (34 * u) / iw)
      ctx.drawImage(marca, 7 * u, y, iw * k, ih * k)
    }
  } else if (pecas.rotulo) {
    ctx.save(); ctx.font = fonte(800)(5.4 * u); ctx.fillStyle = pal.tinta; ctx.textBaseline = 'top'
    ctx.fillText(pecas.rotulo, 7 * u, y + u, 56 * u); ctx.restore()
  }
  if (pecas.assinatura?.texto) {
    ctx.save(); ctx.font = fonte(600)(3.4 * u); ctx.fillStyle = pal.apoio; ctx.textAlign = 'right'; ctx.textBaseline = 'top'
    ctx.fillText(pecas.assinatura.texto, W - 7 * u, y + 2 * u, 40 * u); ctx.restore()
  }
}

const medidor = (ctx, f) => (s) => { ctx.font = f; return ctx.measureText(s).width }

// Título em 800, quebrado na largura e encolhido até caber na altura. Devolve { tamanho, linhas, h }.
export function montarTituloPat(ctx, texto, { tam, largura, altura, lh = 1.12 }) {
  const quebra = (txt, s) => quebrarLinhas(txt, largura - s * 0.5, medidor(ctx, fonte(800)(s)))
  const r = encaixarTexto(String(texto ?? ''), {
    tamanho: tam, minimo: tam * 0.5, alturaMax: altura, quebra, altura: (n, s) => n * s * lh,
    larguraMax: largura, largura: (l, s) => medidor(ctx, fonte(800)(s))(l) + s * 0.5,
  })
  return { ...r, lh, h: r.linhas.length * r.tamanho * lh }
}

// Pinta o título; a última linha (com 2 linhas ou mais) leva o destaque do fundo.
function pintarTituloPat(ctx, tit, x, y, pal) {
  const s = tit.tamanho, lh = s * tit.lh
  ctx.save(); ctx.font = fonte(800)(s); ctx.textBaseline = 'middle'; ctx.textAlign = 'left'
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${-s * 0.02}px`
  tit.linhas.forEach((l, i) => {
    const meio = y + i * lh + lh / 2, ultima = i === tit.linhas.length - 1 && tit.linhas.length > 1
    if (ultima && pal.destaque === 'tarja') {
      const w = ctx.measureText(l).width, pad = s * 0.22
      ctx.fillStyle = pal.tarja
      ctx.beginPath()
      const bx = x - pad, by = meio - s * 0.6, bw = w + pad * 2, bh = s * 1.18
      if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, bh / 2); else ctx.rect(bx, by, bw, bh)
      ctx.fill()
      ctx.fillStyle = pal.corDestaque
    } else ctx.fillStyle = ultima ? pal.corDestaque : pal.tinta
    ctx.fillText(l, x, meio)
  })
  ctx.restore()
}

// Texto de apoio (400), até `altura`. Devolve a altura usada.
function textoPat(ctx, texto, { x, y, largura, altura, tam, cor, peso = 400, lh = 1.32, pintar = true }) {
  if (!texto) return 0
  const quebra = (txt, s) => quebrarLinhas(txt, largura, medidor(ctx, fonte(peso)(s)))
  const r = encaixarTexto(String(texto), {
    tamanho: tam, minimo: tam * 0.6, alturaMax: altura, quebra, altura: (n, s) => n * s * lh,
    larguraMax: largura, largura: (l, s) => medidor(ctx, fonte(peso)(s))(l),
  })
  if (pintar) {
    ctx.save(); ctx.font = fonte(peso)(r.tamanho); ctx.fillStyle = cor; ctx.textBaseline = 'top'; ctx.textAlign = 'left'
    r.linhas.forEach((l, i) => ctx.fillText(l, x, y + i * r.tamanho * lh, largura))
    ctx.restore()
  }
  return r.linhas.length * r.tamanho * lh
}

// Título + apoio a partir de `y`, na largura dada. Devolve o fim do bloco.
function blocoDeTexto(ctx, { u }, { titulo, apoio, x, y, largura, alturaTitulo, tam, pal, tamApoio = 4.4, pintar = true }) {
  const tit = montarTituloPat(ctx, titulo, { tam: tam * u, largura, altura: alturaTitulo })
  if (pintar) pintarTituloPat(ctx, tit, x, y, pal)
  let fim = y + tit.h
  if (apoio) fim += 3 * u + textoPat(ctx, apoio, { x, y: fim + 3 * u, largura, altura: 16 * u, tam: tamApoio * u, cor: pal.apoio, pintar })
  return fim
}

// ---------- composições ----------

function fundoLiso(ctx, W, H, cor) { ctx.fillStyle = cor; ctx.fillRect(0, 0, W, H) }

// Formas sem foto (e nas páginas de dentro), presas ao canto de baixo (à direita ou à esquerda), cortadas pela borda:
// nunca soltas no meio da arte. `k` encolhe (título comprido, páginas de dentro). `alto` = H em u.
function formasDoCanto(ctx, u, alto, fundo, pal, { forma = 'arco', lado = 'd' } = {}, k = 1) {
  const x = (d) => (lado === 'd' ? 100 - d : d) // d = distância da borda do lado escolhido
  const ang = (a, b) => (lado === 'd' ? [a, b] : [540 - b, 540 - a]) // espelha o arco
  const c = pal.arco
  if (forma === 'bola') {
    bola(ctx, u, x(14 * k), alto - 6 * k, 30 * k, c)
    bola(ctx, u, x(50 * k), alto - 32 * k, 6 * k, c)
  } else if (forma === 'anel') {
    anel(ctx, u, x(8 * k), alto - 12 * k, 30 * k, 10 * k, c)
  } else if (forma === 'aneis') {
    for (const [r, l] of [[50, 7], [35, 7], [20, 7]]) anel(ctx, u, x(-2 * k), alto + 2 * k, r * k, l * k, c)
  } else if (forma === 'wifi') {
    wifi(ctx, u, x(12 * k), alto - 12 * k, 44 * k, lado === 'd' ? 225 : 315, c)
  } else if (forma === 'meiaLua') {
    meiaLua(ctx, u, x(30 * k), alto, 28 * k, c)
  } else if (forma === 'arcoRedondo') {
    arcoRedondo(ctx, u, x(-2), alto + 2 * k, 50 * k, 16 * k, ...ang(196, 266), c)
    bola(ctx, u, x(-2), alto + 2 * k, 14 * k, c) // a bolinha do "P" no centro do arco
  } else if (forma === 'capsula') {
    // duas cápsulas inclinadas nascendo da borda de baixo
    const g = lado === 'd' ? 30 : -30
    capsula(ctx, u, x(24 * k), alto - 22 * k, 20 * k, 58 * k, g, c)
    capsula(ctx, u, x(46 * k), alto - 8 * k, 13 * k, 36 * k, g, c)
  } else if (forma === 'sobrepostos') {
    sobrepostos(ctx, u, x(20 * k), alto - 14 * k, x(38 * k), alto - 30 * k, 20 * k, 5 * k, c)
  } else if (forma === 'quadrado') {
    caixa(ctx, u, x(14 * k), alto - 12 * k, 40 * k, 40 * k, 10 * k, lado === 'd' ? 14 : -14, c)
    caixa(ctx, u, x(42 * k), alto - 38 * k, 13 * k, 13 * k, 3.5 * k, lado === 'd' ? 14 : -14, c, { contorno: 2.6 * k })
  } else if (forma === 'onda') {
    onda(ctx, u, x(74 * k), x(-4), alto - 24 * k, 4 * k, 2.5, 5.5 * k, c)
    onda(ctx, u, x(56 * k), x(-4), alto - 10 * k, 4 * k, 2, 5.5 * k, c)
  } else if (forma === 'pontos') {
    bola(ctx, u, x(16 * k), alto - 15 * k, 15 * k, c)
    bola(ctx, u, x(38 * k), alto - 37 * k, 8 * k, c)
    bola(ctx, u, x(52 * k), alto - 50 * k, 4 * k, c)
  } else if (fundo === 'escuro') {
    arco(ctx, u, x(-4), alto + 6 * k, 56 * k, 17.5 * k, ...ang(200, 270), c)
    arco(ctx, u, x(-4), alto + 6 * k, 31 * k, 15.5 * k, ...ang(200, 270), c)
  } else arco(ctx, u, x(-4), alto + 6 * k, 50 * k, 19 * k, ...ang(195, 272), c)
}

// Story de enquete: o texto termina acima do espaço do adesivo (adesivo.js).
const limiteDaEnquete = (f) => espacoDoAdesivo(f).y - 8 * f.u // sem seta: o texto pode descer até perto do adesivo

function semFoto(ctx, f, { pecas, logo, fundo, apoio, variacao }) {
  const { W, H, u } = f, pal = paletaDoFundo(fundo, f.verde), alto = H / u
  fundoLiso(ctx, W, H, pal.fundo)
  const y = (alto > 150 ? 44 : 25) * u
  const alturaTitulo = f.enquete ? Math.min(H * 0.42, limiteDaEnquete(f) - y) : H * 0.42
  const texto = { titulo: pecas.titulo, apoio, x: 7 * u, y, largura: 84 * u, alturaTitulo, tam: 11.5, pal }
  // título comprido: os arcos encolhem para não encostar no texto
  const fim = blocoDeTexto(ctx, f, { ...texto, pintar: false }) / u
  formasDoCanto(ctx, u, alto, fundo, pal, variacao, Math.max(0.55, Math.min(1, (alto - fim - 6) / 52)))
  cabecalho(ctx, f, pecas, logo, pal)
  blocoDeTexto(ctx, f, texto)
}

// Lojista na loja: a foto em P&B cobre a arte presa embaixo e some no alto; o arco aparece no alto, saindo de trás.
function cena(ctx, f, { pecas, logo, foto, fundo, apoio, variacao }) {
  const { W, H, u } = f, pal = paletaDoFundo(fundo, f.verde), alto = H / u
  fundoLiso(ctx, W, H, pal.fundo)
  const texto = { titulo: pecas.titulo, apoio, x: 7 * u, y: (alto > 150 ? 40 : 19) * u, largura: 86 * u, alturaTitulo: H * 0.2, tam: 9, pal, tamApoio: 3.9 }
  const fimTexto = blocoDeTexto(ctx, f, { ...texto, pintar: false })
  // a foto ocupa só o espaço abaixo do texto (cortada para cobrir, puxando o corte para o alto, onde ficam os rostos):
  // assim a cabeça nunca cai na faixa que some nem fica sob o arco
  const topo = Math.min(H * 0.5, fimTexto + 6 * u), faixa = 10 * u, t = topo / u
  // a forma nasce no fundo, à direita (o texto fica à esquerda), e entra atrás da foto: metade fica escondida
  const forma = variacao?.forma ?? 'arco'
  if (forma === 'bola') { bola(ctx, u, 84, t + 6, 15, pal.arco); bola(ctx, u, 66, t + 1, 3.5, pal.arco) }
  else if (forma === 'anel') anel(ctx, u, 86, t + 6, 15, 6, pal.arco)
  else if (forma === 'aneis') for (const r of [20, 12.5, 5]) anel(ctx, u, 92, t + 8, r, 4, pal.arco)
  else if (forma === 'wifi') wifi(ctx, u, 84, t + 5, 24, 270, pal.arco)
  else if (forma === 'meiaLua') meiaLua(ctx, u, 82, t + 3, 17, pal.arco)
  else if (forma === 'arcoRedondo') arcoRedondo(ctx, u, 100, t + 40, 44, 12, 218, 282, pal.arco)
  else if (forma === 'capsula') { capsula(ctx, u, 84, t + 4, 11, 30, 0, pal.arco); capsula(ctx, u, 70, t + 6, 8, 18, 0, pal.arco) }
  else if (forma === 'sobrepostos') sobrepostos(ctx, u, 80, t + 4, 92, t - 1, 11, 3.5, pal.arco)
  else if (forma === 'quadrado') caixa(ctx, u, 84, t + 5, 22, 22, 6, 18, pal.arco)
  else if (forma === 'onda') onda(ctx, u, 64, 104, t - 2.5, 2.2, 2, 3.4, pal.arco)
  else if (forma === 'pontos') { bola(ctx, u, 90, t + 3, 8, pal.arco); bola(ctx, u, 77, t + 1, 4.5, pal.arco); bola(ctx, u, 68, t, 2.5, pal.arco) }
  else arco(ctx, u, 106, t + 46, 54, 17, 200, 290, pal.arco)
  const pb = fotoPB(foto), [iw, ih] = dimensoes(pb)
  if (iw && ih) {
    const alt = H - topo, s = Math.max(W / iw, alt / ih), w = iw * s, h = ih * s
    const c = tela(W, Math.ceil(alt)), cx = c.getContext('2d')
    // os rostos costumam ficar perto de 55% da altura da foto: o corte os deixa a ~40% do espaço da foto
    const sobra = h - alt, corte = Math.max(0, Math.min(sobra, h * 0.55 - alt * 0.4))
    cx.drawImage(pb, (W - w) / 2, -corte, w, h)
    // só a borda de cima some (sem corte seco), numa faixa curta
    cx.globalCompositeOperation = 'destination-out'
    const g = cx.createLinearGradient(0, 0, 0, faixa)
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)')
    cx.fillStyle = g; cx.fillRect(0, 0, W, faixa)
    ctx.drawImage(c, 0, topo)
  }
  cabecalho(ctx, f, pecas, logo, pal)
  blocoDeTexto(ctx, f, texto)
}

// Fundadora recortada: formas verdes atrás, a pessoa à direita (presa embaixo) e o texto numa coluna à esquerda.
function recorte(ctx, f, { pecas, logo, foto, apoio, variacao }) {
  const { W, H, u } = f, pal = paletaDoFundo('claro', f.verde), alto = H / u
  fundoLiso(ctx, W, H, pal.fundo)
  const meio = alto / 2
  const pb = fotoPB(foto), [iw, ih] = dimensoes(pb)
  // a pessoa: 80% da altura no post; no story, mais larga (senão sobra um vão em cima)
  const h = iw && ih ? Math.min(H * 0.8, (W * (alto > 150 ? 1 : 0.78) * ih) / iw) : H * 0.8
  // as formas verdes acompanham o alto da foto (como na prévia), atrás da cabeça
  const topo = alto - h / u
  // a cabeça fica no alto da foto, um pouco à direita do meio da largura que aparece
  const larg = iw && ih ? (iw * h) / ih / u : 60, xFoto = 100 - larg + Math.min(13, larg * 0.15)
  const cx = Math.min(80, xFoto + larg * 0.55), cy = topo + (h / u) * 0.27
  const forma = variacao?.forma ?? 'arco'
  if (forma === 'bola') bola(ctx, u, cx, cy, 25, pal.arco)
  else if (forma === 'anel') anel(ctx, u, cx, cy, 25, 9, pal.arco)
  else if (forma === 'aneis') for (const r of [31, 21, 11]) anel(ctx, u, cx + 2, cy, r, 5, pal.arco)
  else if (forma === 'wifi') wifi(ctx, u, cx, cy + 14, 44, 270, pal.arco)
  else if (forma === 'meiaLua') meiaLua(ctx, u, cx, cy + 14, 28, pal.arco)
  else if (forma === 'arcoRedondo') arcoRedondo(ctx, u, cx, cy + 2, 27, 8, 165, 375, pal.arco)
  else if (forma === 'capsula') capsula(ctx, u, cx, cy + 22, 26, 90, 0, pal.arco)
  else if (forma === 'sobrepostos') sobrepostos(ctx, u, cx - 6, cy, cx + 12, cy - 10, 22, 4, pal.arco)
  else if (forma === 'quadrado') caixa(ctx, u, cx, cy + 4, 46, 46, 11, 12, pal.arco)
  // as ondas passam atrás da cabeça e saem pela direita (nunca para o lado do texto)
  else if (forma === 'onda') { onda(ctx, u, cx - 12, cx + 40, cy - 16, 3.4, 1.5, 4.4, pal.arco); onda(ctx, u, cx - 8, cx + 44, cy - 4, 3.4, 1.5, 4.4, pal.arco) }
  else if (forma === 'pontos') { bola(ctx, u, cx, cy, 22, pal.arco); bola(ctx, u, cx + 23, cy - 24, 5, pal.arco); bola(ctx, u, cx + 31, cy - 12, 2.8, pal.arco) }
  else {
    arco(ctx, u, 96, topo + 34, 35, 22, 180, 300, pal.arco)
    arco(ctx, u, 96, topo + 64, 28, 20.5, 140, 260, pal.arco)
  }
  if (iw && ih) {
    const w = (iw * h) / ih, x = W - w + Math.min(13 * u, w * 0.15) // sai um pouco pela borda direita
    // a borda esquerda e a de baixo da foto somem aos poucos: o que o recorte deixou (mesa, notebook) não termina
    // num corte seco
    const c = tela(Math.ceil(w), Math.ceil(h)), cx = c.getContext('2d')
    cx.drawImage(pb, 0, 0, w, h)
    cx.globalCompositeOperation = 'destination-out'
    const ge = cx.createLinearGradient(0, 0, w * 0.22, 0)
    ge.addColorStop(0, 'rgba(0,0,0,1)'); ge.addColorStop(1, 'rgba(0,0,0,0)')
    cx.fillStyle = ge; cx.fillRect(0, 0, w * 0.22, h)
    ctx.drawImage(c, x, H - h)
  }
  cabecalho(ctx, f, pecas, logo, pal)
  // como na prévia: título de ~6,3u numa coluna de ~43u (no story de enquete, no alto, longe do adesivo)
  const y = f.enquete ? 40 * u : Math.max(alto > 150 ? 40 * u : 24 * u, (meio - 36) * u)
  // em pé sobra altura: o título cresce (a coluna continua ao lado da pessoa)
  const tam = alto > 150 ? 7.4 : 6.6, altT = alto > 150 ? 48 * u : 40 * u, colText = alto > 150 ? 38 * u : 43 * u
  const tit = montarTituloPat(ctx, pecas.titulo, { tam: tam * u, largura: colText, altura: altT })
  blocoDeTexto(ctx, f, { titulo: pecas.titulo, apoio: tit.linhas.length <= 3 ? apoio : '', x: 7 * u, y, largura: colText, alturaTitulo: altT, tam, pal, tamApoio: alto > 150 ? 4 : 3.6 })
}

// Página de dentro do carrossel: o texto grande no meio; fundos alternando; o convite no verde; o fecho no preto.
function interna(ctx, f, { pecas, logo, pagina, paginas, variacao }) {
  const { W, H, u } = f, alto = H / u
  const b = pecas.blocos ?? { gancho: pecas.gancho ?? '', meios: pecas.meio ? [pecas.meio] : [], convite: pecas.convite ?? '' }
  const tipos = ['gancho', ...b.meios.map(() => 'meio'), ...(b.convite ? ['convite'] : []), 'fecho']
  const tipo = tipos[pagina - 2] ?? 'fecho'
  const texto = tipo === 'gancho' ? (b.gancho || pecas.titulo) : tipo === 'meio' ? b.meios[pagina - 3] : tipo === 'convite' ? conviteSemPedidos(b.convite) : ''
  const fundo = tipo === 'convite' ? 'verde' : tipo === 'fecho' ? 'escuro' : pagina % 2 === 0 ? 'escuro' : 'claro'
  const pal = paletaDoFundo(fundo, f.verde)
  fundoLiso(ctx, W, H, pal.fundo)
  // a forma do post, trocando de lado a cada página
  const lado = (pagina % 2 === 0) === (variacao?.lado !== 'e') ? 'd' : 'e'
  formasDoCanto(ctx, u, alto, fundo, pal, { forma: variacao?.forma ?? 'arco', lado }, 0.7)
  cabecalho(ctx, f, pecas, logo, pal)
  // numeração da página no alto à direita (quando não há @ ali)
  if (!pecas.assinatura?.texto) {
    ctx.save(); ctx.font = fonte(700)(3.6 * u); ctx.fillStyle = pal.apoio; ctx.textAlign = 'right'; ctx.textBaseline = 'top'
    ctx.fillText(`${pagina}/${paginas}`, W - 7 * u, 9 * u); ctx.restore()
  }
  if (tipo === 'fecho') {
    const bloco = fechoEmLinhas(ctx, pecas.fecho ?? {}, { cx: W / 2, largura: W - 20 * u, altura: H - 60 * u, tam: 7 * u, fonte: fonte(600) })
    bloco.desenhar(Math.max(26 * u, (H * 0.8 - bloco.h) / 2), f.verde, '#FFFFFF')
    return
  }
  const largura = 84 * u, x = 7 * u
  if (tipo === 'convite' || tipo === 'gancho') {
    const tit = montarTituloPat(ctx, texto, { tam: 9 * u, largura, altura: H * 0.5 })
    pintarTituloPat(ctx, tit, x, 26 * u, { ...pal, destaque: 'nenhum' })
    return
  }
  // meio: texto corrido grande, em 600, centrado na altura
  textoPat(ctx, texto, { x, y: 26 * u, largura, altura: H * 0.5, tam: 6.6 * u, cor: pal.tinta, peso: 600, lh: 1.3 })
}


// Desenha uma página no estilo do PAT. Mesmos dados de desenharArte (desenho.js).
export function desenharPat(ctx, { pecas, cores, foto = null, logo = null, W, H, pagina = 1, paginas = 1, capaDeVideo = false, previa = false, variacao = null }) {
  const ehEnquete = Boolean(pecas.enquete && H > W && paginas <= 1 && !capaDeVideo)
  const f = { ctx, W, H, u: W / 100, verde: cores?.cor1 || PAT.verde, previa, enquete: ehEnquete }
  const recortada = fotoRecortada(foto)
  // story de enquete: sem foto (o adesivo do Instagram ficaria em cima da pessoa)
  const v = variacao ?? variacaoSolta(pecas.titulo)
  const escolha = escolhaDoPat({ titulo: pecas.titulo, foto: ehEnquete ? null : foto, recortada, pagina: paginas > 1 ? pagina : 1, variacao: v })
  // enquete sem a foto, mas com o fundo da arte do dia: no dia da foto recortada (fundo claro), o stories também claro
  if (ehEnquete && foto && recortada) escolha.fundo = 'claro'
  // apoio: no carrossel, o "Arraste"; na arte única, o começo da legenda; na capa de vídeo, nada
  const apoio = capaDeVideo || ehEnquete ? '' : paginas > 1 ? t('arte.arraste') : pecas.gancho
  ctx.save()
  ctx.clearRect(0, 0, W, H)
  if (escolha.composicao === 'interna') interna(ctx, f, { pecas, logo, pagina, paginas, variacao: v })
  else if (escolha.composicao === 'recorte') recorte(ctx, f, { pecas, logo, foto, apoio, variacao: v })
  else if (escolha.composicao === 'cena') cena(ctx, f, { pecas, logo, foto, fundo: escolha.fundo, apoio, variacao: v })
  else semFoto(ctx, f, { pecas, logo, fundo: escolha.fundo, apoio, variacao: v })
  if (ehEnquete) contornoDoAdesivo(f, escolha.fundo === 'escuro' ? '#FFFFFF' : PAT.preto, fonte(600))
  ctx.restore()
}
