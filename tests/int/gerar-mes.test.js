import { servico, novoCliente, novoNegocio, limpar, criados } from './ajuda.js'
import { mesAlvo, hojeEmSaoPaulo } from '../../supabase/functions/_shared/modelos/calendario.ts'

const URL = process.env.VITE_SUPABASE_URL
const ANON = process.env.VITE_SUPABASE_ANON_KEY

afterEach(() => limpar(criados.splice(0)))

async function gerar(db, body = { estrategia: 'vender' }) {
  const { data: { session } } = await db.auth.getSession()
  const r = await fetch(`${URL}/functions/v1/gerar-mes`, {
    method: 'POST',
    headers: { apikey: ANON, Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return { status: r.status, corpo: await r.json() }
}

// Clientes de teste já com a senha trocada (como quem passou pelo primeiro acesso).
const pronto = (extra = {}) => novoCliente({ senha_provisoria: false, ...extra })

test('cliente com negócio gera o mês', async () => {
  const a = await pronto()
  await novoNegocio(a)
  const r = await gerar(a.db)
  expect(r.status).toBe(201)
  expect(r.corpo.anoMes).toBe(mesAlvo(hojeEmSaoPaulo(), []).anoMes)
  expect(r.corpo.total).toBeGreaterThan(0)
  const { data: posts } = await a.db.from('posts').select('id').eq('mes_id', r.corpo.id)
  expect(posts).toHaveLength(r.corpo.total)
})

test("segunda chamada → 409 'Este mês já foi gerado.' ou mês seguinte bloqueado, e continua um mês só", async () => {
  const a = await pronto()
  await novoNegocio(a)
  expect((await gerar(a.db)).status).toBe(201)
  const [r2, r3] = await Promise.all([gerar(a.db), gerar(a.db)])
  expect(r2.status).toBe(409)
  expect(r3.status).toBe(409)
  const { data: meses } = await servico().from('meses').select('ano_mes').eq('cliente_id', a.id)
  expect(meses).toHaveLength(1)
})

test('duas chamadas ao mesmo tempo gravam um mês só', async () => {
  const a = await pronto()
  await novoNegocio(a)
  const respostas = await Promise.all([gerar(a.db), gerar(a.db)])
  expect(respostas.map((r) => r.status).sort()).toEqual([201, 409])
  const { data: meses } = await servico().from('meses').select('id').eq('cliente_id', a.id)
  expect(meses).toHaveLength(1)
})

test('outro cliente não vê os posts', async () => {
  const a = await pronto(), b = await pronto()
  await novoNegocio(a)
  const r = await gerar(a.db)
  const { data } = await b.db.from('posts').select('id').eq('mes_id', r.corpo.id)
  expect(data).toEqual([])
})

test('cliente bloqueado → 403', async () => {
  const a = await pronto({ situacao: 'bloqueado' })
  await novoNegocio(a)
  expect(await gerar(a.db)).toEqual({ status: 403, corpo: { erro: 'Seu acesso não permite gerar o mês.' } })
})

test('sem negócio → 400', async () => {
  const a = await pronto({ ramo: 'beleza' })
  expect(await gerar(a.db)).toEqual({ status: 400, corpo: { erro: 'Complete o cadastro do seu negócio antes.' } })
})

test('cliente sem ramo → 400', async () => {
  const a = await pronto()
  await novoNegocio(a)
  await servico().from('clientes').update({ ramo: null }).eq('id', a.id)
  expect(await gerar(a.db))
    .toEqual({ status: 400, corpo: { erro: 'Seu ramo ainda não foi definido. Fale com a administração.' } })
})

test('cliente só com TikTok: gera só posts do TikTok e grava as redes do mês', async () => {
  const a = await pronto()
  await novoNegocio(a)
  await servico().from('clientes').update({ redes: ['tiktok'] }).eq('id', a.id)
  const r = await gerar(a.db)
  expect(r.status).toBe(201)
  const { data: posts } = await a.db.from('posts').select('rede').eq('mes_id', r.corpo.id)
  expect(posts.length).toBe(r.corpo.total)
  expect(posts.length).toBeGreaterThan(0)
  expect(new Set(posts.map((p) => p.rede))).toEqual(new Set(['tiktok']))
  const { data: mes } = await a.db.from('meses').select('redes').eq('id', r.corpo.id).single()
  expect(mes.redes).toEqual(['tiktok'])
})

test('redes enviadas pelo app são ignoradas (vale o cadastro do cliente)', async () => {
  const a = await pronto()
  await novoNegocio(a)
  await servico().from('clientes').update({ redes: ['facebook'] }).eq('id', a.id)
  const r = await gerar(a.db, { estrategia: 'vender', redes: ['instagram'] })
  expect(r.status).toBe(201)
  const { data: mes } = await a.db.from('meses').select('redes').eq('id', r.corpo.id).single()
  expect(mes.redes).toEqual(['facebook'])
})

test('cliente não consegue alterar as próprias redes', async () => {
  const a = await pronto()
  await a.db.from('clientes').update({ redes: ['tiktok'] }).eq('id', a.id)
  const { data } = await servico().from('clientes').select('redes').eq('id', a.id).single()
  expect(data.redes).toEqual(['instagram', 'facebook', 'tiktok', 'whatsapp'])
})

it('criar_mes grava preco_de e preco_por', async () => {
  const a = await pronto()
  const s = servico()
  const post = {
    data: '2026-12-02', rede: 'instagram', tipo: 'feed', formato: 'arte', pilar: 'demo',
    titulo: 'Título', legenda: 'Legenda', hashtags: ['#a'], horario: '19:00', roteiro: null,
    produto_id: null, ordem: 0, preco_de: 2199, preco_por: 1799,
  }
  const r = await s.rpc('criar_mes', {
    p_cliente: a.id, p_ano_mes: '2026-12', p_estrategia: 'vender', p_origem: 'modelo', p_posts: [post],
  })
  expect(r.error).toBeNull()
  const { data } = await s.from('posts').select('preco_de,preco_por').eq('mes_id', r.data)
  expect(data).toEqual([{ preco_de: 2199, preco_por: 1799 }])
})

describe('criadora com ideias escolhidas', () => {
  const NIDS = ['teste-gm-a', 'teste-gm-b', 'teste-gm-c', 'teste-gm-d', 'teste-gm-e', 'teste-gm-f']
  const ideia = (id) => ({
    id, ramo: 'criadora', nicho: 'nicho teste gerar mes', categoria: 'c', subcategoria: 's', tema: 't', titulo: `Ideia ${id}`,
    formato: 'estatico', objetivo: 'o', etapa_funil: 'topo', publico: 'p', gancho: 'g', conteudo: 'c', conexao: 'x', convite: 'v', ativa: true,
    tom: id === 'teste-gm-d' ? 'intimo' : 'leve',
  })
  const apagar = () => servico().from('ideias').delete().in('id', NIDS)
  beforeAll(async () => {
    await apagar()
    const r = await servico().from('ideias').insert(NIDS.map(ideia))
    if (r.error) throw r.error
  })
  afterAll(apagar)

  test('as 3 escolhidas aparecem nos posts do mês', async () => {
    const a = await pronto({ ramo: 'criadora' })
    const s = servico()
    const n = await s.from('negocios').insert({ cliente_id: a.id, nome: 'Criadora Teste', cor1: '#F2A21B', cor2: '#151925', nicho: 'Nicho Teste Gerar Mes' })
    if (n.error) throw n.error
    const p = await s.from('produtos').insert({ cliente_id: a.id, nome: 'Autoconfiança', ordem: 0 })
    if (p.error) throw p.error
    const escolhidas = ['teste-gm-f', 'teste-gm-d', 'teste-gm-b']
    const r = await gerar(a.db, { estrategia: 'crescer', ideias: escolhidas })
    expect(r.status).toBe(201)
    const { data: posts } = await a.db.from('posts').select('ideia_id, tom').eq('mes_id', r.corpo.id)
    const usadas = new Set(posts.map((x) => x.ideia_id))
    // o post leva o tom da ideia; post sem ideia sai leve
    for (const x of posts) expect(x.tom).toBe(x.ideia_id === 'teste-gm-d' ? 'intimo' : 'leve')
    for (const id of escolhidas) expect(usadas.has(id)).toBe(true)
    const { data: mes } = await a.db.from('meses').select('ideias').eq('id', r.corpo.id).single()
    expect(mes.ideias.slice(0, 3)).toEqual(escolhidas)
  })
})
