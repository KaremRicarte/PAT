// Uso: node scripts/carregar-ideias.mjs <ramo>
// Lê supabase/ideias/<ramo>.json (cada ideia pode trazer "nicho", gravado normalizado), valida com lerIdeia e faz upsert. Nunca mexe em `ativa` (novas entram desligadas).
import fs from 'node:fs'
import { lerIdeia } from '../supabase/functions/_shared/modelos/ideias.ts'
import { sql, lit, arrTxt, arrInt } from './_sql-ideias.mjs'

const ramo = process.argv[2]
if (!ramo) { console.error('Uso: node scripts/carregar-ideias.mjs <ramo>'); process.exit(1) }

const linhas = JSON.parse(fs.readFileSync(`supabase/ideias/${ramo}.json`, 'utf8'))
const ids = new Set()
const valores = linhas.map((l, n) => {
  const i = lerIdeia(l)
  const extras = ['subcategoria', 'tema', 'objetivo', 'etapa_funil', 'publico']
  if (!i || i.ramo !== ramo || extras.some(k => typeof l[k] !== 'string' || !l[k].trim()) || ids.has(i.id)) {
    console.error(`Linha ${n + 1} (${l?.id}) inválida ou repetida`); process.exit(1)
  }
  ids.add(i.id)
  return `(${[lit(i.id), lit(i.ramo), lit(i.categoria), lit(l.subcategoria), lit(l.tema), lit(i.titulo), lit(i.formato),
    lit(l.objetivo), lit(l.etapa_funil), lit(l.publico), arrInt(i.sazonalidade), lit(i.quadro), lit(i.destino), lit(i.nicho),
    lit(i.gancho), lit(i.conteudo), lit(i.conexao), lit(i.convite), arrTxt(i.enquete), i.pede_material].join(',')})`
})

const cols = ['id', 'ramo', 'categoria', 'subcategoria', 'tema', 'titulo', 'formato', 'objetivo', 'etapa_funil', 'publico',
  'sazonalidade', 'quadro', 'destino', 'nicho', 'gancho', 'conteudo', 'conexao', 'convite', 'enquete', 'pede_material']
const upd = cols.slice(1).map(c => `${c} = excluded.${c}`).join(', ')
await sql(`insert into public.ideias (${cols.join(', ')}) values\n${valores.join(',\n')}\non conflict (id) do update set ${upd}`)

const [r] = await sql(`select count(*)::int as total, (count(*) filter (where ativa))::int as ativas from public.ideias where ramo = ${lit(ramo)}`)
console.log(`${linhas.length} ideias carregadas (${r.ativas} ativas)`)
