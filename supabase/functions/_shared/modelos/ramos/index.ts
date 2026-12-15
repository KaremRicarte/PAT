// Registro dos ramos. Para incluir um ramo novo: crie o arquivo ao lado e acrescente-o na lista abaixo
// (passo a passo em docs/como-incluir-um-ramo.md). Nada mais precisa mudar.
import type { Estrategia, Item, Ramo } from '../tipos.ts'
import advocacia from './advocacia.ts'
import beleza from './beleza.ts'
import criadora from './criadora.ts'
import ferramentas from './ferramentas.ts'
import marketing from './marketing.ts'
import psicologia from './psicologia.ts'
import turismo from './turismo.ts'

const TODOS: Ramo[] = [ferramentas, turismo, beleza, psicologia, advocacia, criadora, marketing]

export const RAMOS: Readonly<Record<string, Ramo>> = Object.freeze(
  Object.fromEntries(TODOS.map((r) => [r.id, r])),
)

export function ramoValido(id: unknown): id is string {
  return typeof id === 'string' && Object.hasOwn(RAMOS, id)
}

export function listaRamos(): { id: string, nome: string, desc: string }[] {
  return TODOS.map(({ id, nome, desc }) => ({ id, nome, desc }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt'))
}

// O assunto do perfil: na criadora, o nicho que ela digitou ("Sobre o que é o seu perfil?"); nos outros ramos
// (e na criadora ainda sem nicho), o assunto do ramo.
// Frase do fechamento da criadora: "Siga @perfil. <frase>" quando ela escreveu a frase própria (negocios.siga_frase);
// senão "Siga @perfil para mais conteúdo sobre <assunto do perfil>." A frase termina sempre com pontuação.
export function linhaDoSiga(ramo: Ramo, negocio: { nicho?: string | null, siga_frase?: string | null }, insta: string): string {
  const frase = negocio.siga_frase?.trim()
  if (ramo.id === 'criadora' && frase) return `Siga ${insta}. ${/[.!?…]$/.test(frase) ? frase : `${frase}.`}`
  const a = assuntoDoPerfil(ramo, negocio)
  return `Siga ${insta} para mais conteúdo sobre ${/^\p{Lu}\p{Ll}/u.test(a) ? a[0].toLowerCase() + a.slice(1) : a}.`
}

export function assuntoDoPerfil(ramo: Ramo, negocio: { nicho?: string | null }): string {
  const nicho = negocio.nicho?.trim()
  return ramo.id === 'criadora' && nicho ? nicho : ramo.assunto
}

// sem acento e em minúsculas, para "Reveillon" achar "réveillon"
const simples = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// Item da biblioteca cujo `k` aparece no nome, começando numa palavra; senão, os textos genéricos do ramo.
// O `k` pode ser o começo de uma palavra ("previdenci" acha "previdenciário"), mas não o meio de outra,
// e as chaves de lugar são o nome inteiro: "Porto Seguro" não vira "Porto de Galinhas" (antes a chave era "porto").
export function itemDoProduto(ramo: Ramo, nome: string): Item {
  const baixo = nome.toLowerCase(), limpo = ` ${simples(nome).replace(/[^a-z0-9]+/g, ' ')}`
  const base = ramo.libExata
    ? ramo.lib.find((l) => limpo.trim() === simples(l.nome).replace(/[^a-z0-9]+/g, ' ').trim())
    : ramo.lib.find((l) => limpo.includes(` ${simples(l.k).replace(/[^a-z0-9]+/g, ' ')}`))
  if (base) return { ...base, nome }
  return { k: 'gen', nome, cat: 'Geral', curto: baixo, ...ramo.gen(nome, baixo) }
}

// Estratégias que o ramo oferece no quiz do mês: a criadora só cresce o perfil (as outras falam de vender).
const ESTRATEGIAS_TODAS: Estrategia[] = ['vender', 'crescer', 'credibilidade', 'tempo']
export const estrategiasDoRamo = (id: string): Estrategia[] => (id === 'criadora' ? ['crescer'] : [...ESTRATEGIAS_TODAS])
export const SO_CRESCER = 'Para criadora de conteúdo, a estratégia do mês é "Crescer o perfil".'

// Convites usados na estratégia "Crescer o perfil".
export const ENGAJA_CTA = [
  '"Salva este post para ver de novo quando precisar."',
  '"Manda para alguém que precisa ver isso."',
  '"Comenta aqui: você já passou por isso?"',
  '"Segue o perfil para mais conteúdo assim."',
  '"Qual parte você não sabia? Conta nos comentários."',
]
