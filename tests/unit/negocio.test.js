import { vi } from 'vitest'
vi.mock('../../app/src/artes/imagens.js', () => ({ esquecerImagem: vi.fn() }))
import { esquecerImagem } from '../../app/src/artes/imagens.js'
import { medidaReduzida, validarItens, precoDoTexto, normalizarInsta, carregarFotosInfo } from '../../app/src/cliente/negocio.js'

test.each([
  [4000, 3000, 1600, { largura: 1600, altura: 1200 }],
  [800, 600, 1600, { largura: 800, altura: 600 }],
  [1000, 3000, 1600, { largura: 533, altura: 1600 }],
  [1600, 1600, 1600, { largura: 1600, altura: 1600 }],
])('medidaReduzida(%i, %i, %i)', (l, a, max, esperado) => {
  expect(medidaReduzida(l, a, max)).toEqual(esperado)
})

const item = (nome, preco = null) => ({ nome, preco })
test('validarItens', () => {
  expect(validarItens([])).toBe('quiz.itens.min')
  expect(validarItens(Array.from({ length: 21 }, (_, i) => item(`Item ${i}`)))).toBe('quiz.itens.max')
  expect(validarItens([item(' a ')])).toBe('quiz.itens.nome')
  expect(validarItens([item('x'.repeat(81))])).toBe('quiz.itens.nome')
  expect(validarItens([item('Furadeira'), item('  Trena  ')])).toBeNull()
  expect(validarItens(Array.from({ length: 20 }, (_, i) => item(`Item ${i}`)))).toBeNull()
})

test.each([
  ['299,90', 299.9], ['R$ 1.299,90', 1299.9], ['50', 50], ['  80,5 ', 80.5], ['1299.90', 1299.9],
  ['2.199', 2199], ['10.299', 10299], ['1.500', 1500], ['1.234.567', 1234567], ['1.5', 1.5], ['1.50', 1.5], ['2.199,90', 2199.9],
  ['', null], ['   ', null], ['abc', null], ['0', null], ['-10', null],
])('precoDoTexto(%j) → %s', (s, esperado) => {
  expect(precoDoTexto(s)).toBe(esperado)
})

test.each([
  ['', null], ['  ', null], ['loja', '@loja'], ['@loja.da_ana', '@loja.da_ana'], [' @Loja ', '@Loja'],
  ['loja da ana', undefined], ['@' + 'a'.repeat(31), undefined],
])('normalizarInsta(%j) → %s', (s, esperado) => {
  expect(normalizarInsta(s)).toBe(esperado)
})

test('em ramo sem promoção, item com preço ou promoção no texto é recusado no quiz', () => {
  expect(validarItens([{ nome: 'Consulta R$ 200', descricao: '' }], { noPromo: true })).toBe('quiz.itens.promo')
  expect(validarItens([{ nome: 'Consulta', descricao: 'com desconto' }], { noPromo: true })).toBe('quiz.itens.promo')
  expect(validarItens([{ nome: 'Psicoterapia 100% online', descricao: 'promover bem-estar' }], { noPromo: true })).toBeNull()
  expect(validarItens([{ nome: 'Corte com desconto', descricao: '' }], { noPromo: false })).toBeNull()
})

test('validarItens: promoção e fotos', () => {
  const ok = { nome: 'Corte', precoTexto: '100', promoTexto: '80', fotos: [] }
  expect(validarItens([ok])).toBeNull()
  expect(validarItens([{ ...ok, precoTexto: '' }])).toBe('quiz.itens.semnormal')
  expect(validarItens([{ ...ok, promoTexto: '120' }])).toBe('quiz.itens.promomaior')
  expect(validarItens([{ ...ok, promoTexto: '100' }])).toBeNull()
  expect(validarItens([{ ...ok, precoTexto: 'abc' }])).toBe('quiz.itens.precoinvalido')
  expect(validarItens([{ ...ok, promoTexto: '8x' }])).toBe('quiz.itens.precoinvalido')
  expect(validarItens([{ ...ok, precoTexto: 'abc' }], { noPromo: true })).toBeNull()
  expect(validarItens([{ ...ok, fotos: Array.from({ length: 13 }, (_, i) => ({ path: `p${i}` })) }])).toBe('quiz.itens.fotos')
  expect(validarItens([{ ...ok, fotos: Array.from({ length: 12 }, (_, i) => ({ path: `p${i}` })) }])).toBeNull()
  expect(validarItens([{ ...ok, precoTexto: '', promoTexto: '80' }], { noPromo: true })).toBeNull()
})

test('toda chave que validarItens devolve existe em textos', async () => {
  const { t } = await import('../../app/src/textos.js')
  const ok = { nome: 'Corte', precoTexto: '100', promoTexto: '80', fotos: [] }
  const casos = [
    [[]], [Array.from({ length: 21 }, () => ok)], [[{ ...ok, nome: 'a' }]],
    [[{ ...ok, nome: 'Corte R$ 10' }], { noPromo: true }],
    [[{ ...ok, precoTexto: '' }]], [[{ ...ok, promoTexto: '200' }]], [[{ ...ok, precoTexto: 'abc' }]],
    [[{ ...ok, fotos: Array(13).fill({ path: 'x' }) }]],
  ]
  for (const [itens, ramo] of casos) {
    const k = validarItens(itens, ramo)
    expect(k).not.toBeNull()
    expect(() => t(k, { max: 20 })).not.toThrow()
  }
})

test('salvarNegocio: se o 2º envio falha, remove o 1º já enviado e repassa o erro', async () => {
  const { salvarNegocio } = await import('../../app/src/cliente/negocio.js')
  const enviados = [], removidos = []
  let n = 0
  const consulta = (data) => {
    const q = { select: () => q, eq: () => q, not: () => q, update: () => ({ eq: () => ({ select: async () => ({ data: [{ cliente_id: 'u1' }], error: null }) }) }),
      then: (ok) => ok({ data, error: null }) }
    return q
  }
  const supabase = {
    from: () => consulta([]),
    storage: { from: () => ({
      upload: async (c) => { if (++n === 2) return { error: new Error('falhou') }; enviados.push(c); return { error: null } },
      remove: async (l) => { removidos.push(...l); return { error: null } },
    }) },
  }
  const dados = { nome: 'X', insta: null, assinatura: 'ambos', tom: 'proximo', horario: '12:00', cor1: '#000000', cor2: '#ffffff', logo_path: null }
  const itens = [{ id: 'i1', nome: 'Item', descricao: '', preco: 10, preco_promo: null,
    fotos: [{ arquivo: 'a' }, { arquivo: 'b' }] }]
  await expect(salvarNegocio(supabase, 'u1', dados, itens, undefined, { reduzir: async (b) => b })).rejects.toThrow('falhou')
  expect(enviados).toHaveLength(1)
  expect(removidos).toEqual(enviados)
})

test('salvarNegocio: se a leitura dos posts falha, não limpa o Storage e salva mesmo assim', async () => {
  const { salvarNegocio } = await import('../../app/src/cliente/negocio.js')
  const removidos = []
  const consulta = (tabela) => {
    const q = { select: () => q, eq: () => q, not: () => q, delete: () => q, in: () => q,
      upsert: async () => ({ error: null }),
      update: () => ({ eq: () => ({ select: async () => ({ data: [{ cliente_id: 'u1' }], error: null }) }) }),
      then: (ok) => ok(tabela === 'posts' ? { data: null, error: new Error('posts falhou') }
        : tabela === 'produtos' ? { data: [{ id: 'i1', foto_path: 'u1/produtos/i1/a.jpg', fotos: ['u1/produtos/i1/a.jpg'] },
          { id: 'i2', foto_path: null, fotos: [] }], error: null }
        : { data: [], error: null }) }
    return q
  }
  const supabase = {
    from: consulta,
    storage: { from: () => ({ upload: async () => ({ error: null }), remove: async (l) => { removidos.push(...l); return { error: null } } }) },
  }
  const dados = { nome: 'X', insta: null, assinatura: 'ambos', tom: 'proximo', horario: '12:00', cor1: '#000000', cor2: '#ffffff', logo_path: null }
  const itens = [{ id: 'i1', nome: 'Item', descricao: '', preco: 10, preco_promo: null, fotos: [] }]
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  await expect(salvarNegocio(supabase, 'u1', dados, itens)).resolves.toBeUndefined()
  expect(removidos).toEqual([])
  expect(log).toHaveBeenCalled()
  log.mockRestore()
})

function fakeSimples(tabelas, achou = true) {
  const q = (tabela) => {
    const o = { select: () => o, eq: () => o, not: () => o, delete: () => o, in: () => o,
      upsert: async (v) => { tabelas.push([tabela, v]); return { error: null } },
      update: (v) => { tabelas.push([tabela, v]); return { eq: () => ({ select: async () => ({ data: achou ? [{ cliente_id: 'u1' }] : [], error: null }) }) } },
      then: (ok) => ok({ data: [], error: null }) }
    return o
  }
  return { from: (tabela) => { tabelas.push([tabela]); return q(tabela) },
    storage: { from: () => ({ upload: async () => ({ error: null }), remove: async () => ({ error: null }) }) } }
}

test('salvarDadosNegocio grava só as escolhas do cliente: sem nome, Instagram, logo nem redes', async () => {
  const { salvarDadosNegocio } = await import('../../app/src/cliente/negocio.js')
  const chamadas = []
  const dados = { nome: 'Outra Empresa', insta: '@outra', assinatura: 'ambos', tom: 'proximo', horario: '12:00', cor1: '#000000', cor2: '#ffffff', logo_path: 'u1/x.png', logoBlob: 'b' }
  await salvarDadosNegocio(fakeSimples(chamadas), 'u1', dados)
  expect(chamadas.filter(([t]) => t === 'produtos')).toEqual([])
  const gravado = chamadas.find(([t, v]) => t === 'negocios' && v)[1]
  expect(gravado).toMatchObject({ assinatura: 'ambos', tom: 'proximo', horario: '12:00', cor1: '#000000', cor2: '#ffffff', pronto: true })
  for (const c of ['nome', 'insta', 'logo_path', 'redes', 'cliente_id']) expect(gravado).not.toHaveProperty(c)
})

test('salvarDadosNegocio falha se o negócio ainda não foi criado pela administração', async () => {
  const { salvarDadosNegocio } = await import('../../app/src/cliente/negocio.js')
  const dados = { assinatura: 'ambos', tom: 'proximo', horario: '12:00', cor1: '#000000', cor2: '#ffffff' }
  await expect(salvarDadosNegocio(fakeSimples([], false), 'u1', dados)).rejects.toThrow()
})

test('salvarItens não toca em negocios', async () => {
  const { salvarItens } = await import('../../app/src/cliente/negocio.js')
  const chamadas = []
  await salvarItens(fakeSimples(chamadas), 'u1', [{ id: 'i1', nome: 'Item', descricao: '', preco: 10, preco_promo: null, fotos: [] }])
  expect(chamadas.filter(([t]) => t === 'negocios')).toEqual([])
  expect(chamadas.find(([t, v]) => t === 'produtos' && v)[1][0]).toMatchObject({ id: 'i1', nome: 'Item', ordem: 0 })
})

import { itensParaSalvar } from '../../app/src/cliente/negocio.js'
test('itensParaSalvar: converte preços do texto; promo só com preço; ramos noPromo sem preço', () => {
  const itens = [{ id: 'a', nome: 'Corte', descricao: 'd', precoTexto: '50', promoTexto: '40', fotos: [] },
    { id: 'b', nome: 'X', descricao: '', precoTexto: '', promoTexto: '30', fotos: [] }]
  const [a, b] = itensParaSalvar(itens, { noPromo: false })
  expect(a).toEqual({ id: 'a', nome: 'Corte', descricao: 'd', preco: 50, preco_promo: 40, promo_data: null, ocultar_preco: false, pacote: null, fotos: [] })
  expect(b.preco).toBeNull()
  expect(b.preco_promo).toBeNull()
  const [c] = itensParaSalvar(itens, { noPromo: true })
  expect(c.preco).toBeNull()
  expect(c.preco_promo).toBeNull()
})

function fakeFotos({ antigas = [], posts = [], falhaUpdate = false } = {}) {
  const reg = { enviados: [], removidos: [], gravado: null, iaApagada: [], invocado: null }
  const q = (tabela) => {
    const o = { select: () => o, eq: () => o, not: () => o, delete: () => o, in: (_c, l) => { if (tabela === 'fotos_ia') reg.iaApagada.push(...l); return o },
      maybeSingle: async () => ({ data: { fotos: antigas }, error: null }),
      update: (v) => { reg.gravado = v; return { eq: async () => ({ error: falhaUpdate ? new Error('x') : null }) } },
      then: (ok) => ok({ data: tabela === 'posts' ? posts.map((foto_path) => ({ foto_path })) : [], error: null }) }
    return o
  }
  return { reg, from: q,
    storage: { from: () => ({ upload: async (c) => { reg.enviados.push(c); return { error: null } }, remove: async (l) => { reg.removidos.push(...l); return { error: null } } }) },
    functions: { invoke: async (_n, o) => { reg.invocado = o.body.paths } } }
}

test('salvarFotosDoNegocio: envia novas, grava caminhos, remove as tiradas (menos as usadas por posts)', async () => {
  const { salvarFotosDoNegocio } = await import('../../app/src/cliente/negocio.js')
  const sb = fakeFotos({ antigas: ['u1/negocio/a.jpg', 'u1/negocio/b.jpg', 'u1/negocio/c.jpg'], posts: ['u1/negocio/c.jpg'] })
  const prog = []
  await salvarFotosDoNegocio(sb, 'u1', [{ path: 'u1/negocio/a.jpg' }, { arquivo: 'f', nome: 'f.jpg' }], (a, b) => prog.push([a, b]), { reduzir: async () => 'blob' })
  expect(sb.reg.enviados).toHaveLength(1)
  expect(sb.reg.enviados[0]).toMatch(/^u1\/negocio\/.+\.jpg$/)
  expect(sb.reg.gravado.fotos).toEqual(['u1/negocio/a.jpg', sb.reg.enviados[0]])
  expect(sb.reg.removidos).toEqual(['u1/negocio/b.jpg'])
  expect(sb.reg.iaApagada).toEqual(['u1/negocio/b.jpg'])
  expect(sb.reg.invocado).toEqual(sb.reg.gravado.fotos)
  expect(prog).toEqual([[1, 1]])
})

test('salvarFotosDoNegocio: desfaz os envios se a gravação falha', async () => {
  const { salvarFotosDoNegocio } = await import('../../app/src/cliente/negocio.js')
  const sb = fakeFotos({ falhaUpdate: true })
  await expect(salvarFotosDoNegocio(sb, 'u1', [{ arquivo: 'f' }], null, { reduzir: async () => 'b' })).rejects.toThrow()
  expect(sb.reg.removidos).toEqual(sb.reg.enviados)
  expect(sb.reg.enviados).toHaveLength(1)
})

test('salvarFotosDoNegocio: limite de 30', async () => {
  const { salvarFotosDoNegocio, MAX_FOTOS_NEGOCIO } = await import('../../app/src/cliente/negocio.js')
  expect(MAX_FOTOS_NEGOCIO).toBe(30)
  const sb = fakeFotos()
  const muitas = Array.from({ length: 31 }, (_, i) => ({ path: `p${i}` }))
  await expect(salvarFotosDoNegocio(sb, 'u1', muitas)).rejects.toThrow()
  expect(sb.reg.gravado).toBeNull()
})

test('validarItens recusa nomes iguais depois de normalizar', () => {
  const ok = { precoTexto: '100', promoTexto: '', fotos: [] }
  expect(validarItens([{ ...ok, nome: 'October Fest' }, { ...ok, nome: 'october-fest' }])).toBe('quiz.itens.repetido')
  expect(validarItens([{ ...ok, nome: 'Gramado' }, { ...ok, nome: 'Gramado no Natal' }])).toBeNull()
  // o nome curto demais é avisado antes da repetição
  expect(validarItens([{ ...ok, nome: 'a' }, { ...ok, nome: 'a' }])).toBe('quiz.itens.nome')
})


test('salvarItens guarda a foto com hash no caminho do hash', async () => {
  const { salvarItens } = await import('../../app/src/cliente/negocio.js')
  const caminhos = []
  const sb = fakeSimples([])
  sb.storage = { from: () => ({ upload: async (c) => { caminhos.push(c); return { error: null } }, remove: async () => ({ error: null }) }) }
  const arquivo = new Blob(['x'])
  await salvarItens(sb, 'u1', [{ id: 'i1', nome: 'Item', descricao: '', preco: 10, preco_promo: null,
    fotos: [{ arquivo, nome: 'item_1.jpg', hash: 'abc' }, { arquivo, nome: 'item_2.jpg' }] }], null, { reduzir: async (a) => a, descrever: false })
  expect(caminhos[0]).toBe('u1/produtos/i1/abc.jpg')
  expect(caminhos[1]).toMatch(/^u1\/produtos\/i1\/[0-9a-f-]{36}\.jpg$/)
})

test('salvarItens que falha não apaga a foto com hash (outros posts podem usar o mesmo arquivo)', async () => {
  const { salvarItens } = await import('../../app/src/cliente/negocio.js')
  const removidos = []
  const sb = fakeSimples([])
  let n = 0
  sb.storage = { from: () => ({
    upload: async () => (++n === 2 ? { error: new Error('falhou') } : { error: null }),
    remove: async (l) => { removidos.push(...l); return { error: null } } }) }
  const arquivo = new Blob(['x'])
  await expect(salvarItens(sb, 'u1', [{ id: 'i1', nome: 'Item', descricao: '', preco: 10, preco_promo: null,
    fotos: [{ arquivo, nome: 'item_1.jpg', hash: 'abc' }, { arquivo, nome: 'item_2.jpg' }] }], null, { reduzir: async (a) => a, descrever: false })).rejects.toThrow()
  expect(removidos).not.toContain('u1/produtos/i1/abc.jpg')
})

test('itensRepetidos: grupos de posições com o mesmo nome normalizado', async () => {
  const { itensRepetidos, textoDosRepetidos } = await import('../../app/src/cliente/negocio.js')
  const itens = [{ nome: 'Gramado' }, { nome: 'October Fest' }, { nome: 'Porto' }, { nome: 'october fest ' }, { nome: 'gramado' }]
  expect(itensRepetidos(itens)).toEqual([[0, 4], [1, 3]])
  expect(itensRepetidos([{ nome: 'A1' }, { nome: 'B2' }])).toEqual([])
  expect(textoDosRepetidos(itens, 'Pacote')).toBe('"Gramado" (Pacote 1) e "gramado" (Pacote 5); "October Fest" (Pacote 2) e "october fest" (Pacote 4)')
})

test('quiz.itens.repetido diz quais itens', async () => {
  const { t } = await import('../../app/src/textos.js')
  expect(t('quiz.itens.repetido', { nomes: '"A" (Pacote 1) e "a" (Pacote 2)' }))
    .toBe('Estes itens têm o mesmo nome: "A" (Pacote 1) e "a" (Pacote 2). Eles estão marcados em vermelho. Apague um deles ou junte as fotos num só.')
})

test('itensParaSalvar e salvarItens levam a caixinha Ocultar preço', async () => {
  const { itensParaSalvar, salvarItens } = await import('../../app/src/cliente/negocio.js')
  const itens = [{ id: 'a', nome: 'Corte', descricao: '', precoTexto: '50', promoTexto: '', ocultarPreco: true, fotos: [] }]
  expect(itensParaSalvar(itens, { noPromo: false })[0].ocultar_preco).toBe(true)
  expect(itensParaSalvar(itens, { noPromo: true })[0].ocultar_preco).toBe(false)
  const chamadas = []
  await salvarItens(fakeSimples(chamadas), 'u1', itensParaSalvar(itens, { noPromo: false }))
  expect(chamadas.find(([t, v]) => t === 'produtos' && v)[1][0]).toMatchObject({ ocultar_preco: true, preco: 50 })
})

const PACOTE = { ativo: true, hotel: 'Serra Azul', ida: '2026-12-12', volta: '2026-12-17', transporte: 'aviao', transfer: true,
  refeicoes: { cafe: true, almoco: false, jantar: false }, preco_por: 'pessoa', parcelas: 10, taxas: true, pix: 5 }

test('itensParaSalvar e salvarItens levam os detalhes do pacote (só Turismo)', async () => {
  const { itensParaSalvar, salvarItens } = await import('../../app/src/cliente/negocio.js')
  const { RAMOS } = await import('../../supabase/functions/_shared/modelos/ramos/index.ts')
  const itens = [{ id: 'a', nome: 'Gramado', descricao: '', precoTexto: '2800', promoTexto: '2390', pacote: { ...PACOTE, foo: 1 }, fotos: [] }]
  expect(itensParaSalvar(itens, RAMOS.turismo)[0].pacote).toEqual(PACOTE)
  expect(itensParaSalvar(itens, RAMOS.beleza)[0].pacote).toBe(null)
  const chamadas = []
  await salvarItens(fakeSimples(chamadas), 'u1', itensParaSalvar(itens, RAMOS.turismo))
  expect(chamadas.find(([t, v]) => t === 'produtos' && v)[1][0]).toMatchObject({ pacote: PACOTE })
})

test('validarItens: no Turismo, a volta antes da ida não passa', async () => {
  const { validarItens } = await import('../../app/src/cliente/negocio.js')
  const { RAMOS } = await import('../../supabase/functions/_shared/modelos/ramos/index.ts')
  const item = { id: 'a', nome: 'Gramado', descricao: '', precoTexto: '', promoTexto: '', promoData: null, fotos: [] }
  expect(validarItens([{ ...item, pacote: { ...PACOTE, volta: '2026-12-01' } }], RAMOS.turismo)).toBe('quiz.item.pacote.erro.volta')
  expect(validarItens([{ ...item, pacote: { ...PACOTE, pix: 80 } }], RAMOS.turismo)).toBe('quiz.item.pacote.erro.pix')
  expect(validarItens([{ ...item, pacote: PACOTE }], RAMOS.turismo)).toBe(null)
})

test('salvarDadosNegocio grava o WhatsApp da empresa', async () => {
  const { salvarDadosNegocio } = await import('../../app/src/cliente/negocio.js')
  let chamadas = []
  const dados = { assinatura: 'ambos', tom: 'proximo', horario: '12:00', cor1: '#000000', cor2: '#ffffff', whatsapp: '83999990000' }
  await salvarDadosNegocio(fakeSimples(chamadas), 'u1', dados)
  expect(chamadas.find(([t, v]) => t === 'negocios' && v)[1]).toMatchObject({ whatsapp: '83999990000' })
  await salvarDadosNegocio(fakeSimples(chamadas = []), 'u1', { ...dados, whatsapp: '' })
  expect(chamadas.find(([t, v]) => t === 'negocios' && v)[1]).toMatchObject({ whatsapp: null })
})

test('itensParaSalvar: pacote desmarcado e vazio é gravado como null', async () => {
  const { itensParaSalvar } = await import('../../app/src/cliente/negocio.js')
  const { RAMOS } = await import('../../supabase/functions/_shared/modelos/ramos/index.ts')
  const it = { id: 'g', nome: 'Gramado', descricao: '', precoTexto: '', promoTexto: '', fotos: [], pacote: { ativo: false } }
  expect(itensParaSalvar([it], RAMOS.turismo)[0].pacote).toBe(null)
  expect(itensParaSalvar([{ ...it, pacote: { ativo: false, hotel: 'X' } }], RAMOS.turismo)[0].pacote).toMatchObject({ ativo: false, hotel: 'X' })
})

test('validarItens Turismo: campos escondidos não barram o salvar', async () => {
  const { validarItens } = await import('../../app/src/cliente/negocio.js')
  const { RAMOS } = await import('../../supabase/functions/_shared/modelos/ramos/index.ts')
  const item = { id: 'a', nome: 'Gramado', descricao: '', promoData: null, fotos: [] }
  // pacote desmarcado: o preço fica escondido junto
  expect(validarItens([{ ...item, precoTexto: 'abc', promoTexto: '', pacote: { ativo: false } }], RAMOS.turismo)).toBe(null)
  expect(validarItens([{ ...item, precoTexto: 'abc', promoTexto: '', pacote: { ativo: true } }], RAMOS.turismo)).toBe('quiz.itens.precoinvalido')
  // "Entrar em contato": parcelas e Pix ficam escondidos
  expect(validarItens([{ ...item, precoTexto: '', promoTexto: '', ocultarPreco: true, pacote: { ativo: true, parcelas: 99, pix: 90 } }], RAMOS.turismo)).toBe(null)
  expect(validarItens([{ ...item, precoTexto: '', promoTexto: '', ocultarPreco: false, pacote: { ativo: true, parcelas: 99 } }], RAMOS.turismo)).toBe('quiz.item.pacote.erro.parcelas')
  // outros ramos: igual a antes
  expect(validarItens([{ ...item, precoTexto: 'abc', promoTexto: '' }], RAMOS.ferramentas)).toBe('quiz.itens.precoinvalido')
})

test('validarItens Turismo: a data da promoção (fora do pacote) continua conferida com o pacote desmarcado', async () => {
  const { validarItens } = await import('../../app/src/cliente/negocio.js')
  const { RAMOS } = await import('../../supabase/functions/_shared/modelos/ramos/index.ts')
  const item = { id: 'a', nome: 'Gramado', descricao: '', precoTexto: '', promoTexto: '', fotos: [], pacote: { ativo: false } }
  expect(validarItens([{ ...item, promoData: '' }], RAMOS.turismo)).toBe('quiz.itens.datainvalida')
})

test('salvarDadosNegocio envia o nicho só quando o ramo é criadora (sem espaços nas pontas)', async () => {
  const { salvarDadosNegocio } = await import('../../app/src/cliente/negocio.js')
  const { RAMOS } = await import('../../supabase/functions/_shared/modelos/ramos/index.ts')
  const dados = { assinatura: 'ambos', tom: 'proximo', horario: '12:00', cor1: '#000000', cor2: '#ffffff', nicho: '  Receitas fáceis ' }
  const gravado = async (ramo) => {
    const chamadas = []
    await salvarDadosNegocio(fakeSimples(chamadas), 'u1', dados, ramo)
    return chamadas.find(([t, v]) => t === 'negocios' && v)[1]
  }
  expect((await gravado(RAMOS.criadora)).nicho).toBe('Receitas fáceis')
  expect(await gravado(RAMOS.beleza)).not.toHaveProperty('nicho')
  expect(await gravado(undefined)).not.toHaveProperty('nicho')
})

test('carregarNegocio lê o nicho', async () => {
  const { carregarNegocio } = await import('../../app/src/cliente/negocio.js')
  const colunas = []
  const q = { select: (c) => { colunas.push(c); return q }, eq: () => q, order: async () => ({ data: [], error: null }),
    maybeSingle: async () => ({ data: { nicho: 'Receitas fáceis' }, error: null }) }
  const { negocio } = await carregarNegocio({ from: () => q }, 'u1')
  expect(colunas[0]).toMatch(/\bnicho\b/)
  expect(negocio.nicho).toBe('Receitas fáceis')
})

test('salvarNicho grava só o nicho (sem espaços nas pontas)', async () => {
  const { salvarNicho } = await import('../../app/src/cliente/negocio.js')
  const chamadas = []
  await salvarNicho(fakeSimples(chamadas), 'u1', '  Receitas fáceis ')
  const gravado = chamadas.find(([t, v]) => t === 'negocios' && v)[1]
  expect(Object.keys(gravado).sort()).toEqual(['atualizado_em', 'nicho'])
  expect(gravado.nicho).toBe('Receitas fáceis')
  await expect(salvarNicho(fakeSimples([], false), 'u1', 'Receitas')).rejects.toThrow()
})

describe('carregarFotosInfo: refaz a expressão das fotos antigas', () => {
  const montar = (linhas, resposta) => {
    const invoke = vi.fn(async () => resposta)
    const supabase = {
      from: () => ({ select: () => ({ eq: async () => ({ data: linhas, error: null }) }) }),
      functions: { invoke },
    }
    return { supabase, invoke }
  }
  const esperar = () => new Promise((ok) => setTimeout(ok, 0))

  test('chama a função uma vez, com redescrever, e atualiza o mapa; não repete', async () => {
    const linhas = [
      { path: 'u9/a.jpg', serve: true, motivo: null, expressao: null, origem: 'cliente' },
      { path: 'u9/b.jpg', serve: true, motivo: null, expressao: 'seria', origem: 'cliente' },
      { path: 'u9/banco/c.jpg', serve: true, motivo: null, expressao: null, origem: 'pixabay' },
    ]
    const { supabase, invoke } = montar(linhas, { data: { fotos: [{ path: 'u9/a.jpg', expressao: 'sorrindo' }] }, error: null })
    const mapa = await carregarFotosInfo(supabase, 'u9')
    expect(invoke).toHaveBeenCalledTimes(1)
    expect(invoke).toHaveBeenCalledWith('descrever-fotos', { body: { paths: ['u9/a.jpg'], redescrever: true } })
    await esperar()
    expect(mapa.get('u9/a.jpg').expressao).toBe('sorrindo')
    await carregarFotosInfo(supabase, 'u9')
    expect(invoke).toHaveBeenCalledTimes(1)
  })

  test('resposta do redescrever só preenche a expressão que faltava: serve e motivo não mudam', async () => {
    const linhas = [
      { path: 'u10/a.jpg', serve: true, motivo: null, expressao: null, origem: 'cliente' },
      { path: 'u10/b.jpg', serve: true, motivo: null, expressao: 'seria', origem: 'cliente' },
    ]
    const { supabase } = montar(linhas, { data: { fotos: [
      { path: 'u10/a.jpg', serve: false, motivo: 'Escura.', expressao: 'sorrindo' },
      { path: 'u10/b.jpg', serve: false, motivo: 'Escura.', expressao: 'sorrindo' },
    ] }, error: null })
    const mapa = await carregarFotosInfo(supabase, 'u10')
    await esperar()
    expect(mapa.get('u10/a.jpg')).toMatchObject({ serve: true, motivo: null, expressao: 'sorrindo' })
    expect(mapa.get('u10/b.jpg')).toMatchObject({ serve: true, motivo: null, expressao: 'seria' })
  })

  test('o mapa traz origem e nicho (fotos do banco do nicho para os modelos de 2–4 fotos)', async () => {
    const { supabase } = montar([{ path: 'u7/banco/a.jpg', serve: true, motivo: null, expressao: 'seria', origem: 'banco', nicho: 'autoestima feminina' }])
    const mapa = await carregarFotosInfo(supabase, 'u7')
    expect(mapa.get('u7/banco/a.jpg')).toEqual({ serve: true, motivo: null, expressao: 'seria', origem: 'banco', nicho: 'autoestima feminina' })
  })

  test('banco ainda sem a coluna nicho: lê de novo sem ela (as fotos continuam com expressão)', async () => {
    const select = vi.fn((cols) => ({
      eq: async () => (cols.includes('nicho')
        ? { data: null, error: { message: 'column fotos_ia.nicho does not exist' } }
        : { data: [{ path: 'u6/a.jpg', serve: true, motivo: null, expressao: 'sorrindo', origem: 'cliente' }], error: null }),
    }))
    const mapa = await carregarFotosInfo({ from: () => ({ select }) }, 'u6')
    expect(select).toHaveBeenCalledTimes(2)
    expect(mapa.get('u6/a.jpg')).toEqual({ serve: true, motivo: null, expressao: 'sorrindo', origem: 'cliente', nicho: null })
  })

  test('erro da função: só registra, o mapa segue', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { supabase } = montar([{ path: 'u8/a.jpg', serve: true, motivo: null, expressao: null, origem: 'cliente' }],
      { data: null, error: new Error('x') })
    const mapa = await carregarFotosInfo(supabase, 'u8')
    await esperar()
    expect(mapa.get('u8/a.jpg').expressao).toBeNull()
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })
})

test('carregarFotosInfo: marca semRosto pela descrição (de costas), sem mudar as outras fotos', async () => {
  const linhas = [
    { path: 'u5/banco/a.jpg', serve: true, motivo: null, expressao: 'neutra', origem: 'banco', nicho: 'autoestima feminina', descricao: 'Mulher de costas caminhando numa estrada.' },
    { path: 'u5/banco/b.jpg', serve: true, motivo: null, expressao: 'sorrindo', origem: 'banco', nicho: 'autoestima feminina', descricao: 'Retrato de uma mulher sorrindo.' },
  ]
  const supabase = { from: () => ({ select: () => ({ eq: async () => ({ data: linhas, error: null }) }) }) }
  const mapa = await carregarFotosInfo(supabase, 'u5')
  expect(mapa.get('u5/banco/a.jpg').semRosto).toBe(true)
  expect(mapa.get('u5/banco/b.jpg')).toEqual({ serve: true, motivo: null, expressao: 'sorrindo', origem: 'banco', nicho: 'autoestima feminina' })
})
