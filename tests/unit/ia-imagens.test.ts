import { describe, it, expect } from 'vitest'
import { escolherImagemGeral, fotoDoLugar, indiceDoRevezamento, temaDaImagem, type DepsImagens } from '../../supabase/functions/_shared/ia/imagens.ts'

const prods = [
  { id: 's1', fotos: ['a.jpg', 'b.jpg', 'c.jpg'] },
  { id: 's2', fotos: [], foto_path: 'velha.jpg' },
]

describe('fotoDoLugar', () => {
  it('foto escolhida pelo cliente vence', () => {
    expect(fotoDoLugar({ post: { produto_id: 's1', foto_path: 'x.jpg', ordem: 1 }, produtos: prods, fotosInfo: {} })).toBe('x.jpg')
  })
  it('revezando as fotos do serviço pela ordem', () => {
    const f = (ordem: number) => fotoDoLugar({ post: { produto_id: 's1', ordem }, produtos: prods, fotosInfo: {} })
    expect([f(0), f(1), f(2), f(3)]).toEqual(['a.jpg', 'b.jpg', 'c.jpg', 'a.jpg'])
  })
  it('pula foto reprovada', () => {
    const fotosInfo = { 'b.jpg': { serve: false } }
    const f = (ordem: number) => fotoDoLugar({ post: { produto_id: 's1', ordem }, produtos: prods, fotosInfo })
    expect([f(0), f(1), f(2)]).toEqual(['a.jpg', 'c.jpg', 'a.jpg'])
  })
  it('só foto reprovada -> null; foto legada funciona; sem produto -> null', () => {
    expect(fotoDoLugar({ post: { produto_id: 's2', ordem: 0 }, produtos: prods, fotosInfo: { 'velha.jpg': { serve: false } } })).toBeNull()
    expect(fotoDoLugar({ post: { produto_id: 's2', ordem: 0 }, produtos: prods, fotosInfo: {} })).toBe('velha.jpg')
    expect(fotoDoLugar({ post: { produto_id: null, ordem: 0 }, produtos: prods, fotosInfo: {} })).toBeNull()
  })
})

describe('indiceDoRevezamento', () => {
  it('muda de mês para mês com 6, 8 e 12 fotos', () => {
    for (const n of [6, 8, 12]) expect(indiceDoRevezamento(3, '2026-11-10', n)).not.toBe(indiceDoRevezamento(3, '2026-12-10', n))
  })
  it('sem data: igual à ordem; sem fotos: -1; sempre dentro da lista', () => {
    expect(indiceDoRevezamento(3, null, 8)).toBe(3)
    expect(indiceDoRevezamento(0, '2026-11-01', 0)).toBe(-1)
    for (let o = 0; o < 40; o++) { const i = indiceDoRevezamento(o, '2027-02-01', 7); expect(i >= 0 && i < 7).toBe(true) }
  })
  it('fotoDoLugar: mesmo item e ordem, meses diferentes -> fotos diferentes', () => {
    const p8 = [{ id: 's1', fotos: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] }]
    const f = (data: string) => fotoDoLugar({ post: { produto_id: 's1', ordem: 2, data }, produtos: p8, fotosInfo: {} })
    expect(f('2026-11-20')).not.toBe(f('2026-12-20'))
  })
})

function deps(o: Partial<DepsImagens> = {}): DepsImagens {
  return {
    escolher: async (c) => c[0]?.id ?? null,
    bancoDoRamo: async () => [],
    usadasPeloCliente: async () => [],
    buscarPexels: async () => [],
    buscarPixabay: async () => [],
    idsUsados: async () => [],
    palavras: async () => ({ busca_pt: 'mesa posta', busca_en: 'table setting', prompt_imagem: 'a set table' }),
    gerar: null,
    restanteNoMes: async () => null,
    ...o,
  }
}
const base = { clienteId: 'c1', ramo: 'salao', temaDoPost: 'unhas', fotosDoCliente: [], hoje: '2026-11-17', formato: 'feed' as const }

describe('escolherImagemGeral', () => {
  it('foto do cliente vem primeiro, escolhida pela descrição; reprovada nunca', async () => {
    let vistas: string[] = []
    const r = await escolherImagemGeral(deps({
      escolher: async (c) => { vistas = c.map((x) => x.id); return 'f2.jpg' },
      bancoDoRamo: async () => [{ path: 'banco.jpg', descricao: 'd' }],
    }), { ...base, fotosDoCliente: [
      { path: 'f1.jpg', descricao: 'um', serve: false }, { path: 'f2.jpg', descricao: 'dois', serve: true },
    ] })
    expect(vistas).toEqual(['f2.jpg'])
    expect(r).toMatchObject({ path: 'f2.jpg', origem: 'cliente', descricao: 'dois' })
  })
  it('IA não escolhe nenhuma do cliente -> banco próprio', async () => {
    const r = await escolherImagemGeral(deps({
      escolher: async (c) => (c[0].id === 'f.jpg' ? null : c[0].id),
      bancoDoRamo: async () => [{ path: 'banco.jpg', descricao: 'd' }],
    }), { ...base, fotosDoCliente: [{ path: 'f.jpg', descricao: 'x', serve: true }] })
    expect(r).toMatchObject({ path: 'banco.jpg', origem: 'banco' })
  })
  it('banco: pula as usadas pelo cliente nos últimos 90 dias e as reprovadas', async () => {
    let desde = ''
    const r = await escolherImagemGeral(deps({
      bancoDoRamo: async () => [
        { path: 'b1.jpg', descricao: '1' }, { path: 'b2.jpg', descricao: '2', serve: false }, { path: 'b3.jpg', descricao: '3' },
      ],
      usadasPeloCliente: async (_c, d) => { desde = d; return ['b1.jpg'] },
    }), base)
    expect(desde).toBe('2026-08-19')
    expect(r).toMatchObject({ path: 'b3.jpg', origem: 'banco' })
  })
  it('banco pode repetir entre clientes', async () => {
    const d = deps({
      bancoDoRamo: async () => [{ path: 'b1.jpg', descricao: '1' }],
      usadasPeloCliente: async (c) => (c === 'c1' ? ['b1.jpg'] : []),
    })
    expect(await escolherImagemGeral(d, { ...base, clienteId: 'c2' })).toMatchObject({ path: 'b1.jpg' })
    expect((await escolherImagemGeral(d, base))?.origem).not.toBe('banco')
  })
  it('Pexels pula ids já usados; depois Pixabay', async () => {
    const d = deps({
      buscarPexels: async () => [{ id: 'p1', url: 'u1', autor: 'A' }, { id: 'p2', url: 'u2', autor: 'B' }],
      idsUsados: async (f) => (f === 'pexels' ? ['p1'] : []),
    })
    expect(await escolherImagemGeral(d, base)).toMatchObject({ origem: 'pexels', externo: { id: 'p2', autor: 'B', url: 'u2' } })
    const d2 = deps({
      buscarPexels: async () => [{ id: 'p1', url: 'u1', autor: 'A' }],
      buscarPixabay: async () => [{ id: 'x1', url: 'v1', autor: 'C' }, { id: 'x2', url: 'v2', autor: 'D' }],
      idsUsados: async (f) => (f === 'pexels' ? ['p1'] : ['x1']),
    })
    expect(await escolherImagemGeral(d2, base)).toMatchObject({ origem: 'pixabay', externo: { id: 'x2' } })
  })
  it('tudo vazio -> null', async () => {
    expect(await escolherImagemGeral(deps(), base)).toBeNull()
  })
})

describe('escolherImagemGeral: palavras-chave, aproximação e geração', () => {
  const nova = { id: 'x1', url: 'u', autor: 'A' }
  it('Pixabay recebe as palavras-chave, não o tema', async () => {
    const termos: string[] = []
    await escolherImagemGeral(deps({ buscarPixabay: async (t) => { termos.push(t); return [] } }), base)
    expect(termos[0]).toBe('mesa posta')
  })
  it('busca em inglês quando o português não traz nada novo', async () => {
    const termos: string[] = []
    const r = await escolherImagemGeral(deps({
      buscarPixabay: async (t) => { termos.push(t); return t === 'table setting' ? [nova] : [] },
    }), base)
    expect(r?.origem).toBe('pixabay')
    expect(termos).toEqual(['mesa posta', 'table setting'])
  })
  it('passa o idioma de cada termo: pt para busca_pt, en para busca_en, pt para o tema', async () => {
    const pex: unknown[][] = [], pix: unknown[][] = []
    await escolherImagemGeral(deps({
      buscarPexels: async (...a) => { pex.push(a); return [] },
      buscarPixabay: async (...a) => { pix.push(a); return [] },
    }), base)
    expect(pex).toEqual([['mesa posta', 'pt'], ['table setting', 'en']])
    expect(pix).toEqual([['mesa posta', 'pt'], ['table setting', 'en']])
    const tema: unknown[][] = []
    await escolherImagemGeral(deps({ palavras: async () => null, buscarPixabay: async (...a) => { tema.push(a); return [] } }), base)
    expect(tema).toEqual([['unhas', 'pt']])
  })
  it('palavras null: busca com o tema e não gera', async () => {
    const termos: string[] = []
    let gerou = false
    const r = await escolherImagemGeral(deps({
      palavras: async () => null,
      buscarPixabay: async (t) => { termos.push(t); return [] },
      gerar: async () => { gerou = true; return { id: 'g', url: 'u' } },
    }), base)
    expect(termos).toEqual(['unhas'])
    expect(gerou).toBe(false)
    expect(r).toBeNull()
  })
  it('gera quando nada serve', async () => {
    const chamadas: unknown[][] = []
    const r = await escolherImagemGeral(deps({
      gerar: async (...a) => { chamadas.push(a); return { id: 'g1', url: 'https://v3b.fal.media/x.jpg' } },
    }), base)
    expect(r).toMatchObject({ origem: 'gerada', path: 'https://v3b.fal.media/x.jpg', descricao: 'a set table', externo: { id: 'g1' } })
    expect(chamadas).toEqual([['a set table', 'feed']])
  })
  it('restante <= 0: não gera imagem', async () => {
    let gerou = false
    const r = await escolherImagemGeral(deps({
      restanteNoMes: async () => 0, gerar: async () => { gerou = true; return { id: 'g', url: 'u' } },
    }), base)
    expect(gerou).toBe(false)
    expect(r).toBeNull()
  })
  it('erro ao ler o restante: não gera', async () => {
    let gerou = false
    const r = await escolherImagemGeral(deps({
      restanteNoMes: async () => { throw new Error('rpc') }, gerar: async () => { gerou = true; return { id: 'g', url: 'u' } },
    }), base)
    expect(gerou).toBe(false)
    expect(r).toBeNull()
  })
  it('palavras não é chamada quando a foto do cliente serve', async () => {
    let chamou = false
    const r = await escolherImagemGeral(deps({ palavras: async () => { chamou = true; return null } }),
      { ...base, fotosDoCliente: [{ path: 'f.jpg', descricao: 'x', serve: true }] })
    expect(r?.origem).toBe('cliente')
    expect(chamou).toBe(false)
  })
  it('aproximação: Minhas fotos primeiro, descrição prefixada, tema com sufixo, uma só chamada', async () => {
    const chamadas: { ids: string[], descs: (string | undefined)[], tema: string }[] = []
    await escolherImagemGeral(deps({
      escolher: async (c, tema) => { chamadas.push({ ids: c.map((x) => x.id), descs: c.map((x) => x.descricao), tema }); return null },
    }), { ...base, aproximacao: true, fotosDoCliente: [
      { path: 'p.jpg', descricao: 'produto', serve: true, doNegocio: false },
      { path: 'n.jpg', descricao: 'fachada', serve: true, doNegocio: true },
    ] })
    expect(chamadas).toHaveLength(1)
    expect(chamadas[0].ids).toEqual(['n.jpg', 'p.jpg'])
    expect(chamadas[0].descs[0]!.startsWith('Foto do próprio negócio: ')).toBe(true)
    expect(chamadas[0].tema.endsWith('(post de aproximação: prefira uma foto do próprio negócio)')).toBe(true)
  })
})

describe('temaDaImagem', () => {
  it('tema curto do título', () => {
    expect(temaDaImagem({ titulo: '✨ Unhas de gel: 3 cuidados para durar mais, de verdade!', pilar: 'dica' }))
      .toBe('Unhas de gel 3 cuidados para durar')
  })
  it('sem título usa o pilar', () => {
    expect(temaDaImagem({ titulo: '', pilar: 'bastidores' })).toBe('bastidores')
  })
})

describe('escolherImagemGeral: criadora com banco do nicho (sem IA)', () => {
  const NICHO = 'autoestima feminina'
  const banco = [
    { path: 'criadora/s1.jpg', descricao: 'sorrindo', expressao: 'sorrindo' as const, nicho: NICHO },
    { path: 'criadora/s2.jpg', descricao: 'seria', expressao: 'seria' as const, nicho: NICHO },
    { path: 'criadora/n1.jpg', descricao: 'neutra', expressao: 'neutra' as const, nicho: NICHO },
    { path: 'criadora/s3.jpg', descricao: 'sem expressao', nicho: NICHO },
  ]
  const cri = { ...base, ramo: 'criadora', nicho: NICHO, temaDoPost: 'amor proprio', postId: 'p1' }
  function d(o: Partial<DepsImagens> = {}, chamadas: unknown[] = []) {
    return deps({
      escolher: async (c) => { chamadas.push(c); return c[0]?.id ?? null },
      bancoDoRamo: async (ramo, nicho) => { chamadas.push(['banco', ramo, nicho]); return banco },
      ...o,
    })
  }

  it('pede o banco do ramo filtrado pelo nicho e nunca chama a IA', async () => {
    const ch: unknown[] = []
    const r = await escolherImagemGeral(d({}, ch), { ...cri, tom: 'leve' })
    expect(ch).toEqual([['banco', 'criadora', NICHO]])
    expect(r).toMatchObject({ origem: 'banco', path: 'criadora/s1.jpg', expressao: 'sorrindo', nicho: NICHO })
  })
  it('tom intimo -> seria; depois neutra (foto sem expressao conta como neutra); sorrindo so por ultimo', async () => {
    const usadas: string[] = []
    const dd = d({ usadasPeloCliente: async () => usadas })
    expect((await escolherImagemGeral(dd, { ...cri, tom: 'intimo' }))?.path).toBe('criadora/s2.jpg')
    usadas.push('criadora/s2.jpg')
    const n = (await escolherImagemGeral(dd, { ...cri, tom: 'intimo' }))?.path
    expect(['criadora/n1.jpg', 'criadora/s3.jpg']).toContain(n)
    usadas.push('criadora/n1.jpg', 'criadora/s3.jpg')
    expect((await escolherImagemGeral(dd, { ...cri, tom: 'intimo' }))?.path).toBe('criadora/s1.jpg')
  })
  it('tom leve -> sorrindo; sem sorrindo livre, neutra antes da seria', async () => {
    const dd = d({ usadasPeloCliente: async () => ['criadora/s1.jpg'] })
    const p = (await escolherImagemGeral(dd, { ...cri, tom: 'leve' }))?.path
    expect(['criadora/n1.jpg', 'criadora/s3.jpg']).toContain(p)
  })
  it('sem tom conta como leve', async () => {
    expect((await escolherImagemGeral(d(), cri))?.path).toBe('criadora/s1.jpg')
  })
  it('linha com nicho nulo ou sem o campo nunca entra (nicho estrito)', async () => {
    const dd = d({ bancoDoRamo: async () => [
      { path: 'criadora/nulo.jpg', descricao: 'x', expressao: 'sorrindo', nicho: null },
      { path: 'criadora/sem.jpg', descricao: 'x', expressao: 'sorrindo' },
    ] })
    expect((await escolherImagemGeral(dd, { ...cri, tom: 'leve' }))?.origem).not.toBe('banco')
  })
  it('pula usadas em 90 dias e reprovadas', async () => {
    const dd = d({
      bancoDoRamo: async () => [{ ...banco[0], serve: false }, banco[1], banco[2]],
      usadasPeloCliente: async () => ['criadora/n1.jpg'],
    })
    expect((await escolherImagemGeral(dd, { ...cri, tom: 'leve' }))?.path).toBe('criadora/s2.jpg')
  })
  it('deterministica por post e variada entre posts', async () => {
    const mesmas = await Promise.all([1, 2, 3].map(() => escolherImagemGeral(d(), { ...cri, tom: 'leve', postId: 'x' })))
    expect(new Set(mesmas.map((r) => r?.path)).size).toBe(1)
    const fartas = Array.from({ length: 8 }, (_, i) => ({ path: `criadora/f${i}.jpg`, descricao: 'f', expressao: 'sorrindo' as const, nicho: NICHO }))
    const usadas = new Set<string>()
    for (let i = 0; i < 8; i++) {
      const r = await escolherImagemGeral(d({ bancoDoRamo: async () => fartas }), { ...cri, tom: 'leve', postId: `post${i}` })
      usadas.add(r!.path)
    }
    expect(usadas.size).toBeGreaterThan(3)
  })
  it('reserva: posts do mesmo lote nao pegam a mesma foto enquanto ha livres', async () => {
    const reservadas = new Set<string>()
    const reservar = (p: string) => { if (reservadas.has(p)) return false; reservadas.add(p); return true }
    const dd = d({ bancoDoRamo: async () => banco })
    const a = await escolherImagemGeral(dd, { ...cri, tom: 'leve', postId: 'a', reservar })
    const b = await escolherImagemGeral(dd, { ...cri, tom: 'leve', postId: 'b', reservar })
    expect(a?.path).not.toBe(b?.path)
  })
  it('banco do nicho sem foto livre -> ordem de hoje (Pexels), sem foto de outro nicho', async () => {
    const dd = d({
      bancoDoRamo: async () => banco, usadasPeloCliente: async () => banco.map((f) => f.path),
      buscarPexels: async () => [{ id: 'p1', url: 'u1', autor: 'A' }],
    })
    expect(await escolherImagemGeral(dd, { ...cri, tom: 'leve' })).toMatchObject({ origem: 'pexels' })
  })
  it('criadora sem nicho: nao usa o banco (nunca mistura nichos)', async () => {
    const ch: unknown[] = []
    const r = await escolherImagemGeral(d({}, ch), { ...cri, nicho: null })
    expect(ch.some((c) => Array.isArray(c) && c[0] === 'banco')).toBe(false)
    expect(r?.origem).not.toBe('banco')
  })
  it('ramo que nao e criadora: IA escolhe, banco chamado so com o ramo (igual a hoje)', async () => {
    const ch: unknown[] = []
    const r = await escolherImagemGeral(d({ escolher: async (c) => { ch.push(c.map((x) => x.id)); return c[1].id },
      bancoDoRamo: async (...a) => { ch.push(['banco', ...a]); return banco } }), { ...base, nicho: NICHO, tom: 'intimo' })
    expect(ch).toEqual([['banco', 'salao'], banco.map((f) => f.path)])
    expect(r).toMatchObject({ path: 'criadora/s2.jpg', origem: 'banco' })
  })
})
