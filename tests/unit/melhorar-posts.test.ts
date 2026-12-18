import { vi } from 'vitest'
import {
  ESQUEMA_ESCOLHA, melhorarUmPost, processarFila,
  type Contexto, type DepsMelhorar, type LinhaFotoIA, type PostDaFila,
} from '../../supabase/functions/melhorar-posts/acoes.ts'
import { INSTRUCOES_CRIADORA, INSTRUCOES_POST } from '../../supabase/functions/_shared/ia/instrucoes.ts'
import { ESQUEMA_POST, type ChamarIA, type PedidoIA, type RespostaIA } from '../../supabase/functions/_shared/ia/escrever.ts'
import { ESQUEMA_PALAVRAS } from '../../supabase/functions/_shared/ia/palavras.ts'
import { ESQUEMA_FOTO } from '../../supabase/functions/_shared/ia/descrever.ts'
import type { RegistroUso } from '../../supabase/functions/_shared/ia/uso.ts'

const UID = '11111111-1111-1111-1111-111111111111'
const OUTRO = '22222222-2222-2222-2222-222222222222'

const TEXTO_IA = {
  titulo: 'O brilho que dura a semana inteira',
  gancho: 'Esse brilho aí da foto não é filtro.',
  meio: 'É a escova progressiva feita com calma, mecha por mecha.',
  convite: 'Quer o seu? Chama no WhatsApp e escolhe o horário.',
  hashtags: ['#escovaprogressiva'],
  roteiro: 'Como montar: a foto inteira, com o título por cima.',
}
const PALAVRAS = { busca_pt: 'mesa posta', busca_en: 'table setting', prompt_imagem: 'a set table' }
const GERADA = { id: 'g1', url: 'https://v3b.fal.media/g1.jpg', largura: 864, altura: 1080, bloqueada: false }
const ok = (dados: unknown): RespostaIA => ({ ok: true, dados, tokensEntrada: 1000, tokensSaida: 100 })

const post = (extra: Partial<PostDaFila> = {}): PostDaFila => ({
  id: 'p1', mes_id: 'm1', data: '2026-11-20', rede: 'instagram', tipo: 'feed', formato: 'arte', pilar: 'demo',
  titulo: 'Por que fazer escova?', legenda: 'Texto de modelo.', hashtags: ['#cabelo'], roteiro: null,
  produto_id: 's1', ordem: 0, foto_path: null, sem_foto: false, preco_de: null, preco_por: null,
  estado: 'gerado', postado_em: null, ia_em: '2026-11-17T12:00:00.000+00:00',
  ...extra,
})

const contexto = (extra: Partial<Contexto> = {}): Contexto => ({
  clienteId: UID, situacao: 'ativo', ramo: 'beleza', estrategia: 'vender',
  negocio: { nome: 'Studio Lia', insta: 'studiolia', tom: 'proximo', fotos: [] },
  produtos: [{ id: 's1', nome: 'Escova progressiva', descricao: 'Alisamento natural', fotos: [`${UID}/produtos/a.jpg`], foto_path: null }],
  ...extra,
})

type Opcoes = {
  semChave?: boolean,
  restante?: number | null,
  ctx?: Contexto | null,
  info?: Record<string, { descricao: string | null, serve: boolean | null }>,
  // respostas da IA por tipo de pedido
  escrever?: (p: PedidoIA) => RespostaIA,
  descrever?: (p: PedidoIA) => RespostaIA,
  escolher?: (p: PedidoIA) => RespostaIA,
  gravarPega?: boolean,
  banco?: { path: string, descricao: string, serve?: boolean, expressao?: 'sorrindo' | 'seria' | 'neutra' | null, nicho?: string | null }[],
  usadasBanco?: string[],
  pexels?: { id: string, url: string, autor: string, descricao?: string }[],
  // relógio falso (ms); cada chamada à IA pode avançá-lo
  relogio?: { t: number },
  duracaoChamada?: number,
  // imagem gerada devolvida por deps.gerarImagem (null = a geração falhou; omitido = sem chave, gerarImagem null)
  gerada?: typeof GERADA | null,
  // enquete_pergunta de cada ideia do banco (por id)
  perguntas?: Record<string, string | null>,
  palavras?: (p: PedidoIA) => RespostaIA,
  // criadora: foto do banco que outro post do mesmo dia já usa (por data)
  fotoDoDia?: Record<string, string>,
}

function montar(o: Opcoes = {}) {
  const pedidos: PedidoIA[] = []
  const usos: RegistroUso[] = []
  const gravados: { post: PostDaFila, campos: Record<string, unknown> }[] = []
  const soFotos: { id: string, foto_path: string | null }[] = []
  const alinhados: string[] = []
  const marcados: { id: string, estado: string }[] = []
  const fotosGravadas: LinhaFotoIA[] = []
  const urls: string[] = []
  const copias: string[] = []
  const usadas: [string, string][] = []
  const tempos: number[] = []
  const buscas: string[] = []
  const bancoArgs: [string, string | undefined][] = []
  const geracoes: [string, string, number][] = []
  const relogio = o.relogio ?? { t: 0 }
  const chamar: ChamarIA = async (p) => {
    pedidos.push(p)
    relogio.t += o.duracaoChamada ?? 0
    if (p.esquema === ESQUEMA_POST) return (o.escrever ?? (() => ok(TEXTO_IA)))(p)
    if (p.esquema === ESQUEMA_FOTO) return (o.descrever ?? (() => ok({ descricao: 'Cabelo liso e brilhante.', serve: true, motivo: null })))(p)
    if (p.esquema === ESQUEMA_ESCOLHA) return (o.escolher ?? (() => ok({ id: null })))(p)
    if (p.esquema === ESQUEMA_PALAVRAS) return (o.palavras ?? (() => ok(PALAVRAS)))(p)
    throw new Error('pedido inesperado')
  }
  const deps: DepsMelhorar = {
    chamar: o.semChave ? null : (ms) => { tempos.push(ms); return chamar },
    agora: () => relogio.t,
    restanteNoMes: async () => (o.restante ?? null) === null ? null : o.restante! - usos.length * 0.30,
    registrarUso: async (r) => { usos.push(r) },
    contexto: async () => (o.ctx !== undefined ? o.ctx : contexto()),
    fotosInfo: async (paths) => Object.fromEntries(paths.filter((p) => o.info?.[p]).map((p) => [p, o.info![p]])),
    urlAssinada: async (path) => { urls.push(path); return `https://assinada/${path}` },
    gravarFoto: async (l) => { fotosGravadas.push(l) },
    // como o banco de verdade: com nicho, só as fotos desse nicho
    bancoDoRamo: async (ramo, nicho) => { buscas.push('banco'); bancoArgs.push([ramo, nicho]); return (o.banco ?? []).filter((f) => nicho === undefined || f.nicho === nicho) },
    usadasPeloCliente: async () => o.usadasBanco ?? [],
    buscarPexels: async () => { buscas.push('pexels'); return o.pexels ?? [] },
    buscarPixabay: async () => [],
    idsUsados: async () => [],
    gerarImagem: o.gerada === undefined ? null : async (prompt, formato, ms) => { geracoes.push([prompt, formato, ms]); return o.gerada! },
    copiarExterna: async (cliente, origem, e) => { copias.push(e.url); return `${cliente}/banco/${origem}-${e.id}.jpg` },
    copiarDoBanco: async (cliente, path) => { copias.push(path); return `${cliente}/banco/banco-${path.split('/').pop()}` },
    registrarUsada: async (cliente, path) => { usadas.push([cliente, path]) },
    ultimoUso: async (_c, paths) => Object.fromEntries(paths.filter((p) => o.ultimoUso?.[p]).map((p) => [p, o.ultimoUso![p]])),
    reservar: (() => { const r = o.reservadas ?? new Set<string>(); return (c: string, p: string) => { const k = `${c}|${p}`; if (r.has(k)) return false; r.add(k); return true } })(),
    gravar: async (p, campos) => { gravados.push({ post: p, campos }); return o.gravarPega ?? true },
    alinharDia: async (p) => { alinhados.push(p.id) },
    fotoDoDia: async (p) => o.fotoDoDia?.[p.data] ?? null,
    gravarSoFoto: async (p, foto_path) => { soFotos.push({ id: p.id, foto_path }); return o.gravarPega ?? true },
    marcar: async (p, estado) => { marcados.push({ id: p.id, estado }) },
    perguntaDaIdeia: async (id) => o.perguntas?.[id] ?? null,
    hoje: () => '2026-11-17',
  }
  return { deps, alinhados, soFotos, pedidos, usos, gravados, marcados, fotosGravadas, urls, copias, usadas, tempos, buscas, geracoes, bancoArgs }
}

const imagensDo = (p: PedidoIA) => p.conteudo.filter((c) => c.tipo === 'imagem').map((c) => (c as { url: string }).url)

describe('melhorarUmPost', () => {
  test('caminho feliz: grava origem ia com a foto do serviço e a IA vê essa foto', async () => {
    const m = montar({ info: { [`${UID}/produtos/a.jpg`]: { descricao: 'Cabelo liso.', serve: true } } })
    const r = await melhorarUmPost(m.deps, post())
    expect(r).toBe('pronto')
    expect(m.gravados).toHaveLength(1)
    expect(m.gravados[0].campos).toMatchObject({
      titulo: TEXTO_IA.titulo, hashtags: ['#escovaprogressiva'], roteiro: TEXTO_IA.roteiro,
      foto_path: `${UID}/produtos/a.jpg`, origem: 'ia', ia_estado: 'pronto',
    })
    expect(m.gravados[0].campos.legenda).toContain('Esse brilho aí da foto não é filtro.')
    // a gravação é condicional ao post que foi lido
    expect(m.gravados[0].post.legenda).toBe('Texto de modelo.')
    const escrita = m.pedidos.find((p) => p.esquema === ESQUEMA_POST)!
    expect(imagensDo(escrita)).toEqual([`https://assinada/${UID}/produtos/a.jpg`])
    expect(m.usos.map((u) => [u.clienteId, u.tipo])).toEqual([[UID, 'post']])
    expect(m.marcados).toEqual([])
  })

  test('IA devolve null: desistiu e nada além do estado', async () => {
    const m = montar({ info: { [`${UID}/produtos/a.jpg`]: { descricao: 'x', serve: true } }, escrever: () => ({ ok: false, motivo: 'recusa' }) })
    const r = await melhorarUmPost(m.deps, post())
    expect(r).toBe('desistiu')
    expect(m.gravados).toEqual([])
    expect(m.fotosGravadas).toEqual([])
    expect(m.marcados).toEqual([{ id: 'p1', estado: 'desistiu' }])
  })

  test('gravação condicional sem linha: cliente-mexeu (sai da fila sem sobrescrever)', async () => {
    const m = montar({ info: { [`${UID}/produtos/a.jpg`]: { descricao: 'x', serve: true } }, gravarPega: false })
    const r = await melhorarUmPost(m.deps, post())
    expect(r).toBe('cliente-mexeu')
    expect(m.gravados).toHaveLength(1)
    expect(m.marcados).toEqual([{ id: 'p1', estado: 'pulado' }])
  })

  test('restante <= 0: desiste sem procurar imagem', async () => {
    const m = montar({ restante: 0 })
    const r = await melhorarUmPost(m.deps, post())
    expect(r).toBe('desistiu')
    expect(m.pedidos).toEqual([])
    expect(m.gravados).toEqual([])
    expect(m.marcados).toEqual([{ id: 'p1', estado: 'desistiu' }])
  })

  test('sem chave da Anthropic: desistiu sem chamar nada nem registrar uso', async () => {
    const m = montar({ semChave: true })
    expect(await melhorarUmPost(m.deps, post())).toBe('desistiu')
    expect(m.usos).toEqual([])
    expect(m.marcados).toEqual([{ id: 'p1', estado: 'desistiu' }])
  })

  test('post geral sem imagem em nenhuma fonte: grava só o texto, foto_path null', async () => {
    const m = montar({ ctx: contexto({ produtos: [] }) })
    const r = await melhorarUmPost(m.deps, post({ produto_id: null }))
    expect(r).toBe('pronto')
    expect(m.gravados[0].campos).toMatchObject({ foto_path: null, origem: 'ia', ia_estado: 'pronto' })
    expect(imagensDo(m.pedidos.find((p) => p.esquema === ESQUEMA_POST)!)).toEqual([])
  })

  test('foto de serviço reprovada é pulada', async () => {
    const a = `${UID}/produtos/a.jpg`, b = `${UID}/produtos/b.jpg`
    const ctx = contexto({ produtos: [{ id: 's1', nome: 'Escova progressiva', descricao: null, fotos: [a, b], foto_path: null }] })
    const m = montar({ ctx, info: { [a]: { descricao: 'Escura.', serve: false }, [b]: { descricao: 'Boa.', serve: true } } })
    expect(await melhorarUmPost(m.deps, post({ ordem: 0 }))).toBe('pronto')
    expect(m.gravados[0].campos.foto_path).toBe(b)
    expect(m.urls).not.toContain(a)
  })

  test('serviço só com foto reprovada: só texto', async () => {
    const a = `${UID}/produtos/a.jpg`
    const m = montar({ info: { [a]: { descricao: 'Escura.', serve: false } } })
    expect(await melhorarUmPost(m.deps, post())).toBe('pronto')
    expect(m.gravados[0].campos.foto_path).toBeNull()
    expect(m.urls).toEqual([])
  })

  test('foto do serviço ainda sem descrição: descreve na hora e grava em fotos_ia', async () => {
    const m = montar()
    expect(await melhorarUmPost(m.deps, post())).toBe('pronto')
    expect(m.fotosGravadas).toEqual([{ path: `${UID}/produtos/a.jpg`, cliente_id: UID, origem: 'cliente', ramo: 'beleza',
      descricao: 'Cabelo liso e brilhante.', serve: true, motivo: null }])
    expect(m.usos.map((u) => u.tipo)).toEqual(['foto', 'post'])
    expect(m.gravados[0].campos.foto_path).toBe(`${UID}/produtos/a.jpg`)
  })

  test('descrita na hora como reprovada: pula para a próxima', async () => {
    const a = `${UID}/produtos/a.jpg`, b = `${UID}/produtos/b.jpg`
    const ctx = contexto({ produtos: [{ id: 's1', nome: 'Escova progressiva', descricao: null, fotos: [a, b], foto_path: null }] })
    const m = montar({ ctx, info: { [b]: { descricao: 'Boa.', serve: true } },
      descrever: () => ok({ descricao: 'Escura.', serve: false, motivo: 'Escura demais.' }) })
    expect(await melhorarUmPost(m.deps, post({ ordem: 0 }))).toBe('pronto')
    expect(m.fotosGravadas[0]).toMatchObject({ path: a, serve: false })
    expect(m.gravados[0].campos.foto_path).toBe(b)
  })

  test('foto escolhida pelo cliente no post vence', async () => {
    const minha = `${UID}/negocio/minha.jpg`
    const m = montar({ info: { [minha]: { descricao: 'Fachada.', serve: true } } })
    expect(await melhorarUmPost(m.deps, post({ foto_path: minha }))).toBe('pronto')
    expect(m.gravados[0].campos.foto_path).toBe(minha)
    expect(m.gravados[0].post.foto_path).toBe(minha)
  })

  test('foto de outro cliente nunca vai para a IA nem para o post', async () => {
    const alheia = `${OUTRO}/produtos/x.jpg`
    const ctx = contexto({ produtos: [{ id: 's1', nome: 'Escova progressiva', descricao: null, fotos: [alheia], foto_path: null }] })
    const m = montar({ ctx, info: { [alheia]: { descricao: 'x', serve: true } } })
    expect(await melhorarUmPost(m.deps, post())).toBe('pronto')
    expect(m.urls).toEqual([])
    expect(m.gravados[0].campos.foto_path).toBeNull()
    // e no lugar do post (foto_path que não é da pasta do cliente) a IA não trabalha
    const m2 = montar()
    expect(await melhorarUmPost(m2.deps, post({ foto_path: alheia }))).toBe('desistiu')
    expect(m2.pedidos).toEqual([])
  })

  test('post geral: foto do Pexels é copiada para a pasta do cliente e só o caminho é gravado', async () => {
    const m = montar({
      ctx: contexto({ produtos: [] }),
      pexels: [{ id: '77', url: 'https://images.pexels.com/77.jpg', autor: 'Ana', descricao: 'salão claro' }],
      escolher: (p) => ok({ id: imagensDo(p).length ? '77' : null }),
    })
    expect(await melhorarUmPost(m.deps, post({ produto_id: null }))).toBe('pronto')
    const path = `${UID}/banco/pexels-77.jpg`
    expect(m.copias).toEqual(['https://images.pexels.com/77.jpg'])
    expect(m.gravados[0].campos.foto_path).toBe(path)
    expect(m.fotosGravadas).toContainEqual({ path, cliente_id: UID, origem: 'pexels', ramo: 'beleza', externo_id: '77',
      autor: 'Ana', descricao: 'salão claro', serve: true, motivo: null })
    // a IA escreve vendo a cópia, não a URL externa
    expect(imagensDo(m.pedidos.find((p) => p.esquema === ESQUEMA_POST)!)).toEqual([`https://assinada/${path}`])
    expect(m.usos.map((u) => u.tipo)).toEqual(['imagem', 'imagem', 'post']) // palavras-chave + escolha
  })

  test('post geral: foto do banco próprio é copiada e registrada em fotos_usadas', async () => {
    const m = montar({
      ctx: contexto({ produtos: [] }),
      banco: [{ path: 'beleza/b1.jpg', descricao: 'Pincéis de maquiagem.', serve: true }],
      escolher: () => ok({ id: 'beleza/b1.jpg' }),
    })
    expect(await melhorarUmPost(m.deps, post({ produto_id: null }))).toBe('pronto')
    expect(m.copias).toEqual(['beleza/b1.jpg'])
    expect(m.usadas).toEqual([[UID, 'beleza/b1.jpg']])
    expect(m.gravados[0].campos.foto_path).toBe(`${UID}/banco/banco-b1.jpg`)
  })

  test('post geral: foto do próprio cliente (Minhas fotos) escolhida pela descrição', async () => {
    const minha = `${UID}/negocio/f.jpg`
    const m = montar({
      ctx: contexto({ produtos: [], negocio: { nome: 'Studio Lia', insta: null, tom: 'proximo', fotos: [minha] } }),
      info: { [minha]: { descricao: 'Fachada do studio.', serve: true } },
      escolher: () => ok({ id: minha }),
    })
    expect(await melhorarUmPost(m.deps, post({ produto_id: null }))).toBe('pronto')
    expect(m.copias).toEqual([])
    expect(m.gravados[0].campos.foto_path).toBe(minha)
  })

  test('cliente inativo ou mês sem contexto: desistiu sem chamar a IA', async () => {
    const m = montar({ ctx: contexto({ situacao: 'pausado' }) })
    expect(await melhorarUmPost(m.deps, post())).toBe('desistiu')
    const m2 = montar({ ctx: null })
    expect(await melhorarUmPost(m2.deps, post())).toBe('desistiu')
    expect([...m.pedidos, ...m2.pedidos]).toEqual([])
  })
})

describe('post de ideia com quadro', () => {
  const info = { [`${UID}/produtos/a.jpg`]: { descricao: 'Cabelo liso.', serve: true } }
  test('o título da IA volta a levar o quadro na frente', async () => {
    const m = montar({ info })
    expect(await melhorarUmPost(m.deps, post({ titulo: 'Bastidores do Studio Lia · Por que fazer escova?', ideia_id: 'i1' }))).toBe('pronto')
    expect(m.gravados[0].campos.titulo).toBe(`Bastidores do Studio Lia · ${TEXTO_IA.titulo}`)
  })
  test('quadro na 1ª linha da legenda: a legenda da IA volta a abrir com ele', async () => {
    const m = montar({ info })
    await melhorarUmPost(m.deps, post({ legenda: 'Bastidores do Studio Lia\nGancho.\n\nMeio.', ideia_id: 'i1' }))
    expect(m.gravados[0].campos.legenda.startsWith(`Bastidores do Studio Lia\n${TEXTO_IA.gancho}`)).toBe(true)
  })
  test('post sem ideia: a legenda da IA fica como veio', async () => {
    const m = montar({ info })
    await melhorarUmPost(m.deps, post({ legenda: 'Bastidores do Studio Lia\nGancho.\n\nMeio.' }))
    expect(m.gravados[0].campos.legenda.startsWith(TEXTO_IA.gancho)).toBe(true)
  })
  test('post sem ideia: o título da IA fica como veio, mesmo com " · " no título de antes', async () => {
    const m = montar({ info })
    await melhorarUmPost(m.deps, post({ titulo: 'Bastidores · Por que fazer escova?' }))
    expect(m.gravados[0].campos.titulo).toBe(TEXTO_IA.titulo)
  })
})

describe('prazo da execução (relógio falso)', () => {
  const descrita = { [`${UID}/produtos/a.jpg`]: { descricao: 'Cabelo liso.', serve: true } }

  test('pouco tempo para escrever: volta para a fila intacto, sem chamar a IA', async () => {
    const m = montar({ info: descrita, relogio: { t: 100_000 } })
    expect(await melhorarUmPost(m.deps, post(), 110_000)).toBe('adiado')
    expect(m.pedidos).toEqual([])
    expect(m.usos).toEqual([])
    expect(m.gravados).toEqual([])
    expect(m.marcados).toEqual([{ id: 'p1', estado: 'fila' }])
  })

  test('cada chamada tem o tempo cortado pelo prazo', async () => {
    const m = montar({ info: descrita, relogio: { t: 0 } })
    expect(await melhorarUmPost(m.deps, post(), 50_000)).toBe('pronto')
    expect(m.tempos).toEqual([45_000])
    const m2 = montar({ info: descrita })
    expect(await melhorarUmPost(m2.deps, post())).toBe('pronto')
    expect(m2.tempos).toEqual([60_000])
  })

  test('sem tempo para descrever a foto na hora (guardando a reserva da escrita): adiado, nada gasto', async () => {
    const m = montar({ relogio: { t: 0 } })
    expect(await melhorarUmPost(m.deps, post(), 60_000)).toBe('adiado')
    expect(m.pedidos).toEqual([])
    expect(m.fotosGravadas).toEqual([])
    expect(m.marcados).toEqual([{ id: 'p1', estado: 'fila' }])
  })

  test('sem tempo para a IA escolher a imagem do post geral: adiado', async () => {
    const m = montar({ ctx: contexto({ produtos: [] }), pexels: [{ id: '1', url: 'https://images.pexels.com/1.jpg', autor: 'A' }],
      relogio: { t: 0 } })
    expect(await melhorarUmPost(m.deps, post({ produto_id: null }), 60_000)).toBe('adiado')
    expect(m.pedidos).toEqual([])
    expect(m.gravados).toEqual([])
  })

  test('a nova tentativa da escrita sem tempo: adiado (não desiste)', async () => {
    const ruim = ok({ ...TEXTO_IA, titulo: '', gancho: '' })
    const m = montar({ info: descrita, relogio: { t: 0 }, duracaoChamada: 45_000, escrever: () => ruim })
    expect(await melhorarUmPost(m.deps, post(), 60_000)).toBe('adiado')
    expect(m.pedidos).toHaveLength(1)
    expect(m.marcados).toEqual([{ id: 'p1', estado: 'fila' }])
  })

  test('chamada cortada pelo prazo que estoura o tempo: adiado', async () => {
    const m = montar({ info: descrita, relogio: { t: 0 }, escrever: () => ({ ok: false, motivo: 'tempo' }) })
    expect(await melhorarUmPost(m.deps, post(), 50_000)).toBe('adiado')
    // com o tempo inteiro (não cortado), estourar o tempo é falha da IA: desiste
    const m2 = montar({ info: descrita, escrever: () => ({ ok: false, motivo: 'tempo' }) })
    expect(await melhorarUmPost(m2.deps, post())).toBe('desistiu')
  })
})

describe('API ocupada (429, 529, 5xx)', () => {
  const descrita = { [`${UID}/produtos/a.jpg`]: { descricao: 'Cabelo liso.', serve: true } }

  test('ocupada ao escrever: o post volta para a fila (não desiste), nada gravado', async () => {
    const m = montar({ info: descrita, escrever: () => ({ ok: false, motivo: 'ocupado' }) })
    expect(await melhorarUmPost(m.deps, post())).toBe('ocupado')
    expect(m.gravados).toEqual([])
    expect(m.marcados).toEqual([{ id: 'p1', estado: 'fila' }])
  })

  test('ocupada ao descrever a foto: volta para a fila sem escrever nem guardar a descrição', async () => {
    const m = montar({ descrever: () => ({ ok: false, motivo: 'ocupado' }) })
    expect(await melhorarUmPost(m.deps, post())).toBe('ocupado')
    expect(m.pedidos.map((p) => p.esquema)).toEqual([ESQUEMA_FOTO])
    expect(m.fotosGravadas).toEqual([])
    expect(m.marcados).toEqual([{ id: 'p1', estado: 'fila' }])
  })

  test('ocupada ao escolher a imagem do post geral: volta para a fila', async () => {
    const m = montar({ ctx: contexto({ produtos: [] }), pexels: [{ id: '1', url: 'https://images.pexels.com/1.jpg', autor: 'A' }],
      escolher: () => ({ ok: false, motivo: 'ocupado' }) })
    expect(await melhorarUmPost(m.deps, post({ produto_id: null }))).toBe('ocupado')
    expect(m.gravados).toEqual([])
    expect(m.marcados).toEqual([{ id: 'p1', estado: 'fila' }])
  })

  test('descrever a foto e escolher a imagem pedem esforço baixo; escrever, não', async () => {
    const m = montar({ ctx: contexto({ produtos: [], negocio: { nome: 'Studio Lia', insta: null, tom: 'proximo', fotos: [`${UID}/fotos/x.jpg`] } }),
      pexels: [{ id: '1', url: 'https://images.pexels.com/1.jpg', autor: 'A' }] })
    await melhorarUmPost(m.deps, post({ produto_id: null }))
    const por = (e: object) => m.pedidos.filter((p) => p.esquema === e)
    expect(por(ESQUEMA_FOTO).length).toBeGreaterThan(0)
    expect(por(ESQUEMA_ESCOLHA).length).toBeGreaterThan(0)
    expect([...por(ESQUEMA_FOTO), ...por(ESQUEMA_ESCOLHA)].every((p) => p.esforco === 'low' && p.maxTokens === 8000)).toBe(true)
    expect(por(ESQUEMA_POST).every((p) => p.esforco === undefined && p.maxTokens === 16000)).toBe(true)
  })
})

describe('sem foto e ramos só de texto', () => {
  test('sem_foto: escreve sem foto e grava foto_path null', async () => {
    const minha = `${UID}/negocio/minha.jpg`
    const m = montar({ info: { [minha]: { descricao: 'x', serve: true }, [`${UID}/produtos/a.jpg`]: { descricao: 'y', serve: true } } })
    expect(await melhorarUmPost(m.deps, post({ sem_foto: true, foto_path: minha }))).toBe('pronto')
    expect(m.urls).toEqual([])
    expect(imagensDo(m.pedidos.find((p) => p.esquema === ESQUEMA_POST)!)).toEqual([])
    expect(m.gravados[0].campos.foto_path).toBeNull()
    expect(m.gravados[0].post.sem_foto).toBe(true)
  })

  const psico = (extra: Partial<Contexto> = {}) => contexto({
    ramo: 'psicologia',
    negocio: { nome: 'Consultório Ana', insta: null, tom: 'proximo', fotos: [`${UID}/negocio/f.jpg`] },
    produtos: [{ id: 's1', nome: 'Terapia individual', descricao: null, fotos: [`${UID}/produtos/a.jpg`], foto_path: null }],
    ...extra,
  })
  const TEXTO_PSICO = {
    titulo: 'Um espaço para falar com calma', gancho: 'Nem tudo precisa ser resolvido sozinho.',
    meio: 'A terapia é um espaço de escuta, no seu ritmo.', convite: 'Quer conversar? Chama no WhatsApp.',
    hashtags: ['#terapia'], roteiro: null,
  }

  test('ramo só de texto: post geral fica só texto, sem procurar imagem', async () => {
    const m = montar({ ctx: psico(), info: { [`${UID}/negocio/f.jpg`]: { descricao: 'Sala.', serve: true } },
      escrever: () => ok(TEXTO_PSICO), escolher: () => ok({ id: `${UID}/negocio/f.jpg` }) })
    const r = await melhorarUmPost(m.deps, post({ produto_id: null }))
    expect(m.buscas).toEqual([])
    expect(m.pedidos.filter((p) => p.esquema !== ESQUEMA_POST)).toEqual([])
    expect(m.urls).toEqual([])
    expect(r).toBe('pronto')
    expect(m.gravados[0].campos.foto_path).toBeNull()
  })

  test('criadora: a IA escreve com as instruções da criadora e o nicho digitado', async () => {
    const ctx = contexto({
      ramo: 'criadora', estrategia: 'crescer',
      negocio: { nome: 'Perfil da Ana', insta: null, tom: 'proximo', fotos: [], nicho: 'Autoestima feminina' },
      produtos: [{ id: 's1', nome: 'Amor-próprio', descricao: null, fotos: [], foto_path: null }],
    })
    const m = montar({ ctx, escrever: () => ok({ ...TEXTO_PSICO, convite: 'Salva para ler de novo.' }) })
    expect(await melhorarUmPost(m.deps, post({ produto_id: null }))).toBe('pronto')
    const escrita = m.pedidos.find((p) => p.esquema === ESQUEMA_POST)!
    expect(escrita.sistema).toBe(INSTRUCOES_CRIADORA)
    expect(escrita.conteudo.map((c) => (c.tipo === 'texto' ? c.texto : '')).join('\n')).toContain('Nicho do perfil: Autoestima feminina')
  })

  test('outro ramo segue com as instruções de sempre', async () => {
    const m = montar({ ctx: psico(), escrever: () => ok(TEXTO_PSICO) })
    await melhorarUmPost(m.deps, post({ produto_id: null }))
    expect(m.pedidos.find((p) => p.esquema === ESQUEMA_POST)!.sistema).toBe(INSTRUCOES_POST)
  })

  test('ramo só de texto: post de serviço continua com a foto do serviço', async () => {
    const m = montar({ ctx: psico(), info: { [`${UID}/produtos/a.jpg`]: { descricao: 'Sala.', serve: true } }, escrever: () => ok(TEXTO_PSICO) })
    expect(await melhorarUmPost(m.deps, post())).toBe('pronto')
    expect(m.gravados[0].campos.foto_path).toBe(`${UID}/produtos/a.jpg`)
  })
})

describe('imagem gerada, aproximação e imagem ilustrativa', () => {
  const geral = () => contexto({ produtos: [] })
  const pg = (extra: Partial<PostDaFila> = {}) => post({ produto_id: null, ...extra })
  const escrita = (m: ReturnType<typeof montar>) => JSON.stringify(m.pedidos.find((p) => p.esquema === ESQUEMA_POST))

  test('post geral sem foto nenhuma gera: copia como gerada, grava a foto e o uso, escreve com imagem ilustrativa', async () => {
    const m = montar({ ctx: geral(), gerada: GERADA })
    expect(await melhorarUmPost(m.deps, pg())).toBe('pronto')
    const path = `${UID}/banco/gerada-g1.jpg`
    expect(m.copias).toEqual([GERADA.url])
    expect(m.fotosGravadas).toContainEqual({ path, cliente_id: UID, origem: 'gerada', ramo: 'beleza', externo_id: 'g1',
      autor: null, descricao: 'a set table', serve: true, motivo: null })
    expect(m.usos).toContainEqual({ clienteId: UID, tipo: 'gerada', tokensEntrada: 0, tokensSaida: 0, custoUsd: 0.003, falha: null })
    expect(m.gravados[0].campos.foto_path).toBe(path)
    expect(escrita(m)).toContain('imagem ilustrativa')
  })

  test('bloqueada: registra o uso, não copia nada e grava só texto', async () => {
    const m = montar({ ctx: geral(), gerada: { ...GERADA, bloqueada: true } })
    expect(await melhorarUmPost(m.deps, pg())).toBe('pronto')
    expect(m.usos.filter((u) => u.tipo === 'gerada')).toHaveLength(1)
    expect(m.copias).toEqual([])
    expect(m.gravados[0].campos.foto_path).toBeNull()
  })

  test('sem chave de geração (gerarImagem null): só texto e nenhum uso gerada', async () => {
    const m = montar({ ctx: geral() })
    expect(await melhorarUmPost(m.deps, pg())).toBe('pronto')
    expect(m.gravados[0].campos.foto_path).toBeNull()
    expect(m.usos.filter((u) => u.tipo === 'gerada')).toEqual([])
  })

  test('geração que falha (null): só texto e nenhum uso gerada', async () => {
    const m = montar({ ctx: geral(), gerada: null })
    expect(await melhorarUmPost(m.deps, pg())).toBe('pronto')
    expect(m.geracoes).toHaveLength(1)
    expect(m.usos.filter((u) => u.tipo === 'gerada')).toEqual([])
  })

  test('restante <= 0: não gera imagem', async () => {
    const m = montar({ ctx: geral(), gerada: GERADA, restante: 0 })
    expect(await melhorarUmPost(m.deps, pg())).toBe('desistiu')
    expect(m.geracoes).toEqual([])
  })

  test('post de serviço sem fotos: não gera', async () => {
    const m = montar({ gerada: GERADA, ctx: contexto({ produtos: [{ id: 's1', nome: 'Escova', descricao: null, fotos: [], foto_path: null }] }) })
    expect(await melhorarUmPost(m.deps, post())).toBe('pronto')
    expect(m.geracoes).toEqual([])
  })

  test('ramo só de texto: nunca gera', async () => {
    const m = montar({ gerada: GERADA, ctx: contexto({ ramo: 'psicologia', produtos: [] }) })
    expect(await melhorarUmPost(m.deps, pg())).toBe('pronto')
    expect(m.geracoes).toEqual([])
  })

  test('formato: feed gera feed; stories gera vertical; o tempo da geração é no máximo 30 s', async () => {
    const m = montar({ ctx: geral(), gerada: GERADA })
    await melhorarUmPost(m.deps, pg())
    const m2 = montar({ ctx: geral(), gerada: GERADA })
    await melhorarUmPost(m2.deps, pg({ tipo: 'stories' }))
    expect(m.geracoes).toEqual([['a set table', 'feed', 30_000]])
    expect(m2.geracoes).toEqual([['a set table', 'vertical', 30_000]])
  })

  test('pouco tempo antes da geração: adiado e não gera', async () => {
    // prazo 80 s: a chamada de palavras-chave começa com 30 s úteis (>= 15 s) e leva 11 s; a geração vê
    // 69 s - 45 s (escrita) - 15 s (cópia) - 5 s (margem) = 4 s < 10 s e é adiada pela guarda de gerar (não pelo mínimo de chamada da IA)
    const m = montar({ ctx: geral(), gerada: GERADA, relogio: { t: 0 }, duracaoChamada: 11_000 })
    expect(await melhorarUmPost(m.deps, pg(), 80_000)).toBe('adiado')
    expect(m.pedidos.some((p) => p.esquema === ESQUEMA_PALAVRAS)).toBe(true)
    expect(m.geracoes).toEqual([])
    expect(m.marcados).toEqual([{ id: 'p1', estado: 'fila' }])
  })

  test('a cópia da imagem gerada também tem tempo reservado: sem ele, adia em vez de pagar e perder a imagem', async () => {
    // prazo 80 s, palavras-chave levam 15 s: sobram 65 s. Sem reservar a cópia (15 s) a geração teria 65 - 45 - 5 = 15 s
    // e seria feita; com a reserva sobram 0 s e o post é adiado sem gerar nem registrar uso.
    const m = montar({ ctx: geral(), gerada: GERADA, relogio: { t: 0 }, duracaoChamada: 15_000 })
    expect(await melhorarUmPost(m.deps, pg(), 80_000)).toBe('adiado')
    expect(m.pedidos.some((p) => p.esquema === ESQUEMA_PALAVRAS)).toBe(true)
    expect(m.geracoes).toEqual([])
    expect(m.usos.filter((u) => u.tipo === 'gerada')).toEqual([])
    expect(m.marcados).toEqual([{ id: 'p1', estado: 'fila' }])
  })

  test('pilar aprox: a escolha recebe a foto de Minhas fotos antes da foto de produto', async () => {
    const minha = `${UID}/negocio/f.jpg`, prod = `${UID}/produtos/a.jpg`
    const m = montar({
      ctx: contexto({ negocio: { nome: 'Studio Lia', insta: null, tom: 'proximo', fotos: [minha] } }),
      info: { [prod]: { descricao: 'Produto.', serve: true }, [minha]: { descricao: 'Fachada.', serve: true } },
    })
    await melhorarUmPost(m.deps, pg({ pilar: 'aprox' }))
    const e = JSON.stringify(m.pedidos.find((p) => p.esquema === ESQUEMA_ESCOLHA))
    expect(e.indexOf(minha)).toBeGreaterThan(-1)
    expect(e.indexOf(minha)).toBeLessThan(e.indexOf(prod))
    expect(e).toContain('Foto do próprio negócio: Fachada.')
  })

  test('imagem do banco ou do Pexels é ilustrativa; foto do cliente não', async () => {
    const m = montar({ ctx: geral(), banco: [{ path: 'beleza/b1.jpg', descricao: 'Pincéis.', serve: true }], escolher: () => ok({ id: 'beleza/b1.jpg' }) })
    await melhorarUmPost(m.deps, pg())
    expect(escrita(m)).toContain('imagem ilustrativa')
    const minha = `${UID}/negocio/f.jpg`
    const m2 = montar({
      ctx: contexto({ produtos: [], negocio: { nome: 'Studio Lia', insta: null, tom: 'proximo', fotos: [minha] } }),
      info: { [minha]: { descricao: 'Fachada.', serve: true } }, escolher: () => ok({ id: minha }),
    })
    await melhorarUmPost(m2.deps, pg())
    expect(escrita(m2)).not.toContain('imagem ilustrativa')
  })
})

describe('processarFila', () => {
  test('erro inesperado num post não derruba os outros e o post com erro desiste', async () => {
    const lotes = [[post({ id: 'a' }), post({ id: 'b' })], []]
    const marcados: string[] = []
    const feitos: string[] = []
    const r = await processarFila({
      pegar: async () => lotes.shift() ?? [],
      melhorar: async (p) => { if (p.id === 'a') throw new Error('boom'); feitos.push(p.id); return 'pronto' },
      desistir: async (p) => { marcados.push(p.id) },
      agora: () => 0,
    })
    expect(feitos).toEqual(['b'])
    expect(marcados).toEqual(['a'])
    expect(r).toEqual({ pronto: 1, desistiu: 0, 'cliente-mexeu': 0, adiado: 0, ocupado: 0, erro: 1 })
  })

  test('passa o prazo da execução (início + 110 s) para cada post', async () => {
    const prazos: number[] = []
    const lotes = [[post()], []]
    await processarFila({
      pegar: async () => lotes.shift() ?? [],
      melhorar: async (_p, prazo) => { prazos.push(prazo); return 'pronto' },
      desistir: async () => {},
      agora: () => 1_000,
    })
    expect(prazos).toEqual([111_000])
  })

  test('API ocupada num post: termina o lote e não pega outro; o lote é de 3', async () => {
    const limites: number[] = []
    const r = await processarFila({
      pegar: async (n) => { limites.push(n); return [post({ id: 'a' }), post({ id: 'b' })] },
      melhorar: async (p) => (p.id === 'a' ? 'ocupado' : 'pronto'),
      desistir: async () => {},
      agora: () => 0,
    })
    expect(limites).toEqual([3])
    expect(r).toMatchObject({ pronto: 1, ocupado: 1 })
  })

  test('para de pegar lotes quando o tempo acaba', async () => {
    let t = 0
    let pegou = 0
    await processarFila({
      pegar: async () => { pegou++; return [post()] },
      melhorar: async () => { t += 70_000; return 'pronto' },
      desistir: async () => {},
      agora: () => t,
    })
    expect(pegou).toBe(1)
  })
})

describe('revezamento das fotos do item', () => {
  const a = `${UID}/produtos/a.jpg`, b = `${UID}/produtos/b.jpg`, c = `${UID}/produtos/c.jpg`
  const ctx = contexto({ produtos: [{ id: 's1', nome: 'Escova progressiva', descricao: null, fotos: [a, b, c], foto_path: null }] })
  const info = { [a]: { descricao: 'A.', serve: true }, [b]: { descricao: 'B.', serve: true }, [c]: { descricao: 'C.', serve: true } }
  test('post de item prefere a foto nunca usada', async () => {
    const m = montar({ ctx, info, ultimoUso: { [a]: '2026-11-01T00:00:00Z', [b]: '2026-10-01T00:00:00Z' } })
    expect(await melhorarUmPost(m.deps, post())).toBe('pronto')
    expect(m.gravados[0].campos.foto_path).toBe(c)
    expect(m.usadas).toEqual([[UID, c]])
  })
  test('todas usadas: a usada há mais tempo', async () => {
    const m = montar({ ctx, info, ultimoUso: { [a]: '2026-11-01T00:00:00Z', [b]: '2026-09-01T00:00:00Z', [c]: '2026-10-01T00:00:00Z' } })
    await melhorarUmPost(m.deps, post())
    expect(m.gravados[0].campos.foto_path).toBe(b)
  })
  test('dois posts do mesmo item no mesmo lote não pegam a mesma foto', async () => {
    const m = montar({ ctx, info })
    await Promise.all([melhorarUmPost(m.deps, post({ id: 'p1', ordem: 0 })), melhorarUmPost(m.deps, post({ id: 'p2', ordem: 0 }))])
    const fotos = m.gravados.map((g) => g.campos.foto_path)
    expect(fotos).toHaveLength(2)
    expect(fotos[0]).not.toBe(fotos[1])
  })
  test('foto escolhida pelo cliente não muda nem registra uso de outra', async () => {
    const m = montar({ ctx, info, ultimoUso: { [a]: '2026-11-01T00:00:00Z' } })
    await melhorarUmPost(m.deps, post({ foto_path: a }))
    expect(m.gravados[0].campos.foto_path).toBe(a)
    expect(m.usadas).toEqual([])
  })
  test('cliente mexeu (gravar não pegou): não registra uso', async () => {
    const m = montar({ ctx, info, gravarPega: false })
    await melhorarUmPost(m.deps, post())
    expect(m.usadas).toEqual([])
  })
})

test('falha ao ler o uso das fotos: segue com o revezamento simples (não desiste do post)', async () => {
  const a = `${UID}/produtos/a.jpg`
  const m = montar({ info: { [a]: { descricao: 'A.', serve: true } } })
  m.deps.ultimoUso = async () => { throw new Error('rede') }
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(await melhorarUmPost(m.deps, post())).toBe('pronto')
  expect(m.gravados[0].campos.foto_path).toBe(a)
  log.mockRestore()
})

test('post refeito: o título anterior vai para a IA evitar', async () => {
  const m = montar({ info: { [`${UID}/produtos/a.jpg`]: { descricao: 'A.', serve: true } } })
  await melhorarUmPost(m.deps, post({ titulo_anterior: 'Título que já saiu' }))
  const escrita = m.pedidos.find((p) => p.esquema === ESQUEMA_POST)!
  expect(escrita.conteudo.map((c) => (c.tipo === 'texto' ? c.texto : '')).join('\n')).toContain('Título que já saiu')
})

test('post geral: foto do cliente usada há poucos dias fica de fora da escolha', async () => {
  const a = `${UID}/produtos/a.jpg`, b = `${UID}/produtos/b.jpg`
  const ctx = contexto({ produtos: [{ id: 's1', nome: 'Escova progressiva', descricao: null, fotos: [a, b], foto_path: null }] })
  const vistas: string[][] = []
  const m = montar({ ctx, info: { [a]: { descricao: 'A.', serve: true }, [b]: { descricao: 'B.', serve: true } },
    ultimoUso: { [a]: '2026-11-17T08:00:00Z' },
    escolher: (p) => { vistas.push(p.conteudo.map((c) => (c.tipo === 'texto' ? c.texto : '')).join('\n').match(/produtos\/[ab]\.jpg/g) ?? []); return ok({ id: b }) } })
  await melhorarUmPost(m.deps, post({ produto_id: null }))
  expect(vistas.flat()).toContain('produtos/b.jpg')
  expect(vistas.flat()).not.toContain('produtos/a.jpg')
})

test('Turismo, post geral: as fotos dos pacotes (destinos) não entram na escolha; as da própria empresa, sim', async () => {
  const destino = `${UID}/produtos/portugal.jpg`, loja = `${UID}/negocio/equipe.jpg`
  const ctx = contexto({ ramo: 'turismo', negocio: { nome: 'Malibu', insta: null, tom: 'proximo', fotos: [loja] },
    produtos: [{ id: 'p', nome: 'Portugal', descricao: null, fotos: [destino], foto_path: null }] })
  const vistas: string[] = []
  const m = montar({ ctx, info: { [destino]: { descricao: 'Prédio histórico em Portugal.', serve: true }, [loja]: { descricao: 'Equipe da agência.', serve: true } },
    escolher: (p) => { vistas.push(p.conteudo.map((c) => (c.tipo === 'texto' ? c.texto : '')).join('\n')); return ok({ id: null }) } })
  await melhorarUmPost(m.deps, post({ produto_id: null, titulo: 'Qual o peso ideal da bagagem?' }))
  const tudo = vistas.join('\n')
  expect(tudo).not.toContain('produtos/portugal.jpg')
  expect(tudo).toContain('negocio/equipe.jpg')
})

test('a escolha da imagem exige que ela mostre o assunto do texto (senão, nenhuma)', async () => {
  const { INSTRUCOES_ESCOLHA } = await import('../../supabase/functions/_shared/ia/instrucoes.ts')
  expect(INSTRUCOES_ESCOLHA).toContain('mostrar o assunto do texto')
  expect(INSTRUCOES_ESCOLHA).toContain('Foto de um destino ou lugar específico só serve se o post fala desse lugar')
})

describe('criadora: foto do banco do nicho, por regra (sem a IA)', () => {
  const NICHO = 'autoestima feminina'
  const banco = [
    { path: 'criadora/a1.jpg', descricao: 'Mulher sorrindo.', serve: true, expressao: 'sorrindo' as const, nicho: NICHO },
    { path: 'criadora/a2.jpg', descricao: 'Mulher séria.', serve: true, expressao: 'seria' as const, nicho: NICHO },
    { path: 'criadora/o1.jpg', descricao: 'Outro nicho, séria.', serve: true, expressao: 'seria' as const, nicho: 'maternidade' },
  ]
  const cri = (nicho: string | null = 'Autoestima Feminina') => contexto({
    ramo: 'criadora', produtos: [], negocio: { nome: 'Karem', insta: null, tom: 'proximo', fotos: [], nicho },
  })
  const pg = (extra: Partial<PostDaFila> = {}) => post({ produto_id: null, ...extra })
  const escolhas = (m: ReturnType<typeof montar>) => m.pedidos.filter((p) => p.esquema === ESQUEMA_ESCOLHA)

  test('post intimo recebe a foto seria do nicho do cliente; nenhuma chamada de escolha da IA', async () => {
    const m = montar({ ctx: cri(), banco })
    expect(await melhorarUmPost(m.deps, pg({ tom: 'intimo' }))).toBe('pronto')
    expect(m.bancoArgs).toEqual([['criadora', NICHO]])
    expect(escolhas(m)).toEqual([])
    expect(m.copias).toEqual(['criadora/a2.jpg'])
    expect(m.usadas).toEqual([[UID, 'criadora/a2.jpg']])
    expect(m.gravados[0].campos.foto_path).toBe(`${UID}/banco/banco-a2.jpg`)
    expect(m.fotosGravadas).toContainEqual({ path: `${UID}/banco/banco-a2.jpg`, cliente_id: UID, origem: 'banco', ramo: 'criadora',
      descricao: 'Mulher séria.', serve: true, motivo: null, expressao: 'seria', nicho: NICHO })
  })

  test('ideias sem IA: post de ideia ganha a foto do banco e mantém o texto, sem nenhuma chamada à IA', async () => {
    const m = montar({ ctx: { ...cri(), ideiasSemIa: true }, banco, restante: 0 })
    expect(await melhorarUmPost(m.deps, pg({ tom: 'intimo', ideia_id: 'criadora-autoestima-001' }))).toBe('pronto')
    expect(m.pedidos).toEqual([])
    expect(m.usos).toEqual([])
    expect(m.gravados).toEqual([])
    expect(m.soFotos).toEqual([{ id: 'p1', foto_path: `${UID}/banco/banco-a2.jpg` }])
    expect(m.usadas).toEqual([[UID, 'criadora/a2.jpg']])
  })

  test('story de enquete do banco (título = enquete_pergunta da ideia): ganha foto, mantém o título e a IA de texto nunca roda', async () => {
    const m = montar({ ctx: cri(), banco, restante: 0, perguntas: { 'i-enq': 'Você já sentiu isso?' } })
    const story = pg({ tipo: 'stories', formato: 'arte', tom: 'intimo', ideia_id: 'i-enq', titulo: 'Você já sentiu isso?' })
    expect(await melhorarUmPost(m.deps, story)).toBe('pronto')
    expect(m.pedidos.some((p) => p.esquema === ESQUEMA_POST)).toBe(false)
    expect(m.pedidos).toEqual([])
    expect(m.usos).toEqual([])
    expect(m.gravados).toEqual([])
    expect(m.soFotos).toEqual([{ id: 'p1', foto_path: `${UID}/banco/banco-a2.jpg` }])
  })

  test('story de enquete do banco em ramo comum (sem ideias sem IA): só a foto, sem texto da IA e sem gastar a cota', async () => {
    const m = montar({ restante: 0, perguntas: { 'i-enq': 'Faz sentido?' }, info: { [`${UID}/produtos/a.jpg`]: { descricao: 'Cabelo.', serve: true } } })
    const r = await melhorarUmPost(m.deps, post({ tipo: 'stories', ideia_id: 'i-enq', titulo: 'Faz sentido?', produto_id: 's1' }))
    expect(r).toBe('pronto')
    expect(m.pedidos.some((p) => p.esquema === ESQUEMA_POST)).toBe(false)
    expect(m.gravados).toEqual([])
    expect(m.soFotos).toHaveLength(1)
  })

  test('story de ideia cujo título não é a pergunta do banco (ou feed) segue o caminho normal, com a IA escrevendo', async () => {
    const m = montar({ perguntas: { 'i-enq': 'Outra pergunta?' } })
    await melhorarUmPost(m.deps, post({ tipo: 'stories', ideia_id: 'i-enq', titulo: 'Faz sentido?' }))
    expect(m.soFotos).toEqual([])
    expect(m.pedidos.some((p) => p.esquema === ESQUEMA_POST)).toBe(true)
    const m2 = montar({ perguntas: { 'i-enq': 'Faz sentido?' } })
    await melhorarUmPost(m2.deps, post({ tipo: 'feed', ideia_id: 'i-enq', titulo: 'Faz sentido?' }))
    expect(m2.soFotos).toEqual([])
    expect(m2.pedidos.some((p) => p.esquema === ESQUEMA_POST)).toBe(true)
  })

  test('ideias sem IA: o cliente mexeu no post enquanto isso -> pulado, nada sobrescrito', async () => {
    const m = montar({ ctx: { ...cri(), ideiasSemIa: true }, banco, gravarPega: false })
    expect(await melhorarUmPost(m.deps, pg({ ideia_id: 'criadora-autoestima-001' }))).toBe('cliente-mexeu')
    expect(m.marcados).toEqual([{ id: 'p1', estado: 'pulado' }])
  })

  test('ideias sem IA: post que não é de ideia continua com a IA escrevendo', async () => {
    const m = montar({ ctx: { ...cri(), ideiasSemIa: true }, banco })
    expect(await melhorarUmPost(m.deps, pg({ tom: 'leve', ideia_id: null }))).toBe('pronto')
    expect(m.soFotos).toEqual([])
    expect(m.gravados).toHaveLength(1)
  })

  test('post leve (ou sem tom) recebe a sorrindo', async () => {
    const m = montar({ ctx: cri(), banco })
    await melhorarUmPost(m.deps, pg({ tom: 'leve' }))
    await melhorarUmPost(montar({ ctx: cri(), banco }).deps, pg({ tom: null }))
    expect(m.copias).toEqual(['criadora/a1.jpg'])
  })

  test('nunca foto de outro nicho: so a de outro nicho no banco -> nao usa o banco', async () => {
    const m = montar({ ctx: cri(), banco: [banco[2]], gerada: null })
    await melhorarUmPost(m.deps, pg({ tom: 'intimo' }))
    expect(m.copias).not.toContain('criadora/o1.jpg')
    expect(m.copias.some((c) => c.startsWith('criadora/'))).toBe(false)
  })

  test('sem foto livre no nicho (usadas em 90 dias): repete a do nicho com a expressão certa (sem Pexels, sem imagem gerada)', async () => {
    const m = montar({ ctx: cri(), banco, usadasBanco: ['criadora/a1.jpg', 'criadora/a2.jpg'],
      pexels: [{ id: '9', url: 'https://images.pexels.com/9.jpg', autor: 'Ana' }], gerada: GERADA })
    expect(await melhorarUmPost(m.deps, pg({ tom: 'intimo' }))).toBe('pronto')
    expect(m.copias).toEqual(['criadora/a2.jpg'])
    expect(m.buscas).not.toContain('pexels')
    expect(m.gravados[0].campos.foto_path).toBe(`${UID}/banco/banco-a2.jpg`)
  })

  test('criadora: depois de gravar, alinha a foto do dia (só na criadora)', async () => {
    const m = montar({ ctx: cri(), banco })
    await melhorarUmPost(m.deps, pg({ tom: 'leve' }))
    expect(m.alinhados).toEqual(['p1'])
    const b = montar({ info: { [`${UID}/produtos/a.jpg`]: { descricao: 'x', serve: true } } })
    await melhorarUmPost(b.deps, post())
    expect(b.alinhados).toEqual([])
  })

  test('outro post do mesmo dia já tem foto do banco: usa a mesma, sem copiar outra', async () => {
    const m = montar({ ctx: cri(), banco, fotoDoDia: { '2026-12-03': `${UID}/banco/banco-a1.jpg` } })
    expect(await melhorarUmPost(m.deps, pg({ tom: 'intimo', data: '2026-12-03' }))).toBe('pronto')
    expect(m.copias).toEqual([])
    expect(m.gravados[0].campos.foto_path).toBe(`${UID}/banco/banco-a1.jpg`)
  })

  test('dois posts do mesmo dia no mesmo lote: a mesma foto', async () => {
    const m = montar({ ctx: cri(), banco, reservadas: new Set() })
    await Promise.all([melhorarUmPost(m.deps, pg({ id: 'p1', tom: 'leve', data: '2026-12-04' })), melhorarUmPost(m.deps, pg({ id: 'p2', tom: 'intimo', data: '2026-12-04' }))])
    expect(m.copias).toHaveLength(1)
    expect(new Set(m.gravados.map((g) => g.campos.foto_path)).size).toBe(1)
  })

  test('dois posts de dias diferentes no mesmo lote nao pegam a mesma foto enquanto ha outras livres', async () => {
    const reservadas = new Set<string>()
    const m = montar({ ctx: cri(), banco, reservadas })
    await Promise.all([melhorarUmPost(m.deps, pg({ id: 'p1', tom: 'leve', data: '2026-12-05' })), melhorarUmPost(m.deps, pg({ id: 'p2', tom: 'leve', data: '2026-12-06' }))])
    expect(new Set(m.copias).size).toBe(2)
  })

  test('a foto de modelo vai no post, mas a reescrita da IA nao recebe imagem', async () => {
    const m = montar({ ctx: cri(), banco })
    await melhorarUmPost(m.deps, pg({ tom: 'intimo' }))
    expect(m.gravados[0].campos.foto_path).toBe(`${UID}/banco/banco-a2.jpg`)
    expect(imagensDo(m.pedidos.find((p) => p.esquema === ESQUEMA_POST)!)).toEqual([])
    expect(JSON.stringify(m.pedidos.find((p) => p.esquema === ESQUEMA_POST))).toContain('foto ilustrativa de modelo')
  })

  test('criadora com foto_path ja de modelo do banco (Refazer): a IA nao recebe a imagem', async () => {
    const path = `${UID}/banco/x.jpg`
    const m = montar({ ctx: cri(), banco, info: { [path]: { descricao: 'Mulher séria.', serve: true } } })
    expect(await melhorarUmPost(m.deps, pg({ tom: 'intimo', foto_path: path }))).toBe('pronto')
    const p = m.pedidos.find((x) => x.esquema === ESQUEMA_POST)!
    expect(imagensDo(p)).toEqual([])
    expect(JSON.stringify(p)).toContain('foto ilustrativa de modelo')
    expect(m.gravados[0].campos.foto_path).toBe(path)
  })

  test('outro ramo com foto_path em banco/: a imagem continua indo para a IA', async () => {
    const path = `${UID}/banco/x.jpg`
    const m = montar({ ctx: contexto({ produtos: [] }), info: { [path]: { descricao: 'Pincéis.', serve: true } } })
    await melhorarUmPost(m.deps, pg({ foto_path: path }))
    expect(imagensDo(m.pedidos.find((x) => x.esquema === ESQUEMA_POST)!)).toEqual([`https://assinada/${path}`])
  })

  test('post sem foto marcado pelo cliente continua sem foto', async () => {
    const m = montar({ ctx: cri(), banco })
    await melhorarUmPost(m.deps, pg({ tom: 'intimo', sem_foto: true }))
    expect(m.copias).toEqual([])
  })

  // R16: os Temas da criadora (produto_id) sem foto que sirva seguem a regra do banco do nicho
  const tema = (fotos: string[]) => contexto({
    ramo: 'criadora', negocio: { nome: 'Karem', insta: null, tom: 'proximo', fotos: [], nicho: 'Autoestima Feminina' },
    produtos: [{ id: 't1', nome: 'Autocuidado', descricao: 'Tema', fotos, foto_path: null }],
  })
  test('tema da criadora sem foto: foto do banco do nicho por regra, sem escolha da IA e sem imagem na reescrita', async () => {
    const m = montar({ ctx: tema([]), banco })
    expect(await melhorarUmPost(m.deps, pg({ produto_id: 't1', tom: 'intimo' }))).toBe('pronto')
    expect(m.bancoArgs).toEqual([['criadora', NICHO]])
    expect(escolhas(m)).toEqual([])
    expect(m.copias).toEqual(['criadora/a2.jpg'])
    expect(m.gravados[0].campos.foto_path).toBe(`${UID}/banco/banco-a2.jpg`)
    expect(imagensDo(m.pedidos.find((p) => p.esquema === ESQUEMA_POST)!)).toEqual([])
  })
  test('tema da criadora só com foto que não serve: também vai para o banco do nicho', async () => {
    const ruim = `${UID}/produtos/ruim.jpg`
    const m = montar({ ctx: tema([ruim]), banco, info: { [ruim]: { descricao: 'Desfocada.', serve: false } } })
    await melhorarUmPost(m.deps, pg({ produto_id: 't1', tom: 'leve' }))
    expect(m.copias).toEqual(['criadora/a1.jpg'])
    expect(m.gravados[0].campos.foto_path).toBe(`${UID}/banco/banco-a1.jpg`)
    expect(imagensDo(m.pedidos.find((p) => p.esquema === ESQUEMA_POST)!)).toEqual([])
  })
  test('tema da criadora com foto que serve: fica com a foto do tema (o banco nem é lido)', async () => {
    const boa = `${UID}/produtos/boa.jpg`
    const m = montar({ ctx: tema([boa]), banco, info: { [boa]: { descricao: 'Caderno e chá.', serve: true } } })
    await melhorarUmPost(m.deps, pg({ produto_id: 't1', tom: 'intimo' }))
    expect(m.buscas).not.toContain('banco')
    expect(m.copias).toEqual([])
    expect(m.gravados[0].campos.foto_path).toBe(boa)
  })

  test('criadora sem nicho preenchido: nao usa o banco', async () => {
    const m = montar({ ctx: cri(null), banco, gerada: null })
    await melhorarUmPost(m.deps, pg({ tom: 'intimo' }))
    expect(m.buscas).not.toContain('banco')
  })

  test('ramo que nao e criadora continua igual: a IA escolhe e o banco e pedido so pelo ramo', async () => {
    const m = montar({ ctx: contexto({ produtos: [] }), banco: [{ path: 'beleza/b1.jpg', descricao: 'Pincéis.', serve: true }],
      escolher: () => ok({ id: 'beleza/b1.jpg' }) })
    await melhorarUmPost(m.deps, pg({ tom: 'intimo' }))
    expect(m.bancoArgs).toEqual([['beleza', undefined]])
    expect(escolhas(m)).toHaveLength(1)
    expect(m.fotosGravadas.find((f) => f.origem === 'banco')).toEqual({ path: `${UID}/banco/banco-b1.jpg`, cliente_id: UID,
      origem: 'banco', ramo: 'beleza', descricao: 'Pincéis.', serve: true, motivo: null })
  })
})
