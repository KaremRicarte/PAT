// Uso: node scripts/ativar-ideias.mjs <ramo>  (só depois do OK da Karem) — liga todas as ideias do ramo.
import { sql, lit } from './_sql-ideias.mjs'

const ramo = process.argv[2]
if (!ramo) { console.error('Uso: node scripts/ativar-ideias.mjs <ramo>'); process.exit(1) }
await sql(`update public.ideias set ativa = true where ramo = ${lit(ramo)}`)
const [r] = await sql(`select count(*)::int as total, (count(*) filter (where ativa))::int as ativas from public.ideias where ramo = ${lit(ramo)}`)
console.log(`${r.total} | ${r.ativas} (total | ativas) no ramo ${ramo}`)
