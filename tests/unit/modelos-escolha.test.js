import { MODELOS } from '../../app/src/artes/modelos/catalogo.js'
import { escolherModelos, modelosDoCarrossel } from '../../app/src/artes/modelos/escolha.js'

const DE_NICHO = MODELOS.filter((m) => m.etiqueta !== 'todos').map((m) => m.id)
const foto = (n, expressao = 'neutra') => ({ path: `f${n}.jpg`, expressao })
const SEIS = [foto(1, 'sorrindo'), foto(2, 'seria'), foto(3, 'neutra'), foto(4, 'sorrindo'), foto(5, 'seria'), foto(6, 'neutra')]
const post = (i, extra = {}) => ({
  id: `p${i}`, lugar: 'capa', tom: 'leve',
  pecas: { titulo: `Deixa a luz entrar agora ${i}x`, gancho: 'Antes eu me escondia. Hoje eu me mostro.', blocos: { meios: [] } }, ...extra,
})
const posts = (n, extra) => Array.from({ length: n }, (_, i) => post(i, typeof extra === 'function' ? extra(i) : extra))

test('catálogo: 29 modelos, ids certos', () => {
  expect(MODELOS).toHaveLength(29)
  expect(MODELOS.map((m) => m.id)).toEqual(['m1', 'm4', 'm6', 'm8', 'm9', ...Array.from({ length: 24 }, (_, i) => `m${i + 13}`)])
  expect(Object.isFrozen(MODELOS)).toBe(true)
})

describe('escolherModelos', () => {
  test('(a) advocacia nunca usa modelo de autoestima', () => {
    const r = escolherModelos(posts(200, (i) => ({ tom: i % 2 ? 'intimo' : 'leve' })), { nicho: 'advocacia', fotos: SEIS })
    expect(r.filter(Boolean).length).toBeGreaterThan(100)
    r.filter(Boolean).forEach((x) => expect(DE_NICHO).not.toContain(x.id))
  })
  test('(b) autoestima feminina usa modelos de nicho', () => {
    const r = escolherModelos(posts(60), { nicho: 'autoestima feminina', fotos: SEIS })
    expect(r.some((x) => x && DE_NICHO.includes(x.id))).toBe(true)
  })
  test('(c) 1 foto: só modelos de 1 foto, sem path repetido', () => {
    const r = escolherModelos(posts(60), { nicho: 'autoestima feminina', fotos: [foto(1, 'sorrindo')] }).filter(Boolean)
    expect(r.length).toBeGreaterThan(0)
    r.forEach((x) => { expect(x.fotos).toHaveLength(1) })
    const dup = escolherModelos(posts(5), { nicho: 'x', fotos: [foto(1), foto(1)] }).filter(Boolean)
    dup.forEach((x) => expect(x.fotos).toHaveLength(1))
  })
  test('(d) post íntimo com fotos só sorrindo: nunca m25/m31/m32', () => {
    const fs = [foto(1, 'sorrindo'), foto(2, 'sorrindo'), foto(3, 'sorrindo'), foto(4, 'sorrindo')]
    const r = escolherModelos(posts(100, { tom: 'intimo' }), { nicho: 'autoestima feminina', fotos: fs }).filter(Boolean).map((x) => x.id)
    expect(r).not.toContain('m25'); expect(r).not.toContain('m31'); expect(r).not.toContain('m32')
  })
  test('(d2) o oposto só se não houver outra: íntimo prefere séria/neutra', () => {
    const fs = [foto(1, 'sorrindo'), foto(2, 'seria')]
    escolherModelos(posts(60, { tom: 'intimo' }), { nicho: 'x', fotos: fs }).filter(Boolean).forEach((x) => {
      if (x.fotos.length === 1 && !['m25', 'm31'].includes(x.id)) expect(x.fotos[0]).toBe('f2.jpg')
    })
    escolherModelos(posts(60, { tom: 'leve' }), { nicho: 'x', fotos: fs }).filter(Boolean).forEach((x) => {
      if (x.fotos.length === 1) expect(x.fotos[0]).toBe('f1.jpg')
    })
  })
  test('tom real: leve -> a foto sorrindo; íntimo -> a séria (modelos de 1 foto sem expressão fixa)', () => {
    const fs = [foto(1, 'sorrindo'), foto(2, 'seria')]
    const livres = (tom) => escolherModelos(posts(80, { tom }), { nicho: 'x', fotos: fs }).filter((x) => x && x.fotos.length === 1 && !['m25', 'm31'].includes(x.id))
    const leve = livres('leve'), intimo = livres('intimo')
    expect(leve.length).toBeGreaterThan(0); expect(intimo.length).toBeGreaterThan(0)
    leve.forEach((x) => expect(x.fotos[0]).toBe('f1.jpg'))
    intimo.forEach((x) => expect(x.fotos[0]).toBe('f2.jpg'))
  })
  test('tom ausente = leve; expressao null = neutra', () => {
    const r = escolherModelos(posts(20, { tom: undefined }), { nicho: 'x', fotos: [{ path: 'a.jpg', expressao: null }, foto(2, 'sorrindo')] }).filter(Boolean)
    r.filter((x) => x.fotos.length === 1).forEach((x) => expect(['a.jpg', 'f2.jpg']).toContain(x.fotos[0]))
  })
  test('(e) m22 só com sorrindo e 4 fotos distintas; m32 só com antes/hoje e séria + sorrindo', () => {
    const tres = [foto(1, 'sorrindo'), foto(2, 'neutra'), foto(3, 'neutra')]
    expect(escolherModelos(posts(80), { nicho: 'autoestima feminina', fotos: tres }).filter(Boolean).map((x) => x.id)).not.toContain('m22')
    const semSorriso = [foto(1, 'seria'), foto(2), foto(3), foto(4)]
    expect(escolherModelos(posts(80), { nicho: 'x', fotos: semSorriso }).filter(Boolean).map((x) => x.id)).not.toContain('m22')
    const ok = escolherModelos(posts(120, { tom: 'leve' }), { nicho: 'x', fotos: SEIS }).filter(Boolean).filter((x) => x.id === 'm22')
    expect(ok.length).toBeGreaterThan(0)
    ok.forEach((x) => { expect(new Set(x.fotos).size).toBe(4); expect(x.fotos.some((p) => ['f1.jpg', 'f4.jpg'].includes(p))).toBe(true); expect(x.fotos[3]).toMatch(/f[14]\.jpg/) })
    const semAntes = posts(80, { pecas: { titulo: 'Deixa a luz entrar agora', gancho: 'Hoje eu venci.', blocos: { meios: [] } } })
    expect(escolherModelos(semAntes, { nicho: 'autoestima feminina', fotos: SEIS }).filter(Boolean).map((x) => x.id)).not.toContain('m32')
    const com32 = escolherModelos(posts(120, { tom: 'intimo' }), { nicho: 'autoestima feminina', fotos: SEIS }).filter((x) => x?.id === 'm32')
    expect(com32.length).toBeGreaterThan(0)
    com32.forEach((x) => { expect(['f2.jpg', 'f5.jpg']).toContain(x.fotos[0]); expect(['f1.jpg', 'f4.jpg']).toContain(x.fotos[1]) })
    expect(escolherModelos(posts(80), { nicho: 'autoestima feminina', fotos: [foto(1, 'sorrindo'), foto(2, 'sorrindo')] }).filter(Boolean).map((x) => x.id)).not.toContain('m32')
  })
  test('(f) não repete os 3 anteriores e, em 20 capas com 6 fotos, não repete modelo', () => {
    const r = escolherModelos(posts(20, { tom: 'intimo' }), { nicho: 'autoestima feminina', fotos: SEIS }).map((x) => x.id)
    expect(r).toHaveLength(20)
    expect(new Set(r).size).toBe(20)
    const longo = escolherModelos(posts(60, { tom: 'intimo' }), { nicho: 'autoestima feminina', fotos: SEIS }).map((x) => x.id)
    longo.forEach((id, i) => expect(longo.slice(Math.max(0, i - 3), i)).not.toContain(id))
  })
  test('(g) estável', () => {
    const a = escolherModelos(posts(30), { nicho: 'autoestima feminina', fotos: SEIS })
    expect(escolherModelos(posts(30), { nicho: 'autoestima feminina', fotos: SEIS })).toEqual(a)
  })
  test('(h) sem foto -> null', () => {
    expect(escolherModelos(posts(5), { nicho: 'x', fotos: [] })).toEqual([null, null, null, null, null])
  })
  test('stories: m9; m26 só com enquete; m36 só com pergunta; capa não vira story', () => {
    const story = (i, pecas) => ({ id: `s${i}`, lugar: 'story', tom: 'leve', pecas })
    const enq = Array.from({ length: 30 }, (_, i) => story(i, { titulo: `Prefere o quê ${i}?`, enquete: true, gancho: 'Vote', meio: 'Enquete: Café / Chá' }))
    const ids = escolherModelos(enq, { nicho: 'x', fotos: SEIS }).map((x) => x.id)
    expect(ids.every((id) => ['m9', 'm26'].includes(id))).toBe(true)
    expect(ids).toContain('m26')
    const norm = Array.from({ length: 30 }, (_, i) => story(i, { titulo: `Frase do dia ${i}`, gancho: 'Oi' }))
    expect(escolherModelos(norm, { nicho: 'x', fotos: SEIS }).every((x) => x.id === 'm9')).toBe(true)
    const perg = Array.from({ length: 30 }, (_, i) => story(i, { titulo: `Conta pra mim ${i}`, convite: 'Caixinha: o que te trava?' }))
    expect(escolherModelos(perg, { nicho: 'x', fotos: SEIS }).map((x) => x.id)).toContain('m36')
  })
})

describe('modelosDoCarrossel', () => {
  const lista = { id: 'c1', tom: 'leve', pecas: { titulo: 'Sinais de que você se valoriza hoje', gancho: 'g', blocos: { meios: ['1. Por ter uma opinião.\n2. Por dizer não.\n3. Por se cuidar.\n4. Por descansar.'] } } }
  const simples = { id: 'c2', tom: 'leve', pecas: { titulo: 'Volte para você', gancho: 'g', blocos: { meios: ['texto sem lista'] } } }
  test('capa, internas alternando null e m27, fecho m8', () => {
    const r = modelosDoCarrossel(simples, { nicho: 'advocacia', fotos: SEIS, paginas: 7 })
    expect(r.capa).not.toBeNull()
    expect(r.internas.map((x) => x?.id ?? null)).toEqual([null, 'm27', null, 'm27', null])
    expect(r.fecho.id).toBe('m8')
    r.internas.filter(Boolean).forEach((x) => expect(r.capa.fotos).not.toContain(x.fotos[0]))
  })
  test('lista do nicho autoestima: uma interna vira m33 ou m35; outros nichos não', () => {
    const r = modelosDoCarrossel(lista, { nicho: 'autoestima feminina', fotos: SEIS, paginas: 7 })
    expect(r.internas.filter((x) => ['m33', 'm35'].includes(x?.id))).toHaveLength(1)
    expect(r.internas.find((x) => x?.id === 'm35')).toBeTruthy()
    const o = modelosDoCarrossel(lista, { nicho: 'advocacia', fotos: SEIS, paginas: 7 })
    expect(o.internas.some((x) => ['m33', 'm35'].includes(x?.id))).toBe(false)
  })
  test('limites de itens: 7 -> nem m33 nem m35; 5 -> m35; 3 -> m33', () => {
    const com = (n) => ({ id: 'cl', tom: 'leve', pecas: { titulo: 'Sinais de que você se valoriza', gancho: 'g', blocos: { meios: [Array.from({ length: n }, (_, i) => `${i + 1}. Item ${i + 1}.`).join('\n')] } } })
    const usados = (n) => modelosDoCarrossel(com(n), { nicho: 'autoestima feminina', fotos: SEIS, paginas: 7 }).internas.map((x) => x?.id)
    expect(usados(7).some((id) => ['m33', 'm35'].includes(id))).toBe(false)
    expect(usados(5)).toContain('m35')
    expect(usados(3)).toContain('m33')
    expect(escolherModelos([{ ...com(7), lugar: 'capa' }], { nicho: 'autoestima feminina', fotos: SEIS })[0]).not.toBeNull()
  })
  test('modelo de lista só na página cujo bloco tem os itens (as outras páginas ficam com o texto delas)', () => {
    const itens = '1. Por ter uma opinião.\n2. Por dizer não.\n3. Por se cuidar.\n4. Por descansar.'
    const com = (id, blocos) => ({ id, tom: 'leve', pecas: { titulo: 'Sinais de que você se valoriza hoje', gancho: blocos.gancho, blocos } })
    for (let i = 0; i < 30; i++) {
      // gancho, 3 meios (a lista no 2º) e convite = 5 páginas de dentro; a lista é a página de índice 2
      const p = com(`l${i}`, { gancho: 'Você merece.', meios: ['Primeiro bloco sem lista.', itens, 'Terceiro bloco sem lista.'], convite: 'Me conta.' })
      const r = modelosDoCarrossel(p, { nicho: 'autoestima feminina', fotos: SEIS, paginas: 7 })
      const ids = r.internas.map((x) => x?.id ?? null)
      expect(ids[2]).toBe('m35')
      ids.forEach((id, k) => { if (k !== 2) expect(['m33', 'm35']).not.toContain(id) })
    }
    // a lista no gancho: a página do gancho
    const g = modelosDoCarrossel(com('lg', { gancho: itens, meios: ['Um bloco.'], convite: '' }), { nicho: 'autoestima feminina', fotos: SEIS, paginas: 4 })
    expect(g.internas.map((x) => x?.id ?? null)).toEqual(['m35', 'm27'])
  })
  test('itens espalhados em mais de uma página: nem m33 nem m35', () => {
    const p = { id: 'esp', tom: 'leve', pecas: { titulo: 'Sinais de que você se valoriza hoje', gancho: 'g', blocos: { gancho: 'g', meios: ['1. Por ter uma opinião.\n2. Por dizer não.', '3. Por se cuidar.\n4. Por descansar.'], convite: '' } } }
    for (let i = 0; i < 20; i++) {
      const r = modelosDoCarrossel({ ...p, id: `esp${i}` }, { nicho: 'autoestima feminina', fotos: SEIS, paginas: 5 })
      expect(r.internas.some((x) => ['m33', 'm35'].includes(x?.id))).toBe(false)
    }
  })
  test('uma foto só: m27 e m8 usam a mesma; sem foto tudo null; estável', () => {
    const r = modelosDoCarrossel(simples, { nicho: 'x', fotos: [foto(1)], paginas: 5 })
    expect(r.internas[1].fotos).toEqual(['f1.jpg'])
    expect(modelosDoCarrossel(simples, { nicho: 'x', fotos: [], paginas: 5 })).toEqual({ capa: null, internas: [null, null, null], fecho: null })
    expect(modelosDoCarrossel(simples, { nicho: 'x', fotos: [foto(1)], paginas: 5 })).toEqual(r)
  })
})

describe('fotos do próprio post (Task 7)', () => {
  test('post íntimo, foto do post séria, extras sorrindo: nunca 15, 21 ou 22 enquanto houver modelo de 1 foto', () => {
    const fotos = [foto(1, 'seria'), foto(2, 'sorrindo'), foto(3, 'sorrindo'), foto(4, 'sorrindo')]
    const r = escolherModelos(posts(80, { tom: 'intimo', fotos }), { nicho: 'autoestima feminina' })
    expect(r.every(Boolean)).toBe(true)
    for (const x of r) {
      expect(['m15', 'm21', 'm22']).not.toContain(x.id)
      expect(x.fotos).toContain('f1.jpg')
    }
    // controle: com extras sérias, os de 2 fotos voltam a sair
    const serias = [foto(1, 'seria'), foto(2, 'seria'), foto(3, 'neutra')]
    const ids = escolherModelos(posts(80, { tom: 'intimo', fotos: serias }), { nicho: 'autoestima feminina' }).map((x) => x.id)
    expect(ids.some((id) => ['m15', 'm21'].includes(id))).toBe(true)
  })
  test('modelosDoCarrossel com evitar: dentro e fecho não repetem a foto da capa quando há outra', () => {
    for (let i = 0; i < 40; i++) {
      const c = modelosDoCarrossel(post(i), { nicho: 'autoestima feminina', fotos: SEIS, paginas: 7, evitar: ['f1.jpg', 'f2.jpg'] })
      expect(c.capa).toBeNull()
      for (const m of [...c.internas, c.fecho].filter(Boolean)) expect(['f1.jpg', 'f2.jpg']).not.toContain(m.fotos[0])
    }
  })
})

describe('arte única do feed com título afirmativo exige modelo com frase de apoio', () => {
  const afirm = (i, extra = {}) => post(i, { formato: 'arte', pecas: { titulo: `Você não precisa merecer o descanso ${i}`, gancho: 'Você não precisa terminar tudo.', meio: 'Descanso não é prêmio.', blocos: { meios: [] } }, ...extra })
  test('só modelos com apoio: true (ou null)', () => {
    const r = escolherModelos(Array.from({ length: 60 }, (_, i) => afirm(i)), { nicho: 'advocacia', fotos: SEIS })
    const escolhidos = r.filter(Boolean)
    expect(escolhidos.length).toBeGreaterThan(20)
    escolhidos.forEach((x) => expect(MODELOS.find((m) => m.id === x.id).apoio).toBe(true))
  })
  test('apoio só nos modelos que desenham a legenda', () => {
    expect(MODELOS.filter((m) => m.apoio).map((m) => m.id).sort()).toEqual(['m16', 'm17', 'm31'])
  })
  test('título com "?" e carrossel não têm esse filtro', () => {
    const pergunta = Array.from({ length: 60 }, (_, i) => afirm(i, { pecas: { titulo: `Você se cobra tanto ${i}?`, gancho: 'Você não precisa terminar tudo.', blocos: { meios: [] } } }))
    expect(escolherModelos(pergunta, { nicho: 'advocacia', fotos: SEIS }).filter(Boolean).some((x) => !MODELOS.find((m) => m.id === x.id).apoio)).toBe(true)
    const car = Array.from({ length: 60 }, (_, i) => afirm(i, { formato: 'carrossel' }))
    expect(escolherModelos(car, { nicho: 'advocacia', fotos: SEIS }).filter(Boolean).some((x) => !MODELOS.find((m) => m.id === x.id).apoio)).toBe(true)
  })
})

describe('story de enquete nunca desenha a pergunta', () => {
  const POST_ENQ = {
    rede: 'instagram', tipo: 'stories', titulo: 'Você já se deu um abraço hoje?',
    legenda: 'Conta pra gente.\n\nUm segundo.\n\nOutro.\n\nMais um.\n\nEnquete: Sim / Ainda não',
  }
  test('40 posts com fotos: só m26 (ou null), nunca m9/m36', async () => {
    const { pecasDaArte } = await import('../../app/src/cliente/situacao.js')
    const pecas = pecasDaArte(POST_ENQ, { nome: 'X' }, { id: 'criadora' }, [])
    expect(pecas.enquete).toBe(true)
    expect(pecas.opcoes).toEqual(['Sim', 'Ainda não'])
    const seq = Array.from({ length: 40 }, (_, i) => ({ id: `e${i}`, lugar: 'story', tom: i % 2 ? 'intimo' : 'leve', pecas }))
    const r = escolherModelos(seq, { nicho: 'autoestima feminina', fotos: SEIS })
    r.filter(Boolean).forEach((x) => expect(x.id).toBe('m26'))
    expect(r.filter(Boolean).length).toBeGreaterThan(0)
    expect(r.map((x) => x?.id)).not.toContain('m9')
    expect(r.map((x) => x?.id)).not.toContain('m36')
  })
})
