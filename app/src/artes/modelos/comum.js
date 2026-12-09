// O que todos os modelos com foto usam: as fontes novas, a foto com foco e filtro, véu, granulado, as cores tiradas
// da paleta da cliente (com contraste conferido) e a assinatura no pé. capas.js e capas2.js desenham com isto.
import { misturar, contraste, luminancia, alfa, grao, marcaDagua } from '../familia.js'
import { tela } from './filtros.js'

export const FONTE_MAO = '"Parisienne","Brush Script MT",cursive'
export const FONTE_MAQUINA = '"Courier Prime","Courier New",monospace'
// carregadas com as outras fontes do estilo (looks.js fontesDoLook)
export const FONTES_DOS_MODELOS = Object.freeze([`400 40px ${FONTE_MAO}`, `400 40px ${FONTE_MAQUINA}`, `700 40px ${FONTE_MAQUINA}`])

export const grau = (g) => g * Math.PI / 180
export const ehVertical = (f) => f.H > f.W * 1.5
export const maiusculas = (s) => String(s ?? '').normalize('NFC').toLocaleUpperCase('pt-BR')
// fonte de texto corrido do estilo, num peso
export const corpo = (f, peso) => (s) => `${peso} ${s}px ${f.voz.fb}`

// A cor `cor` puxada para o claro ou o escuro até ter `min` de contraste com o `fundo`.
export function legivel(cor, fundo, min = 4.5) {
  const alvo = luminancia(fundo) < 0.3 ? '#ffffff' : '#000000'
  let c = cor
  for (let k = 0; k < 20 && contraste(c, fundo) < min; k++) c = misturar(c, alvo, 0.15)
  return c
}

// Texto sobre foto (a palavra à mão do m14): a cor média da foto atrás do texto (x, y, w, h) decide a cor — a `cor`
// puxada até ter contraste 4,5 com esse fundo — e um halo do tom oposto em volta das letras, que separa o texto
// das partes mais claras ou mais escuras da foto. Sem ler os pixels (tela de teste): a cor e um halo escuro.
export function destaqueSobreFoto(ctx, x, y, w, h, cor) {
  let fundo = null
  try {
    const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y))
    const d = ctx.getImageData?.(x0, y0, Math.max(1, Math.floor(w)), Math.max(1, Math.floor(h)))?.data
    if (d?.length) {
      let r = 0, g = 0, b = 0, n = 0
      for (let i = 0; i < d.length; i += 16) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++ }
      const hx = (v) => Math.round(v / n).toString(16).padStart(2, '0')
      fundo = `#${hx(r)}${hx(g)}${hx(b)}`
    }
  } catch { fundo = null }
  const final = fundo ? legivel(cor, fundo, 4.5) : cor
  const claro = luminancia(final) > 0.45
  return { cor: final, halo: claro ? 'rgba(0,0,0,.75)' : 'rgba(255,255,255,.9)' }
}

// As cores dos modelos a partir da paleta da cliente (protótipo: Flor de pêssego, vinho / pêssego / rosa).
export function coresDoModelo(f) {
  const creme = misturar(f.c1, '#ffffff', 0.93), pessego = misturar(f.c1, '#ffffff', 0.88), rosa = misturar(f.c1, '#ffffff', 0.55)
  return {
    creme, pessego, rosa,
    // o destaque escurecido até o branco ler bem em cima dele (selo, tiras, duotone)
    forte: legivel(f.c1, '#ffffff', 4.5),
    // o fundo escuro dos modelos noturnos (filme)
    noite: misturar(f.c2, '#000000', 0.6),
  }
}

// A foto cobrindo (x, y, w, h) com o ponto `foco` ([0..1, 0..1] da foto) o mais perto possível do centro da caixa
// (rosto no alto do retrato: foco [0.5, 0.3]); `zoom` > 1 fecha o corte. O que sobra da foto é cortado.
export function cobrir(ctx, img, x, y, w, h, { foco = [0.5, 0.3], zoom = 1 } = {}) {
  const iw = img?.naturalWidth || img?.width, ih = img?.naturalHeight || img?.height
  if (!iw || !ih || !(w > 0) || !(h > 0)) return
  const s = Math.max(w / iw, h / ih) * Math.max(1, zoom), dw = iw * s, dh = ih * s
  const dx = Math.min(x, Math.max(x + w - dw, x + w / 2 - foco[0] * dw))
  const dy = Math.min(y, Math.max(y + h - dh, y + h / 2 - foco[1] * dh))
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip()
  ctx.drawImage(img, dx, dy, dw, dh)
  ctx.restore()
}

// Solta a memória de uma tela fora da página (o iPhone segura o canvas até ele ficar 0 x 0).
export const soltarTela = (c) => { if (c) { c.width = 0; c.height = 0 } }

// A foto já cortada para uma caixa w x h e passada pelo `filtro` (filtros.js, nos pixels: sem ctx.filter).
// Interna: use comFotoFiltrada / desenharFiltrada, que soltam a tela depois.
function fotoFiltrada(img, w, h, filtro, opcoes) {
  const c = tela(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)))
  const cc = c.getContext('2d')
  cobrir(cc, img, 0, 0, c.width, c.height, opcoes)
  if (filtro) {
    const d = cc.getImageData(0, 0, c.width, c.height)
    filtro(d)
    cc.putImageData(d, 0, 0)
  }
  return c
}

// Entrega a foto filtrada (uma tela w x h) a `usar` (ex.: uma peça como a polaroid) e solta a tela em seguida.
export function comFotoFiltrada(img, w, h, filtro, opcoes, usar) {
  const c = fotoFiltrada(img, w, h, filtro, opcoes)
  try { usar(c) } finally { soltarTela(c) }
}

// Desenha a foto filtrada cobrindo (x, y, w, h) e solta a tela.
export function desenharFiltrada(ctx, img, x, y, w, h, filtro, opcoes) {
  comFotoFiltrada(img, w, h, filtro, opcoes, (c) => ctx.drawImage(c, x, y, w, h))
}

// Véu de cor (preto por padrão) em degradê vertical de y0 (alfa a0) a y1 (alfa a1), na largura toda.
export function veu(f, y0, y1, a0, a1, cor = '#000000') {
  const { ctx, W } = f
  const g = ctx.createLinearGradient(0, y0, 0, y1)
  g.addColorStop(0, alfa(cor, a0)); g.addColorStop(1, alfa(cor, a1))
  ctx.fillStyle = g; ctx.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0))
}

// Granulado de filme na arte toda (antes do texto: nada passa por cima do texto).
export const granulado = (f, forca = 0.08, semente = 7) => grao(f.ctx, 0, 0, f.W, f.H, forca, semente)

// O pé reservado para a assinatura (o texto dos modelos termina acima dele).
export const PE = 10

// Assinatura no pé (como nos protótipos): o @ (ou o nome, se não houver @ nem logo) pequeno e centrado; a logo como
// marca d'água no canto. `sombra`: em cima de foto, uma sombra leve para ler em qualquer parte da imagem.
export function assinatura(f, cor, { sombra = false } = {}) {
  const { ctx, W, H, u } = f
  const principal = (f.insta || (f.temLogo ? null : f.nome))?.normalize('NFC')
  if (f.temLogo) marcaDagua(ctx, f.logo, W - 4 * u, H - 3 * u, u * 0.7)
  if (!principal) return
  ctx.save()
  const tam = 2.6 * u
  ctx.font = `500 ${tam}px ${f.voz.fb}`
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${tam * 0.18}px`
  if (sombra) { ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 0.8 * u }
  ctx.fillStyle = alfa(cor, 0.85); ctx.textAlign = 'center'; ctx.textBaseline = 'top'
  const texto = principal.startsWith('@') ? principal : maiusculas(principal)
  ctx.fillText(texto, W / 2, H - 6.4 * u, W - (f.temLogo ? 34 : 14) * u)
  ctx.restore()
}
