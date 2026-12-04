// Todos os desenhos dos modelos com foto, por id do catálogo: CAPAS_COM_FOTO[id](f, vagas, fotos).
// Cada arquivo de modelos exporta o seu mapa (capas.js: CAPAS) e entra aqui.
import { CAPAS } from './capas.js'

export const CAPAS_COM_FOTO = Object.freeze({ ...CAPAS })
