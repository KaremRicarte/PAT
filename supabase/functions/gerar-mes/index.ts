// Função gerar-mes: monta o mês do cliente que está chamando e grava tudo de uma vez (RPC criar_mes).
// Quem chama é sempre o próprio cliente; o id vem do token validado pelo Auth, nunca do corpo.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { precosVisiveis } from '../_shared/modelos/precos.ts'
import type { Resposta } from '../admin-clientes/acoes.ts'
import { hojeEmSaoPaulo } from '../_shared/modelos/calendario.ts'
import { cutucarMelhorarPosts } from '../_shared/cutucar.ts'
import { gerarMesDoCliente, type DepsMes } from './acoes.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const responder = ({ status, corpo }: Resposta) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const URL_PROJETO = Deno.env.get('SUPABASE_URL')!
const CHAVE = Deno.env.get('PAT_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return responder({ status: 405, corpo: { erro: 'Método não permitido.' } })

  const db = createClient(URL_PROJETO, CHAVE, { auth: { persistSession: false, autoRefreshToken: false } })
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const quem = jwt ? (await db.auth.getUser(jwt)).data.user : null
  if (!quem) return responder({ status: 401, corpo: { erro: 'Entre de novo para continuar.' } })

  let corpo: unknown = null
  try { corpo = await req.json() } catch { /* corpo inválido: a validação responde 400 */ }

  const ler = async <T>(consulta: PromiseLike<{ data: T | null, error: unknown }>): Promise<T | null> => {
    const { data, error } = await consulta
    if (error) throw error
    return data
  }

  const deps: DepsMes = {
    cliente: () => ler(db.from('clientes').select('id, situacao, senha_provisoria, ramo, redes, frequencia, ideias_sem_ia').eq('id', quem.id).maybeSingle()),
    negocio: () => ler(db.from('negocios').select('nome, insta, tom, horario, nicho, siga_frase').eq('cliente_id', quem.id).maybeSingle()),
    produtos: async () => precosVisiveis((await ler(db.from('produtos').select('id, nome, descricao, preco, preco_promo, promo_data, ocultar_preco, pacote')
      .eq('cliente_id', quem.id).order('ordem'))) ?? []),
    mesesGerados: async () => ((await ler(db.from('meses').select('ano_mes').eq('cliente_id', quem.id))) ?? [])
      .map((m: { ano_mes: string }) => m.ano_mes),
    hoje: () => hojeEmSaoPaulo(),
    // Criadora: só as ideias do nicho digitado (sem nicho, nenhuma); os outros ramos ignoram o nicho.
    ideias: async (ramo, nicho) => {
      if (ramo !== 'criadora') return (await ler(db.from('ideias').select('*').eq('ramo', ramo).eq('ativa', true))) ?? []
      if (!nicho) return []
      return (await ler(db.from('ideias').select('*').eq('ramo', ramo).eq('nicho', nicho).eq('ativa', true))) ?? []
    },
    // Posts do cliente que vieram de ideia nos meses [desde, ate). Em páginas: a API devolve no máximo 1000 linhas.
    async ideiasRecentes(desde, ate) {
      const saida: { ideia_id: string, ano_mes: string }[] = []
      for (let de = 0; ; de += 1000) {
        const pagina = (await ler(db.from('posts').select('id, ideia_id, meses!inner(ano_mes, cliente_id)')
          .eq('meses.cliente_id', quem.id).not('ideia_id', 'is', null)
          .gte('meses.ano_mes', desde).lt('meses.ano_mes', ate)
          .order('id').range(de, de + 999))) ?? []
        for (const p of pagina as unknown as { ideia_id: string, meses: { ano_mes: string } }[]) {
          saida.push({ ideia_id: p.ideia_id, ano_mes: p.meses.ano_mes })
        }
        if (pagina.length < 1000) return saida
      }
    },
    // posts de ideia deste mês saem da fila da IA ('pulado'): o texto da ideia fica como está
    async pularIdeias(mesId) {
      const { error } = await db.from('posts').update({ ia_estado: 'pulado' }).eq('mes_id', mesId).eq('ia_estado', 'fila').not('ideia_id', 'is', null)
      if (error) throw error
    },
    async pularEnquetes(mesId, datas) {
      const { error } = await db.from('posts').update({ ia_estado: 'pulado' }).eq('mes_id', mesId).eq('ia_estado', 'fila')
        .eq('rede', 'instagram').eq('tipo', 'stories').in('data', datas)
      if (error) throw error
    },
    async salvar(anoMes, estrategia, posts, redes, ideias) {
      const { data, error } = await db.rpc('criar_mes', {
        p_cliente: quem.id, p_ano_mes: anoMes, p_estrategia: estrategia, p_origem: 'modelo', p_posts: posts, p_redes: redes,
        p_ideias: ideias,
      })
      if (error?.code === '23505') return 'repetido'
      if (error) throw error
      return { id: data as string }
    },
  }

  try {
    const resposta = await gerarMesDoCliente(corpo, deps)
    // mês gravado com modelos: a IA começa a melhorar os posts em segundo plano
    if (resposta.status === 201) cutucarMelhorarPosts(URL_PROJETO)
    return responder(resposta)
  } catch (e) {
    console.error(e)
    return responder({ status: 500, corpo: { erro: 'Erro inesperado.' } })
  }
})
