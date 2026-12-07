import { descreverFotos, MAX_FOTOS, type DepsDescrever, type LinhaFotoIA } from '../../supabase/functions/descrever-fotos/acoes.ts'
import type { ChamarIA, PedidoIA, RespostaIA } from '../../supabase/functions/_shared/ia/escrever.ts'
import type { RegistroUso } from '../../supabase/functions/_shared/ia/uso.ts'

const UID = '11111111-1111-1111-1111-111111111111'
const OUTRO = '22222222-2222-2222-2222-222222222222'
const BOA: RespostaIA = { ok: true, tokensEntrada: 1500, tokensSaida: 80, dados: { descricao: 'Fachada da loja.', serve: true, motivo: null } }
const RUIM: RespostaIA = { ok: true, tokensEntrada: 1500, tokensSaida: 80, dados: { descricao: 'Foto escura.', serve: false, motivo: 'Escura demais.' } }

function montar(o: {
  admin?: boolean, resposta?: (p: PedidoIA) => RespostaIA, semChave?: boolean, restante?: number | null,
  descritas?: string[], semExpressao?: string[], semArquivo?: string[], linhas?: Record<string, Partial<LinhaFotoIA>>, cliente?: Awaited<ReturnType<DepsDescrever['cliente']>>,
} = {}) {
  const pedidos: PedidoIA[] = []
  const gravadas: LinhaFotoIA[] = []
  // linhas já em fotos_ia (path -> linha), para ver o que o redescrever muda
  const linhas = new Map<string, Partial<LinhaFotoIA>>(Object.entries(o.linhas ?? {}))
  const expressoes: [string, string][] = []
  const usos: RegistroUso[] = []
  const urls: [string, string][] = []
  const chamar: ChamarIA = async (p) => { pedidos.push(p); return (o.resposta ?? (() => BOA))(p) }
  const deps: DepsDescrever = {
    quem: { id: UID, admin: o.admin ?? false },
    cliente: async () => (o.cliente !== undefined ? o.cliente
      : { id: UID, situacao: 'ativo', senha_provisoria: false, ramo: 'beleza' }),
    jaDescritas: async (paths) => paths.filter((p) => (o.descritas ?? []).includes(p)),
    semExpressao: async (paths) => paths.filter((p) => (o.semExpressao ?? []).includes(p)),
    urlAssinada: async (bucket, path) => {
      urls.push([bucket, path])
      return (o.semArquivo ?? []).includes(path) ? null : `https://assinada/${bucket}/${path}`
    },
    chamar: o.semChave ? null : chamar,
    restanteNoMes: async () => (o.restante ?? null) === null ? null : o.restante! - usos.length * 0.30,
    registrarUso: async (r) => { usos.push(r) },
    gravarFoto: async (l) => { gravadas.push(l); linhas.set(l.path, l) },
    // como o update do index.ts: só a expressão, só onde ainda é nula
    gravarExpressao: async (path, expressao) => {
      expressoes.push([path, expressao])
      const l = linhas.get(path)
      if (l && l.expressao == null) linhas.set(path, { ...l, expressao })
    },
  }
  return { deps, pedidos, gravadas, usos, urls, linhas, expressoes }
}

describe('cliente', () => {
  test('só paths alheios: 403 e a IA não é chamada', async () => {
    const m = montar()
    const r = await descreverFotos({ paths: [`${OUTRO}/negocio/a.jpg`] }, m.deps)
    expect(r.status).toBe(403)
    expect(m.pedidos).toHaveLength(0)
    expect(m.urls).toHaveLength(0)
  })

  test('paths misturados: descreve só os dele, no bucket marcas, e grava como origem cliente', async () => {
    const m = montar({ resposta: (p) => (p.conteudo.some((c) => c.tipo === 'imagem' && c.url.endsWith('b.jpg')) ? RUIM : BOA) })
    const r = await descreverFotos({ paths: [`${UID}/negocio/a.jpg`, `${OUTRO}/negocio/x.jpg`, `${UID}/produtos/b.jpg`] }, m.deps)
    expect(r.status).toBe(200)
    expect(r.corpo).toEqual({ descritas: 2, fotos: [
      { path: `${UID}/negocio/a.jpg`, serve: true, motivo: null, expressao: 'neutra' },
      { path: `${UID}/produtos/b.jpg`, serve: false, motivo: 'Escura demais.', expressao: 'neutra' },
    ] })
    expect(m.urls.every(([b, p]) => b === 'marcas' && p.startsWith(`${UID}/`))).toBe(true)
    expect(m.gravadas).toContainEqual({ path: `${UID}/negocio/a.jpg`, cliente_id: UID, origem: 'cliente', ramo: 'beleza',
      descricao: 'Fachada da loja.', serve: true, motivo: null, expressao: 'neutra' })
    expect(m.usos).toHaveLength(2)
    expect(m.usos.every((u) => u.clienteId === UID && u.tipo === 'foto')).toBe(true)
  })

  test('fotos já descritas não chamam a IA', async () => {
    const m = montar({ descritas: [`${UID}/negocio/a.jpg`] })
    const r = await descreverFotos({ paths: [`${UID}/negocio/a.jpg`, `${UID}/negocio/b.jpg`] }, m.deps)
    expect(r.corpo).toMatchObject({ descritas: 1 })
    expect(m.pedidos).toHaveLength(1)
    expect(m.urls.map(([, p]) => p)).toEqual([`${UID}/negocio/b.jpg`])
  })

  test('restante <= 0: 200 com zero e sem chamar a IA', async () => {
    const m = montar({ restante: 0 })
    const r = await descreverFotos({ paths: [`${UID}/negocio/a.jpg`, `${UID}/negocio/b.jpg`] }, m.deps)
    expect(r).toEqual({ status: 200, corpo: { descritas: 0, fotos: [] } })
    expect(m.pedidos).toHaveLength(0)
    expect(m.gravadas).toHaveLength(0)
  })

  test('a cota esgota no meio: para de chamar', async () => {
    const m = montar({ restante: 0.30 })
    const paths = [1, 2, 3, 4, 5].map((i) => `${UID}/negocio/${i}.jpg`)
    const r = await descreverFotos({ paths }, m.deps)
    expect(r.corpo).toMatchObject({ descritas: 1 })
    expect(m.pedidos).toHaveLength(1)
  })

  test('sem chave da Anthropic: 200 com zero', async () => {
    const m = montar({ semChave: true })
    const r = await descreverFotos({ paths: [`${UID}/negocio/a.jpg`] }, m.deps)
    expect(r).toEqual({ status: 200, corpo: { descritas: 0, fotos: [] } })
    expect(m.urls).toHaveLength(0)
  })

  test('arquivo que não existe no Storage é pulado sem chamar a IA', async () => {
    const m = montar({ semArquivo: [`${UID}/negocio/a.jpg`] })
    const r = await descreverFotos({ paths: [`${UID}/negocio/a.jpg`] }, m.deps)
    expect(r.corpo).toEqual({ descritas: 0, fotos: [] })
    expect(m.pedidos).toHaveLength(0)
  })

  test('IA falha: a foto não é gravada (fica para a próxima vez), mas o uso conta', async () => {
    const m = montar({ resposta: () => ({ ok: false, motivo: 'recusa', tokensEntrada: 10, tokensSaida: 0 }) })
    const r = await descreverFotos({ paths: [`${UID}/negocio/a.jpg`] }, m.deps)
    expect(r.corpo).toEqual({ descritas: 0, fotos: [] })
    expect(m.gravadas).toHaveLength(0)
    expect(m.usos).toHaveLength(1)
  })

  test('cliente inativo ou com senha provisória: 403', async () => {
    for (const cliente of [null, { id: UID, situacao: 'pausado', senha_provisoria: false, ramo: 'beleza' },
      { id: UID, situacao: 'ativo', senha_provisoria: true, ramo: 'beleza' }]) {
      const m = montar({ cliente })
      expect((await descreverFotos({ paths: [`${UID}/negocio/a.jpg`] }, m.deps)).status).toBe(403)
      expect(m.pedidos).toHaveLength(0)
    }
  })

  test('cliente não descreve o banco nem manda ramo para virar admin', async () => {
    const m = montar()
    const r = await descreverFotos({ paths: ['beleza/a.jpg'], ramo: 'beleza' }, m.deps)
    expect(r.status).toBe(403)
    expect(m.pedidos).toHaveLength(0)
  })

  test('cópias em {uid}/banco/ (Pexels, Pixabay, banco próprio) não viram fotos do cliente', async () => {
    const m = montar()
    const r = await descreverFotos({ paths: [`${UID}/banco/pexels-123.jpg`] }, m.deps)
    expect(r.status).toBe(403)
    expect(m.pedidos).toHaveLength(0)
  })

  test('caminho com ".." é recusado', async () => {
    const m = montar()
    const r = await descreverFotos({ paths: [`${UID}/../${OUTRO}/a.jpg`] }, m.deps)
    expect(r.status).toBe(403)
    expect(m.pedidos).toHaveLength(0)
  })
})

describe('entrada', () => {
  test.each([
    [null], [{}], [{ paths: 'a.jpg' }], [{ paths: [] }], [{ paths: [1] }],
    [{ paths: Array.from({ length: MAX_FOTOS + 1 }, (_, i) => `${UID}/negocio/${i}.jpg`) }],
  ])('inválida %#: 400', async (entrada) => {
    const m = montar()
    expect((await descreverFotos(entrada, m.deps)).status).toBe(400)
  })

  test('até 30 fotos por vez', () => {
    expect(MAX_FOTOS).toBe(30)
  })

  test('paths repetidos contam uma vez', async () => {
    const m = montar()
    const r = await descreverFotos({ paths: [`${UID}/negocio/a.jpg`, `${UID}/negocio/a.jpg`] }, m.deps)
    expect(r.corpo).toMatchObject({ descritas: 1 })
    expect(m.pedidos).toHaveLength(1)
  })
})

describe('admin', () => {
  test('com ramo: lê do bucket banco e grava origem banco, cliente_id null; uso sem cliente e sem limite', async () => {
    const m = montar({ admin: true, restante: 0, cliente: null })
    const r = await descreverFotos({ paths: ['beleza/a.jpg', 'beleza/b.jpg'], ramo: 'beleza' }, m.deps)
    expect(r.status).toBe(200)
    expect(r.corpo).toMatchObject({ descritas: 2 })
    expect(m.urls).toEqual([['banco', 'beleza/a.jpg'], ['banco', 'beleza/b.jpg']])
    expect(m.gravadas[0]).toEqual({ path: 'beleza/a.jpg', cliente_id: null, origem: 'banco', ramo: 'beleza',
      descricao: 'Fachada da loja.', serve: true, motivo: null, expressao: 'neutra' })
    expect(m.usos.every((u) => u.clienteId === null && u.tipo === 'foto')).toBe(true)
    // o contexto da foto fala do ramo
    expect(m.pedidos[0].conteudo.some((c) => c.tipo === 'texto' && /beleza/i.test(c.texto))).toBe(true)
  })

  test('criadora: exige o nicho (400 sem ele, sem chamar a IA) e grava o nicho normalizado', async () => {
    const m = montar({ admin: true, cliente: null })
    expect((await descreverFotos({ paths: ['criadora/a.jpg'], ramo: 'criadora' }, m.deps)).status).toBe(400)
    expect((await descreverFotos({ paths: ['criadora/a.jpg'], ramo: 'criadora', nicho: '   ' }, m.deps)).status).toBe(400)
    expect(m.pedidos).toHaveLength(0)
    const r = await descreverFotos({ paths: ['criadora/a.jpg'], ramo: 'criadora', nicho: '  Autoestima   Feminina ' }, m.deps)
    expect(r.status).toBe(200)
    expect(m.gravadas[0]).toEqual({ path: 'criadora/a.jpg', cliente_id: null, origem: 'banco', ramo: 'criadora', nicho: 'autoestima feminina',
      descricao: 'Fachada da loja.', serve: true, motivo: null, expressao: 'neutra' })
  })

  test('criadora: nicho com mais de 60 caracteres: 400; com 60: ok', async () => {
    const m = montar({ admin: true, cliente: null })
    expect((await descreverFotos({ paths: ['criadora/a.jpg'], ramo: 'criadora', nicho: 'a'.repeat(61) }, m.deps)).status).toBe(400)
    expect(m.pedidos).toHaveLength(0)
    expect((await descreverFotos({ paths: ['criadora/a.jpg'], ramo: 'criadora', nicho: 'a'.repeat(60) }, m.deps)).status).toBe(200)
  })

  test('outro ramo: o nicho enviado e ignorado (a linha continua igual a de hoje)', async () => {
    const m = montar({ admin: true, cliente: null })
    await descreverFotos({ paths: ['beleza/a.jpg'], ramo: 'beleza', nicho: 'qualquer' }, m.deps)
    expect(m.gravadas[0]).not.toHaveProperty('nicho')
  })

  test('ramo inválido: 400', async () => {
    const m = montar({ admin: true })
    expect((await descreverFotos({ paths: ['xyz/a.jpg'], ramo: 'xyz' }, m.deps)).status).toBe(400)
  })

  test('sem ramo: 400', async () => {
    const m = montar({ admin: true })
    expect((await descreverFotos({ paths: ['beleza/a.jpg'] }, m.deps)).status).toBe(400)
  })

  test('só paths fora da pasta do ramo: 403', async () => {
    const m = montar({ admin: true })
    const r = await descreverFotos({ paths: [`${UID}/negocio/a.jpg`, 'turismo/a.jpg'], ramo: 'beleza' }, m.deps)
    expect(r.status).toBe(403)
    expect(m.pedidos).toHaveLength(0)
  })
})

describe('expressão da foto', () => {
  const comExpressao = (expressao: unknown): RespostaIA => ({ ok: true, tokensEntrada: 1, tokensSaida: 1,
    dados: { descricao: 'Moça de frente.', serve: true, motivo: null, expressao } })

  test('a IA diz sorrindo: grava sorrindo', async () => {
    const m = montar({ resposta: () => comExpressao('sorrindo') })
    await descreverFotos({ paths: [`${UID}/negocio/a.jpg`] }, m.deps)
    expect(m.gravadas[0].expressao).toBe('sorrindo')
  })

  test('valor fora da lista (ou ausente) grava neutra', async () => {
    for (const v of ['feliz', 3, null, undefined]) {
      const m = montar({ resposta: () => comExpressao(v) })
      await descreverFotos({ paths: [`${UID}/negocio/a.jpg`] }, m.deps)
      expect(m.gravadas[0].expressao).toBe('neutra')
    }
  })

  test('o pedido à IA exige expressao no esquema', async () => {
    const m = montar()
    await descreverFotos({ paths: [`${UID}/negocio/a.jpg`] }, m.deps)
    const esq = m.pedidos[0].esquema as { required: string[] }
    expect(esq.required).toContain('expressao')
  })

  test('admin com redescrever descreve de novo só as já descritas sem expressão', async () => {
    const m = montar({ admin: true, cliente: null, descritas: ['beleza/a.jpg', 'beleza/b.jpg'], semExpressao: ['beleza/a.jpg'] })
    const r = await descreverFotos({ paths: ['beleza/a.jpg', 'beleza/b.jpg', 'beleza/c.jpg'], ramo: 'beleza', redescrever: true }, m.deps)
    expect(r.corpo).toMatchObject({ descritas: 2 })
    // a nova é gravada inteira; a já descrita só ganha a expressão
    expect(m.gravadas.map((g) => g.path)).toEqual(['beleza/c.jpg'])
    expect(m.expressoes.map(([p]) => p)).toEqual(['beleza/a.jpg'])
  })

  test('admin sem redescrever: foto já descrita continua pulada', async () => {
    const m = montar({ admin: true, cliente: null, descritas: ['beleza/a.jpg'], semExpressao: ['beleza/a.jpg'] })
    const r = await descreverFotos({ paths: ['beleza/a.jpg'], ramo: 'beleza' }, m.deps)
    expect(r.corpo).toEqual({ descritas: 0, fotos: [] })
  })

  test('cliente com redescrever: refaz só as próprias fotos sem expressão e devolve a expressão', async () => {
    const m = montar({ resposta: () => comExpressao('sorrindo'),
      descritas: [`${UID}/negocio/a.jpg`, `${UID}/negocio/b.jpg`], semExpressao: [`${UID}/negocio/a.jpg`] })
    const r = await descreverFotos({ paths: [`${UID}/negocio/a.jpg`, `${UID}/negocio/b.jpg`, `${OUTRO}/negocio/x.jpg`], redescrever: true }, m.deps)
    expect(r.corpo).toEqual({ descritas: 1, fotos: [{ path: `${UID}/negocio/a.jpg`, expressao: 'sorrindo' }] })
    expect(m.gravadas).toEqual([])
    expect(m.expressoes).toEqual([[`${UID}/negocio/a.jpg`, 'sorrindo']])
    expect(m.usos).toHaveLength(1)
    expect(m.usos[0].clienteId).toBe(UID)
  })

  test('redescrever nunca troca descrição, serve nem motivo: foto que servia continua servindo mesmo se a IA disser que não', async () => {
    const path = `${UID}/negocio/a.jpg`
    const antes = { path, cliente_id: UID, origem: 'cliente' as const, ramo: 'beleza', descricao: 'Fachada da loja.', serve: true, motivo: null, expressao: null }
    const m = montar({ resposta: () => ({ ok: true, tokensEntrada: 1, tokensSaida: 1, dados: { descricao: 'Outra coisa.', serve: false, motivo: 'Escura.', expressao: 'seria' } }),
      descritas: [path], semExpressao: [path], linhas: { [path]: antes } })
    const r = await descreverFotos({ paths: [path], redescrever: true }, m.deps)
    expect(m.gravadas).toEqual([])
    expect(m.linhas.get(path)).toEqual({ ...antes, expressao: 'seria' })
    expect((r.corpo as { fotos: unknown[] }).fotos).toEqual([{ path, expressao: 'seria' }])
  })

  test('redescrever de foto que já ganhou expressão (corrida): a expressão gravada fica', async () => {
    const path = `${UID}/negocio/a.jpg`
    const m = montar({ resposta: () => comExpressao('seria'), descritas: [path], semExpressao: [path],
      linhas: { [path]: { path, descricao: 'x', serve: true, motivo: null, expressao: 'sorrindo' } } })
    await descreverFotos({ paths: [path], redescrever: true }, m.deps)
    expect(m.linhas.get(path)?.expressao).toBe('sorrindo')
  })

  test('cliente com redescrever só de fotos alheias: 403', async () => {
    const m = montar({ descritas: [`${OUTRO}/negocio/x.jpg`], semExpressao: [`${OUTRO}/negocio/x.jpg`] })
    expect((await descreverFotos({ paths: [`${OUTRO}/negocio/x.jpg`], redescrever: true }, m.deps)).status).toBe(403)
    expect(m.pedidos).toHaveLength(0)
  })
})
