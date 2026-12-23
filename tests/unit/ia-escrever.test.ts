import { montarEntradaPost } from '../../supabase/functions/_shared/ia/entrada.ts'
import { dataPorExtenso, escreverPost, falhaDaConta, manterQuadro, manterQuadroNaLegenda, motivoDoErroHttp, type ChamarIA, type EntradaPost } from '../../supabase/functions/_shared/ia/escrever.ts'
import { INSTRUCOES_CRIADORA, INSTRUCOES_MARKETING, INSTRUCOES_POST, REGRA_MARKETING, instrucoesDoRamo } from '../../supabase/functions/_shared/ia/instrucoes.ts'
import { custoUsd } from '../../supabase/functions/_shared/ia/custo.ts'

type Pedido = Parameters<ChamarIA>[0]

const entrada = (extra: Partial<EntradaPost> = {}, lugar: Partial<EntradaPost['lugar']> = {}): EntradaPost => ({
  ramo: 'beleza',
  negocio: { nome: 'Studio Lia', insta: 'studiolia', tom: 'proximo' },
  estrategia: 'vender',
  lugar: { data: '2026-12-04', rede: 'instagram', tipo: 'feed', formato: 'arte', pilar: 'demo', preco_de: null, preco_por: null, ...lugar },
  produto: { nome: 'Escova progressiva', descricao: 'Alisamento com acabamento natural' },
  foto: { url: 'https://exemplo/foto.jpg', descricao: 'Cabelo castanho liso e brilhante, visto de costas, em salão claro.' },
  textoModelo: 'Cabelo liso o dia todo?\n\nConheça a escova progressiva.',
  textosDoCliente: ['Studio Lia', 'Escova progressiva', 'Alisamento com acabamento natural'],
  ...extra,
})

const resposta = (extra: Record<string, unknown> = {}) => ({
  titulo: 'O brilho que dura a semana inteira',
  gancho: 'Esse brilho aí da foto não é filtro.',
  meio: 'É a escova progressiva feita com calma: lavagem, aplicação mecha por mecha e finalização.',
  convite: 'Quer o seu? Chama no WhatsApp e escolhe o horário.',
  hashtags: ['#escovaprogressiva', '#cabelo'],
  roteiro: 'Como montar: a foto inteira, com o título por cima.',
  ...extra,
})

function falsa(...respostas: Awaited<ReturnType<ChamarIA>>[]) {
  const pedidos: Pedido[] = []
  const chamar: ChamarIA = async (p) => {
    pedidos.push(p)
    return respostas[Math.min(pedidos.length - 1, respostas.length - 1)]
  }
  return { chamar, pedidos }
}
const ok = (dados: unknown) => ({ ok: true as const, dados, tokensEntrada: 1000, tokensSaida: 200 })
const textoDo = (p: Pedido) => p.conteudo.map((c) => (c.tipo === 'texto' ? c.texto : '')).join('\n')

test('(a) resposta válida vira legenda em parágrafos, com os campos certos', async () => {
  const { chamar, pedidos } = falsa(ok(resposta()))
  const r = await escreverPost(chamar, entrada())
  expect(r).not.toBeNull()
  expect(r!.post).toEqual({
    titulo: 'O brilho que dura a semana inteira',
    legenda: 'Esse brilho aí da foto não é filtro.\n\n' +
      'É a escova progressiva feita com calma: lavagem, aplicação mecha por mecha e finalização.\n\n' +
      'Quer o seu? Chama no WhatsApp e escolhe o horário.',
    hashtags: ['#escovaprogressiva', '#cabelo'],
    roteiro: 'Como montar: a foto inteira, com o título por cima.',
  })
  expect(r!.tentativas).toBe(1)
  expect(r!.tokens).toEqual({ entrada: 1000, saida: 200 })
  expect(pedidos).toHaveLength(1)
  // a foto vai junto, o sistema é o texto estável e o esquema pede os campos da IA
  expect(pedidos[0].conteudo).toContainEqual({ tipo: 'imagem', url: 'https://exemplo/foto.jpg' })
  expect(pedidos[0].sistema).toBe(INSTRUCOES_POST)
  expect(textoDo(pedidos[0])).toContain('Cabelo castanho liso e brilhante')
  expect((pedidos[0].esquema as { required: string[] }).required.sort())
    .toEqual(['convite', 'gancho', 'hashtags', 'meio', 'roteiro', 'titulo'])
})

test('(a) Facebook ganha a assinatura do negócio no fim, como nos modelos', async () => {
  const { chamar } = falsa(ok(resposta()))
  const r = await escreverPost(chamar, entrada({}, { rede: 'facebook' }))
  expect(r!.post.legenda.endsWith('\n\nStudio Lia · Instagram @studiolia')).toBe(true)
})

test('(a) WhatsApp e stories ficam sem hashtags', async () => {
  const { chamar } = falsa(ok(resposta()))
  const r = await escreverPost(chamar, entrada({}, { rede: 'whatsapp', tipo: 'status', formato: 'texto' }))
  expect(r!.post.hashtags).toEqual([])
})

test('(b) psicologia com "promoção": a 2ª chamada recebe os problemas; 2ª ruim → null', async () => {
  const ruim = ok(resposta({ meio: 'Aproveite a promoção desta semana para começar a terapia.' }))
  const { chamar, pedidos } = falsa(ruim, ruim)
  const r = await escreverPost(chamar, entrada({
    ramo: 'psicologia',
    produto: { nome: 'Terapia online', descricao: null },
    textosDoCliente: ['Studio Lia', 'Terapia online'],
  }))
  expect(r).toBeNull()
  expect(pedidos).toHaveLength(2)
  expect(textoDo(pedidos[1])).toContain('preço ou promoção num ramo que não permite')
  expect(textoDo(pedidos[0])).not.toContain('preço ou promoção num ramo que não permite')
  // o ramo com conselho vai avisado já na primeira chamada
  expect(textoDo(pedidos[0])).toMatch(/sem preço/i)
})

test('(b) a 2ª chamada boa vale, com 2 tentativas e tokens somados', async () => {
  const { chamar } = falsa(ok(resposta({ meio: 'Promoção de inverno!' })), ok(resposta()))
  const r = await escreverPost(chamar, entrada({ ramo: 'psicologia' }))
  expect(r!.tentativas).toBe(2)
  expect(r!.tokens).toEqual({ entrada: 2000, saida: 400 })
})

test('(b) resposta fora do formato também conta como reprovada e tenta de novo', async () => {
  const { chamar, pedidos } = falsa(ok({ titulo: 'só isso' }), ok(resposta()))
  const r = await escreverPost(chamar, entrada())
  expect(r).not.toBeNull()
  expect(pedidos).toHaveLength(2)
})

test('(c) recusa → null sem 2ª chamada', async () => {
  const { chamar, pedidos } = falsa({ ok: false, motivo: 'recusa' })
  expect(await escreverPost(chamar, entrada())).toBeNull()
  expect(pedidos).toHaveLength(1)
})

test('(c) erro na 2ª chamada → null', async () => {
  const { chamar, pedidos } = falsa(ok(resposta({ titulo: '' })), { ok: false, motivo: 'tempo' })
  expect(await escreverPost(chamar, entrada())).toBeNull()
  expect(pedidos).toHaveLength(2)
})

test('(d) post de promoção: os valores vão nas instruções e a legenda leva o texto de valor dos modelos', async () => {
  const { chamar, pedidos } = falsa(ok(resposta({ titulo: 'Escova com oferta especial' })))
  const r = await escreverPost(chamar, entrada({}, { preco_de: 180, preco_por: 149.9 }))
  const texto = textoDo(pedidos[0])
  expect(texto).toContain('R$ 180')
  expect(texto).toContain('R$ 149,90')
  expect(r!.post.legenda).toContain('\n\nDe R$ 180 por R$ 149,90. Aproveite enquanto durar!\n\n')
  // o preço fica entre o meio e o convite
  expect(r!.post.legenda.indexOf('De R$ 180')).toBeGreaterThan(r!.post.legenda.indexOf('mecha por mecha'))
  expect(r!.post.legenda.indexOf('De R$ 180')).toBeLessThan(r!.post.legenda.indexOf('Quer o seu?'))
})

test('promoção: título que não fala da oferta é recusado e a IA tenta de novo', async () => {
  const { chamar, pedidos } = falsa(ok(resposta()), ok(resposta({ titulo: 'Escova com oferta especial' })))
  const r = await escreverPost(chamar, entrada({}, { preco_de: 180, preco_por: 149.9 }))
  expect(r!.tentativas).toBe(2)
  expect(textoDo(pedidos[0])).toMatch(/oferta precisa ficar evidente/)
  expect(textoDo(pedidos[1])).toMatch(/título de promoção sem falar da oferta/)
})

test('promoção com data: a IA sabe a fase e a legenda leva o prazo', async () => {
  const { chamar, pedidos } = falsa(ok(resposta({ titulo: 'Vem aí a oferta de Natal' })))
  const ocasiao = { nome: 'Natal', data: '2026-12-25', fase: 'aquecimento' as const }
  const r = await escreverPost(chamar, entrada({}, { preco_de: 180, preco_por: 149.9, ocasiao }))
  expect(textoDo(pedidos[0])).toMatch(/aquecimento: a oferta de Natal vale só no dia 25\/12/)
  expect(r!.post.legenda).toContain('\n\nOferta de Natal, só no dia 25/12: de R$ 180 por R$ 149,90.\n\n')
})

test('data sem promoção (tema): a IA liga o post à data, sem falar de promoção', async () => {
  const { chamar, pedidos } = falsa(ok(resposta()))
  await escreverPost(chamar, entrada({}, { ocasiao: { nome: 'Natal', data: '2026-12-25', fase: 'tema' } }))
  expect(textoDo(pedidos[0])).toMatch(/Este post é do dia Natal, 25\/12 .*sem falar de preço, promoção ou desconto/)
})

test('(d) vitrine de preço: só "Por R$ …."', async () => {
  const { chamar } = falsa(ok(resposta()))
  const r = await escreverPost(chamar, entrada({}, { preco_por: 90 }))
  expect(r!.post.legenda).toContain('\n\nPor R$ 90.\n\n')
})

test('(d) post sem preço não menciona preço nas instruções do post', async () => {
  const { chamar, pedidos } = falsa(ok(resposta()))
  await escreverPost(chamar, entrada())
  const texto = textoDo(pedidos[0])
  expect(texto).not.toMatch(/R\$/)
  expect(texto).not.toMatch(/texto de preço/i)
})

test('(d) a IA citar um valor diferente do informado reprova', async () => {
  const { chamar, pedidos } = falsa(ok(resposta({ titulo: 'Escova com oferta especial', meio: 'Hoje sai por R$ 99.' })), ok(resposta({ titulo: 'Escova com oferta especial' })))
  const r = await escreverPost(chamar, entrada({}, { preco_de: 180, preco_por: 149.9 }))
  expect(r!.tentativas).toBe(2)
  expect(textoDo(pedidos[1])).toMatch(/valor/)
})

test('(d) preço num ramo noPromo é ignorado', async () => {
  const { chamar, pedidos } = falsa(ok(resposta()))
  const r = await escreverPost(chamar, entrada({ ramo: 'advocacia' }, { preco_de: 300, preco_por: 200 }))
  expect(textoDo(pedidos[0])).not.toMatch(/R\$/)
  expect(r!.post.legenda).not.toMatch(/R\$/)
})

test('(e) as instruções sempre proíbem inventar depoimentos, números e garantias', () => {
  expect(INSTRUCOES_POST).toMatch(/depoimentos/)
  expect(INSTRUCOES_POST).toMatch(/números/)
  expect(INSTRUCOES_POST).toMatch(/garantias/)
  expect(INSTRUCOES_POST).toMatch(/nunca invente/i)
})

test('(e) as instruções cobrem gancho, retenção, desejo, reputação e o peso de cada estratégia', () => {
  for (const p of ['gancho', 'retenção', 'desejo', 'reputação', 'Vender mais', 'Crescer o perfil', 'Credibilidade', 'Economizar tempo']) {
    expect(INSTRUCOES_POST).toContain(p)
  }
})

test('(g) custoUsd: US$ 4 por milhão de entrada e US$ 20 por milhão de saída', () => {
  expect(custoUsd(1_000_000, 0)).toBe(4)
  expect(custoUsd(0, 1_000_000)).toBe(20)
  expect(custoUsd(1000, 200)).toBeCloseTo(0.008, 10)
})

test('post sem preço (beleza) com "desconto": 2ª chamada recebe o problema; 2ª ruim → null', async () => {
  const ruim = ok(resposta({ meio: 'Aproveite o desconto desta semana.' }))
  const { chamar, pedidos } = falsa(ruim, ruim)
  expect(await escreverPost(chamar, entrada())).toBeNull()
  expect(pedidos).toHaveLength(2)
  expect(textoDo(pedidos[1])).toContain('fala de promoção/desconto/oferta num post sem preço')
})

test('palavra de promoção no texto do cliente não reprova o post sem preço', async () => {
  const { chamar } = falsa(ok(resposta({ meio: 'Conheça o Combo Oferta da Lia, feito com calma.' })))
  const r = await escreverPost(chamar, entrada({ textosDoCliente: ['Studio Lia', 'Combo Oferta da Lia'] }))
  expect(r).not.toBeNull()
})

test('post de promoção pode falar em promoção', async () => {
  const { chamar } = falsa(ok(resposta({ titulo: 'Escova com oferta especial', meio: 'A promoção vale para a escova completa.' })))
  expect(await escreverPost(chamar, entrada({}, { preco_de: 180, preco_por: 149.9 }))).not.toBeNull()
})

test('valores em reais iguais aos informados passam com qualquer espaço (ou sem espaço)', async () => {
  for (const v of ['R$149,90', 'R$ 149,90', 'R$  149,90']) {
    const { chamar } = falsa(ok(resposta({ titulo: 'Escova com oferta especial', meio: `Hoje sai por ${v}.` })))
    const r = await escreverPost(chamar, entrada({}, { preco_de: 180, preco_por: 149.9 }))
    expect(r?.tentativas).toBe(1)
  }
  // com espaço duplo o valor errado também é visto
  const { chamar } = falsa(ok(resposta({ titulo: 'Escova com oferta especial', meio: 'Hoje sai por R$  99.' })), ok(resposta({ titulo: 'Escova com oferta especial' })))
  expect((await escreverPost(chamar, entrada({}, { preco_de: 180, preco_por: 149.9 })))!.tentativas).toBe(2)
})

test('hashtags a mais são cortadas no máximo da rede, sem reprovar', async () => {
  const muitas = ['#a', '#b', '#c', '#d', '#e', '#f', '#g']
  const ig = falsa(ok(resposta({ hashtags: muitas })))
  const r = await escreverPost(ig.chamar, entrada())
  expect(r!.tentativas).toBe(1)
  expect(r!.post.hashtags).toEqual(['#a', '#b', '#c', '#d', '#e'])
  const fb = falsa(ok(resposta({ hashtags: muitas })))
  expect((await escreverPost(fb.chamar, entrada({}, { rede: 'facebook' })))!.post.hashtags).toEqual(['#a', '#b', '#c'])
})

test('a data vai também por extenso (dia da semana, dia e mês) e as instruções proíbem urgência inventada', async () => {
  expect(dataPorExtenso('2026-12-04')).toBe('sexta-feira, 4 de dezembro')
  expect(dataPorExtenso('2026-11-01')).toBe('domingo, 1 de novembro')
  expect(dataPorExtenso('xx')).toBe('xx')
  const { chamar, pedidos } = falsa(ok(resposta()))
  await escreverPost(chamar, entrada())
  expect(textoDo(pedidos[0])).toContain('2026-12-04 (sexta-feira, 4 de dezembro)')
  expect(INSTRUCOES_POST).toMatch(/só até sexta/)
})

test('escrever o post: max_tokens 16000 (o pensamento conta) e o esforço padrão', async () => {
  const { chamar, pedidos } = falsa(ok(resposta()))
  await escreverPost(chamar, entrada())
  expect(pedidos[0].maxTokens).toBe(16000)
  expect(pedidos[0].esforco).toBeUndefined()
})

test('motivoDoErroHttp: 429, 529 e 5xx são passageiros (ocupado); o resto é erro', () => {
  expect(motivoDoErroHttp(429)).toBe('ocupado')
  expect(motivoDoErroHttp(529)).toBe('ocupado')
  expect(motivoDoErroHttp(500)).toBe('ocupado')
  expect(motivoDoErroHttp(503)).toBe('ocupado')
  expect(motivoDoErroHttp(400)).toBe('erro')
  expect(motivoDoErroHttp(401)).toBe('erro')
  expect(motivoDoErroHttp(undefined)).toBe('erro')
})

test('API ocupada → null (quem chama na hora segue com o modelo)', async () => {
  const { chamar, pedidos } = falsa({ ok: false, motivo: 'ocupado' })
  expect(await escreverPost(chamar, entrada())).toBeNull()
  expect(pedidos).toHaveLength(1)
})

test('foto ilustrativa avisa o redator que não é do negócio', async () => {
  const { chamar, pedidos } = falsa(ok(resposta()))
  await escreverPost(chamar, entrada({ foto: { url: 'https://exemplo/b.jpg', descricao: 'mesa posta', ilustrativa: true } }))
  const texto = textoDo(pedidos[0])
  expect(texto).toContain('imagem ilustrativa, não é do negócio')
  expect(texto).toContain('mesa posta')
})

test('foto sem ilustrativa segue como foto anexada do cliente', async () => {
  const { chamar, pedidos } = falsa(ok(resposta()))
  await escreverPost(chamar, entrada({ foto: { url: 'https://exemplo/b.jpg', descricao: 'mesa posta' } }))
  const texto = textoDo(pedidos[0])
  expect(texto).toContain('Foto do post (anexada): mesa posta')
  expect(texto).not.toContain('ilustrativa')
})

test('story: a IA escreve uma enquete (pergunta + duas opções curtas); fora desse formato, tenta de novo', async () => {
  const enquete = { titulo: 'Você já viu as piscinas naturais?', gancho: 'Você já viu as piscinas naturais?', meio: 'Enquete: Já vi / Quero ver', convite: '', hashtags: [], roteiro: null }
  const { chamar, pedidos } = falsa(ok(resposta({ titulo: 'Piscinas naturais', meio: 'Um texto longo qualquer.' })), ok(resposta(enquete)))
  const r = await escreverPost(chamar, entrada({}, { tipo: 'stories', formato: 'arte', pilar: 'demo' }))
  expect(r!.tentativas).toBe(2)
  expect(textoDo(pedidos[0])).toMatch(/ENQUETE/)
  expect(textoDo(pedidos[1])).toMatch(/não é uma pergunta curta/)
  expect(r!.post.legenda).toBe('Você já viu as piscinas naturais?\n\nEnquete: Já vi / Quero ver')
})

test('com evitar (título anterior), o pedido de escrita traz o título a evitar; sem ele, não', async () => {
  const a = falsa(ok(resposta()))
  await escreverPost(a.chamar, entrada({ evitar: 'Oferta de Black Friday para Gramado chega no dia 27/11' }))
  expect(textoDo(a.pedidos[0])).toContain('não repita este título')
  expect(textoDo(a.pedidos[0])).toContain('Oferta de Black Friday para Gramado chega no dia 27/11')
  const b = falsa(ok(resposta()))
  await escreverPost(b.chamar, entrada())
  expect(textoDo(b.pedidos[0])).not.toContain('não repita este título')
})

test('com motivo da reprovação, o pedido traz o bloco depois do título a evitar; sem ele, não', async () => {
  const a = falsa(ok(resposta()))
  await escreverPost(a.chamar, entrada({ evitar: 'Título velho', motivo: 'O cliente reprovou porque ficou confuso.' }))
  const t = textoDo(a.pedidos[0])
  expect(t).toContain('# Por que o cliente reprovou o post anterior\nO cliente reprovou porque ficou confuso.')
  expect(t.indexOf('Título velho')).toBeLessThan(t.indexOf('# Por que o cliente reprovou'))
  const b = falsa(ok(resposta()))
  await escreverPost(b.chamar, entrada())
  expect(textoDo(b.pedidos[0])).not.toContain('Por que o cliente reprovou')
})

test('mensagem completa: o prompt de qualquer post pede sentido sozinho; só o de stories pede a pergunta com assunto', async () => {
  const a = falsa(ok(resposta()))
  await escreverPost(a.chamar, entrada())
  expect(a.pedidos[0].sistema).toContain('precisa fazer sentido sozinho')
  expect(textoDo(a.pedidos[0])).not.toContain('A pergunta nomeia o assunto')
  const c = falsa(ok(resposta()))
  await escreverPost(c.chamar, entrada({ ramo: 'criadora' }))
  expect(c.pedidos[0].sistema).toContain('precisa fazer sentido sozinho')
  const b = falsa(ok(resposta()))
  await escreverPost(b.chamar, entrada({}, { tipo: 'stories', formato: 'arte' }))
  expect(textoDo(b.pedidos[0])).toContain('A pergunta nomeia o assunto')
})

test('story com pergunta que não diz o assunto ("Esse assunto...", "Isso...") tenta de novo', async () => {
  for (const titulo of ['Esse assunto faz sentido para você?', 'Este tema faz sentido para você?', 'Isso faz sentido para você?']) {
    const vaga = { titulo, gancho: titulo, meio: 'Enquete: Sim / Não', convite: '', hashtags: [], roteiro: null }
    const boa = { ...vaga, titulo: 'Escova progressiva é para você?', gancho: 'Escova progressiva é para você?' }
    const { chamar, pedidos } = falsa(ok(resposta(vaga)), ok(resposta(boa)))
    const r = await escreverPost(chamar, entrada({}, { tipo: 'stories', formato: 'arte' }))
    expect(pedidos).toHaveLength(2)
    expect(textoDo(pedidos[1])).toContain('a pergunta do story não diz qual é o assunto')
    expect(r!.post.titulo).toBe('Escova progressiva é para você?')
  }
})

test('story cuja pergunta cita "isso" no meio do título não é barrada', async () => {
  const q = { titulo: 'Você já fez isso na escova progressiva?', gancho: 'Você já fez isso na escova progressiva?', meio: 'Enquete: Já / Nunca', convite: '', hashtags: [], roteiro: null }
  const { chamar, pedidos } = falsa(ok(resposta(q)))
  await escreverPost(chamar, entrada({}, { tipo: 'stories', formato: 'arte' }))
  expect(pedidos).toHaveLength(1)
})

test('falhaDaConta: só erro de conta/crédito conta; o resto é null', () => {
  expect(falhaDaConta(400, 'Your credit balance is too low to access the Anthropic API')).toBe('credito')
  expect(falhaDaConta(401, 'invalid x-api-key')).toBe('conta')
  expect(falhaDaConta(403, 'forbidden')).toBe('conta')
  expect(falhaDaConta(400, 'Could not process image')).toBeNull()
  expect(falhaDaConta(404, 'not found')).toBeNull()
  expect(falhaDaConta(429, 'rate limited')).toBeNull()
  expect(falhaDaConta(529, 'overloaded')).toBeNull()
  expect(falhaDaConta(undefined, 'credit balance')).toBeNull()
})

describe('manterQuadro (post de ideia com quadro)', () => {
  test('a IA tirou o quadro: volta para a frente do título', () => {
    expect(manterQuadro('Na Mala com Sol · 7 erros', '7 erros ao fazer a mala')).toBe('Na Mala com Sol · 7 erros ao fazer a mala')
  })
  test('a IA já manteve o quadro: fica igual', () => {
    expect(manterQuadro('Na Mala com Sol · 7 erros', 'Na Mala com Sol · 7 erros ao fazer a mala')).toBe('Na Mala com Sol · 7 erros ao fazer a mala')
  })
  test('passaria de 90 caracteres: fica o título da IA', () => {
    const daIA = 'x'.repeat(80)
    expect(manterQuadro('Na Mala com Sol · 7 erros', daIA)).toBe(daIA)
  })
  test('título de antes sem quadro: fica o título da IA', () => {
    expect(manterQuadro('7 erros', 'Outro título')).toBe('Outro título')
  })
})

describe('manterQuadroNaLegenda (quadro que não coube no título, na 1ª linha da legenda)', () => {
  const antes = 'Na Mala com Agência Sol Nascente\nGancho do post.\n\nMeio do post.\n\nConvite.'
  test('a IA tirou a linha do quadro: volta para a 1ª linha', () => {
    expect(manterQuadroNaLegenda(antes, 'Outro gancho.\n\nOutro meio.')).toBe('Na Mala com Agência Sol Nascente\nOutro gancho.\n\nOutro meio.')
  })
  test('quadro com "?" no nome também volta', () => {
    expect(manterQuadroNaLegenda('Quanto Custa Viajar?\nGancho.\n\nMeio.', 'Novo.')).toBe('Quanto Custa Viajar?\nNovo.')
  })
  test('a IA manteve a linha: fica igual', () => {
    const daIA = 'Na Mala com Agência Sol Nascente\nOutro gancho.'
    expect(manterQuadroNaLegenda(antes, daIA)).toBe(daIA)
  })
  test('legenda de antes sem a linha do quadro (só parágrafos): fica a da IA', () => {
    expect(manterQuadroNaLegenda('Gancho.\n\nMeio.\n\nConvite.', 'Novo.')).toBe('Novo.')
    expect(manterQuadroNaLegenda('Uma linha só', 'Novo.')).toBe('Novo.')
  })
})

describe('criadora de conteúdo: instruções próprias e o nicho digitado', () => {
  const criadora = (extra: Partial<EntradaPost> = {}, lugar: Partial<EntradaPost['lugar']> = {}) => entrada({
    ramo: 'criadora',
    negocio: { nome: 'Perfil da Ana', insta: 'perfildaana', tom: 'proximo', nicho: 'Autoestima feminina' },
    estrategia: 'crescer',
    produto: { nome: 'Amor-próprio', descricao: null },
    foto: null,
    textoModelo: 'Três sinais de que você está se cobrando demais.',
    textosDoCliente: ['Perfil da Ana', 'Amor-próprio'],
    ...extra,
  }, { formato: 'texto', ...lugar })
  const daCriadora = (extra: Record<string, unknown> = {}) => resposta({
    titulo: 'Três sinais de que você se cobra demais',
    gancho: 'Você pede desculpa até quando não errou?',
    meio: 'Esse é o primeiro sinal.\n\nO segundo: você só descansa quando tudo está perfeito.',
    convite: 'Salva para lembrar e manda para uma amiga que precisa ler isso.',
    hashtags: ['#amorproprio'],
    roteiro: 'Como montar: o título grande sobre fundo claro.',
    ...extra,
  })

  test('instrucoesDoRamo: criadora tem as suas; os outros ramos, as de sempre', () => {
    expect(instrucoesDoRamo('criadora')).toBe(INSTRUCOES_CRIADORA)
    for (const id of ['beleza', 'turismo', 'psicologia', 'advocacia', 'ferramentas', 'xyz']) {
      expect(instrucoesDoRamo(id)).toBe(INSTRUCOES_POST)
    }
  })

  test('marketing (perfil do PAT): as instruções de sempre + a regra de posicionamento, antes do formato', () => {
    expect(instrucoesDoRamo('marketing')).toBe(INSTRUCOES_MARKETING)
    expect(INSTRUCOES_MARKETING).toContain(REGRA_MARKETING)
    expect(INSTRUCOES_MARKETING.startsWith(INSTRUCOES_POST.replace('\n\nResponda somente no formato pedido.', ''))).toBe(true)
    expect(INSTRUCOES_MARKETING.trimEnd().endsWith('Responda somente no formato pedido.')).toBe(true)
    expect(REGRA_MARKETING).toMatch(/tecnologia/)
    expect(REGRA_MARKETING).toMatch(/todos os dias/)
  })

  test('as instruções da criadora falam com quem segue, sem venda e sem nicho fixo', () => {
    const t = INSTRUCOES_CRIADORA
    expect(t).not.toBe(INSTRUCOES_POST)
    expect(t).toMatch(/criadora de conteúdo/i)
    expect(t).toMatch(/segue/i)
    expect(t).toMatch(/nicho/i)
    expect(t).toMatch(/salvar/i)
    expect(t).toMatch(/datas? comemorativa/i)
    // mesmas regras de qualidade: clichês e nada inventado
    expect(t).toContain('Evite clichês')
    expect(t).toContain('Nunca invente')
    // nada do perfil de uma criadora específica
    expect(t).not.toMatch(/autoestima|floresça|@floresca/i)
    // nenhum convite de venda é sugerido
    expect(t).not.toMatch(/agendar, visitar|Vender mais|chamar no WhatsApp, agendar/)
  })

  test('criadora: sistema próprio e "Nicho do perfil" no lugar do ramo', async () => {
    const { chamar, pedidos } = falsa(ok(daCriadora()))
    const r = await escreverPost(chamar, criadora())
    expect(r).not.toBeNull()
    expect(pedidos[0].sistema).toBe(INSTRUCOES_CRIADORA)
    const texto = textoDo(pedidos[0])
    expect(texto).toContain('Nicho do perfil: Autoestima feminina')
    expect(texto).not.toContain('Ramo: Criadora')
    expect(texto).not.toContain('conselho profissional')
    expect(texto).toContain('Perfil: Perfil da Ana (Instagram @perfildaana).')
  })

  test('criadora sem nicho (cadastro antigo): não quebra, usa o assunto de reserva', async () => {
    const { chamar, pedidos } = falsa(ok(daCriadora()))
    const r = await escreverPost(chamar, criadora({ negocio: { nome: 'Perfil da Ana', insta: null, tom: 'proximo', nicho: null } }))
    expect(r).not.toBeNull()
    expect(textoDo(pedidos[0])).toContain('Nicho do perfil: não informado; escreva a partir do tema do post.')
    expect(textoDo(pedidos[0])).not.toContain('este assunto')
  })

  test('criadora: data comemorativa vista pelo olhar do nicho', async () => {
    const { chamar, pedidos } = falsa(ok(daCriadora()))
    await escreverPost(chamar, criadora({}, { ocasiao: { fase: 'tema', nome: 'Dia das Mães', data: '2026-05-10' } }))
    expect(textoDo(pedidos[0])).toMatch(/Dia das Mães.*Autoestima feminina|Autoestima feminina.*Dia das Mães/)
  })

  test('criadora: "Agende seu horário" é reprovado e vai para a nova tentativa; 2ª ruim → null', async () => {
    const ruim = ok(daCriadora({ convite: 'Agende seu horário comigo.' }))
    const { chamar, pedidos } = falsa(ruim, ruim)
    expect(await escreverPost(chamar, criadora())).toBeNull()
    expect(pedidos).toHaveLength(2)
    expect(textoDo(pedidos[1])).toMatch(/agend/i)
  })

  test('criadora: "R$ 50" é reprovado como nos ramos noPromo', async () => {
    const ruim = ok(daCriadora({ meio: 'Meu curso sai por R$ 50 esta semana.' }))
    const { chamar, pedidos } = falsa(ruim, ok(daCriadora()))
    const r = await escreverPost(chamar, criadora())
    expect(r!.tentativas).toBe(2)
    expect(textoDo(pedidos[1])).toContain('preço ou promoção num ramo que não permite')
  })

  test('criadora: falar da "agenda" da semana não é venda', async () => {
    const { chamar } = falsa(ok(daCriadora({ meio: 'Olhe para a sua agenda da semana e risque uma cobrança.' })))
    const r = await escreverPost(chamar, criadora())
    expect(r!.tentativas).toBe(1)
  })

  test('criadora de finanças: "orçamento do mês" é conteúdo, não venda', async () => {
    const { chamar } = falsa(ok(daCriadora({ titulo: 'Monte seu orçamento do mês em 3 passos', meio: 'Anote tudo o que entra.\n\nDepois, o que sai. Faça seu orçamento do mês com calma.' })))
    const r = await escreverPost(chamar, criadora({ negocio: { nome: 'Perfil da Ana', insta: null, tom: 'proximo', nicho: 'Finanças pessoais' } }))
    expect(r!.tentativas).toBe(1)
  })

  test('criadora de produtividade: agendar tarefas, post agendado e agenda uma pausa são conteúdo', async () => {
    const { chamar } = falsa(ok(daCriadora({ meio: 'Comece por agendar suas tarefas no domingo.\n\nDeixe o post agendado e agenda uma pausa no meio da tarde.' })))
    const r = await escreverPost(chamar, criadora({ negocio: { nome: 'Perfil da Ana', insta: null, tom: 'proximo', nicho: 'Produtividade' } }))
    expect(r!.tentativas).toBe(1)
  })

  test('criadora de saúde: recomendar agendar uma consulta com um profissional não é venda', async () => {
    const { chamar } = falsa(ok(daCriadora({ meio: 'Cada caso é um caso: procure um profissional e agende uma consulta.' })))
    const r = await escreverPost(chamar, criadora())
    expect(r!.tentativas).toBe(1)
  })

  test('criadora: o que ela escreveu (nicho e tema) não conta na checagem de venda', async () => {
    const { chamar } = falsa(ok(daCriadora({ titulo: 'Agenda organizada: 3 hábitos', meio: 'Orçamento doméstico também é rotina.' })))
    const r = await escreverPost(chamar, criadora({
      negocio: { nome: 'Perfil da Ana', insta: null, tom: 'proximo', nicho: 'Orçamento doméstico' },
      produto: { nome: 'Agenda organizada', descricao: null },
      textosDoCliente: ['Perfil da Ana', 'Agenda organizada', 'Orçamento doméstico'],
    }))
    expect(r!.tentativas).toBe(1)
  })

  test.each([
    'Agende seu horário comigo.', 'Agenda sua sessão pelo direct.', 'Bora agendar comigo?',
    'Peça seu orçamento pelo direct.', 'Faça seu orçamento sem compromisso.', 'Me chama para pedir um orçamento.',
  ])('criadora: convite de venda "%s" é reprovado', async (frase) => {
    const ruim = ok(daCriadora({ convite: frase }))
    const { chamar, pedidos } = falsa(ruim, ruim)
    expect(await escreverPost(chamar, criadora())).toBeNull()
    expect(textoDo(pedidos[1])).toContain('convite de venda')
  })

  test('montarEntradaPost: o nicho vai para a IA e conta como texto da criadora', () => {
    const e = montarEntradaPost(
      { ramo: 'criadora', estrategia: 'crescer', negocio: { nome: 'Perfil da Ana', insta: null, tom: 'proximo', nicho: '  Orçamento doméstico ' }, produtos: [] },
      { data: '2026-12-04', rede: 'instagram', tipo: 'feed', formato: 'texto', pilar: 'need', titulo: 't', legenda: 'l', produto_id: null, preco_de: null, preco_por: null },
      null,
    )
    expect(e.negocio.nicho).toBe('  Orçamento doméstico ')
    expect(e.textosDoCliente).toContain('Orçamento doméstico')
  })

  test('montarEntradaPost: outros ramos não ganham nicho nos textos do cliente', () => {
    const e = montarEntradaPost(
      { ramo: 'beleza', estrategia: 'vender', negocio: { nome: 'Studio Lia', insta: null, tom: 'proximo', nicho: 'qualquer' }, produtos: [] },
      { data: '2026-12-04', rede: 'instagram', tipo: 'feed', formato: 'arte', pilar: 'demo', titulo: 't', legenda: 'l', produto_id: null, preco_de: null, preco_por: null },
      null,
    )
    expect(e.textosDoCliente).toEqual(['Studio Lia'])
  })

  test('criadora com imagem ilustrativa: o aviso fala do perfil, não do negócio', async () => {
    const { chamar, pedidos } = falsa(ok(daCriadora()))
    await escreverPost(chamar, criadora({ foto: { url: 'https://x/b.jpg', descricao: 'Xícara na mesa.', ilustrativa: true } }))
    const t = textoDo(pedidos[0])
    expect(t).toContain('imagem ilustrativa')
    expect(t).not.toMatch(/negócio|trabalho do cliente/)
  })

  test('outro ramo com "agende" continua valendo (a checagem é só da criadora)', async () => {
    const { chamar } = falsa(ok(resposta({ convite: 'Agende seu horário pelo WhatsApp.' })))
    const r = await escreverPost(chamar, entrada())
    expect(r!.tentativas).toBe(1)
  })

  test('beleza: o pedido é igual, byte a byte, ao de antes', async () => {
    const { chamar, pedidos } = falsa(ok(resposta()))
    await escreverPost(chamar, entrada({ textosDoCliente: [] }))
    expect(pedidos[0].sistema).toBe(INSTRUCOES_POST)
    const dados = pedidos[0].conteudo.filter((c) => c.tipo === 'texto').map((c) => (c as { texto: string }).texto)
    expect(dados).toEqual([
      '# Dados deste post\n' +
      'Ramo: Beleza e bem-estar (Salões, estética, unhas e spa). Assunto do perfil: beleza e autocuidado.\n' +
      'Negócio: Studio Lia (Instagram @studiolia).\n' +
      'Tom de voz: Leve e bem-humorado (Como um amigo).\n' +
      'Estratégia do mês: Vender mais.\n' +
      'Onde e quando: Instagram, feed, formato arte com uma foto, dia 2026-12-04 (sexta-feira, 4 de dezembro). Pilar: demonstração.\n' +
      'Serviço ou produto do post: Escova progressiva. Descrição do cliente: Alisamento com acabamento natural.\n' +
      'O post é sobre Escova progressiva: se o texto de modelo abaixo citar outro lugar, produto ou serviço, ignore e fale só de Escova progressiva.\n' +
      'Foto do post (anexada): Cabelo castanho liso e brilhante, visto de costas, em salão claro.\n' +
      '\n' +
      '# Texto de modelo que estava neste lugar (só referência de tema; não copie)\n' +
      'Cabelo liso o dia todo?\n\nConheça a escova progressiva.',
    ])
  })
})

test('fotoDeModelo (criadora): texto neutro, sem dizer que o post nao tem foto', async () => {
  const { chamar, pedidos } = falsa(ok(resposta()))
  await escreverPost(chamar, entrada({ foto: null, fotoDeModelo: true }))
  const texto = textoDo(pedidos[0])
  expect(texto).toContain('A imagem do post é uma foto ilustrativa de modelo: escreva sem descrever a imagem.')
  expect(texto).not.toContain('Este post não tem foto')
})
