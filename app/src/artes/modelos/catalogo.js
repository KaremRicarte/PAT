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
  m('m4', 'todos', capa, ['titulo'], [Q], { apoio: true }),
  m('m6', 'todos', capa, ['titulo'], [Q]),
  m('m8', 'todos', ['fecho'], [], [Q]),
  m('m9', 'todos', ['story'], ['titulo'], [Q]),
  m('m13', 'todos', capa, ['titulo'], [Q]),
  m('m14', 'todos', capa, ['titulo', 'palavraMao'], [Q]),
  m('m15', 'todos', capa, ['titulo'], [Q, Q]),
  m('m16', 'todos', capa, ['titulo', 'legenda'], [Q], { apoio: true }),
  m('m17', 'todos', capa, ['titulo'], [Q], { rosto: true, apoio: true }),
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
  m('m31', 'todos', capa, ['titulo', 'legenda'], ['seria'], { apoio: true }),
  m('m32', NICHO_AUTOESTIMA, capa, ['titulo', 'antes', 'hoje'], ['seria', 'sorrindo']),
  m('m33', NICHO_AUTOESTIMA, ['interna-lista'], ['itens'], [Q], { itens: [3, 3] }),
  m('m34', 'todos', capa, ['titulo'], [Q], { rosto: true }),
  m('m35', NICHO_AUTOESTIMA, ['interna-lista'], ['titulo', 'itens'], [Q], { itens: [4, 6] }),
  m('m36', 'todos', ['story-pergunta'], ['pergunta'], [Q]),
])

// Modelos com `rosto: true` recortam o rosto da pessoa (17: close; 34: círculo em cores): a foto precisa mostrar um rosto.
// Sem IA: a descrição da foto já diz quando a pessoa está de costas, em silhueta, só as mãos aparecem ou não há pessoa.
const SEM_ROSTO = /de costas|silhueta|^\s*close (de uma|da|das|de) m[ãa]os?(?![a-z])|sem (nenhuma )?pessoas?(?![a-z])|não há pessoas?(?![a-z])/i
export const fotoSemRosto = (descricao) => SEM_ROSTO.test(String(descricao ?? ''))

export const modeloPorId = (id) => MODELOS.find((x) => x.id === id) ?? null

// O nicho do cliente: na criadora de conteúdo é o nicho do perfil (normalizado); nos outros ramos, o próprio ramo.
export function nichoDoCliente(ramo, negocio) {
  const id = String((typeof ramo === 'object' ? ramo?.id : ramo) ?? '')
  if (id === 'criadora') return normalizarNicho(negocio?.nicho) ?? id
  return id
}
