// Escolha da imagem do post (Etapa 4A, spec §3.3, §3.4 e §7 itens 9, 10, 14, 17, 18). Puro: tudo o que vem de fora
// (banco, Pexels, Pixabay, a IA que olha as candidatas) entra em `deps`; aqui só ficam as regras.
import type { Palavras } from './palavras.ts'
import { indiceDoRevezamento } from '../modelos/revezamento.ts'

export { indiceDoRevezamento }

export type FotosInfo = Record<string, { serve?: boolean } | undefined>
type Produto = { id: string, fotos?: string[] | null, foto_path?: string | null }

// Mesma regra de fotosDoProduto em app/src/cliente/situacao.js (mantenha as duas iguais; aqui não dá para importar app/).
const fotosDoProduto = (p: Produto): string[] => (p.fotos?.length ? p.fotos : p.foto_path ? [p.foto_path] : [])

// Foto de um post de serviço: a escolhida pelo cliente vence; senão revezam as fotos do serviço (indiceDoRevezamento,
// como fotoDoPost em situacao.js), pulando as reprovadas (serve === false). Post sem serviço -> null (vai para escolherImagemGeral).
export function fotoDoLugar(a: {
  post: { produto_id?: string | null, foto_path?: string | null, ordem?: number | null, data?: string | null },
  produtos: Produto[], fotosInfo: FotosInfo,
}): string | null {
  const { post, produtos, fotosInfo } = a
  if (post.foto_path) return post.foto_path
  const produto = post.produto_id ? produtos.find((p) => p.id === post.produto_id) : null
  if (!produto) return null
  const f = fotosDoProduto(produto).filter((p) => fotosInfo[p]?.serve !== false)
  return f.length ? f[indiceDoRevezamento(post.ordem, post.data, f.length)] : null
}

export type Origem = 'cliente' | 'banco' | 'pexels' | 'pixabay' | 'gerada'
export type Candidata = { id: string, descricao?: string, url?: string }
export type Externa = { id: string, url: string, autor: string, descricao?: string }
// Expressão da pessoa na foto (null/ausente = ainda não descrita, vale como neutra) e nicho (só no banco da criadora).
export type ExpressaoFoto = 'sorrindo' | 'seria' | 'neutra'
export type FotoDoBanco = { path: string, descricao: string, serve?: boolean, expressao?: ExpressaoFoto | null, nicho?: string | null }
export type FotoDoCliente = { path: string, descricao: string, serve: boolean, doNegocio?: boolean }

export type DepsImagens = {
  // A IA vendo as candidatas e escolhendo pelo tema: devolve o id ou null (nenhuma serve).
  escolher: (candidatas: Candidata[], tema: string) => Promise<string | null>,
  // `nicho` só vai para a criadora (o banco dela é dividido por nicho); os outros ramos chamam só com o ramo.
  bancoDoRamo: (ramo: string, nicho?: string) => Promise<FotoDoBanco[]>,
  // Caminhos do banco que este cliente já recebeu desde `desdeISO` (AAAA-MM-DD).
  usadasPeloCliente: (clienteId: string, desdeISO: string) => Promise<string[]>,
  buscarPexels: (tema: string, idioma?: 'pt' | 'en') => Promise<Externa[]>,
  buscarPixabay: (tema: string, idioma?: 'pt' | 'en') => Promise<Externa[]>,
  // Ids já usados por QUALQUER cliente (fotos externas não se repetem entre clientes).
  idsUsados: (fonte: 'pexels' | 'pixabay') => Promise<string[]>,
  // Palavras-chave (pt e en) e prompt de imagem para o tema; null = a IA não respondeu (busca pelo tema e não gera).
  palavras: (tema: string) => Promise<Palavras | null>,
  // Gera a imagem (fal.ai); null = sem chave ou falhou.
  gerar: ((prompt: string, formato: 'feed' | 'vertical') => Promise<{ id: string, url: string } | null>) | null,
  // R$ que restam da cota do cliente no mês; null = sem limite.
  restanteNoMes: (clienteId: string) => Promise<number | null>,
}

export type ImagemEscolhida = {
  path: string, origem: Origem, descricao: string, externo?: { id: string, autor: string, url: string },
  // só foto do banco da criadora: a cópia do cliente guarda os dois (o app escolhe fotos extras por expressão)
  expressao?: ExpressaoFoto, nicho?: string,
}

const DIAS_SEM_REPETIR = 90

function desde(hoje: Date | string, dias: number): string {
  const d = new Date(typeof hoje === 'string' ? `${hoje.slice(0, 10)}T12:00:00Z` : hoje)
  d.setUTCDate(d.getUTCDate() - dias)
  return d.toISOString().slice(0, 10)
}

// Hash simples (FNV-1a), o mesmo de hashTexto em app/src/artes/familia.js: a escolha é sempre a mesma para o mesmo post.
function hash(s: string): number {
  let h = 2166136261
  for (const ch of s) { h ^= ch.codePointAt(0)!; h = Math.imul(h, 16777619) }
  return h >>> 0
}

// Foto da criadora, por regra (sem a IA): expressão × tom. Intimo -> seria, depois neutra, e sorrindo só se não houver
// outra; leve -> o inverso. Dentro do grupo, a ordem vem do post (mesmo post, mesma foto; posts diferentes, fotos
// diferentes). `reservar` evita que dois posts do mesmo lote peguem a mesma foto enquanto sobram outras.
export function escolherPorExpressao(livres: FotoDoBanco[], a: {
  tom?: 'leve' | 'intimo' | null, postId: string, reservar?: (path: string) => boolean,
}): FotoDoBanco | null {
  const ordemDeGrupos: ExpressaoFoto[] = a.tom === 'intimo' ? ['seria', 'neutra', 'sorrindo'] : ['sorrindo', 'neutra', 'seria']
  const rank = (f: FotoDoBanco) => ordemDeGrupos.indexOf(f.expressao ?? 'neutra')
  const ordenadas = [...livres].sort((x, y) => rank(x) - rank(y)
    || hash(`${a.postId}|${x.path}`) - hash(`${a.postId}|${y.path}`) || x.path.localeCompare(y.path))
  if (!ordenadas.length) return null
  return (a.reservar ? ordenadas.find((f) => a.reservar!(f.path)) : null) ?? ordenadas[0]
}

// Banco do nicho da criadora, por regra (sem IA): foto livre do nicho (reprovadas e as usadas pelo cliente nos últimos
// 90 dias ficam de fora) escolhida por expressão × tom. null = sem nicho ou sem foto livre.
// Com `ultimoUso` (repetir): sem foto livre, repete a do nicho usada há mais tempo (o app a desenha com outro corte e filtro).
export async function escolherDoBancoDoNicho(deps: Pick<DepsImagens, 'bancoDoRamo' | 'usadasPeloCliente'> & {
  ultimoUso?: (clienteId: string, paths: string[]) => Promise<Record<string, string>>,
}, a: {
  clienteId: string, ramo: string, temaDoPost: string, hoje: Date | string,
  nicho?: string | null, tom?: 'leve' | 'intimo' | null, postId?: string, reservar?: (path: string) => boolean,
}): Promise<ImagemEscolhida | null> {
  if (!a.nicho) return null
  const doNicho = (await deps.bancoDoRamo(a.ramo, a.nicho)).filter((f) => f.serve !== false && f.nicho === a.nicho)
  if (!doNicho.length) return null
  const usadas = new Set(await deps.usadasPeloCliente(a.clienteId, desde(a.hoje, DIAS_SEM_REPETIR)))
  let f = escolherPorExpressao(doNicho.filter((x) => !usadas.has(x.path)), { tom: a.tom, postId: a.postId ?? a.temaDoPost, reservar: a.reservar })
  if (!f && deps.ultimoUso) f = await repetirDoNicho(deps.ultimoUso, doNicho, a)
  return f ? { path: f.path, origem: 'banco', descricao: f.descricao, ...(f.expressao ? { expressao: f.expressao } : {}), nicho: a.nicho } : null
}

// Todas usadas: a de expressão certa usada há mais tempo (nunca usada primeiro); empate pela semente do post.
async function repetirDoNicho(
  ultimoUso: (clienteId: string, paths: string[]) => Promise<Record<string, string>>, doNicho: FotoDoBanco[],
  a: { clienteId: string, tom?: 'leve' | 'intimo' | null, postId?: string, temaDoPost: string, reservar?: (path: string) => boolean },
): Promise<FotoDoBanco | null> {
  const uso = await ultimoUso(a.clienteId, doNicho.map((f) => f.path)).catch(() => ({} as Record<string, string>))
  const ordemDeGrupos: ExpressaoFoto[] = a.tom === 'intimo' ? ['seria', 'neutra', 'sorrindo'] : ['sorrindo', 'neutra', 'seria']
  const rank = (f: FotoDoBanco) => ordemDeGrupos.indexOf(f.expressao ?? 'neutra')
  const semente = a.postId ?? a.temaDoPost
  const ordenadas = [...doNicho].sort((x, y) => rank(x) - rank(y) || (uso[x.path] ?? '').localeCompare(uso[y.path] ?? '')
    || hash(`${semente}|${x.path}`) - hash(`${semente}|${y.path}`) || x.path.localeCompare(y.path))
  if (!ordenadas.length) return null
  return (a.reservar ? ordenadas.find((f) => a.reservar!(f.path)) : null) ?? ordenadas[0]
}

// Ordem (spec §7 item 18): fotos do cliente -> banco próprio do ramo -> Pexels -> Pixabay (por palavras-chave, pt e
// depois en) -> imagem gerada -> null (só texto). Post de aproximação: as Minhas fotos (do negócio) vêm primeiro.
export async function escolherImagemGeral(deps: DepsImagens, a: {
  clienteId: string, ramo: string, temaDoPost: string, fotosDoCliente: FotoDoCliente[], hoje: Date | string,
  aproximacao?: boolean, formato: 'feed' | 'vertical',
  // criadora: nicho do cliente (normalizado), tom do post e id do post (semente) para a escolha por regra
  nicho?: string | null, tom?: 'leve' | 'intimo' | null, postId?: string, reservar?: (path: string) => boolean,
}): Promise<ImagemEscolhida | null> {
  const { clienteId, ramo, temaDoPost: tema } = a

  // Criadora: a foto sai do banco do nicho dela, por regra, sem gastar a IA. Sem foto livre (ou sem nicho), segue a
  // ordem de hoje; o banco de outro nicho nunca entra.
  const daCriadora = ramo === 'criadora'
  if (daCriadora) {
    const f = await escolherDoBancoDoNicho(deps, a)
    if (f) return f
  }

  let doCliente = a.fotosDoCliente.filter((f) => f.serve !== false)
  let temaCliente = tema
  if (a.aproximacao) {
    doCliente = [...doCliente.filter((f) => f.doNegocio), ...doCliente.filter((f) => !f.doNegocio)]
      .map((f) => (f.doNegocio ? { ...f, descricao: `Foto do próprio negócio: ${f.descricao}` } : f))
    temaCliente = `${tema} (post de aproximação: prefira uma foto do próprio negócio)`
  }
  if (doCliente.length) {
    const id = await deps.escolher(doCliente.map((f) => ({ id: f.path, descricao: f.descricao })), temaCliente)
    const f = doCliente.find((x) => x.path === id)
    if (f) return { path: f.path, origem: 'cliente', descricao: f.descricao }
  }

  // criadora sem nicho não usa o banco (misturaria nichos); com nicho, o banco já foi olhado acima e não tinha foto livre
  const banco = daCriadora ? [] : (await deps.bancoDoRamo(ramo)).filter((f) => f.serve !== false)
  if (banco.length) {
    const usadas = new Set(await deps.usadasPeloCliente(clienteId, desde(a.hoje, DIAS_SEM_REPETIR)))
    const livres = banco.filter((f) => !usadas.has(f.path))
    if (livres.length) {
      const id = await deps.escolher(livres.map((f) => ({ id: f.path, descricao: f.descricao })), tema)
      const f = livres.find((x) => x.path === id)
      if (f) return { path: f.path, origem: 'banco', descricao: f.descricao }
    }
  }

  const palavras = await deps.palavras(tema)
  const termos: [string, 'pt' | 'en'][] = palavras ? [[palavras.busca_pt, 'pt'], [palavras.busca_en, 'en']] : [[tema, 'pt']]
  for (const [fonte, buscar] of [['pexels', deps.buscarPexels], ['pixabay', deps.buscarPixabay]] as const) {
    const usados = new Set(await deps.idsUsados(fonte))
    let novas: Externa[] = []
    for (const [termo, idioma] of termos) {
      novas = (await buscar(termo, idioma)).filter((f) => !usados.has(f.id))
      if (novas.length) break
    }
    if (!novas.length) continue
    const id = await deps.escolher(novas.map((f) => ({ id: f.id, url: f.url, descricao: f.descricao })), tema)
    const f = novas.find((x) => x.id === id)
    if (f) return { path: f.url, origem: fonte, descricao: f.descricao ?? tema, externo: { id: f.id, autor: f.autor, url: f.url } }
  }

  if (!palavras || !deps.gerar) return null
  try {
    const restante = await deps.restanteNoMes(clienteId)
    if (restante !== null && restante <= 0) return null
  } catch (e) {
    // sem saber o restante da cota, não gera (o limite protege o custo)
    console.error('imagens: não consegui ler o restante da cota', e)
    return null
  }
  const g = await deps.gerar(palavras.prompt_imagem, a.formato)
  if (!g) return null
  return { path: g.url, origem: 'gerada', descricao: palavras.prompt_imagem, externo: { id: g.id, autor: '', url: g.url } }
}

// Tema curto em português para a busca: o título sem emojis nem pontuação, até 7 palavras; sem título, o pilar.
export function temaDaImagem(post: { titulo?: string | null, pilar?: string | null }): string {
  const palavras = (post.titulo ?? '').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean)
  const corte = palavras.slice(0, 7)
  return corte.length ? corte.join(' ') : (post.pilar ?? '')
}
