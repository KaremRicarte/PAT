// Catálogo dos 29 modelos de arte com foto aprovados em 2026-12-04 (spec 2026-12-04-pat-modelos-com-foto-design.md).
// Separado do desenho: a escolha é pura e testada. Cada modelo diz a etiqueta (todos ou um nicho), onde entra,
// as vagas de texto que usa (preenchidas por vagas.js) e a expressão de cada foto que pede:
// 'qualquer' = serve qualquer foto; 'sorrindo' / 'seria' = a foto precisa ter essa expressão.
import { normalizarNicho } from '../../../../supabase/functions/_shared/modelos/ideias.ts'

export const NICHO_AUTOESTIMA = 'autoestima feminina'

const Q = 'qualquer'
const m = (id, etiqueta, lugares, vagas, fotos, extra = {}) => Object.freeze({
  id, etiqueta, lugares: Object.freeze(lugares), vagas: Object.freeze(vagas), fotos: Object.freeze(fotos), ...extra,
})
const capa = ['capa']

export const MODELOS = Object.freeze([
  m('m1', 'todos', capa, ['titulo'], [Q]),
  m('m4', 'todos', capa, ['titulo'], [Q]),
  m('m6', 'todos', capa, ['titulo', 'palavraMao'], [Q]),
  m('m8', 'todos', ['fecho'], [], [Q]),
  m('m9', 'todos', ['story'], ['titulo'], [Q]),
  m('m13', 'todos', capa, ['titulo'], [Q]),
  m('m14', 'todos', capa, ['titulo', 'palavraMao'], [Q]),
  m('m15', 'todos', capa, ['titulo'], [Q, Q]),
  m('m16', 'todos', capa, ['titulo', 'legenda'], [Q]),
  m('m17', 'todos', capa, ['titulo'], [Q]),
  m('m18', 'todos', capa, ['titulo'], [Q]),
  m('m19', 'todos', capa, ['titulo'], [Q]),
  m('m20', NICHO_AUTOESTIMA, capa, ['titulo'], [Q]),
  m('m21', NICHO_AUTOESTIMA, capa, ['titulo'], [Q, Q]),
  m('m22', 'todos', capa, ['titulo', 'palavraMao'], [Q, Q, Q, 'sorrindo']),
  m('m23', 'todos', capa, ['titulo'], [Q]),
  m('m24', 'todos', capa, ['titulo'], [Q]),
  m('m25', 'todos', capa, ['titulo'], ['seria']),
  m('m26', 'todos', ['story-enquete'], ['enquete'], [Q]),
  m('m27', 'todos', ['interna'], [], [Q]),
  m('m28', NICHO_AUTOESTIMA, capa, ['titulo'], [Q]),
  m('m29', 'todos', capa, ['titulo', 'palavraMao'], [Q]),
  m('m30', 'todos', capa, ['titulo'], [Q]),
  m('m31', 'todos', capa, ['titulo', 'legenda'], ['seria']),
  m('m32', NICHO_AUTOESTIMA, capa, ['titulo', 'antes', 'hoje'], ['seria', 'sorrindo']),
  m('m33', NICHO_AUTOESTIMA, ['interna-lista'], ['itens'], [Q], { itens: [3, 3] }),
  m('m34', 'todos', capa, ['titulo'], [Q]),
  m('m35', NICHO_AUTOESTIMA, ['interna-lista'], ['titulo', 'itens'], [Q], { itens: [4, 6] }),
  m('m36', 'todos', ['story-pergunta'], ['pergunta'], [Q]),
])

export const modeloPorId = (id) => MODELOS.find((x) => x.id === id) ?? null

// O nicho do cliente: na criadora de conteúdo é o nicho do perfil (normalizado); nos outros ramos, o próprio ramo.
export function nichoDoCliente(ramo, negocio) {
  const id = String((typeof ramo === 'object' ? ramo?.id : ramo) ?? '')
  if (id === 'criadora') return normalizarNicho(negocio?.nicho) ?? id
  return id
}
