import { fontesDaFamilia } from './familia.js'
import { FONTES_DOS_MODELOS } from './modelos/comum.js'

// Estilo da arte de cada ramo (tabela LOOKS do v1, bancada/index.html).
// fd = fonte do título, fb = fonte do texto, dw = peso do título, hs = escala do título,
// center = texto centralizado, box = título com tarja colorida.
export const LOOKS = Object.freeze({
  varejo: Object.freeze({ fd: '"Bricolage Grotesque","Segoe UI",sans-serif', fb: '"Nunito Sans","Segoe UI",sans-serif', dw: 800, hs: 1, box: true }),
  elegante: Object.freeze({ fd: '"Cormorant Garamond",Georgia,serif', fb: '"Montserrat","Segoe UI",sans-serif', dw: 600, hs: 1.15, center: true }),
  sereno: Object.freeze({ fd: '"Fraunces",Georgia,serif', fb: '"DM Sans","Segoe UI",sans-serif', dw: 500, hs: 1.02 }),
  sobrio: Object.freeze({ fd: '"Playfair Display",Georgia,serif', fb: '"Source Sans 3","Segoe UI",sans-serif', dw: 700, hs: 1 }),
  // perfil do próprio PAT (ramo marketing): desenhado à parte, em artes/pat.js
  pat: Object.freeze({ fd: '"Plus Jakarta Sans","Nunito Sans",sans-serif', fb: '"Plus Jakarta Sans","Nunito Sans",sans-serif', dw: 800, hs: 1, box: true }),
  // lojas de ferragens: estilo próprio (fundos fortes, ferramentas metálicas), desenhado à parte, em artes/robusto.js
  robusto: Object.freeze({ fd: '"Montserrat","Segoe UI",sans-serif', fb: '"Montserrat","Segoe UI",sans-serif', dw: 900, hs: 1, box: true }),
})

const ESTILO_DO_RAMO = { beleza: 'elegante', psicologia: 'sereno', advocacia: 'sobrio', marketing: 'pat', ferramentas: 'robusto' }

// Nome do estilo do ramo (os ramos sem estilo próprio usam o varejo).
export function estiloDoRamo(ramoId) {
  return ESTILO_DO_RAMO[ramoId] ?? 'varejo'
}

export function lookDoRamo(ramoId) {
  return LOOKS[estiloDoRamo(ramoId)]
}

// Fontes que precisam estar carregadas antes de desenhar com o estilo.
export function fontesDoLook(look) {
  const base = [`${look.dw} 40px ${look.fd}`, `800 40px ${look.fb}`, `700 40px ${look.fb}`]
  const estilo = Object.keys(LOOKS).find((k) => LOOKS[k] === look) ?? 'varejo'
  // e as da família de artes (familia.js) e as dos modelos com foto (letra cursiva e de máquina)
  return [...base, ...fontesDaFamilia(estilo), ...FONTES_DOS_MODELOS]
}
