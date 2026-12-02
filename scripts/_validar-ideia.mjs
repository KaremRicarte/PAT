// Validação de uma linha do supabase/ideias/<ramo>.json (pura, sem banco): devolve a ideia lida ou o erro em texto.
import { lerIdeia } from '../supabase/functions/_shared/modelos/ideias.ts'

const EXTRAS = ['subcategoria', 'tema', 'objetivo', 'etapa_funil', 'publico']

export function validarLinhaIdeia(l, ramo, ids, n) {
  const i = lerIdeia(l)
  if (!i || i.ramo !== ramo || EXTRAS.some(k => typeof l[k] !== 'string' || !l[k].trim()) || ids.has(i.id)) {
    return { erro: `Linha ${n} (${l?.id}) inválida ou repetida` }
  }
  if (i.ramo === 'criadora' && !i.nicho) return { erro: `Linha ${n} (${i.id}): ideia da criadora precisa de "nicho"` }
  return { ideia: i }
}
