// Banco de ideias: as ideias que um mês já usa (meses.ideias), para "Gerar outro" e "Refazer" regerarem o mesmo mês.
// Devolve as linhas de `ideias` na ordem de meses.ideias, ativas ou não; id que não existe mais fica de fora.
// Quem chama já conferiu que o mês é do cliente.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'

export const ideiasDoMes = (db: SupabaseClient) => async (mesId: string): Promise<unknown[]> => {
  const mes = await db.from('meses').select('ideias').eq('id', mesId).maybeSingle()
  if (mes.error) throw mes.error
  const ids: string[] = (mes.data as { ideias: string[] | null } | null)?.ideias ?? []
  if (!ids.length) return []
  const { data, error } = await db.from('ideias').select('*').in('id', ids)
  if (error) throw error
  const porId = new Map(((data ?? []) as { id: string }[]).map((l) => [l.id, l]))
  return ids.flatMap((id) => (porId.has(id) ? [porId.get(id)!] : []))
}
