// Escolha (pura) do modelo com foto de cada post: mesmas ideias de escolherArtes (sorteio com semente, sem repetir
// os 3 anteriores) e, além disso, sem repetir o modelo no mês enquanto houver outro que caiba.
// Candidatos = etiqueta certa (todos ou o nicho) + lugar + vagas de texto preenchidas + fotos suficientes e de
// expressão certa. Nenhum candidato (ou sem foto) -> null = a família de hoje (nunca um modelo de outro nicho).
import { sorte, hashTexto } from '../familia.js'
import { MODELOS, NICHO_AUTOESTIMA, modeloPorId } from './catalogo.js'
import { vagasDoPost } from './vagas.js'

const PREFERIDAS = { intimo: ['seria', 'neutra'], leve: ['sorrindo', 'neutra'] }
const tomDe = (post) => (post?.tom === 'intimo' ? 'intimo' : 'leve')
const expressaoDe = (f) => f?.expressao ?? 'neutra'

function fotosUnicas(fotos) {
  const vistos = new Set()
  return (fotos ?? []).filter((f) => f?.path && !vistos.has(f.path) && vistos.add(f.path))
}

// Sorteia uma foto entre as disponíveis: primeiro as de expressão preferida do tom; as do tom oposto só se não
// houver outra (e aí `contrario` fica true). `evitar` (paths) só vale se sobrar outra foto.
function sortearFoto(disponiveis, tom, rnd, evitar = []) {
  let base = disponiveis.filter((f) => !evitar.includes(f.path))
  if (!base.length) base = disponiveis
  if (!base.length) return null
  const bons = base.filter((f) => PREFERIDAS[tom].includes(expressaoDe(f)))
  const lista = bons.length ? bons : base
  return { foto: lista[Math.floor(rnd() * lista.length)], contrario: !bons.length }
}

// As fotos de um modelo, uma por vaga (vagas de expressão fixa primeiro), ou null se não der.
// contrario: a foto contradiz o tom do texto (só serve se não houver outro candidato).
function fotosDoModelo(modelo, fotos, tom, rnd) {
  const disp = [...fotos]
  const res = new Array(modelo.fotos.length)
  let contrario = false
  const tirar = (f) => disp.splice(disp.indexOf(f), 1)
  const ordem = modelo.fotos.map((k, i) => [k, i]).sort((a, b) => (a[0] === 'qualquer') - (b[0] === 'qualquer'))
  for (const [k, i] of ordem) {
    if (k !== 'qualquer') {
      const lista = disp.filter((f) => expressaoDe(f) === k)
      if (!lista.length) return null
      const f = lista[Math.floor(rnd() * lista.length)]
      tirar(f); res[i] = f.path
      // 32 (antes séria, hoje sorrindo) tem as duas expressões de propósito
      if (modelo.id !== 'm32' && ((k === 'seria' && tom === 'leve') || (k === 'sorrindo' && tom === 'intimo'))) contrario = true
    } else {
      const s = sortearFoto(disp, tom, rnd)
      if (!s) return null
      tirar(s.foto); res[i] = s.foto.path
      if (i === 0 && s.contrario) contrario = true
    }
  }
  return { fotos: res, contrario }
}

// Os itens da lista cabem no modelo (catálogo: itens [mín, máx]; sem limite = pelo menos 1).
const itensCabem = (modelo, itens) => {
  const n = Array.isArray(itens) ? itens.length : 0
  const [min, max] = modelo.itens ?? [1, Infinity]
  return n >= min && n <= max
}

// Textos que o desenho só mostra em 2 linhas pequenas (m32): acima disso o modelo não é escolhido (nada é cortado com "…").
export const VAGA_MAX = Object.freeze({ antes: 55, hoje: 55 })

const vagaPreenchida = (modelo, v) => modelo.vagas.every((nome) => {
  if (nome === 'itens') return itensCabem(modelo, v.itens)
  if (!v[nome]) return false
  return !(nome in VAGA_MAX) || v[nome].length <= VAGA_MAX[nome]
})

function lugaresDoPost(post, v) {
  if (post.lugar === 'capa') return ['capa']
  if (post.lugar === 'story') return ['story', ...(v.enquete ? ['story-enquete'] : []), ...(v.pergunta ? ['story-pergunta'] : [])]
  return []
}

// Um modelo (ou null) para cada post da sequência. post: { id, lugar: 'capa'|'story', tom, pecas }.
export function escolherModelos(sequencia, { nicho, fotos } = {}) {
  const todas = fotosUnicas(fotos)
  const usados = []
  return sequencia.map((post) => {
    if (!todas.length) return null
    const v = vagasDoPost(post.pecas)
    const lugares = lugaresDoPost(post, v)
    const tom = tomDe(post)
    const rnd = sorte(hashTexto(`m:${post.id ?? post.titulo ?? v.titulo}`))
    const cand = []
    for (const m of MODELOS) {
      if (!(m.etiqueta === 'todos' || m.etiqueta === nicho)) continue
      if (!m.lugares.some((l) => lugares.includes(l))) continue
      if (!vagaPreenchida(m, v)) continue
      const f = fotosDoModelo(m, todas, tom, rnd)
      if (f) cand.push({ m, ...f })
    }
    if (!cand.length) return null
    const bons = cand.filter((c) => !c.contrario)
    let lista = bons.length ? bons : cand
    const ultimos = usados.slice(-3)
    const semMes = lista.filter((c) => !usados.includes(c.m.id))
    const sem3 = lista.filter((c) => !ultimos.includes(c.m.id))
    lista = semMes.length ? semMes : sem3.length ? sem3 : lista
    const c = lista[Math.floor(rnd() * lista.length)]
    usados.push(c.m.id)
    return { id: c.m.id, fotos: c.fotos }
  })
}

// Carrossel com foto: capa, uma pagina de dentro para cada interna (null = a interna de hoje) e o fecho.
// paginas = total de páginas (artes/texto.js paginasDoCarrossel): as de dentro são paginas - 2.
export function modelosDoCarrossel(post, { nicho, fotos, paginas } = {}) {
  const todas = fotosUnicas(fotos)
  const nInternas = Math.max(0, (paginas ?? 2) - 2)
  const vazio = { capa: null, internas: Array(nInternas).fill(null), fecho: null }
  if (!todas.length) return vazio
  const tom = tomDe(post)
  const rnd = sorte(hashTexto(`c:${post.id ?? post.titulo ?? ''}`))
  const capa = escolherModelos([{ ...post, lugar: 'capa' }], { nicho, fotos: todas })[0]
  const daCapa = capa?.fotos ?? []
  const uma = (m) => {
    const s = sortearFoto(todas, tom, rnd, daCapa)
    return s ? { id: m, fotos: [s.foto.path] } : null
  }
  const internas = Array.from({ length: nInternas }, (_, i) => (i % 2 === 1 ? uma('m27') : null))
  const v = vagasDoPost(post.pecas)
  if (nInternas && nicho === NICHO_AUTOESTIMA) {
    const lista = MODELOS.filter((m) => m.lugares.includes('interna-lista') && (m.etiqueta === 'todos' || m.etiqueta === nicho) && vagaPreenchida(m, v))
    if (lista.length) internas[Math.floor(rnd() * nInternas)] = uma(lista[Math.floor(rnd() * lista.length)].id)
  }
  return { capa, internas, fecho: uma('m8') }
}

export { modeloPorId }
