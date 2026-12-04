// Todos os desenhos dos modelos com foto, por id do catálogo: MODELOS_COM_FOTO[id](f, vagas, fotos).
// Cada arquivo de modelos exporta o seu mapa (capas.js: CAPAS, capas2.js: CAPAS2, paginas.js: PAGINAS e STORIES) e entra aqui.
// Mapas por lugar (cada id está em um só): CAPAS_COM_FOTO (22 capas), PAGINAS_COM_FOTO (m27, m33, m35 de dentro e m8 de fecho),
// STORIES_COM_FOTO (m9, m26, m36). MODELOS_COM_FOTO junta os três: quem só tem o id do catálogo usa este.
import { CAPAS } from './capas.js'
import { CAPAS2 } from './capas2.js'
import { PAGINAS, STORIES } from './paginas.js'

export const CAPAS_COM_FOTO = Object.freeze({ ...CAPAS, ...CAPAS2 })
export const PAGINAS_COM_FOTO = Object.freeze({ ...PAGINAS })
export const STORIES_COM_FOTO = Object.freeze({ ...STORIES })
export const MODELOS_COM_FOTO = Object.freeze({ ...CAPAS_COM_FOTO, ...PAGINAS_COM_FOTO, ...STORIES_COM_FOTO })
