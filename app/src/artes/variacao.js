// Foto repetida no mês (o banco de fotos acabou e a mesma foto voltou em outro dia): cada volta sai com outra cara —
// espelhada, com outro corte e outro tom — para não parecer repetida. Todos os posts do mesmo dia usam a mesma foto
// e a mesma variação. Sem IA: só pixels.
import { pretoBranco, sepia, quente, tela } from './modelos/filtros.js'

// Quantas vezes a foto deste post já apareceu antes no mês: dias distintos, anteriores ao do post, com a mesma foto.
// 0 = primeira vez (a foto como está).
export function vezDaFoto(post, posts) {
  const foto = post?.foto_path
  if (!foto || !post.data) return 0
  const dias = new Set((posts ?? []).filter((p) => p?.foto_path === foto && p.data && p.data < post.data).map((p) => p.data))
  return dias.size
}

// As variações, em ciclo: corte (zoom e foco, 0..1), espelho e tom.
export const VARIACOES = Object.freeze([
  { zoom: 1.15, foco: [0.5, 0.25], espelho: true, tom: null },
  { zoom: 1.1, foco: [0.35, 0.3], espelho: false, tom: 'pb' },
  { zoom: 1.25, foco: [0.6, 0.3], espelho: true, tom: 'quente' },
  { zoom: 1.2, foco: [0.45, 0.2], espelho: false, tom: 'sepia' },
])
export const variacaoDaVez = (vez) => (vez > 0 ? VARIACOES[(vez - 1) % VARIACOES.length] : null)

const TONS = { pb: (d) => pretoBranco(d, 1.1), quente, sepia: (d) => sepia(d, 0.45) }

// A foto com a variação da vez (um canvas novo; quem chama solta com soltarTela). vez 0 = a própria foto.
export function variarFoto(img, vez) {
  const v = variacaoDaVez(vez)
  if (!img || !v) return img
  const W = img.width, H = img.height
  const w = Math.max(1, Math.round(W / v.zoom)), h = Math.max(1, Math.round(H / v.zoom))
  const sx = (W - w) * v.foco[0], sy = (H - h) * v.foco[1]
  const c = tela(w, h)
  const ctx = c.getContext('2d')
  if (v.espelho) { ctx.translate(w, 0); ctx.scale(-1, 1) }
  ctx.drawImage(img, sx, sy, w, h, 0, 0, w, h)
  if (v.tom) {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    const d = ctx.getImageData(0, 0, w, h)
    ctx.putImageData(TONS[v.tom](d), 0, 0)
  }
  return c
}
