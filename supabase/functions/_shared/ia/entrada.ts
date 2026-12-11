// Monta a EntradaPost (o que a IA recebe para escrever um post) a partir dos dados do banco, e as regras de foto
// que a fila (melhorar-posts) e as ações na hora (trocar-post, reescrever-post) compartilham. Puro: o Vitest importa.
import type { Estrategia, Pilar, Rede, Tom } from '../modelos/tipos.ts'
import type { Ocasiao, PostGerado } from '../modelos/gerar.ts'
import type { EntradaPost } from './escrever.ts'
import { pacoteAtivo, resumoDoItem, textosDoItem } from '../modelos/pacote.ts'

// descrição usada quando a foto ainda não foi descrita (a imagem vai anexada mesmo assim)
export const SEM_DESCRICAO = 'Veja a foto anexada.'

// caminho sem '..', '.' nem partes vazias
export const caminhoSeguro = (p: string) => !p.split('/').some((s) => s === '..' || s === '.' || s === '')

// só fotos da pasta do cliente vão para a IA ou para o post
export const daPastaDoCliente = (clienteId: string) => (p: string) => p.startsWith(`${clienteId}/`) && caminhoSeguro(p)

// Foto enviada para um post ("Trocar imagem" > "Enviar outra foto"): fica sempre no mesmo caminho
// ({uid}/posts/{id}.jpg), então a descrição guardada em fotos_ia pode ser da foto anterior.
export const fotoEnviadaParaOPost = (clienteId: string, path: string) => path.startsWith(`${clienteId}/posts/`)

// Imagem de banco, ilustrativa ou gerada ({uid}/banco/...): não é do negócio, o redator não pode apresentá-la como dele.
// Criadora: a foto do post é uma cópia do banco de modelos do cliente; ela vai no post, mas não é enviada à IA.
export const fotoDeModeloDaCriadora = (ramo: string, clienteId: string, path: string) => ramo === 'criadora' && path.startsWith(`${clienteId}/banco/`)
export const fotoIlustrativa = (clienteId: string, path: string) => path.startsWith(`${clienteId}/banco/`)

// numeric do Postgres pode chegar como texto
export const numero = (v: number | string | null | undefined): number | null => {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

// Mesma regra de fotosDoProduto (imagens.ts / situacao.js).
export const fotosDoProduto = (p: { fotos?: string[] | null, foto_path?: string | null }): string[] =>
  (p.fotos?.length ? p.fotos : p.foto_path ? [p.foto_path] : [])

export type DadosDoCliente = {
  ramo: string,
  estrategia: Estrategia,
  // nicho: o assunto digitado pela criadora (vai para a IA como "Nicho do perfil")
  negocio: { nome: string, insta: string | null, tom: Tom, nicho?: string | null, siga_frase?: string | null },
  // todos os serviços do cliente (os textos dele não contam nas checagens)
  // pacote: detalhes do pacote de viagem (Turismo), como vêm do banco
  produtos: { id: string, nome: string, descricao: string | null, pacote?: unknown, ocultar_preco?: boolean | null }[],
}
export type LugarDoPost = {
  data: string, rede: Rede, tipo: PostGerado['tipo'], formato: PostGerado['formato'], pilar: Pilar,
  titulo: string, legenda: string, produto_id: string | null,
  preco_de: number | string | null, preco_por: number | string | null,
  ocasiao?: Ocasiao | null,
  // título de antes do "Refazer" (a IA não repete)
  titulo_anterior?: string | null,
}

export function montarEntradaPost(
  c: DadosDoCliente, post: LugarDoPost, foto: { url: string, descricao: string, ilustrativa?: boolean } | null,
  fotoDeModelo = false, motivo: string | null = null,
): EntradaPost {
  const produto = post.produto_id ? c.produtos.find((p) => p.id === post.produto_id) ?? null : null
  const nichoDaCriadora = c.ramo === 'criadora' ? c.negocio.nicho?.trim() || null : null
  return {
    ramo: c.ramo,
    negocio: { nome: c.negocio.nome, insta: c.negocio.insta, tom: c.negocio.tom, nicho: c.negocio.nicho ?? null },
    estrategia: c.estrategia,
    lugar: {
      data: post.data, rede: post.rede, tipo: post.tipo, formato: post.formato, pilar: post.pilar,
      preco_de: numero(post.preco_de), preco_por: numero(post.preco_por), ocasiao: post.ocasiao ?? null,
    },
    produto: produto
      ? { nome: produto.nome, descricao: produto.descricao,
        // pacote de viagem (Turismo): o resumo, com as condições do preço só quando o post tem preço
        pacote: resumoDoItem(c.ramo, produto.pacote, numero(post.preco_por) != null),
        // Turismo: "Entrar em contato para as condições" (sem valor nos posts)
        contato: c.ramo === 'turismo' && Boolean(produto.ocultar_preco) && pacoteAtivo(produto.pacote) != null }
      : null,
    foto,
    ...(fotoDeModelo && !foto ? { fotoDeModelo: true } : {}),
    textoModelo: [post.titulo, post.legenda].filter(Boolean).join('\n\n'),
    evitar: post.titulo_anterior ?? null,
    ...(motivo ? { motivo } : {}),
    // mesmos textos do cliente de gerar-mes (o que ele escreveu não conta nas checagens)
    // criadora: o nicho também é texto dela (como no gerar-mes)
    textosDoCliente: [c.negocio.nome, ...(nichoDaCriadora ? [nichoDaCriadora] : []), ...c.produtos.flatMap(textosDoItem)],
  }
}
