import { gerarMesDoCliente, type DepsMes } from '../../supabase/functions/gerar-mes/acoes.ts'

const falsos = (extra: Partial<DepsMes> = {}): DepsMes => ({
  cliente: async () => ({ id: 'c1', situacao: 'ativo', senha_provisoria: false, ramo: 'ferramentas' }),
  negocio: async () => ({ nome: 'Ferragens', insta: null, tom: 'proximo', horario: '19:00' }),
  produtos: async () => [{ id: 'p1', nome: 'Furadeira', descricao: null, preco: 99.9 }],
  mesesGerados: async () => [],
  hoje: () => '2026-11-16',
  salvar: vi.fn(async () => ({ id: 'm1' })),
  ideias: async () => [],
  ideiasRecentes: async () => [],
  ...extra,
})

test.each([
  ['sem cliente', { cliente: async () => null }],
  ['bloqueado', { cliente: async () => ({ id: 'c1', situacao: 'bloqueado', senha_provisoria: false, ramo: 'ferramentas' }) }],
  ['senha provisória', { cliente: async () => ({ id: 'c1', situacao: 'ativo', senha_provisoria: true, ramo: 'ferramentas' }) }],
])('%s → 403', async (_, extra) => {
  expect(await gerarMesDoCliente({ estrategia: 'vender' }, falsos(extra as Partial<DepsMes>)))
    .toEqual({ status: 403, corpo: { erro: 'Seu acesso não permite gerar o mês.' } })
})

test.each([null, 'padaria'])('ramo %s → 400', async (ramo) => {
  const deps = falsos({ cliente: async () => ({ id: 'c1', situacao: 'ativo', senha_provisoria: false, ramo }) })
  expect(await gerarMesDoCliente({ estrategia: 'vender' }, deps))
    .toEqual({ status: 400, corpo: { erro: 'Seu ramo ainda não foi definido. Fale com a administração.' } })
})

test.each([undefined, 'ganhar', null])('estratégia %s → 400', async (estrategia) => {
  expect(await gerarMesDoCliente({ estrategia }, falsos()))
    .toEqual({ status: 400, corpo: { erro: 'Escolha uma estratégia.' } })
})

test('entrada que não é objeto → 400', async () => {
  expect((await gerarMesDoCliente(null, falsos())).status).toBe(400)
})

test.each([
  ['sem negócio', { negocio: async () => null }],
  ['sem produtos', { produtos: async () => [] }],
])('%s → 400', async (_, extra) => {
  expect(await gerarMesDoCliente({ estrategia: 'vender' }, falsos(extra as Partial<DepsMes>)))
    .toEqual({ status: 400, corpo: { erro: 'Complete o cadastro do seu negócio antes.' } })
})

test('sem mês para gerar → 409', async () => {
  const deps = falsos({ mesesGerados: async () => ['2026-11'] })
  expect(await gerarMesDoCliente({ estrategia: 'vender' }, deps))
    .toEqual({ status: 409, corpo: { erro: 'O próximo mês fica disponível a partir do dia 21.' } })
})

test('mês repetido ao salvar → 409', async () => {
  const deps = falsos({ salvar: async () => 'repetido' as const })
  expect(await gerarMesDoCliente({ estrategia: 'vender' }, deps))
    .toEqual({ status: 409, corpo: { erro: 'Este mês já foi gerado.' } })
})

test('salva com o mês-alvo e as datas a partir de hoje', async () => {
  const deps = falsos()
  const r = await gerarMesDoCliente({ estrategia: 'tempo' }, deps)
  expect(r.status).toBe(201)
  const [anoMes, estrategia, posts] = (deps.salvar as ReturnType<typeof vi.fn>).mock.calls[0]
  expect([anoMes, estrategia]).toEqual(['2026-11', 'tempo'])
  expect(posts.every((p: { data: string }) => p.data >= '2026-11-16')).toBe(true)
  expect(r.corpo).toEqual({ id: 'm1', anoMes: '2026-11', total: posts.length })
})

test('mês que não passa na validação → 500 e nada é salvo', async () => {
  // um nome com marcador sobrando faz a validação recusar os posts
  const deps = falsos({ negocio: async () => ({ nome: 'Loja {prod}', insta: null, tom: 'proximo', horario: '19:00' }) })
  const erro = vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(await gerarMesDoCliente({ estrategia: 'vender' }, deps))
    .toEqual({ status: 500, corpo: { erro: 'Não foi possível montar o mês.' } })
  expect(deps.salvar).not.toHaveBeenCalled()
  erro.mockRestore()
})

test('ramo sem promoção com preço escrito pelo cliente → 400 dizendo o que revisar', async () => {
  const deps = falsos({
    cliente: async () => ({ id: 'c1', situacao: 'ativo', senha_provisoria: false, ramo: 'advocacia' }),
    produtos: async () => [{ id: 'p1', nome: 'Consulta R$ 200', descricao: null, preco: null }],
  })
  expect(await gerarMesDoCliente({ estrategia: 'vender' }, deps)).toEqual({ status: 400, corpo: {
    erro: 'Revise "Consulta R$ 200": em Advocacia os textos não podem falar de preço nem de promoção.' } })
  expect(deps.salvar).not.toHaveBeenCalled()
})

test('psicologia com "100% online" e "promover" gera normalmente', async () => {
  const deps = falsos({
    cliente: async () => ({ id: 'c1', situacao: 'ativo', senha_provisoria: false, ramo: 'psicologia' }),
    produtos: async () => [{ id: 'p1', nome: 'Psicoterapia 100% online', descricao: 'Sessões para promover autoconhecimento', preco: null }],
  })
  expect((await gerarMesDoCliente({ estrategia: 'vender' }, deps)).status).toBe(201)
})

const TODAS = ['instagram', 'facebook', 'tiktok', 'whatsapp']
const chamada = (deps: DepsMes) => (deps.salvar as ReturnType<typeof vi.fn>).mock.calls[0]

test('cliente sem redes (ausente) → as 4', async () => {
  const deps = falsos()
  expect((await gerarMesDoCliente({ estrategia: 'vender' }, deps)).status).toBe(201)
  const [, , posts, redes] = chamada(deps)
  expect(redes).toEqual(TODAS)
  expect(new Set(posts.map((p: { rede: string }) => p.rede))).toEqual(new Set(TODAS))
})

test('usa as redes do cliente e ignora as do corpo', async () => {
  const deps = falsos({
    cliente: async () => ({ id: 'c1', situacao: 'ativo', senha_provisoria: false, ramo: 'ferramentas', redes: ['tiktok'] }),
  })
  const r = await gerarMesDoCliente({ estrategia: 'vender', redes: ['instagram'] }, deps)
  expect(r.status).toBe(201)
  const [, , posts, redes] = chamada(deps)
  expect(redes).toEqual(['tiktok'])
  expect(new Set(posts.map((p: { rede: string }) => p.rede))).toEqual(new Set(['tiktok']))
})

test.each([
  ['vazias', [], TODAS],
  ['inválidas', ['orkut'], TODAS],
  ['repetidas e fora de ordem', ['whatsapp', 'tiktok', 'whatsapp'], ['tiktok', 'whatsapp']],
])('redes do cliente %s são normalizadas', async (_, valor, esperado) => {
  const deps = falsos({
    cliente: async () => ({ id: 'c1', situacao: 'ativo', senha_provisoria: false, ramo: 'ferramentas', redes: valor }),
  })
  expect((await gerarMesDoCliente({ estrategia: 'vender' }, deps)).status).toBe(201)
  expect(chamada(deps)[3]).toEqual(esperado)
})

test('texto do cliente com R$, "desconto" ou "off" não trava o mês (vender, itens de vitrine)', async () => {
  const { agendaDoPacote } = await import('../../supabase/functions/_shared/modelos/gerar.ts')
  const { validarMes, validarPost } = await import('../../supabase/functions/_shared/modelos/validar.ts')
  const { mesAlvo } = await import('../../supabase/functions/_shared/modelos/calendario.ts')
  const { RAMOS } = await import('../../supabase/functions/_shared/modelos/ramos/index.ts')
  const produtos = [
    { id: 'p1', nome: 'Furadeira', descricao: 'a partir de R$ 1.500', preco: 99.9, preco_promo: null },
    { id: 'p2', nome: 'Serra circular', descricao: 'desconto especial', preco: 450, preco_promo: 450 },
    { id: 'p3', nome: 'Trena off-road', descricao: null, preco: 80, preco_promo: null },
  ]
  const deps = falsos({ produtos: async () => produtos })
  const r = await gerarMesDoCliente({ estrategia: 'vender' }, deps)
  expect(r.status).toBe(201)
  const [anoMes, , posts] = (deps.salvar as ReturnType<typeof vi.fn>).mock.calls[0]
  const doCliente = ['Ferragens', ...produtos.flatMap((p) => [p.nome, p.descricao ?? ''])]
  expect(posts.flatMap((p: never) => validarPost(p, RAMOS.ferramentas, doCliente))).toEqual([])
  expect(posts.filter((p: { preco_por: number | null }) => p.preco_por !== null).length).toBeGreaterThan(0)
  const alvo = mesAlvo('2026-11-16', [])!
  expect(anoMes).toBe(alvo.anoMes)
  expect(validarMes(posts, agendaDoPacote({ ramo: 'ferramentas', estrategia: 'vender', ...alvo, produtos }))).toEqual([])
  // sem descontar o texto do cliente, as regras novas pegariam esses posts
  expect(posts.flatMap((p: never) => validarPost(p, RAMOS.ferramentas)).length).toBeGreaterThan(0)
})

// Banco de ideias: cliente de Turismo gerando dezembro (novembro já gerado).
const linhaIdeia = (id: string, extra: Record<string, unknown> = {}) => ({
  id, ramo: 'turismo', categoria: 'Dicas e informação', subcategoria: 'Bagagem', tema: 'Mala',
  titulo: `Ideia ${id}`, formato: 'carrossel', objetivo: 'Salvamentos', etapa_funil: 'topo', publico: 'Viajantes',
  sazonalidade: null, quadro: null, destino: null, gancho: `Gancho ${id}`, conteudo: `Conteúdo ${id}`,
  conexao: `Conexão ${id}`, convite: `Convite ${id}`, enquete: null, pede_material: false, ativa: true, ...extra,
})
const turismo = (extra: Partial<DepsMes> = {}) => falsos({
  cliente: async () => ({ id: 'c1', situacao: 'ativo', senha_provisoria: false, ramo: 'turismo' }),
  negocio: async () => ({ nome: 'Sol Viagens', insta: null, tom: 'proximo', horario: '19:00' }),
  produtos: async () => [{ id: 'p1', nome: 'Gramado', descricao: null, preco: null }],
  mesesGerados: async () => ['2026-11'],
  hoje: () => '2026-11-25',
  ...extra,
})

describe('banco de ideias', () => {
  test('3 ideias ativas → salvar recebe os 3 ids e os posts levam ideia_id', async () => {
    const ramos: string[] = []
    const deps = turismo({ ideias: async (ramo) => { ramos.push(ramo); return ['a', 'b', 'c'].map((id) => linhaIdeia(id)) } })
    const r = await gerarMesDoCliente({ estrategia: 'tempo' }, deps)
    expect(r.status).toBe(201)
    expect(ramos).toEqual(['turismo'])
    const [anoMes, , posts, , ideias] = chamada(deps)
    expect(anoMes).toBe('2026-12')
    expect(ideias).toEqual(['a', 'b', 'c'])
    const usados = new Set(posts.filter((p: { ideia_id?: string }) => p.ideia_id).map((p: { ideia_id: string }) => p.ideia_id))
    expect(usados).toEqual(new Set(['a', 'b', 'c']))
  })

  test('o post leva o tom da ideia; os posts sem ideia saem leves', async () => {
    const deps = turismo({ ideias: async () => [linhaIdeia('a', { tom: 'intimo' }), linhaIdeia('b'), linhaIdeia('c')] })
    expect((await gerarMesDoCliente({ estrategia: 'tempo' }, deps)).status).toBe(201)
    const posts = chamada(deps)[2] as { ideia_id?: string, tom: string }[]
    expect(posts.filter((p) => p.ideia_id === 'a').length).toBeGreaterThan(0)
    for (const p of posts) expect(p.tom).toBe(p.ideia_id === 'a' ? 'intimo' : 'leve')
    expect(posts.some((p) => !p.ideia_id)).toBe(true)
  })

  test('chave ligada: os posts de ideia do mês saem da fila da IA (pularIdeias com o id do mês)', async () => {
    const pularIdeias = vi.fn(async () => {})
    const deps = turismo({
      cliente: async () => ({ id: 'c1', situacao: 'ativo', senha_provisoria: false, ramo: 'turismo', ideias_sem_ia: true }),
      ideias: async () => ['a', 'b', 'c'].map((id) => linhaIdeia(id)), pularIdeias,
    })
    expect((await gerarMesDoCliente({ estrategia: 'tempo' }, deps)).status).toBe(201)
    expect(pularIdeias).toHaveBeenCalledWith('m1')
  })

  test('criadora com a chave ligada: os posts de ideia ficam na fila (lá só ganham a foto, sem IA)', async () => {
    const pularIdeias = vi.fn(async () => {})
    const deps = turismo({
      cliente: async () => ({ id: 'c1', situacao: 'ativo', senha_provisoria: false, ramo: 'criadora', ideias_sem_ia: true }),
      negocio: async () => ({ nome: 'Floresça', insta: null, tom: 'proximo', horario: '19:00', nicho: 'Autoestima feminina' }),
      produtos: async () => [{ id: 't1', nome: 'Autoconfiança', descricao: null, preco: null, preco_promo: null }],
      ideias: async () => ['a', 'b', 'c'].map((id) => ({ ...linhaIdeia(id), ramo: 'criadora' })), pularIdeias,
    })
    const r = await gerarMesDoCliente({ estrategia: 'crescer' }, deps)
    expect(r).toMatchObject({ status: 201 })
    expect(pularIdeias).not.toHaveBeenCalled()
  })

  test('chave ligada e pularIdeias falha: o mês continua 201 com o id', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {})
    const deps = turismo({
      cliente: async () => ({ id: 'c1', situacao: 'ativo', senha_provisoria: false, ramo: 'turismo', ideias_sem_ia: true }),
      ideias: async () => ['a', 'b', 'c'].map((id) => linhaIdeia(id)), pularIdeias: async () => { throw new Error('x') },
    })
    const r = await gerarMesDoCliente({ estrategia: 'tempo' }, deps)
    expect(r.status).toBe(201)
    expect(r.corpo).toMatchObject({ id: 'm1' })
    expect(erro).toHaveBeenCalled()
    erro.mockRestore()
  })

  test('chave desligada (ou ausente): ninguém é pulado, tudo segue para a fila como antes', async () => {
    for (const ideias_sem_ia of [false, null, undefined]) {
      const pularIdeias = vi.fn(async () => {})
      const deps = turismo({
        cliente: async () => ({ id: 'c1', situacao: 'ativo', senha_provisoria: false, ramo: 'turismo', ideias_sem_ia }),
        ideias: async () => ['a', 'b', 'c'].map((id) => linhaIdeia(id)), pularIdeias, mesesGerados: async () => ['2026-11'],
      })
      expect((await gerarMesDoCliente({ estrategia: 'tempo' }, deps)).status).toBe(201)
      expect(pularIdeias).not.toHaveBeenCalled()
    }
  })

  test('ideia com enquete_pergunta: o story sai da fila da IA (pularEnquetes com o mês e as datas); sem ela, não chama', async () => {
    const pularEnquetes = vi.fn(async () => {})
    const deps = turismo({
      ideias: async () => ['a', 'b', 'c'].map((id) => ({ ...linhaIdeia(id), enquete_pergunta: `Pergunta ${id}?`, enquete: ['Sim', 'Não'] })), pularEnquetes,
    })
    expect((await gerarMesDoCliente({ estrategia: 'tempo' }, deps)).status).toBe(201)
    const posts = chamada(deps)[2] as { data: string, tipo: string, enquete_do_banco?: boolean }[]
    const datas = posts.filter((p) => p.enquete_do_banco).map((p) => p.data)
    expect(datas.length).toBeGreaterThan(0)
    expect(pularEnquetes).toHaveBeenCalledWith('m1', datas)
    const sem = vi.fn(async () => {})
    expect((await gerarMesDoCliente({ estrategia: 'tempo' }, turismo({ ideias: async () => ['a', 'b', 'c'].map((id) => linhaIdeia(id)), pularEnquetes: sem }))).status).toBe(201)
    expect(sem).not.toHaveBeenCalled()
  })

  test('chave ligada mas sem ideias no mês: nada a pular', async () => {
    const pularIdeias = vi.fn(async () => {})
    const deps = turismo({
      cliente: async () => ({ id: 'c1', situacao: 'ativo', senha_provisoria: false, ramo: 'turismo', ideias_sem_ia: true }),
      ideias: async () => [], pularIdeias,
    })
    expect((await gerarMesDoCliente({ estrategia: 'tempo' }, deps)).status).toBe(201)
    expect(pularIdeias).not.toHaveBeenCalled()
  })

  test('histórico dos 6 meses antes do alvo: ideiasRecentes("2026-06", "2026-12")', async () => {
    const ideiasRecentes = vi.fn(async () => [])
    const deps = turismo({ ideias: async () => [linhaIdeia('a')], ideiasRecentes })
    expect((await gerarMesDoCliente({ estrategia: 'tempo' }, deps)).status).toBe(201)
    expect(ideiasRecentes).toHaveBeenCalledWith('2026-06', '2026-12')
  })

  test('ideia usada há pouco fica depois das inéditas', async () => {
    const deps = turismo({
      ideias: async () => ['a', 'b', 'c'].map((id) => linhaIdeia(id)),
      ideiasRecentes: async () => [{ ideia_id: 'a', ano_mes: '2026-09' }],
    })
    expect((await gerarMesDoCliente({ estrategia: 'tempo' }, deps)).status).toBe(201)
    expect(chamada(deps)[4]).toEqual(['b', 'c', 'a'])
  })

  test('sem ideias: salvar recebe [] e o mês é o mesmo de antes', async () => {
    const { gerarMes } = await import('../../supabase/functions/_shared/modelos/gerar.ts')
    const { mesAlvo } = await import('../../supabase/functions/_shared/modelos/calendario.ts')
    const deps = turismo()
    expect((await gerarMesDoCliente({ estrategia: 'vender' }, deps)).status).toBe(201)
    const [, , posts, redes, ideias] = chamada(deps)
    expect(ideias).toEqual([])
    const esperado = gerarMes({
      ramo: 'turismo', estrategia: 'vender', ...mesAlvo('2026-11-25', ['2026-11'])!,
      negocio: await deps.negocio() as never, produtos: await deps.produtos(), redes, frequencia: 'seg_sex',
    })
    expect(JSON.stringify(posts)).toBe(JSON.stringify(esperado))
    for (const p of posts) expect('ideia_id' in p).toBe(false)
  })

  test('linha de ideia inválida é ignorada', async () => {
    const deps = turismo({ ideias: async () => [linhaIdeia('a'), { id: 'ruim', ramo: 'turismo' }, null, linhaIdeia('b', { formato: 'video' })] })
    expect((await gerarMesDoCliente({ estrategia: 'tempo' }, deps)).status).toBe(201)
    expect(chamada(deps)[4]).toEqual(['a'])
  })
})

// Criadora: o nicho ("Sobre o que é o seu perfil?") é obrigatório para gerar o mês.
const criadora = (nicho: string | null) => falsos({
  cliente: async () => ({ id: 'c1', situacao: 'ativo', senha_provisoria: false, ramo: 'criadora' }),
  negocio: async () => ({ nome: 'Perfil', insta: '@perfil.teste', tom: 'proximo', horario: '19:00', nicho }),
  produtos: async () => [{ id: 't1', nome: 'Autoconfiança', descricao: null, preco: null }],
})

test.each([null, '', '   '])('criadora sem nicho (%s) → 400 pedindo a resposta em Meu negócio', async (nicho) => {
  const deps = criadora(nicho)
  expect(await gerarMesDoCliente({ estrategia: 'crescer' }, deps)).toEqual({ status: 400, corpo: {
    erro: 'Responda "Sobre o que é o seu perfil?" em Meu negócio antes de gerar o mês.' } })
  expect(deps.salvar).not.toHaveBeenCalled()
})

test('criadora com nicho gera o mês, e o "Siga" fala do nicho', async () => {
  const deps = criadora('Autoestima feminina')
  expect((await gerarMesDoCliente({ estrategia: 'crescer' }, deps)).status).toBe(201)
  const posts = chamada(deps)[2] as { legenda: string }[]
  expect(posts.some((p) => p.legenda.includes('para mais conteúdo sobre autoestima feminina.'))).toBe(true)
})

test('criadora pede as ideias pelo nicho normalizado', async () => {
  const ideias = vi.fn(async (_ramo: string, _nicho: string | null) => [] as unknown[])
  const deps = criadora('Autoestima  Feminina ')
  deps.ideias = ideias
  expect((await gerarMesDoCliente({ estrategia: 'crescer' }, deps)).status).toBe(201)
  expect(ideias).toHaveBeenCalledWith('criadora', 'autoestima feminina')
})

test('turismo continua pedindo as ideias pelo ramo (nicho null)', async () => {
  const ideias = vi.fn(async (_ramo: string, _nicho: string | null) => ['a', 'b'].map((id) => linhaIdeia(id)))
  const deps = turismo({ ideias })
  expect((await gerarMesDoCliente({ estrategia: 'tempo' }, deps)).status).toBe(201)
  expect(ideias).toHaveBeenCalledWith('turismo', null)
  expect(chamada(deps)[4]).toEqual(['a', 'b'])
})

test('criadora com nicho que fala de promoção → 400 dizendo o que revisar', async () => {
  const deps = criadora('promoções de viagem')
  expect(await gerarMesDoCliente({ estrategia: 'crescer' }, deps)).toEqual({ status: 400, corpo: {
    erro: 'Revise "promoções de viagem": em Criadora de conteúdo os textos não podem falar de preço nem de promoção.' } })
})

test.each(['vender', 'credibilidade', 'tempo'])('criadora com estratégia %s → 400 (só "Crescer o perfil")', async (estrategia) => {
  const deps = criadora('Autoestima feminina')
  expect(await gerarMesDoCliente({ estrategia }, deps)).toEqual({ status: 400, corpo: {
    erro: 'Para criadora de conteúdo, a estratégia do mês é "Crescer o perfil".' } })
  expect(deps.salvar).not.toHaveBeenCalled()
})

// Ideias escolhidas pela criadora: saem primeiro; nos outros ramos o campo é ignorado.
describe('ideias escolhidas', () => {
  const linhas = ['a', 'b', 'x1', 'x2'].map((id) => linhaIdeia(id, { ramo: 'criadora' }))
  const comCriadora = () => ({ ...criadora('Autoestima feminina'), ideias: async () => linhas }) as DepsMes
  const idsDe = async (corpo: unknown, deps: DepsMes) => {
    expect((await gerarMesDoCliente(corpo, deps)).status).toBe(201)
    return chamada(deps)[4] as string[]
  }

  test('criadora com ideias [x2, x1] → salvar recebe ids começando por x2, x1', async () => {
    const ids = await idsDe({ estrategia: 'crescer', ideias: ['x2', 'x1'] }, comCriadora())
    expect(ids.slice(0, 2)).toEqual(['x2', 'x1'])
  })

  test('criadora com ideias que não são array de strings → igual a sem ideias', async () => {
    const sem = await idsDe({ estrategia: 'crescer' }, comCriadora())
    for (const lixo of ['lixo', 42, { a: 1 }, null, [1, 2], ['x1', 2]]) {
      expect(await idsDe({ estrategia: 'crescer', ideias: lixo }, comCriadora())).toEqual(sem)
    }
  })

  test('criadora: só as 60 primeiras escolhidas valem', async () => {
    const muitas = [...Array.from({ length: 60 }, (_, i) => `nao-existe-${i}`), 'x1']
    const sem = await idsDe({ estrategia: 'crescer' }, comCriadora())
    expect(await idsDe({ estrategia: 'crescer', ideias: muitas }, comCriadora())).toEqual(sem)
  })

  test('turismo ignora ideias: ids iguais aos de sem ideias', async () => {
    const mk = () => turismo({ ideias: async () => ['a', 'b', 'c'].map((id) => linhaIdeia(id)) })
    const sem = await idsDe({ estrategia: 'tempo' }, mk())
    expect(await idsDe({ estrategia: 'tempo', ideias: ['c', 'b'] }, mk())).toEqual(sem)
  })
})
