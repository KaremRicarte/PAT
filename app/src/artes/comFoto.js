// Qual modelo com foto (artes/modelos) cada página da arte de um post usa, escolhido entre os posts do mês.
// Puro (sem canvas): imagens.js carrega as fotos dos caminhos devolvidos e desenho.js desenha.
import { pecasDaArte, fotosParaModelos } from '../cliente/situacao.js'
import { postDoDia, postDaFotoDoDia, sequenciaDosDias, sorte, hashTexto } from './familia.js'
import { escolherModelos } from './modelos/escolha.js'
import { nichoDoCliente } from './modelos/catalogo.js'
import { estiloDoRamo } from './looks.js'

// Fotos da montagem do vídeo da criadora (paths): a foto do dia primeiro e mais 2 do banco do nicho, de expressão
// que combina com o tom (sorteio com semente: o mesmo post, as mesmas fotos). Sem foto do banco: só a do post.
export function fotosDaMontagem(post, { negocio, produtos, ramo, fotosInfo }) {
  const todas = fotosParaModelos(post, produtos ?? [], ramo, fotosInfo, nichoDoCliente(ramo, negocio))
  if (!todas.length) return []
  const [principal, ...resto] = todas
  const combinam = post.tom === 'intimo' ? ['seria', 'neutra'] : ['sorrindo', 'neutra']
  const boas = resto.filter((f) => combinam.includes(f.expressao ?? 'neutra'))
  const rnd = sorte(hashTexto(`v:${post.id ?? post.titulo ?? ''}`))
  const lista = (boas.length >= 2 ? boas : resto).map((f) => [rnd(), f.path]).sort((a, b) => a[0] - b[0]).map((x) => x[1])
  return [principal.path, ...lista.slice(0, 2)]
}

// Onde a arte do post entra: 'capa' (feed e 1ª página do carrossel), 'story', 'status' ou null (fica como hoje).
// Enquete e caixinha do story saem das vagas do texto (escolha.js). Vídeo e capa de vídeo ficam como hoje; post com
// preço (ou cartão do pacote) segue a composição de preço; post de data especial no feed tem a faixa da data no alto.
export function lugarDoPost(post, pecas) {
  if (pecas?.preco || pecas?.pacote) return null
  if (post.tipo === 'feed') return pecas?.ocasiao && post.formato !== 'carrossel' ? null : 'capa'
  if (post.tipo === 'stories') return 'story'
  if (post.tipo === 'status') return 'status'
  return null
}

// Um modelo por página ({ id, fotos: paths } ou null = a família de hoje), `paginas` = total de páginas da arte.
// A capa sai da sequência do mês (sem repetir o modelo no mês); as outras páginas ficam sem foto (null).
export function modelosDoPost(post, { negocio, produtos, ramo, fotosInfo, posts }, paginas = 1) {
  const lista = Array(paginas).fill(null)
  // perfil do PAT: estilo próprio (artes/pat.js), sem os modelos com foto dos outros ramos
  if (['pat', 'robusto'].includes(estiloDoRamo(ramo?.id ?? ramo))) return lista
  const nicho = nichoDoCliente(ramo, negocio)
  const itens = produtos ?? []
  const item = (p) => {
    const pecas = pecasDaArte(p, negocio, ramo, itens)
    const lugar = lugarDoPost(p, pecas)
    return { id: p.id, titulo: p.titulo, tom: p.tom, formato: p.formato, lugar, pecas, fotos: lugar ? fotosParaModelos(postDaFotoDoDia(p, posts ?? []), itens, ramo, fotosInfo, nicho) : [] }
  }
  // vídeo, preço, data especial no feed ou sem foto: nem passa pelo mês
  const meu = item(post)
  if (!meu.lugar || !meu.fotos.length) return lista
  // a arte do dia: o modelo sai da sequência dos dias (a grade do feed) pela arte principal do dia; as outras mídias
  // do dia usam o mesmo modelo, se ele servir para a mídia (senão, outro com a mesma foto)
  const dia = postDoDia(post, posts ?? [])
  const seq = sequenciaDosDias(post, posts ?? []).map((p) => (p.id === post.id ? meu : item(p)))
  const i = seq.findIndex((x) => x.id === dia.id)
  const doDia = escolherModelos(seq, { nicho })[i] ?? null
  lista[0] = dia.id === post.id || !doDia ? doDia : escolherModelos([meu], { nicho, preferir: doDia.id })[0]
  // carrossel: foto só na capa; as páginas de dentro e o fecho ficam sem foto (pedido da Karem em 2026-12-09:
  // foto em todas as páginas deixa a arte poluída)
  return lista
}
