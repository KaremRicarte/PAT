// Tela de escolha das ideias do mês (criadora), dentro do passo dos temas do quiz do mês.
import { instalarFalsoDom } from './falsoDom.js'
instalarFalsoDom()
import { ideiasDaTela, montarEscolhaIdeias, vagasDoMes, mesCurto, saiuHaPouco } from '../../app/src/cliente/escolhaIdeias.js'
import { pergunta } from '../../app/src/cliente/perguntas.js'
import { RAMOS } from '../../supabase/functions/_shared/modelos/ramos/index.ts'

const linha = (id, categoria, formato = 'carrossel', extra = {}) =>
  ({ id, categoria, titulo: `Ideia ${id}`, formato, sazonalidade: null, ultimo_uso: null, ...extra })

const LINHAS = [
  linha('a1', 'Autoconfiança', 'carrossel'),
  linha('b1', 'Corpo', 'reels'),
  linha('a2', 'Autoconfiança', 'estatico', { ultimo_uso: '2026-10' }),
  linha('s1', 'Engajamento', 'stories_enquete'),
  linha('s2', 'Engajamento', 'stories'),
  linha('n1', 'Natal', 'carrossel', { sazonalidade: [11] }),
]

const nos = (raiz, tag) => raiz.todos().filter((n) => n.tag === tag)
const comClasse = (raiz, classe) => raiz.todos().find((n) => n.className.split(' ').includes(classe))
const caixaDe = (raiz, id) => nos(raiz, 'input').find((i) => i.getAttribute('value') === id)
const clicar = (caixa) => { caixa.checked = !caixa.checked; caixa.ouvintes.change() }

function montar({ escolhidas = [], vagas = { feed: 2, stories: 1 }, linhas = LINHAS } = {}) {
  const mudou = []
  const raiz = montarEscolhaIdeias({ ideias: linhas, escolhidas, vagas, anoMes: '2026-12', aoMudar: (l) => mudou.push(l) })
  return { raiz, mudou }
}

describe('ideiasDaTela', () => {
  it('tira as de época fora do mês e agrupa por categoria na ordem em que aparecem', () => {
    const grupos = ideiasDaTela(LINHAS, '2026-12')
    expect(grupos.map((g) => g.categoria)).toEqual(['Autoconfiança', 'Corpo', 'Engajamento'])
    expect(grupos[0].ideias.map((i) => i.id)).toEqual(['a1', 'a2'])
    expect(ideiasDaTela(LINHAS, '2026-11').map((g) => g.categoria)).toContain('Natal')
  })
  it('lista vazia ou nula: nenhum grupo', () => {
    expect(ideiasDaTela([], '2026-12')).toEqual([])
    expect(ideiasDaTela(null, '2026-12')).toEqual([])
  })
})

describe('montarEscolhaIdeias', () => {
  it('(a) agrupa por categoria em <details> com o total no <summary>', () => {
    const { raiz } = montar()
    const detalhes = nos(raiz, 'details')
    expect(detalhes).toHaveLength(3)
    expect(detalhes.map((d) => d.querySelector('summary').textContent)).toEqual(['Autoconfiança (2)', 'Corpo (1)', 'Engajamento (2)'])
  })

  it('(b) cada ideia é um checkbox com o título e o formato legível', () => {
    const { raiz } = montar()
    const caixas = nos(raiz, 'input')
    expect(caixas).toHaveLength(5)
    expect(caixas.every((c) => c.getAttribute('type') === 'checkbox')).toBe(true)
    const texto = raiz.textContent
    for (const s of ['Ideia a1', 'Carrossel', 'Reels', 'Post de uma imagem', 'Story com enquete', 'Story']) expect(texto).toContain(s)
  })

  it('(c) ideia que já saiu mostra "saiu em <mês abreviado>"', () => {
    const { raiz } = montar()
    expect(raiz.textContent).toContain('saiu em out/2026')
    expect(raiz.textContent.match(/saiu em/g)).toHaveLength(1)
    expect(mesCurto('2027-01')).toBe('jan/2027')
  })

  it('(c) "saiu em" só nos últimos 6 meses antes do mês alvo (a janela do gerar-mes)', () => {
    const linhas = [linha('r1', 'A', 'carrossel', { ultimo_uso: '2026-06' }), linha('v1', 'A', 'carrossel', { ultimo_uso: '2026-05' })]
    const { raiz } = montar({ linhas })
    expect(raiz.textContent).toContain('saiu em jun/2026')
    expect(raiz.textContent).not.toContain('saiu em mai/2026')
    expect(saiuHaPouco('2026-11', '2026-12')).toBe(true)
    expect(saiuHaPouco('2026-06', '2026-12')).toBe(true)
    expect(saiuHaPouco('2026-05', '2026-12')).toBe(false)
    expect(saiuHaPouco('2026-12', '2026-12')).toBe(false)
    expect(saiuHaPouco(null, '2026-12')).toBe(false)
  })

  it('(d) cheias as vagas de feed, as outras de feed ficam desabilitadas; stories contam à parte', () => {
    const { raiz } = montar({ vagas: { feed: 2, stories: 1 } })
    const contador = comClasse(raiz, 'contador-ideias')
    expect(contador.textContent).toBe('0 escolhidas · cabem 2 no feed e 1 nos stories')
    clicar(caixaDe(raiz, 'a1'))
    expect(contador.textContent).toBe('1 escolhida · cabem 2 no feed e 1 nos stories')
    clicar(caixaDe(raiz, 'b1'))
    expect(caixaDe(raiz, 'a2').disabled).toBe(true)
    expect(caixaDe(raiz, 'a1').disabled).toBe(false)
    expect(caixaDe(raiz, 's1').disabled).toBe(false)
    expect(caixaDe(raiz, 's2').disabled).toBe(false)
    clicar(caixaDe(raiz, 's2'))
    expect(caixaDe(raiz, 's1').disabled).toBe(true)
    expect(contador.textContent).toBe('3 escolhidas · cabem 2 no feed e 1 nos stories')
  })

  it('(e) desmarcar reabilita', () => {
    const { raiz } = montar({ vagas: { feed: 1, stories: 1 } })
    clicar(caixaDe(raiz, 'a1'))
    expect(caixaDe(raiz, 'b1').disabled).toBe(true)
    clicar(caixaDe(raiz, 'a1'))
    expect(caixaDe(raiz, 'b1').disabled).toBe(false)
  })

  it('(f) a ordem das escolhidas é a ordem dos cliques; as já marcadas vêm marcadas', () => {
    const { raiz, mudou } = montar({ escolhidas: ['b1'], vagas: { feed: 3, stories: 2 } })
    expect(caixaDe(raiz, 'b1').checked).toBe(true)
    expect(nos(raiz, 'details')[1].getAttribute('open')).toBe('') // categoria com marcada já abre
    clicar(caixaDe(raiz, 's2'))
    clicar(caixaDe(raiz, 'a2'))
    clicar(caixaDe(raiz, 'b1'))
    clicar(caixaDe(raiz, 'b1'))
    expect(mudou.at(-1)).toEqual(['s2', 'a2', 'b1'])
  })

  it('escolhidas que não estão na tela (fora de época) não contam', () => {
    const { raiz } = montar({ escolhidas: ['n1', 'zz'] })
    expect(comClasse(raiz, 'contador-ideias').textContent).toBe('0 escolhidas · cabem 2 no feed e 1 nos stories')
  })
})

test('vagasDoMes usa a mesma regra do servidor (dez/2026, criadora, segunda a sexta)', () => {
  const v = vagasDoMes({
    cliente: { ramo: 'criadora', redes: ['instagram'], frequencia: 'seg_sex' },
    alvo: { anoMes: '2026-12', inicio: '2026-12-01' },
    negocio: { nome: 'Perfil Teste', insta: '@perfil.teste', tom: 'proximo', horario: '19:00', nicho: 'Autoestima feminina' },
    produtos: [{ id: 't1', nome: 'Autoconfiança', descricao: null, preco: null, preco_promo: null }],
  })
  expect(v).toEqual({ feed: 23, stories: 4 })
})

describe('(g) bloco dos temas da criadora', () => {
  const ramo = RAMOS.criadora
  const ctxBase = () => ({ ramo, estado: { itens: [] }, supabase: null, fotosInfo: new Map(), alvo: { anoMes: '2026-12', inicio: '2026-12-01' } })
  const corpoDe = (b) => { const r = document.createElement('div'); r.append(...b.corpo.filter(Boolean)); return r }

  it('sem ideias: as sugestões do ramo aparecem como hoje', () => {
    for (const ideias of [undefined, { linhas: [], vagas: { feed: 23, stories: 4 }, escolhidas: () => [], aoMudar() {} }]) {
      const b = pergunta('itens', { ...ctxBase(), ideias })
      expect(b.titulo).toBe(ramo.itensQ)
      const corpo = corpoDe(b)
      expect(comClasse(corpo, 'chips').filhos).toHaveLength(ramo.lib.length)
      expect(comClasse(corpo, 'escolha-ideias')).toBeUndefined()
    }
  })

  it('com ideias: mostra a escolha em cima dos temas e some com as sugestões', () => {
    const escolhidas = []
    const b = pergunta('itens', { ...ctxBase(), ideias: { linhas: LINHAS, vagas: { feed: 23, stories: 4 }, escolhidas: () => escolhidas, aoMudar() {} } })
    expect(b.titulo).toBe('Sobre o que você quer falar este mês?')
    const corpo = corpoDe(b)
    expect(comClasse(corpo, 'chips').filhos).toHaveLength(0)
    const escolha = comClasse(corpo, 'escolha-ideias')
    expect(escolha).toBeDefined()
    expect(corpo.filhos.indexOf(escolha)).toBeLessThan(corpo.filhos.indexOf(comClasse(corpo, 'itens')))
  })
})

describe('ideiasDoQuiz (mes.js)', () => {
  const alvo = { anoMes: '2026-12', inicio: '2026-12-01' }
  const ctxCom = (rpc) => ({
    supabase: { rpc },
    cliente: { ramo: 'criadora', redes: ['instagram'], frequencia: 'seg_sex' },
    negocio: { nome: 'Perfil', insta: '@perfil', tom: 'proximo', horario: '19:00', nicho: 'Autoestima feminina' },
    produtos: [{ id: 't1', nome: 'Autoconfiança', descricao: null, preco: null, preco_promo: null }],
  })

  it('só a criadora; lê a RPC uma vez por mês alvo e guarda as marcadas no ctx', async () => {
    const { ideiasDoQuiz } = await import('../../app/src/cliente/mes.js')
    const rpc = vi.fn(async () => ({ data: LINHAS, error: null }))
    const ctx = ctxCom(rpc)
    expect(await ideiasDoQuiz(ctx, RAMOS.beleza, alvo)).toBe(null)
    expect(rpc).not.toHaveBeenCalled()
    const r = await ideiasDoQuiz(ctx, RAMOS.criadora, alvo)
    expect(rpc).toHaveBeenCalledWith('ideias_do_meu_nicho')
    expect(r.vagas).toEqual({ feed: 23, stories: 4 })
    r.aoMudar(['a1'])
    const r2 = await ideiasDoQuiz(ctx, RAMOS.criadora, alvo) // Voltar: não relê e mantém as marcadas
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(r2.escolhidas()).toEqual(['a1'])
  })

  it('lista vazia ou erro na RPC: null (a tela fica como antes)', async () => {
    const { ideiasDoQuiz } = await import('../../app/src/cliente/mes.js')
    expect(await ideiasDoQuiz(ctxCom(async () => ({ data: [], error: null })), RAMOS.criadora, alvo)).toBe(null)
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await ideiasDoQuiz(ctxCom(async () => ({ data: null, error: new Error('x') })), RAMOS.criadora, alvo)).toBe(null)
    expect(erro).toHaveBeenCalled()
    erro.mockRestore()
  })
})
