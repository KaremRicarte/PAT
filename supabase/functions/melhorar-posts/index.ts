// Função melhorar-posts: a fila da IA em segundo plano (Etapa 4A). Chamada pelo pg_cron a cada minuto e pelas
// "cutucadas" de gerar-mes, refazer-posts e trocar-estrategia. Não tem usuário: só aceita quem traz o cabeçalho
// x-melhorar-secret igual ao segredo MELHORAR_POSTS_SECRET (no Vault: melhorar_posts_secret); qualquer outro -> 401.
// Responde na hora (202) e trabalha em segundo plano por até ~110 s, pegando até 6 posts por vez.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { hojeEmSaoPaulo } from '../_shared/modelos/calendario.ts'
import {
  restanteNoMes, copiarDoBanco, copiarExterna, criarBuscarPexels, criarBuscarPixabay, criarChamarIA, criarGerarImagem,
  registrarUso, TEMPO_FILA_MS, urlAssinada,
} from '../_shared/ia/adaptadores.ts'
import { melhorarUmPost, processarFila, type Contexto, type DepsMelhorar, type PostDaFila } from './acoes.ts'

declare const EdgeRuntime: { waitUntil?: (p: Promise<unknown>) => void } | undefined

const responder = (status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } })

const URL_PROJETO = Deno.env.get('SUPABASE_URL')!
const CHAVE = Deno.env.get('PAT_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const SEGREDO = Deno.env.get('MELHORAR_POSTS_SECRET') ?? ''
const CHAVE_IA = Deno.env.get('ANTHROPIC_API_KEY')
const CHAVE_PEXELS = Deno.env.get('PEXELS_API_KEY')
const CHAVE_PIXABAY = Deno.env.get('PIXABAY_API_KEY')
const CHAVE_FAL = Deno.env.get('FAL_KEY')

// consultas .in(...) em pedaços, para a URL não ficar longa demais
const PEDACO = 40
const PAGINA = 1000

function criarDeps(): { deps: DepsMelhorar, pegar: (n: number) => Promise<PostDaFila[]> } {
  const db = createClient(URL_PROJETO, CHAVE, { auth: { persistSession: false, autoRefreshToken: false } })
  const reservadas = new Set<string>()
  const ler = async <T>(consulta: PromiseLike<{ data: T | null, error: unknown }>): Promise<T | null> => {
    const { data, error } = await consulta
    if (error) throw error
    return data
  }

  const deps: DepsMelhorar = {
    // sem chave: null (nunca o invólucro sem chave), e nada de IA nem de uso registrado.
    // Cada chamada recebe o tempo cortado pelo prazo da execução (nunca mais que TEMPO_FILA_MS).
    chamar: CHAVE_IA ? (ms) => criarChamarIA(CHAVE_IA, { timeoutMs: Math.min(ms, TEMPO_FILA_MS) }) : null,
    agora: () => Date.now(),
    restanteNoMes: restanteNoMes(db),
    registrarUso: registrarUso(db),

    async contexto(mesId) {
      const mes = await ler<{ cliente_id: string, estrategia: string }>(
        db.from('meses').select('cliente_id, estrategia').eq('id', mesId).maybeSingle())
      if (!mes) return null
      const [cliente, negocio, produtos] = await Promise.all([
        ler<{ situacao: string, ramo: string | null, ideias_sem_ia: boolean | null }>(db.from('clientes').select('situacao, ramo, ideias_sem_ia').eq('id', mes.cliente_id).maybeSingle()),
        ler(db.from('negocios').select('nome, insta, tom, fotos, nicho, siga_frase').eq('cliente_id', mes.cliente_id).maybeSingle()),
        ler(db.from('produtos').select('id, nome, descricao, pacote, ocultar_preco, fotos, foto_path').eq('cliente_id', mes.cliente_id).order('ordem')),
      ])
      if (!cliente) return null
      return {
        clienteId: mes.cliente_id, situacao: cliente.situacao, ramo: cliente.ramo, estrategia: mes.estrategia,
        negocio: negocio as Contexto['negocio'],
        produtos: (produtos ?? []) as Contexto['produtos'],
        ideiasSemIa: cliente.ideias_sem_ia === true,
      }
    },

    async fotosInfo(paths) {
      const info: Record<string, { descricao: string | null, serve: boolean | null }> = {}
      for (let i = 0; i < paths.length; i += PEDACO) {
        const linhas = await ler<{ path: string, descricao: string | null, serve: boolean | null }[]>(
          db.from('fotos_ia').select('path, descricao, serve').in('path', paths.slice(i, i + PEDACO)))
        for (const l of linhas ?? []) info[l.path] = { descricao: l.descricao, serve: l.serve }
      }
      return info
    },
    urlAssinada: (path) => urlAssinada(db, 'marcas', path),
    async gravarFoto(linha) {
      const { error } = await db.from('fotos_ia').upsert(linha, { onConflict: 'path' })
      if (error) throw error
    },

    // banco próprio da administradora: só as fotos do ramo, já descritas (cliente_id nulo = do banco, não cópias).
    // Com `nicho` (criadora), só as desse nicho: o banco da criadora mistura nichos.
    async bancoDoRamo(ramo, nicho) {
      type L = { path: string, descricao: string | null, serve: boolean | null, expressao: 'sorrindo' | 'seria' | 'neutra' | null, nicho: string | null }
      let q = db.from('fotos_ia').select('path, descricao, serve, expressao, nicho').eq('origem', 'banco').is('cliente_id', null).eq('ramo', ramo)
      if (nicho !== undefined) q = q.eq('nicho', nicho)
      const linhas = await ler<L[]>(q)
      return (linhas ?? []).filter((l) => l.descricao)
        .map((l) => ({ path: l.path, descricao: l.descricao as string, expressao: l.expressao, nicho: l.nicho, ...(l.serve === null ? {} : { serve: l.serve }) }))
    },
    async usadasPeloCliente(clienteId, desde) {
      const linhas = await ler<{ path: string }[]>(
        db.from('fotos_usadas').select('path').eq('cliente_id', clienteId).gte('usado_em', desde))
      return (linhas ?? []).map((l) => l.path)
    },
    buscarPexels: criarBuscarPexels(CHAVE_PEXELS),
    buscarPixabay: criarBuscarPixabay(CHAVE_PIXABAY),
    // todos os ids já usados por qualquer cliente, de página em página (o PostgREST corta em 1000 linhas)
    async idsUsados(fonte) {
      const ids: string[] = []
      for (let de = 0; ; de += PAGINA) {
        const linhas = await ler<{ externo_id: string | null }[]>(db.from('fotos_ia').select('externo_id')
          .eq('origem', fonte).not('externo_id', 'is', null).order('externo_id').range(de, de + PAGINA - 1))
        for (const l of linhas ?? []) if (l.externo_id) ids.push(l.externo_id)
        if ((linhas ?? []).length < PAGINA) return ids
      }
    },
    // imagem gerada pelo fal.ai; sem FAL_KEY o adaptador é null e nada é gerado
    gerarImagem: criarGerarImagem(CHAVE_FAL),
    copiarExterna: (clienteId, origem, externa) => copiarExterna(db, clienteId, origem, externa),
    copiarDoBanco: (clienteId, path) => copiarDoBanco(db, clienteId, path),
    async registrarUsada(clienteId, path) {
      const { error } = await db.from('fotos_usadas').insert({ cliente_id: clienteId, path })
      if (error) throw error
    },
    // o uso mais recente de cada foto (para o revezamento das fotos do item)
    async ultimoUso(clienteId, paths) {
      const uso: Record<string, string> = {}
      for (let i = 0; i < paths.length; i += PEDACO) {
        const linhas = await ler<{ path: string, usado_em: string }[]>(db.from('fotos_usadas').select('path, usado_em')
          .eq('cliente_id', clienteId).in('path', paths.slice(i, i + PEDACO)))
        for (const l of linhas ?? []) if (!uso[l.path] || l.usado_em > uso[l.path]) uso[l.path] = l.usado_em
      }
      return uso
    },
    // fotos já pegas por um post nesta execução (os posts de um lote rodam em paralelo)
    reservar: (clienteId, path) => {
      const chave = `${clienteId}|${path}`
      if (reservadas.has(chave)) return false
      reservadas.add(chave)
      return true
    },

    async gravar(post, campos) {
      const { data, error } = await db.rpc('gravar_post_ia', {
        p_id: post.id, p_ia_em: post.ia_em, p_legenda_lida: post.legenda, p_foto_lida: post.foto_path,
        p_estado_lido: post.estado, p_sem_foto_lido: post.sem_foto,
        p_titulo: campos.titulo, p_legenda: campos.legenda, p_hashtags: campos.hashtags, p_roteiro: campos.roteiro,
        p_foto_path: campos.foto_path,
      })
      if (error) throw error
      return data === true
    },
    // mesmas condições de gravar_post_ia (o cliente não mexeu no post enquanto isso); o texto e a origem não mudam
    async gravarSoFoto(post, fotoPath) {
      let q = db.from('posts').update({ foto_path: fotoPath, ia_estado: 'pulado' }).eq('id', post.id).eq('ia_estado', 'trabalhando')
        .eq('legenda', post.legenda).eq('estado', post.estado).in('estado', ['gerado', 'reprovado']).eq('sem_foto', post.sem_foto).is('postado_em', null)
      q = post.ia_em ? q.eq('ia_em', post.ia_em) : q.is('ia_em', null)
      q = post.foto_path ? q.eq('foto_path', post.foto_path) : q.is('foto_path', null)
      const { data, error } = await q.select('id')
      if (error) throw error
      return (data ?? []).length > 0
    },
    async perguntaDaIdeia(ideiaId) {
      const l = await ler<{ enquete_pergunta: string | null }>(db.from('ideias').select('enquete_pergunta').eq('id', ideiaId).maybeSingle())
      return l?.enquete_pergunta ?? null
    },
    async fotoDoDia(post, clienteId) {
      const linhas = await ler<{ foto_path: string | null }[]>(db.from('posts').select('foto_path').eq('mes_id', post.mes_id)
        .eq('data', post.data).neq('id', post.id).like('foto_path', `${clienteId}/banco/%`).limit(1))
      return linhas?.[0]?.foto_path ?? null
    },
    // a foto do banco do primeiro post do dia (ordem) vai para os outros posts prontos do dia que estão com outra foto do
    // banco; posts ainda na fila ou sendo feitos, postados ou com foto da própria cliente ficam como estão
    async alinharDia(post, clienteId) {
      const banco = `${clienteId}/banco/%`
      const primeiro = await ler<{ foto_path: string }[]>(db.from('posts').select('foto_path').eq('mes_id', post.mes_id)
        .eq('data', post.data).like('foto_path', banco).order('ordem').limit(1))
      const foto = primeiro?.[0]?.foto_path
      if (!foto) return
      const { error } = await db.from('posts').update({ foto_path: foto }).eq('mes_id', post.mes_id).eq('data', post.data)
        .like('foto_path', banco).neq('foto_path', foto).in('ia_estado', ['pronto', 'pulado']).is('postado_em', null)
      if (error) throw error
    },
    async marcar(post, estado) {
      let q = db.from('posts').update({ ia_estado: estado }).eq('id', post.id).eq('ia_estado', 'trabalhando')
      q = post.ia_em ? q.eq('ia_em', post.ia_em) : q.is('ia_em', null)
      const { error } = await q
      if (error) throw error
    },
    hoje: () => hojeEmSaoPaulo(),
  }

  const pegar = async (n: number) => (await ler<PostDaFila[]>(db.rpc('pegar_posts_para_ia', { p_limite: n }))) ?? []
  return { deps, pegar }
}

async function trabalhar() {
  try {
    const { deps, pegar } = criarDeps()
    const contagem = await processarFila({
      pegar,
      melhorar: (post, prazo) => melhorarUmPost(deps, post, prazo),
      desistir: (post) => deps.marcar(post, 'desistiu'),
      agora: () => Date.now(),
    })
    if (Object.values(contagem).some((n) => n > 0)) console.log('melhorar-posts', JSON.stringify(contagem))
  } catch (e) {
    console.error('melhorar-posts', e)
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return responder(405, { erro: 'Método não permitido.' })
  if (!SEGREDO || req.headers.get('x-melhorar-secret') !== SEGREDO) return responder(401, { erro: 'Não autorizado.' })

  // responde já: o pg_net (5 s) e as cutucadas não ficam esperando o trabalho
  if (typeof EdgeRuntime !== 'undefined' && EdgeRuntime?.waitUntil) {
    EdgeRuntime.waitUntil(trabalhar())
    return responder(202, { ok: true })
  }
  await trabalhar()
  return responder(200, { ok: true })
})
