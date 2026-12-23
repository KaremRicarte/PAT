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

const opostaAoTom = (k, tom) => (k === 'seria' && tom === 'leve') || (k === 'sorrindo' && tom === 'intimo')

// As fotos de um modelo, uma por vaga (vagas de expressão fixa primeiro), ou null se não der.
// contrario: a foto contradiz o tom do texto (só serve se não houver outro candidato).
// principal: a foto do post, que o modelo tem de usar (numa vaga da expressão dela, senão numa vaga 'qualquer').
// modelo.rosto: só fotos que mostram um rosto (semRosto = de costas, silhueta, só mãos ou sem pessoa).
function fotosDoModelo(modelo, fotos, tom, rnd, principal = null) {
  if (modelo.rosto && principal?.semRosto) return null
  const disp = modelo.rosto ? fotos.filter((f) => !f.semRosto) : [...fotos]
  const res = new Array(modelo.fotos.length)
  let contrario = false
  const tirar = (f) => disp.splice(disp.indexOf(f), 1)
  let ordem = modelo.fotos.map((k, i) => [k, i]).sort((a, b) => (a[0] === 'qualquer') - (b[0] === 'qualquer'))
  if (principal) {
    const vaga = ordem.find(([k]) => k === expressaoDe(principal)) ?? ordem.find(([k]) => k === 'qualquer')
    if (!vaga) return null
    // a foto do post já foi escolhida para o texto (e é a mesma em qualquer modelo): não conta como contrária
    tirar(principal); res[vaga[1]] = principal.path
    ordem = ordem.filter((x) => x !== vaga)
  }
  for (const [k, i] of ordem) {
    if (k !== 'qualquer') {
      const lista = disp.filter((f) => expressaoDe(f) === k)
      if (!lista.length) return null
      const f = lista[Math.floor(rnd() * lista.length)]
      tirar(f); res[i] = f.path
      // 32 (antes séria, hoje sorrindo) tem as duas expressões de propósito
      if (modelo.id !== 'm32' && opostaAoTom(k, tom)) contrario = true
    } else {
      const s = sortearFoto(disp, tom, rnd)
      if (!s) return null
      tirar(s.foto); res[i] = s.foto.path
      // sem a foto do post: vale a 1ª vaga; com ela, cada foto extra de expressão oposta ao tom também conta
      if (principal ? opostaAoTom(expressaoDe(s.foto), tom) : i === 0 && s.contrario) contrario = true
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
export const VAGA_MAX = Object.freeze({ antes: 45, hoje: 45 })

const vagaPreenchida = (modelo, v) => modelo.vagas.every((nome) => {
  if (nome === 'itens') return itensCabem(modelo, v.itens)
  if (!v[nome]) return false
  return !(nome in VAGA_MAX) || v[nome].length <= VAGA_MAX[nome]
})

function lugaresDoPost(post, v) {
  if (post.lugar === 'capa') return ['capa']
  // status do WhatsApp: sem adesivo de enquete nem caixinha
  if (post.lugar === 'status') return ['story']
  // story de enquete: só o modelo com espaço para o adesivo (a pergunta é desenhada na arte; as opções não); sem ele, a família
  if (post.lugar === 'story' && post.pecas?.enquete) return ['story-enquete']
  if (post.lugar === 'story') return ['story', ...(v.enquete ? ['story-enquete'] : []), ...(v.pergunta ? ['story-pergunta'] : [])]
  return []
}

// Um modelo (ou null) para cada post da sequência. post: { id, lugar: 'capa'|'story'|'status', tom, pecas, fotos? }.
// post.fotos (opcional): as fotos deste post ({ path, expressao }), a primeira é a foto do post e entra sempre na arte;
// sem elas, as `fotos` gerais. preferir: id do modelo que vence se servir (a arte do dia nas outras mídias do dia).
export function escolherModelos(sequencia, { nicho, fotos, preferir = null } = {}) {
  const gerais = fotosUnicas(fotos)
  const usados = []
  return sequencia.map((post) => {
    const proprias = Array.isArray(post.fotos)
    const todas = proprias ? fotosUnicas(post.fotos) : gerais
    const principal = proprias ? todas[0] ?? null : null
    if (!todas.length) return null
    const v = vagasDoPost(post.pecas)
    const lugares = lugaresDoPost(post, v)
    const tom = tomDe(post)
    const rnd = sorte(hashTexto(`m:${post.id ?? post.titulo ?? v.titulo}`))
    // arte única do feed com título afirmativo: a arte precisa mostrar a frase de apoio, senão fica só o título
    // sem a explicação; sem modelo que a mostre -> null (a família já mostra o gancho como apoio)
    const exigeApoio = post.lugar === 'capa' && post.formato === 'arte' && Boolean(v.legenda) && !/\?\s*$/.test(v.titulo)
    const cand = []
    for (const m of MODELOS) {
      if (exigeApoio && !m.apoio) continue
      if (!(m.etiqueta === 'todos' || m.etiqueta === nicho)) continue
      if (!m.lugares.some((l) => lugares.includes(l))) continue
      if (!vagaPreenchida(m, v)) continue
      const f = fotosDoModelo(m, todas, tom, rnd, principal)
      if (f) cand.push({ m, ...f })
    }
    if (!cand.length) return null
    const bons = cand.filter((c) => !c.contrario)
    let lista = bons.length ? bons : cand
    const ultimos = usados.slice(-3)
    const semMes = lista.filter((c) => !usados.includes(c.m.id))
    const sem3 = lista.filter((c) => !ultimos.includes(c.m.id))
    lista = semMes.length ? semMes : sem3.length ? sem3 : lista
    const pedido = preferir ? cand.find((x) => x.m.id === preferir) : null
    const c = pedido ?? lista[Math.floor(rnd() * lista.length)]
    usados.push(c.m.id)
    return { id: c.m.id, fotos: c.fotos }
  })
}

// Carrossel com foto: capa, uma pagina de dentro para cada interna (null = a interna de hoje) e o fecho.
// paginas = total de páginas (artes/texto.js paginasDoCarrossel): as de dentro são paginas - 2.
// evitar (paths): as fotos da capa já escolhida na sequência do mês; com ele, a capa não é escolhida aqui (capa: null).
export function modelosDoCarrossel(post, { nicho, fotos, paginas, evitar } = {}) {
  const todas = fotosUnicas(fotos)
  const nInternas = Math.max(0, (paginas ?? 2) - 2)
  const vazio = { capa: null, internas: Array(nInternas).fill(null), fecho: null }
  if (!todas.length) return vazio
  const tom = tomDe(post)
  const rnd = sorte(hashTexto(`c:${post.id ?? post.titulo ?? ''}`))
  const capa = evitar ? null : escolherModelos([{ ...post, lugar: 'capa' }], { nicho, fotos: todas })[0]
  const daCapa = evitar ?? capa?.fotos ?? []
  const uma = (m) => {
    const s = sortearFoto(todas, tom, rnd, daCapa)
    return s ? { id: m, fotos: [s.foto.path] } : null
  }
  const internas = Array.from({ length: nInternas }, (_, i) => (i % 2 === 1 ? uma('m27') : null))
  const v = vagasDoPost(post.pecas)
  const k = nInternas && nicho === NICHO_AUTOESTIMA ? paginaDaLista(post.pecas, v, nInternas) : -1
  if (k >= 0) {
    const lista = MODELOS.filter((m) => m.lugares.includes('interna-lista') && (m.etiqueta === 'todos' || m.etiqueta === nicho) && vagaPreenchida(m, v))
    if (lista.length) internas[k] = uma(lista[Math.floor(rnd() * lista.length)].id)
  }
  return { capa, internas, fecho: uma('m8') }
}

// A página de dentro (índice em internas) cujo bloco tem todos os itens numerados do post, ou -1.
// O modelo de lista (33, 35) só mostra os itens: ele entra no lugar dessa página (e nenhum texto de outra página se
// perde); se os itens estão espalhados em mais de uma página (ou não há lista), não há modelo de lista.
// Ordem das páginas de dentro = paginaDaVez (familia.js): gancho, um bloco do meio por página, convite.
function paginaDaLista(pecas, v, nInternas) {
  const todos = [...new Set(v.itens ?? [])]
  if (!todos.length) return -1
  const b = pecas?.blocos ?? {}
  const blocos = [b.gancho ?? '', ...(b.meios ?? []), ...(b.convite ? [b.convite] : [])].slice(0, nInternas)
  const k = blocos.findIndex((bloco) => {
    const deles = new Set(vagasDoPost({ meio: bloco }).itens ?? [])
    return todos.every((x) => deles.has(x))
  })
  return k
}

export { modeloPorId }
