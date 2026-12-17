// Desenha uma página num modelo com foto: monta a folha (com o nicho, para os enfeites) e chama o desenho do modelo.
// modelo = { id, fotos: imagens já carregadas, na ordem do catálogo }.
import { folha } from '../familia.js'
import { MODELOS_COM_FOTO } from './index.js'
import { vagasDoPost } from './vagas.js'

// Tempo de desenho no console, só com localStorage 'pat.tempoDasArtes' = '1' (medida no celular, no go-live).
function tempoLigado() {
  try { return globalThis.localStorage?.getItem('pat.tempoDasArtes') === '1' } catch { return false }
}
const agora = () => globalThis.performance?.now?.() ?? Date.now()

export function desenharModelo(ctx, { modelo, estilo, pecas, cores, logo = null, W, H, tipo, pagina = 1, paginas = 1, nicho = null, previa = false }) {
  const medir = tempoLigado()
  const t0 = medir ? agora() : 0
  const f = folha(ctx, { pecas, cores, logo, foto: modelo.fotos[0] ?? null, estilo, W, H, tipo, pagina, paginas, nicho })
  f.previa = previa // só na tela: o contorno do espaço do adesivo (adesivo.js)
  ctx.save()
  try {
    ctx.clearRect(0, 0, W, H)
    MODELOS_COM_FOTO[modelo.id](f, vagasDoPost(pecas), modelo.fotos)
  } finally {
    ctx.restore()
  }
  if (medir) console.info(`[PAT tempo] ${modelo.id} ${tipo} p${pagina}: ${Math.round(agora() - t0)} ms`)
}
