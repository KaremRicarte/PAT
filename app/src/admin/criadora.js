// Linha do nicho da criadora no painel. Função pura (sem Supabase), usada pela tela e pelos testes.
import { t } from '../textos.js'

// Só para o ramo criadora; os outros ramos não mostram nada.
export function linhaDoNicho(c) {
  if (c.ramo !== 'criadora') return null
  const nicho = (c.negocio?.nicho ?? '').trim().replace(/\s+/g, ' ')
  if (!nicho) return t('admin.nicho.vazio')
  const n = c.ideiasAtivas
  if (n == null) return t('admin.nicho', { nicho })
  return t(n === 0 ? 'admin.nicho.semideias' : n === 1 ? 'admin.nicho.uma' : 'admin.nicho.ideias', { nicho, n })
}
