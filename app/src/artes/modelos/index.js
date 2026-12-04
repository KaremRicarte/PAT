// Todos os desenhos dos modelos com foto, por id do catálogo: CAPAS_COM_FOTO[id](f, vagas, fotos).
// Cada arquivo de modelos exporta o seu mapa (capas.js: CAPAS, capas2.js: CAPAS2) e entra aqui.
import { CAPAS } from './capas.js'
import { CAPAS2 } from './capas2.js'

export const CAPAS_COM_FOTO = Object.freeze({ ...CAPAS, ...CAPAS2 })
