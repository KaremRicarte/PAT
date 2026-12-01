import { describe, it, expect } from 'vitest'
import { lerIdeia, escolherIdeias, ideiaParaAprox, ehDeStories, CATEGORIAS, LIMITE_IDEIAS_DO_MES, type Ideia } from '../../supabase/functions/_shared/modelos/ideias.ts'

let n = 0
const ideia = (extra: Partial<Ideia> = {}): Ideia => ({
  id: `i${String(++n).padStart(3, '0')}`, ramo: 'agencia-viagens', categoria: 'Dicas e informação', titulo: 'Título', formato: 'carrossel',
  sazonalidade: null, quadro: null, destino: null, gancho: 'g', conteudo: 'c', conexao: 'x', convite: 'v', enquete: null, pede_material: false, ...extra,
})
const base = { estrategia: 'tempo' as const, anoMes: '2026-07', produtos: [], recentes: [] }

describe('lerIdeia', () => {
  it('aceita linha completa e ignora chaves extras', () => {
    const l = { ...ideia({ enquete: ['a', 'b'], sazonalidade: [1, 12] }), tema: 'x', ativa: true, subcategoria: 's' }
    expect(lerIdeia(l)?.id).toBe(l.id)
    expect(lerIdeia(l)?.enquete).toEqual(['a', 'b'])
    expect(lerIdeia(l)).not.toHaveProperty('tema')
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
    expect(pri('crescer').slice(0, 2)).toEqual(['Engajamento', 'Inspiração e desejo'])
    expect(pri('credibilidade')[0]).toBe('Autoridade e confiança')
    expect(pri('tempo')[0]).toBe('Dicas e informação')
    const v = pri('vender')
    expect(new Set(v.slice(0, 5)).size).toBe(5)
    expect(v[0]).not.toBe(v[1])
  })
  it('corta em 30 e é determinístico', () => {
    const ideias = Array.from({ length: 45 }, () => ideia())
    const r = escolherIdeias({ ...base, ideias })
    expect(r).toHaveLength(LIMITE_IDEIAS_DO_MES)
    expect(escolherIdeias({ ...base, ideias: [...ideias].reverse() })).toEqual(r)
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
