import { RAMOS, ramoValido, listaRamos, itemDoProduto, assuntoDoPerfil, estrategiasDoRamo } from '../../supabase/functions/_shared/modelos/ramos/index.ts'
import type { Ramo } from '../../supabase/functions/_shared/modelos/tipos.ts'

const PROIBIDAS = /R\$|\d+\s?%|promo|desconto|oferta|black friday/i

// Todas as strings de conteúdo de um ramo (para conferir as palavras proibidas).
function textos(r: Ramo): string[] {
  const out: string[] = []
  const juntar = (v: unknown) => {
    if (typeof v === 'string') out.push(v)
    else if (Array.isArray(v)) v.forEach(juntar)
    else if (v && typeof v === 'object') Object.values(v).forEach(juntar)
  }
  juntar(r.lib); juntar(r.aprox); juntar(r.convite); juntar(r.gen('x', 'x'))
  return out
}

// Contrato: vale para todo ramo registrado, inclusive os que forem incluídos depois.
describe.each(Object.values(RAMOS))('ramo $id', (r) => {
  test('id no formato do banco e igual à chave', () => {
    expect(r.id).toMatch(/^[a-z][a-z0-9_]{1,29}$/)
    expect(RAMOS[r.id]).toBe(r)
  })
  test('tem pelo menos 8 itens e 8 aproximações, e os 3 convites', () => {
    expect(r.lib.length).toBeGreaterThanOrEqual(8)
    expect(r.aprox.length).toBeGreaterThanOrEqual(8)
    expect(Object.keys(r.convite).sort()).toEqual(['promo', 'proximo', 'tecnico'])
  })
  test('tem ao menos 2 aproximações Stories e 1 Reels', () => {
    expect(r.aprox.filter((a) => a.fmt === 'Stories').length).toBeGreaterThanOrEqual(2)
    expect(r.aprox.filter((a) => a.fmt === 'Reels').length).toBeGreaterThanOrEqual(1)
  })
  test('cores em hex', () => {
    expect(r.cores.cor1).toMatch(/^#[0-9A-Fa-f]{6}$/)
    expect(r.cores.cor2).toMatch(/^#[0-9A-Fa-f]{6}$/)
  })
  test('se noPromo, nenhum texto tem palavra de promoção', () => {
    if (!r.noPromo) return
    expect(textos(r).filter((s) => PROIBIDAS.test(s))).toEqual([])
  })
})

test('os 7 ramos atuais estão registrados', () => {
  expect(Object.keys(RAMOS).sort()).toEqual(['advocacia', 'beleza', 'criadora', 'ferramentas', 'marketing', 'psicologia', 'turismo'])
})

test('psicologia, advocacia e criadora têm noPromo e textOnly; os outros não', () => {
  for (const r of Object.values(RAMOS)) {
    const especial = r.id === 'psicologia' || r.id === 'advocacia' || r.id === 'criadora'
    expect([r.id, r.noPromo, r.textOnly]).toEqual([r.id, especial, especial])
  }
})

test("ramoValido aceita 'beleza' e recusa 'padaria', '' e null", () => {
  expect(ramoValido('beleza')).toBe(true)
  expect(ramoValido('padaria')).toBe(false)
  expect(ramoValido('')).toBe(false)
  expect(ramoValido(null)).toBe(false)
  expect(ramoValido('toString')).toBe(false)
})

test('listaRamos em ordem alfabética de nome', () => {
  const nomes = listaRamos().map((r) => r.nome)
  expect(nomes).toEqual([...nomes].sort((a, b) => a.localeCompare(b, 'pt')))
  expect(listaRamos()[0]).toEqual({ id: 'advocacia', nome: 'Advocacia', desc: 'Escritórios e advogados autônomos' })
})

test('itemDoProduto acha "Furadeira Bosch" no lib de ferramentas', () => {
  expect(itemDoProduto(RAMOS.ferramentas, 'Furadeira Bosch').k).toBe('furadeira')
})

test('itemDoProduto usa gen para item desconhecido', () => {
  const it = itemDoProduto(RAMOS.ferramentas, 'Bolo de pote')
  expect(it.k).toBe('gen')
  expect(it.nome).toBe('Bolo de pote')
  expect(it.gancho).toContain('bolo de pote')
})

test('itemDoProduto: chave como palavra inteira (Porto Seguro não vira Porto de Galinhas), sem depender de acento', () => {
  expect(itemDoProduto(RAMOS.turismo, 'porto seguro').k).toBe('gen')
  expect(itemDoProduto(RAMOS.turismo, 'Pacote Porto de Galinhas 5 dias').k).toBe('porto de galinhas')
  expect(itemDoProduto(RAMOS.turismo, 'October Fest').k).toBe('gen')
  expect(itemDoProduto(RAMOS.turismo, 'Pacote Reveillon na praia').k).toBe('réveillon')
  expect(itemDoProduto(RAMOS.turismo, 'Passeio de catamarã').k).toBe('catamar')
  expect(itemDoProduto(RAMOS.advocacia, 'Direito previdenciário').k).toBe('previdenci')
  // a chave vale no começo de uma palavra, não no meio de outra
  expect(itemDoProduto(RAMOS.ferramentas, 'Chaveiro').k).toBe('chave')
  expect(itemDoProduto(RAMOS.turismo, 'Aeroporto de Galinhas').k).toBe('gen')
})

// Criadora de conteúdo: fala com quem a segue, sobre o nicho que ela digitou. Nunca texto de loja.
describe('ramo criadora', () => {
  const r = RAMOS.criadora
  test('valores fixos do ramo', () => {
    expect(r).toBeDefined()
    expect([r.id, r.nome, r.textOnly, r.noPromo, r.itens, r.itemOne, r.itensQ, r.quem]).toEqual([
      'criadora', 'Criadora de conteúdo', true, true, 'Temas', 'tema', 'Sobre quais temas você quer falar este mês?', 'quem te segue',
    ])
  })
  test('nenhum texto de modelo fala como loja', () => {
    const LOJA = /agend|whats|orçament|promo|desconto|R\$|nossa equipe|serviço/i
    const todos = [...textos(r), ...r.tags, ...Object.values(r.ptags), ...r.tons.flatMap(([, rotulo, desc]) => [rotulo, desc])]
    expect(todos.filter((s) => LOJA.test(s))).toEqual([])
  })
  test('nenhum nicho fixo no ramo (o nicho é o que a criadora digita)', () => {
    expect(JSON.stringify([r.lib, r.aprox, r.convite, r.tags, r.assunto, r.gen('x', 'x')])).not.toMatch(/autoestima|floresça|@/i)
  })
  test('cores com contraste de pelo menos 4,5 entre cor1 e cor2', () => {
    const lum = (hex: string) => {
      const [a, b, c] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * a + 0.7152 * b + 0.0722 * c
    }
    const [x, y] = [lum(r.cores.cor1), lum(r.cores.cor2)].sort((m, n) => n - m)
    expect((x + 0.05) / (y + 0.05)).toBeGreaterThanOrEqual(4.5)
  })
})

describe('assuntoDoPerfil', () => {
  test('criadora com nicho: o nicho digitado, sem espaços nas pontas', () => {
    expect(assuntoDoPerfil(RAMOS.criadora, { nicho: '  Finanças pessoais ' })).toBe('Finanças pessoais')
  })
  test.each([null, undefined, '', '   '])('criadora sem nicho (%s): o assunto do ramo', (nicho) => {
    expect(assuntoDoPerfil(RAMOS.criadora, { nicho })).toBe(RAMOS.criadora.assunto)
  })
  test('outros ramos ignoram o nicho', () => {
    expect(assuntoDoPerfil(RAMOS.psicologia, { nicho: 'qualquer coisa' })).toBe('saúde emocional')
    expect(assuntoDoPerfil(RAMOS.beleza, {})).toBe(RAMOS.beleza.assunto)
  })
})

describe('criadora: temas digitados', () => {
  test.each(['Rotina de treinos', 'Dicas de maquiagem', 'Mitos sobre dinheiro'])('"%s" não vira o tema geral: o assunto digitado fica no texto', (nome) => {
    const it = itemDoProduto(RAMOS.criadora, nome)
    expect(it.k).toBe('gen')
    const baixo = nome.toLowerCase()
    expect(it.titulo).toContain(baixo)
    expect(it.gancho).toContain(baixo)
  })
  test('as sugestões do quiz (nome inteiro, sem depender de acento ou maiúscula) usam os textos do tema geral', () => {
    for (const l of RAMOS.criadora.lib) expect(itemDoProduto(RAMOS.criadora, l.nome).k).toBe(l.k)
    expect(itemDoProduto(RAMOS.criadora, '  DICAS PRATICAS ').k).toBe('dicas')
  })
  test('os outros ramos seguem achando pela palavra', () => {
    expect(itemDoProduto(RAMOS.psicologia, 'Terapia online para jovens').k).toBe('online')
  })
  test('textos neutros, sem marcar gênero de quem lê', () => {
    expect(textos(RAMOS.criadora).filter((s) => /\b(animad[ao]|sozinh[ao]|perdid[ao])\b/i.test(s))).toEqual([])
  })
})

test('estratégias do ramo: criadora só crescer; os outros, as 4', () => {
  expect(estrategiasDoRamo('criadora')).toEqual(['crescer'])
  expect(estrategiasDoRamo('beleza')).toEqual(['vender', 'crescer', 'credibilidade', 'tempo'])
})
