// Regras da função trocar-post ("Gerar outro"), sem nenhuma API do Deno (o Vitest importa este arquivo).
// Escolhe o novo lugar com os modelos (gerarTroca) e pede o texto à IA na hora (spec §3.5); sem a IA, fica o modelo.
import type { Resposta } from '../admin-clientes/acoes.ts'
import type { Estrategia, Tom } from '../_shared/modelos/tipos.ts'
import { lerFrequencia } from '../_shared/modelos/tipos.ts'
import { RAMOS, ramoValido } from '../_shared/modelos/ramos/index.ts'
import type { Pacote, PostGerado } from '../_shared/modelos/gerar.ts'
import { gerarTroca, type Evitar } from '../_shared/modelos/troca.ts'
import { validarPost } from '../_shared/modelos/validar.ts'
import { daPastaDoCliente, fotoEnviadaParaOPost, fotosDoProduto } from '../_shared/ia/entrada.ts'
import { fotoDoLugar, type FotosInfo } from '../_shared/ia/imagens.ts'
import { escreverNaHora, type DepsNaHora, type InfoFoto } from '../_shared/ia/naHora.ts'
import { textosDoItem } from '../_shared/modelos/pacote.ts'
import { lerIdeia, type Ideia } from '../_shared/modelos/ideias.ts'
import { manterQuadro, manterQuadroNaLegenda } from '../_shared/ia/escrever.ts'

export type PostDoMes = {
  id: string, mes_id: string, data: string, rede: string, tipo: string, formato: string, horario: string,
  ordem: number, trocas: number, legenda: string, cliente_id: string, ano_mes: string, estrategia: string,
  produto_id: string | null, foto_path: string | null, sem_foto: boolean,
  // título que o cliente está reprovando (a IA não o repete)
  titulo?: string,
  // a ideia do banco que o post usa (null/ausente = não vem de ideia)
  ideia_id?: string | null,
}
// Texto de modelo: origem 'modelo' e ia_estado 'pulado' (a fila não reescreve uma troca pedida pelo cliente).
// Texto da IA: origem 'ia', 'pronto', e a foto da qual a IA escreveu fica no post (null = só texto).
export type CamposTroca = Pick<PostGerado, 'titulo' | 'legenda' | 'hashtags' | 'roteiro' | 'pilar' | 'produto_id' | 'preco_de' | 'preco_por' | 'ocasiao'> &
  { estado: 'gerado', foto_path: string | null, sem_foto: false, trocas: number, ideia_id: string | null, tom: PostGerado['tom'] } &
  ({ origem: 'modelo', ia_estado: 'pulado' } | { origem: 'ia', ia_estado: 'pronto' })

export type ProdutoTroca = Pacote['produtos'][number] & { fotos?: string[] | null, foto_path?: string | null }

export type DepsTroca = DepsNaHora & {
  cliente: () => Promise<{ id: string, situacao: string, senha_provisoria: boolean, ramo: string | null, frequencia?: string | null, teste?: boolean | null } | null>,
  post: (id: string) => Promise<PostDoMes | null>,
  trocasDoMes: (mesId: string) => Promise<number>,
  negocio: () => Promise<{ nome: string, insta: string | null, tom: Tom, horario: string, nicho?: string | null, siga_frase?: string | null } | null>,
  produtos: () => Promise<ProdutoTroca[]>,
  gravar: (id: string, campos: CamposTroca) => Promise<void>,
  // linhas de `ideias` cujos ids estão em meses.ideias, na ordem de meses.ideias (ativas ou não)
  ideiasDoMes: (mesId: string) => Promise<unknown[]>,
  // os posts do mês (o próprio incluído): a troca num mês com ideias não repete a ideia de outro dia nem o texto de outro post
  postsDoMes: (mesId: string) => Promise<{ id: string, data: string, rede: string, tipo: string, legenda: string, ideia_id: string | null }[]>,
}

export const LIMITE_TROCAS = 10
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const r = (status: number, erro: string): Resposta => ({ status, corpo: { erro } })
// Post de outro cliente responde igual a post inexistente, para não revelar que o id existe.
const NAO_ACHEI = r(404, 'Post não encontrado.')

// Por que o cliente reprovou o post (pesquisa do "Gerar outro"). Inválido = null: a troca segue como sempre.
export type Motivo = 'incompleta' | 'imagem' | 'nicho' | 'outro'
const MOTIVOS: readonly string[] = ['incompleta', 'imagem', 'nicho', 'outro']
const MAX_DETALHE = 300

export function lerMotivo(entrada: unknown): { motivo: Motivo, detalhe: string | null } | null {
  if (!entrada || typeof entrada !== 'object') return null
  const { motivo, detalhe } = entrada as Record<string, unknown>
  if (typeof motivo !== 'string' || !MOTIVOS.includes(motivo)) return null
  // o comentário só existe em "outro"
  const texto = motivo === 'outro' && typeof detalhe === 'string' ? detalhe.trim().slice(0, MAX_DETALHE) : ''
  return { motivo: motivo as Motivo, detalhe: texto || null }
}

// O comentário do cliente vai numa linha só e sem aspas duplas: não fecha as aspas da frase nem abre outro bloco no prompt.
const limparDetalhe = (t: string) => t.replace(/\s+/g, ' ').replace(/"/g, "'").trim()

// A frase que a IA recebe sobre o motivo.
export function textoDoMotivo(m: { motivo: Motivo, detalhe: string | null }, comFoto = true): string {
  switch (m.motivo) {
    case 'incompleta':
      return 'O cliente reprovou o texto anterior porque a mensagem ficou incompleta ou confusa: o título e o gancho precisam ter sentido completo sozinhos (a afirmação e o porquê).'
    case 'imagem':
      return comFoto
        ? 'O cliente reprovou o post anterior porque a imagem não combinava com a mensagem: escreva um texto que combine com a foto deste post.'
        : 'O cliente reprovou o post anterior porque a imagem não combinava com a mensagem: escreva um texto que funcione bem mesmo sem depender da imagem.'
    case 'nicho':
      return 'O cliente reprovou o post anterior porque o assunto estava fora do nicho do perfil: escolha um ângulo claramente dentro do nicho.'
    default:
      return m.detalhe ? `O cliente reprovou o post anterior. Comentário dele: "${limparDetalhe(m.detalhe)}"` : 'O cliente reprovou o post anterior sem dizer o motivo.'
  }
}

export async function trocarPostDoCliente(entrada: unknown, deps: DepsTroca): Promise<Resposta> {
  const cliente = await deps.cliente()
  if (!cliente || cliente.situacao !== 'ativo' || cliente.senha_provisoria) {
    return r(403, 'Seu acesso não permite trocar posts.')
  }
  if (!ramoValido(cliente.ramo)) return r(400, 'Seu ramo ainda não foi definido. Fale com a administração.')

  const motivo = lerMotivo(entrada)
  const id = (entrada && typeof entrada === 'object' ? entrada as Record<string, unknown> : {}).post_id
  if (typeof id !== 'string' || !UUID.test(id)) return NAO_ACHEI
  const post = await deps.post(id)
  if (!post || post.cliente_id !== cliente.id) return NAO_ACHEI

  // conta de teste (painel do admin) troca sem limite
  if (!cliente.teste && (await deps.trocasDoMes(post.mes_id)) >= LIMITE_TROCAS) {
    return r(429, `Você já usou as ${LIMITE_TROCAS} trocas deste mês.`)
  }

  const [negocio, produtos, linhasIdeias] = await Promise.all([deps.negocio(), deps.produtos(), deps.ideiasDoMes(post.mes_id)])
  if (!negocio || !produtos.length) return r(400, 'Complete o cadastro do seu negócio antes.')
  // as ideias do mês, na ordem em que o mês as usou (o mês regerado bate com o que o cliente viu)
  const ideias = linhasIdeias.map(lerIdeia).filter((i): i is Ideia => i !== null)

  // O pacote usa o mês inteiro; gerarTroca acha o lugar do post mesmo se o mês foi gerado a partir do meio.
  const pacote: Pacote = {
    ramo: cliente.ramo, estrategia: post.estrategia as Estrategia, anoMes: post.ano_mes, inicio: `${post.ano_mes}-01`,
    negocio, produtos, frequencia: lerFrequencia(cliente.frequencia), ...(ideias.length ? { ideias } : {}),
  }
  const alvo = {
    data: post.data, rede: post.rede, tipo: post.tipo, formato: post.formato, horario: post.horario,
    ordem: post.ordem, legenda: post.legenda,
  } as Pick<PostGerado, 'data' | 'rede' | 'tipo' | 'formato' | 'horario' | 'ordem' | 'legenda'>
  // Mês com ideias (spec, regra 3): a troca oferece uma ideia nova da lista, não a de outro dia do mês,
  // nem o texto de outro post da mesma rede e tipo. Sem ideias, a troca segue como sempre.
  let evitar: Evitar = {}
  if (ideias.length) {
    const outros = (await deps.postsDoMes(post.mes_id)).filter((x) => x.id !== post.id)
    evitar = {
      ideias: outros.filter((x) => x.data !== post.data && x.ideia_id).map((x) => x.ideia_id!),
      legendas: outros.filter((x) => x.rede === post.rede && x.tipo === post.tipo).map((x) => x.legenda),
    }
  }
  // motivo "nicho": a ideia reprovada não volta, mesmo que o mês não tenha lista de ideias
  if (motivo?.motivo === 'nicho' && post.ideia_id) evitar = { ...evitar, ideias: [...(evitar.ideias ?? []), post.ideia_id] }
  const novo = gerarTroca(pacote, alvo, post.trocas + 1, evitar)
  // Nenhum texto que o cliente ainda não viu: não grava e não conta a troca.
  if (!novo) return r(422, 'Não encontrei outro texto diferente para este post. Você pode usar "Só descartar".')
  // Criadora: o nicho digitado também é texto do cliente (o "Siga ... sobre <nicho>" não pode ser barrado)
  const nicho = RAMOS[cliente.ramo].id === 'criadora' ? negocio.nicho?.trim() ?? '' : ''
  const doCliente = [negocio.nome, ...(nicho ? [nicho] : []), ...(negocio.siga_frase?.trim() ? [negocio.siga_frase.trim()] : []), ...produtos.flatMap(textosDoItem)]
  const problemas = validarPost(novo, RAMOS[cliente.ramo], doCliente)
  if (problemas.length) {
    console.error('trocar-post: validação recusou o post', cliente.id, post.id, problemas)
    return r(500, 'Não foi possível gerar outro post.')
  }

  const modelo: CamposTroca = {
    titulo: novo.titulo, legenda: novo.legenda, hashtags: novo.hashtags, roteiro: novo.roteiro,
    pilar: novo.pilar, produto_id: novo.produto_id, preco_de: novo.preco_de, preco_por: novo.preco_por, ocasiao: novo.ocasiao,
    // sem a IA também fica a foto que o cliente escolheu, se o serviço do lugar não mudou (como no texto da IA)
    estado: 'gerado', foto_path: fotoEscolhida(cliente.id, post, novo), sem_foto: false, trocas: post.trocas + 1, origem: 'modelo', ia_estado: 'pulado',
    ideia_id: novo.ideia_id ?? null, tom: novo.tom,
  }
  // story com a pergunta aprovada do banco: o texto fica como está, sem gastar IA
  const daIA = novo.enquete_do_banco ? null : await textoDaIA(deps, cliente.id, cliente.ramo, post, novo, negocio, produtos, motivo)
  const campos: CamposTroca = daIA
    ? {
      ...modelo, ...daIA.campos, foto_path: daIA.fotoPath, origem: 'ia', ia_estado: 'pronto',
      // post de ideia com quadro: o título da IA mantém o quadro na frente (ou, se não coube, na 1ª linha da legenda)
      titulo: novo.ideia_id ? manterQuadro(novo.titulo, daIA.campos.titulo) : daIA.campos.titulo,
      legenda: novo.ideia_id ? manterQuadroNaLegenda(novo.legenda, daIA.campos.legenda) : daIA.campos.legenda,
    }
    : modelo
  await deps.gravar(post.id, campos)
  const { cliente_id: _c, ano_mes: _a, estrategia: _e, ...lugar } = post
  return { status: 200, corpo: { post: { ...lugar, ...campos } } }
}

// A foto que o cliente escolheu no post vale no novo texto se o serviço do lugar não mudou (só da pasta dele).
function fotoEscolhida(clienteId: string, post: PostDoMes, novo: PostGerado): string | null {
  const mesmoServico = (post.produto_id ?? null) === (novo.produto_id ?? null)
  return !post.sem_foto && mesmoServico && post.foto_path && daPastaDoCliente(clienteId)(post.foto_path) ? post.foto_path : null
}

// O texto da IA para o novo lugar (mesmo serviço e preço que o modelo escolheu); null = fica o modelo.
// Foto: a que o cliente escolheu no post, se o serviço do lugar não mudou; senão a do serviço (fotoDoLugar,
// pulando as reprovadas). Só fotos da pasta do cliente.
async function textoDaIA(
  deps: DepsTroca, clienteId: string, ramo: string, post: PostDoMes, novo: PostGerado,
  negocio: Pacote['negocio'], produtos: ProdutoTroca[], motivo: { motivo: Motivo, detalhe: string | null } | null,
) {
  if (!deps.chamar) return null
  try {
    const doCliente = daPastaDoCliente(clienteId)
    const comFotos = produtos.map((p) => ({ id: p.id, fotos: fotosDoProduto(p).filter(doCliente) }))
    const escolhida = fotoEscolhida(clienteId, post, novo)
    const servico = novo.produto_id ? comFotos.find((p) => p.id === novo.produto_id) : null
    const candidatas = escolhida ? [escolhida] : servico?.fotos ?? []
    const info: Record<string, InfoFoto> = candidatas.length ? await deps.fotosInfo(candidatas) : {}
    const fotosInfo: FotosInfo = Object.fromEntries(Object.entries(info).map(([p, i]) => [p, { serve: i.serve ?? undefined }]))
    const path = fotoDoLugar({ post: { produto_id: novo.produto_id, foto_path: escolhida, ordem: post.ordem, data: post.data }, produtos: comFotos, fotosInfo })
    return await escreverNaHora(deps, {
      clienteId,
      dados: { ramo, estrategia: post.estrategia as Estrategia, negocio, produtos },
      // com motivo, o título reprovado vai como "título a evitar" (o mesmo caminho do Refazer)
      post: motivo && post.titulo ? { ...novo, titulo_anterior: post.titulo } : novo,
      motivo: motivo ? textoDoMotivo(motivo, Boolean(path)) : null,
      // foto enviada para o post: a descrição guardada pode ser da foto anterior, então vai só a imagem
      foto: path ? { path, descricao: fotoEnviadaParaOPost(clienteId, path) ? null : info[path]?.descricao ?? null } : null,
    })
  } catch (e) {
    console.error('trocar-post: IA falhou, fica o modelo', clienteId, post.id, e)
    return null
  }
}
