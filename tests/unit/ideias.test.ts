import { describe, it, expect } from 'vitest'
import { lerIdeia, normalizarNicho, escolherIdeias, ideiaParaAprox, ehDeStories, CATEGORIAS, LIMITE_IDEIAS_DO_MES, type Ideia } from '../../supabase/functions/_shared/modelos/ideias.ts'

let n = 0
const ideia = (extra: Partial<Ideia> = {}): Ideia => ({
  id: `i${String(++n).padStart(3, '0')}`, ramo: 'agencia-viagens', categoria: 'Dicas e informação', titulo: 'Título', formato: 'carrossel',
  sazonalidade: null, quadro: null, destino: null, gancho: 'g', conteudo: 'c', conexao: 'x', convite: 'v', enquete: null, pede_material: false, nicho: null, ...extra,
})
const base = { estrategia: 'tempo' as const, anoMes: '2026-07', produtos: [], recentes: [] }

describe('lerIdeia: enquete_pergunta', () => {
  const base = () => ({ ...ideia(), enquete_pergunta: 'Você já sentiu isso?' })
  it('aceita pergunta válida; sem o campo vale null', () => {
    expect(lerIdeia(base())?.enquete_pergunta).toBe('Você já sentiu isso?')
    expect(lerIdeia(ideia())?.enquete_pergunta).toBeNull()
    expect(lerIdeia({ ...ideia(), enquete_pergunta: null })?.enquete_pergunta).toBeNull()
  })
  it('aceita 80 caracteres e recusa 81, sem "?" ou vazia', () => {
    expect(lerIdeia({ ...base(), enquete_pergunta: 'a'.repeat(79) + '?' })).not.toBeNull()
    expect(lerIdeia({ ...base(), enquete_pergunta: 'a'.repeat(80) + '?' })).toBeNull()
    expect(lerIdeia({ ...base(), enquete_pergunta: 'Você já sentiu isso' })).toBeNull()
    expect(lerIdeia({ ...base(), enquete_pergunta: '' })).toBeNull()
    expect(lerIdeia({ ...base(), enquete_pergunta: 5 })).toBeNull()
  })
  it('ideiaParaAprox leva a pergunta em pollQ', () => {
    expect(ideiaParaAprox(lerIdeia(base())!).pollQ).toBe('Você já sentiu isso?')
  })
})

describe('lerIdeia', () => {
  it('aceita linha completa e ignora chaves extras', () => {
    const l = { ...ideia({ enquete: ['a', 'b'], sazonalidade: [1, 12] }), tema: 'x', ativa: true, subcategoria: 's' }
    expect(lerIdeia(l)?.id).toBe(l.id)
    expect(lerIdeia(l)?.enquete).toEqual(['a', 'b'])
    expect(lerIdeia(l)).not.toHaveProperty('tema')
  })
  it('lê o tom; sem tom vale leve; tom inválido invalida a linha', () => {
    expect(lerIdeia({ ...ideia(), tom: 'intimo' })?.tom).toBe('intimo')
    expect(lerIdeia({ ...ideia(), tom: 'leve' })?.tom).toBe('leve')
    expect(lerIdeia({ ...ideia(), tom: undefined })?.tom).toBe('leve')
    expect(lerIdeia({ ...ideia(), tom: 'triste' })).toBeNull()
  })
  it('devolve null para linhas inválidas', () => {
    expect(lerIdeia({ ...ideia(), gancho: undefined })).toBeNull()
    expect(lerIdeia({ ...ideia(), formato: 'podcast' })).toBeNull()
    expect(lerIdeia({ ...ideia(), sazonalidade: [13] })).toBeNull()
    expect(lerIdeia({ ...ideia(), sazonalidade: [0] })).toBeNull()
    expect(lerIdeia({ ...ideia(), enquete: ['só uma'] })).toBeNull()
    expect(lerIdeia(null)).toBeNull()
  })
})

describe('normalizarNicho', () => {
  it('tira espaços sobrando, acento e maiúscula', () => {
    expect(normalizarNicho('  Autoestima   Feminina ')).toBe('autoestima feminina')
    expect(normalizarNicho('Autoestima Femínina')).toBe('autoestima feminina')
  })
  it('vazio vira null', () => {
    expect(normalizarNicho('  ')).toBeNull()
    expect(normalizarNicho(null)).toBeNull()
    expect(normalizarNicho(undefined)).toBeNull()
  })
})

describe('lerIdeia e nicho', () => {
  it('mantém o nicho; sem nicho fica null', () => {
    expect(lerIdeia(ideia({ nicho: 'autoestima feminina' }))?.nicho).toBe('autoestima feminina')
    expect(lerIdeia({ ...ideia(), nicho: undefined })?.nicho).toBeNull()
  })
})

describe('escolherIdeias', () => {
  it('filtra pela época', () => {
    const a = ideia({ sazonalidade: [12] }), b = ideia({ sazonalidade: [12, 1, 7] })
    expect(escolherIdeias({ ...base, ideias: [a, b] })).toEqual([b.id])
    expect(escolherIdeias({ ...base, anoMes: '2026-12', ideias: [a, b] }).sort()).toEqual([a.id, b.id].sort())
    const c = ideia({ sazonalidade: [12] })
    expect(escolherIdeias({ ...base, anoMes: '2026-12', ideias: [c] })).toEqual([c.id])
  })
  it('filtra pelo destino, sem acento e sem caixa', () => {
    const g = ideia({ destino: 'Gramado' }), sp = ideia({ destino: 'São Paulo' })
    const com = (nome: string, descricao: string | null = null) => escolherIdeias({ ...base, ideias: [g, sp], produtos: [{ nome, descricao }] })
    expect(com('Pacote Gramado no Natal')).toEqual([g.id])
    expect(com('Pacote X', '3 noites em gramado')).toEqual([g.id])
    expect(com('GRAMADO')).toEqual([g.id])
    expect(com('Pacote Sao Paulo')).toEqual([sp.id])
    expect(com('Pacote Rio')).toEqual([])
  })
  it('recentes vêm depois, da mais antiga para a mais nova', () => {
    const a = ideia(), b = ideia(), c = ideia(), d = ideia()
    const r = escolherIdeias({ ...base, ideias: [a, b, c, d], recentes: [{ ideia_id: a.id, ano_mes: '2026-05' }, { ideia_id: b.id, ano_mes: '2026-03' }] })
    expect(r).toEqual([c.id, d.id, b.id, a.id])
  })
  it('começa pela categoria da estratégia e alterna categorias', () => {
    const ideias = CATEGORIAS.flatMap(cat => [ideia({ categoria: cat }), ideia({ categoria: cat })])
    const cat = (id: string) => ideias.find(i => i.id === id)!.categoria
    const pri = (estrategia: 'vender' | 'crescer' | 'credibilidade' | 'tempo') => escolherIdeias({ ...base, estrategia, ideias }).map(cat)
    expect(pri('vender')[0]).toBe('Vendas e ofertas')
    expect([pri('crescer')[0], pri('crescer')[2]]).toEqual(['Engajamento', 'Inspiração e desejo'])
    expect(pri('credibilidade')[0]).toBe('Autoridade e confiança')
    expect(pri('tempo')[0]).toBe('Dicas e informação')
    const v = pri('vender')
    expect(v[0]).not.toBe(v[1])
  })
  it('a categoria da estratégia fica com uma vaga sim, outra não; as outras se alternam na ordem de CATEGORIAS', () => {
    const ideias = CATEGORIAS.flatMap(cat => [ideia({ categoria: cat }), ideia({ categoria: cat }), ideia({ categoria: cat })])
    const cat = (id: string) => ideias.find(i => i.id === id)!.categoria
    const pri = (estrategia: 'vender' | 'crescer' | 'credibilidade' | 'tempo') => escolherIdeias({ ...base, estrategia, ideias }).map(cat)
    const [I, D, V, E, A] = CATEGORIAS
    // vender: V, outra, V, outra, V, outra; depois as outras intercaladas
    expect(pri('vender')).toEqual([V, I, V, D, V, E, A, I, D, E, A, I, D, E, A])
    expect(pri('tempo')).toEqual([D, I, D, V, D, E, A, I, V, E, A, I, V, E, A])
    // crescer: Engajamento e Inspiração se alternam nas vagas preferidas
    expect(pri('crescer')).toEqual([E, D, I, V, E, A, I, D, E, V, I, A, D, V, A])
  })
  it('corta em 30 e é determinístico', () => {
    const ideias = Array.from({ length: 45 }, () => ideia())
    const r = escolherIdeias({ ...base, ideias })
    expect(r).toHaveLength(LIMITE_IDEIAS_DO_MES)
    expect(escolherIdeias({ ...base, ideias: [...ideias].reverse() })).toEqual(r)
  })
})

describe('escolherIdeias com escolhidas', () => {
  it('as escolhidas vêm primeiro, na ordem dada e sem repetidas', () => {
    const a = ideia(), b = ideia(), c = ideia(), d = ideia()
    const sem = escolherIdeias({ ...base, ideias: [a, b, c, d] })
    const r = escolherIdeias({ ...base, ideias: [a, b, c, d], escolhidas: [b.id, a.id, b.id] })
    expect(r.slice(0, 2)).toEqual([b.id, a.id])
    // depois, a lista de hoje sem elas
    expect(r.slice(2)).toEqual(sem.filter(id => id !== a.id && id !== b.id))
  })
  it('escolhida usada no mês passado ainda vem primeiro', () => {
    const a = ideia(), b = ideia(), c = ideia()
    const recentes = [{ ideia_id: c.id, ano_mes: '2026-06' }]
    expect(escolherIdeias({ ...base, ideias: [a, b, c], recentes })).toEqual([a.id, b.id, c.id])
    expect(escolherIdeias({ ...base, ideias: [a, b, c], recentes, escolhidas: [c.id] })).toEqual([c.id, a.id, b.id])
  })
  it('id desconhecido, fora de época ou sem o destino é ignorado', () => {
    const a = ideia(), fora = ideia({ sazonalidade: [12] }), longe = ideia({ destino: 'Gramado' })
    const r = escolherIdeias({ ...base, ideias: [a, fora, longe], escolhidas: ['nao-existe', fora.id, longe.id] })
    expect(r).toEqual([a.id])
  })
  it('sem escolhidas ou com lista vazia: o mesmo resultado de antes', () => {
    const ideias = CATEGORIAS.flatMap(cat => [ideia({ categoria: cat }), ideia({ categoria: cat })])
    const recentes = [{ ideia_id: ideias[0].id, ano_mes: '2026-05' }]
    const sem = escolherIdeias({ ...base, ideias, recentes })
    expect(escolherIdeias({ ...base, ideias, recentes, escolhidas: [] })).toEqual(sem)
    expect(escolherIdeias({ ...base, ideias, recentes, escolhidas: undefined })).toEqual(sem)
  })
  it('corta em 30 mesmo com escolhidas', () => {
    const ideias = Array.from({ length: 45 }, () => ideia())
    const ultima = ideias[44].id
    const r = escolherIdeias({ ...base, ideias, escolhidas: [ultima] })
    expect(r).toHaveLength(LIMITE_IDEIAS_DO_MES)
    expect(r[0]).toBe(ultima)
  })
})

describe('ideiaParaAprox', () => {
  it('converte para o formato de aproximação', () => {
    const i = ideia({ titulo: 'T', quadro: 'Quadro X', formato: 'estatico', enquete: ['a', 'b'] })
    const a = ideiaParaAprox(i)
    expect(a.t).toBe('T')
    expect(a.quadro).toBe('Quadro X')
    expect(a.id).toBe(i.id)
    expect(a.f).toEqual([['Gancho', 'g'], ['Conteúdo', 'c'], ['Conexão', 'x'], ['Convite', 'v']])
    expect(a.poll).toEqual(['a', 'b'])
    expect(a.estatico).toBe(true)
    expect(ideiaParaAprox(ideia()).estatico).toBe(false)
  })
  it('ehDeStories', () => {
    expect(ehDeStories({ formato: 'stories_quiz' })).toBe(true)
    expect(ehDeStories({ formato: 'reels' })).toBe(false)
  })
})
