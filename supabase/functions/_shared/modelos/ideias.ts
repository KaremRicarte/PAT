// Banco de ideias: escolhe quais ideias o mês de um cliente usa. Puro (sem Deno): usado pelo Vitest e pelas funções.
import type { Aprox, Estrategia } from './tipos.ts'

export type FormatoIdeia = 'carrossel' | 'reels' | 'estatico' | 'stories' | 'stories_enquete' | 'stories_quiz' | 'stories_perguntas'
const FORMATOS: readonly string[] = ['carrossel', 'reels', 'estatico', 'stories', 'stories_enquete', 'stories_quiz', 'stories_perguntas']

// Tom da ideia: decide a foto da arte (leve = modelo sorrindo, intimo = modelo séria ou pensativa).
export type Tom = 'leve' | 'intimo'
const TONS: readonly string[] = ['leve', 'intimo']

export type Ideia = {
  id: string, ramo: string, categoria: string, titulo: string, formato: FormatoIdeia,
  sazonalidade: number[] | null, quadro: string | null, destino: string | null,
  gancho: string, conteudo: string, conexao: string, convite: string,
  enquete: [string, string] | null, pede_material: boolean,
  // pergunta própria da enquete do story (aprovada pela dona do app): até 80 caracteres e termina em '?'
  enquete_pergunta: string | null,
  // Só as ideias de criadora têm nicho (já normalizado); as dos outros ramos ficam com null.
  nicho: string | null,
  tom: Tom,
}

export const CATEGORIAS = ['Inspiração e desejo', 'Dicas e informação', 'Vendas e ofertas', 'Engajamento', 'Autoridade e confiança'] as const
// 40: a criadora usa uma ideia em todo dia de feed (até 31) e mais as de Stories
export const LIMITE_IDEIAS_DO_MES = 40
export const MESES_SEM_REPETIR = 6

export const ehDeStories = (i: Pick<Ideia, 'formato'>) => i.formato.startsWith('stories')

const texto = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''
const textoOuNulo = (v: unknown): string | null => (texto(v) ? v : null)

// Nicho para comparar: sem acento, minúsculas, sem espaços nas pontas e sem espaços repetidos; vazio vira null.
export function normalizarNicho(s: string | null | undefined): string | null {
  const n = (s ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()
  return n === '' ? null : n
}

// Lê uma linha do banco ou do JSON do catálogo; chaves a mais são ignoradas e linha inválida vira null.
export function lerIdeia(linha: unknown): Ideia | null {
  if (!linha || typeof linha !== 'object') return null
  const l = linha as Record<string, unknown>
  if (![l.id, l.ramo, l.categoria, l.titulo, l.gancho, l.conteudo, l.conexao, l.convite].every(texto)) return null
  if (typeof l.formato !== 'string' || !FORMATOS.includes(l.formato)) return null

  let sazonalidade: number[] | null = null
  if (l.sazonalidade != null) {
    if (!Array.isArray(l.sazonalidade) || !l.sazonalidade.every(m => Number.isInteger(m) && m >= 1 && m <= 12)) return null
    sazonalidade = l.sazonalidade as number[]
  }
  let enquete: [string, string] | null = null
  if (l.enquete != null) {
    if (!Array.isArray(l.enquete) || l.enquete.length !== 2 || !l.enquete.every(texto)) return null
    enquete = [l.enquete[0], l.enquete[1]]
  }
  let enquete_pergunta: string | null = null
  if (l.enquete_pergunta != null) {
    if (typeof l.enquete_pergunta !== 'string' || l.enquete_pergunta.length > 80 || !l.enquete_pergunta.endsWith('?')) return null
    enquete_pergunta = l.enquete_pergunta
  }
  // sem tom (ideias dos outros ramos) vale leve; tom que não existe invalida a linha
  if (l.tom != null && (typeof l.tom !== 'string' || !TONS.includes(l.tom))) return null
  return {
    id: l.id as string, ramo: l.ramo as string, categoria: l.categoria as string, titulo: l.titulo as string, formato: l.formato as FormatoIdeia,
    sazonalidade, quadro: textoOuNulo(l.quadro), destino: textoOuNulo(l.destino),
    gancho: l.gancho as string, conteudo: l.conteudo as string, conexao: l.conexao as string, convite: l.convite as string,
    enquete, enquete_pergunta, pede_material: l.pede_material === true, nicho: normalizarNicho(typeof l.nicho === 'string' ? l.nicho : null),
    tom: (l.tom ?? 'leve') as Tom,
  }
}

const semAcento = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

// Categoria preferida de cada estratégia, seguida das demais na ordem de CATEGORIAS.
const PREFERIDAS: Record<Estrategia, string[]> = {
  vender: ['Vendas e ofertas'],
  crescer: ['Engajamento', 'Inspiração e desejo'],
  credibilidade: ['Autoridade e confiança'],
  tempo: ['Dicas e informação'],
}

const porId = (a: Ideia, b: Ideia) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

// Uma ideia de cada categoria por vez, na ordem dada.
function rodizio(ideias: Ideia[], categorias: string[]): Ideia[] {
  const filas = categorias.map(c => ideias.filter(i => i.categoria === c).sort(porId)).filter(f => f.length > 0)
  const saida: Ideia[] = []
  for (let r = 0; filas.some(f => r < f.length); r++) for (const f of filas) if (r < f.length) saida.push(f[r])
  return saida
}

// A categoria da estratégia fica com uma vaga sim, outra não (preferida, outra, preferida, outra...) enquanto tiver
// ideias; no crescer, Engajamento e Inspiração se alternam nas vagas preferidas. As outras categorias se alternam
// na ordem de CATEGORIAS (as fora da lista, em ordem alfabética, no fim) e completam o resto.
function intercalar(ideias: Ideia[], estrategia: Estrategia): Ideia[] {
  const preferidas = PREFERIDAS[estrategia]
  const outras = CATEGORIAS.filter(c => !preferidas.includes(c))
  const fora = [...new Set(ideias.map(i => i.categoria))].filter(c => !(CATEGORIAS as readonly string[]).includes(c)).sort()
  const p = rodizio(ideias, preferidas), o = rodizio(ideias, [...outras, ...fora])
  const saida: Ideia[] = []
  for (let k = 0; k < Math.max(p.length, o.length); k++) {
    if (k < p.length) saida.push(p[k])
    if (k < o.length) saida.push(o[k])
  }
  return saida
}

// escolhidas: as ideias que a criadora marcou no quiz do mês. As que valem para o mês (época e destino) vêm
// primeiro, na ordem dada e sem repetidas, mesmo se usadas há pouco; depois a lista de sempre sem elas.
export function escolherIdeias(a: {
  ideias: Ideia[], estrategia: Estrategia, anoMes: string,
  produtos: { nome: string, descricao: string | null }[],
  recentes: { ideia_id: string, ano_mes: string }[],
  escolhidas?: string[],
}): string[] {
  const mes = Number(a.anoMes.slice(5, 7))
  const textosProdutos = a.produtos.map(p => semAcento(`${p.nome} ${p.descricao ?? ''}`))
  const elegiveis = a.ideias.filter(i =>
    (i.sazonalidade === null || i.sazonalidade.includes(mes)) &&
    (i.destino === null || textosProdutos.some(t => t.includes(semAcento(i.destino!)))))

  // Última vez que cada ideia foi usada (a mais nova), para ordenar as recentes da mais antiga para a mais nova.
  const ultimoUso = new Map<string, string>()
  for (const r of a.recentes) if ((ultimoUso.get(r.ideia_id) ?? '') < r.ano_mes) ultimoUso.set(r.ideia_id, r.ano_mes)

  const ineditas = intercalar(elegiveis.filter(i => !ultimoUso.has(i.id)), a.estrategia)
  const recentes = elegiveis.filter(i => ultimoUso.has(i.id))
    .sort((x, y) => (ultimoUso.get(x.id)! < ultimoUso.get(y.id)! ? -1 : ultimoUso.get(x.id)! > ultimoUso.get(y.id)! ? 1 : porId(x, y)))
  const doMes = [...ineditas, ...recentes].map(i => i.id)
  const validas = new Set(doMes)
  const primeiro = [...new Set(a.escolhidas ?? [])].filter(id => validas.has(id))
  const marcadas = new Set(primeiro)
  return [...primeiro, ...doMes.filter(id => !marcadas.has(id))].slice(0, LIMITE_IDEIAS_DO_MES)
}

export type AproxDeIdeia = Aprox & { id: string, pollQ: string | null, quadro: string | null, estatico: boolean, tom: Tom }

export function ideiaParaAprox(i: Ideia): AproxDeIdeia {
  return {
    id: i.id, pollQ: i.enquete_pergunta ?? null, tema: i.categoria, fmt: i.formato === 'reels' ? 'Reels' : i.formato === 'carrossel' ? 'Carrossel' : ehDeStories(i) ? 'Stories' : 'Post',
    poll: i.enquete ?? undefined, t: i.titulo,
    f: [['Gancho', i.gancho], ['Conteúdo', i.conteudo], ['Conexão', i.conexao], ['Convite', i.convite]],
    quadro: i.quadro, estatico: i.formato === 'estatico', tom: i.tom,
  }
}
