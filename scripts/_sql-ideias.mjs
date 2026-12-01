// Ajuda dos scripts de ideias: lê .env.local e roda SQL no banco pela Management API (nunca imprime o token).
import fs from 'node:fs'
import crypto from 'node:crypto'

const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split('\n')
  .filter(l => l.includes('=') && !l.startsWith('#'))
  .map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()] }))

export async function sql(query) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${env.SUPABASE_PROJECT_REF}/database/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  })
  const corpo = await r.text()
  if (!r.ok) throw new Error(`SQL falhou (${r.status}): ${corpo.slice(0, 500)}`)
  return JSON.parse(corpo)
}

// Texto literal seguro: dollar-quoting com etiqueta aleatória que não aparece no texto.
export function lit(v) {
  if (v == null) return 'null'
  const s = String(v)
  let tag
  do { tag = 'q' + crypto.randomBytes(6).toString('hex') } while (s.includes(`$${tag}$`))
  return `$${tag}$${s}$${tag}$`
}
export const arrTxt = v => (v == null ? 'null' : `array[${v.map(lit).join(',')}]::text[]`)
export const arrInt = v => (v == null ? 'null' : `array[${v.join(',')}]::int[]`)
