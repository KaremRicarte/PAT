import { escolherArtes, escolherArte, postDoDia, postDaFotoDoDia, sequenciaDosDias, FAMILIA, ehPergunta, fontesDaFamilia, montar } from '../../app/src/artes/familia.js'
import { blocosDoCarrossel, paginasDoCarrossel } from '../../app/src/artes/texto.js'

const tom = (id) => FAMILIA.find((f) => f.id === id).tom
const posts = (n, extra = () => ({})) => Array.from({ length: n }, (_, i) => ({
  id: `p${i}`, titulo: `Título ${i}`, rede: 'instagram', tipo: 'feed', data: `2026-12-${String(i + 1).padStart(2, '0')}`, ordem: 0, ...extra(i),
}))

describe('escolherArtes', () => {
  const seq = posts(30)
  const artes = escolherArtes(seq).map((f) => f.id)

  test('nunca repete nenhuma das 3 artes anteriores', () => {
    artes.forEach((a, i) => expect(artes.slice(Math.max(0, i - 3), i)).not.toContain(a))
  })
  test('nunca põe 3 do mesmo tom seguidos', () => {
    for (let i = 2; i < artes.length; i++) {
      expect(tom(artes[i]) === tom(artes[i - 1]) && tom(artes[i]) === tom(artes[i - 2])).toBe(false)
    }
  })
  test('usa bastante variedade: num mês de 30 posts, pelo menos 7 artes diferentes', () => {
    expect(new Set(artes).size).toBeGreaterThanOrEqual(7)
  })
  test('"pergunta" só em títulos com "?"', () => {
    const mistos = posts(40, (i) => ({ titulo: i % 3 === 0 ? `Você já pensou nisso ${i}?` : `Frase ${i}` }))
    escolherArtes(mistos).forEach((f, i) => { if (f.soPergunta) expect(ehPergunta(mistos[i].titulo)).toBe(true) })
    expect(escolherArtes(mistos).some((f) => f.id === 'pergunta')).toBe(true)
  })
  test('é estável: o mesmo mês dá sempre as mesmas artes', () => {
    expect(escolherArtes(seq).map((f) => f.id)).toEqual(artes)
  })
})

describe('escolherArte (um post entre os do mês)', () => {
  const mes = [...posts(8), ...posts(4, (i) => ({ id: `s${i}`, tipo: 'stories' })), ...posts(3, (i) => ({ id: `f${i}`, rede: 'facebook' }))]
  test('a arte de um post é a mesma da sequência da grade dele (feed da mesma rede, em ordem de data)', () => {
    const grade = mes.filter((p) => p.rede === 'instagram' && p.tipo === 'feed')
    const esperadas = escolherArtes(grade).map((f) => f.id)
    grade.forEach((p, i) => expect(escolherArte(p, [...mes].reverse()).id).toBe(esperadas[i]))
  })
  test('a arte do dia: stories e Facebook do dia têm a mesma arte do feed do Instagram do dia', () => {
    for (const p of mes.filter((x) => x.tipo === 'stories' || x.rede === 'facebook')) {
      const feed = mes.find((x) => x.rede === 'instagram' && x.tipo === 'feed' && x.data === p.data)
      expect(escolherArte(p, mes).id).toBe(escolherArte(feed, mes).id)
    }
  })
  test('arte principal do dia: feed do Instagram; sem ele, Facebook, TikTok, stories e status, nessa ordem', () => {
    const dia = [{ id: 'w', rede: 'whatsapp', tipo: 'status', data: '2026-12-20', ordem: 1 }, { id: 's', rede: 'instagram', tipo: 'stories', data: '2026-12-20', ordem: 2 },
      { id: 't', rede: 'tiktok', tipo: 'video', data: '2026-12-20', ordem: 3 }, { id: 'l', rede: 'whatsapp', tipo: 'lista', data: '2026-12-20', ordem: 0 }]
    expect(postDoDia(dia[0], dia).id).toBe('t')
    expect(postDoDia(dia[0], [...dia, { id: 'i', rede: 'instagram', tipo: 'feed', data: '2026-12-20', ordem: 9 }]).id).toBe('i')
    expect(sequenciaDosDias(dia[0], [...mes, ...dia]).map((p) => p.data)).toEqual([...new Set([...mes, ...dia].map((p) => p.data))].sort())
  })
  test('a foto do dia: sem foto escolhida, a mídia usa a ordem e a foto da arte principal do dia', () => {
    const feed = { id: 'i', rede: 'instagram', tipo: 'feed', data: '2026-12-20', ordem: 4, foto_path: 'a.jpg' }
    const st = { id: 's', rede: 'instagram', tipo: 'stories', data: '2026-12-20', ordem: 5 }
    expect(postDaFotoDoDia(st, [feed, st])).toMatchObject({ id: 's', ordem: 4, foto_path: 'a.jpg' })
    expect(postDaFotoDoDia({ ...st, foto_path: 'b.jpg' }, [feed, st]).foto_path).toBe('b.jpg')
    // stories de um produto num dia de feed sem produto: a foto é a do feed, não a do produto
    expect(postDaFotoDoDia({ ...st, produto_id: 'x' }, [{ ...feed, foto_path: null }, st]).produto_id).toBeNull()
  })
  test('sem os posts do mês, escolhe só pelo próprio post', () => {
    expect(FAMILIA.map((f) => f.id)).toContain(escolherArte(mes[0]).id)
  })
})

describe('fontes e texto', () => {
  test('cada estilo carrega as fontes da própria voz; o varejo não pede itálico', () => {
    expect(fontesDaFamilia('sereno').some((f) => f.includes('italic') && f.includes('Fraunces'))).toBe(true)
    expect(fontesDaFamilia('varejo').some((f) => f.includes('italic'))).toBe(false)
    expect(fontesDaFamilia('elegante').join()).toContain('Cormorant Garamond')
  })
  test('montar encolhe até caber e, se não couber nem no mínimo, corta com reticências', () => {
    const ctx = { font: '', measureText: (s) => ({ width: s.length * 10 }) } // 10 px por letra em qualquer tamanho
    const cabe = montar(ctx, 'uma frase curta', { tam: 40, largura: 1000, altura: 100, fonte: () => '' })
    expect(cabe.linhas.length).toBe(1)
    const longo = montar(ctx, 'palavra '.repeat(40), { tam: 40, largura: 100, altura: 60, fonte: () => '' })
    expect(longo.h).toBeLessThanOrEqual(60 + 1e-9)
    expect(longo.linhas.at(-1).at(-1).p.endsWith('…')).toBe(true)
  })
})

describe('blocosDoCarrossel (o texto da legenda nas páginas)', () => {
  test('gancho, um bloco por parágrafo do meio e o convite; a assinatura não vira página', () => {
    const legenda = 'Você dorme e acorda cansada?\n\nPrimeiro sinal.\n\nSegundo sinal.\n\nTerceiro sinal.\n\nMe chama no direct.\n\nSiga @suaPsicologa para mais conteúdo.'
    expect(blocosDoCarrossel(legenda)).toEqual({ gancho: 'Você dorme e acorda cansada?', meios: ['Primeiro sinal.', 'Segundo sinal.', 'Terceiro sinal.'], convite: 'Me chama no direct.' })
    expect(paginasDoCarrossel(legenda)).toBe(7) // capa, gancho, 3 do meio, convite, fecho
  })
  test('assinatura do Facebook também fica de fora', () => {
    expect(blocosDoCarrossel('G.\n\nM.\n\nC.\n\nPsi Marcelina · Instagram @suaPsicologa').convite).toBe('C.')
  })
  test('parágrafo longo vira duas páginas, pelas frases, sem perder texto', () => {
    const longo = Array.from({ length: 8 }, (_, i) => `Esta é a frase número ${i + 1} do parágrafo longo.`).join(' ')
    const { meios } = blocosDoCarrossel(`G.\n\n${longo}\n\nC.`)
    expect(meios.length).toBeGreaterThan(1)
    expect(meios.join(' ')).toBe(longo)
  })
  test('cada parágrafo ganha a sua página (5 parágrafos no meio = 9 páginas)', () => {
    const meio = Array.from({ length: 5 }, (_, i) => `Parágrafo ${i + 1}.`)
    expect(blocosDoCarrossel(['G.', ...meio, 'C.'].join('\n\n')).meios).toEqual(meio)
    expect(paginasDoCarrossel(['G.', ...meio, 'C.'].join('\n\n'))).toBe(9)
  })
  test('no máximo 12 páginas: só o excesso do meio se junta, sem perder texto', () => {
    const meio = Array.from({ length: 11 }, (_, i) => `Item ${i + 1}.`)
    const b = blocosDoCarrossel(['G.', ...meio, 'C.'].join('\n\n'))
    expect(b.meios.length).toBe(8)
    expect(b.meios.join('\n').split('\n')).toEqual(meio)
    expect(paginasDoCarrossel(['G.', ...meio, 'C.'].join('\n\n'))).toBe(12)
  })
  test('legenda curta: capa, gancho e fecho', () => {
    expect(paginasDoCarrossel('Só uma frase.')).toBe(3)
    expect(paginasDoCarrossel('')).toBe(3)
  })
})

describe('montar respeita a quebra de linha (itens de lista)', () => {
  test('cada \n começa uma linha nova', () => {
    const ctx = { font: '', measureText: (s) => ({ width: s.length * 10 }) }
    const b = montar(ctx, '1. Um\n2. Dois', { tam: 40, largura: 10000, altura: 1000, fonte: () => '' })
    expect(b.linhas.map((l) => l.map((t) => t.p).join(' '))).toEqual(['1. Um', '2. Dois'])
  })
})

import { desenhoDaLimpa } from '../../app/src/artes/familia.js'

test('Turismo: o desenho das páginas de dentro varia entre páginas e entre posts (o avião não aparece em todas)', () => {
  const titulos = ['Mala pronta', 'Gramado no Natal', 'Seguro viagem', 'Passeio de trilha', 'Porto de Galinhas']
  for (const t of titulos) for (let p = 2; p < 8; p++) expect(desenhoDaLimpa(t, p)).not.toBe(desenhoDaLimpa(t, p + 1))
  const naSegunda = new Set(titulos.map((t) => desenhoDaLimpa(t, 2)))
  expect(naSegunda.size).toBeGreaterThan(1)
})

describe('convite do carrossel sem pedido repetido (o fecho já pede para seguir, salvar e enviar)', () => {
  const legenda = (convite) => `Mala pronta?\n\nItem 1.\n\nItem 2.\n\n${convite}`
  test('caso real: o convite só pedia para salvar, mandar e seguir: a página some e a contagem cai 1', () => {
    const real = 'Salva este post para conferir na hora de arrumar a mala e manda para quem sempre esquece o carregador. Siga @Malibu.turismo para mais dicas de viagem.'
    expect(blocosDoCarrossel(legenda(real)).convite).toBe('')
    expect(paginasDoCarrossel(legenda(real))).toBe(paginasDoCarrossel(legenda('Comente aqui.')) - 1)
    expect(paginasDoCarrossel(legenda(real))).toBe(5) // capa, gancho, 2 do meio, fecho
  })
  test('fica só o que pede outra coisa', () => {
    const b = blocosDoCarrossel(legenda('Comente qual dessas praias você quer conhecer primeiro. Salve este post para a próxima viagem.'))
    expect(b.convite).toBe('Comente qual dessas praias você quer conhecer primeiro.')
  })
  test('guardar, compartilhar, enviar e marcar alguém também saem; contato e "a seguir" ficam', () => {
    for (const pedido of ['Guarde este post.', 'Compartilhe com quem vai viajar.', 'Envie para a sua amiga!', 'Marque alguém que precisa ver isso.', 'Segue a gente para mais dicas.']) {
      expect(blocosDoCarrossel(legenda(`${pedido} Chame no WhatsApp.`)).convite).toBe('Chame no WhatsApp.')
    }
    expect(blocosDoCarrossel(legenda('Me mande uma mensagem no direct.')).convite).toBe('Me mande uma mensagem no direct.')
    expect(blocosDoCarrossel(legenda('Veja a seguir o roteiro completo.')).convite).toBe('Veja a seguir o roteiro completo.')
  })
  test('guarda e marca como substantivo e envio de documentos não são pedidos do fecho', () => {
    const ficam = 'Entenda a guarda dos filhos. Uma marca forte fala com quem importa. Envie seus documentos para análise.'
    expect(blocosDoCarrossel(legenda(ficam)).convite).toBe(ficam)
    // os pedidos de verdade continuam saindo
    for (const pedido of ['Guarda este post.', 'Guarde esse conteúdo para depois.', 'Marca aquela amiga que ama viajar.', 'Marque alguém que precisa ver isso.']) {
      expect(blocosDoCarrossel(legenda(`${pedido} Comente aqui.`)).convite).toBe('Comente aqui.')
    }
    const real = 'Salva este post para conferir na hora de arrumar a mala e manda para quem sempre esquece o carregador. Siga @Malibu.turismo para mais dicas de viagem.'
    expect(blocosDoCarrossel(legenda(real)).convite).toBe('')
  })
})

import { desenharDaFamilia } from '../../app/src/artes/familia.js'

// Canvas de mentira: guarda cada texto pintado com a caixa que ele ocupa (letra = 0,6 do tamanho).
function canvasFalso() {
  const textos = []
  const tamanho = (font) => Number(/([\d.]+)px/.exec(font)?.[1] ?? 10)
  const base = {
    font: '10px x', textAlign: 'left', textBaseline: 'alphabetic',
    measureText(s) { return { width: s.length * tamanho(this.font) * 0.6 } },
    fillText(s, x, y, max) {
      const tam = tamanho(this.font), w = Math.min(this.measureText(s).width, max ?? Infinity)
      const esq = this.textAlign === 'center' ? x - w / 2 : this.textAlign === 'right' ? x - w : x
      const topo = this.textBaseline === 'middle' ? y - tam / 2 : this.textBaseline === 'bottom' ? y - tam : y
      textos.push({ s, esq, dir: esq + w, topo, base: topo + tam })
    },
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
  }
  const ctx = new Proxy(base, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })) })
  return { ctx, textos }
}

describe('fecho do carrossel: Siga, Salve e Envie, um em cada linha', () => {
  const fecho = {
    siga: 'Siga @Malibu.turismo para mais dicas de viagem.',
    salve: 'Salve para arrumar a mala sem surpresa no aeroporto.',
    envie: 'Envie para quem vai embarcar com você.',
  }
  const pecas = (extra) => ({
    rotulo: 'MALIBU TURISMO', titulo: 'Mala pronta', blocos: { gancho: 'G.', meios: ['M.'], convite: '' },
    assinatura: { texto: '@Malibu.turismo', logo: false }, fecho, ...extra,
  })
  const W = 1080, H = 1350
  const casos = [...FAMILIA.map((a) => ({ nome: a.id, arte: a.id, extra: {} })), { nome: 'turismo (páginas limpas)', arte: 'papel', extra: { palavra: 'MALA' } }]

  test.each(casos)('$nome: as três frases aparecem, em ordem, dentro da arte e sem se encostar', ({ arte, extra }) => {
    const { ctx, textos } = canvasFalso()
    desenharDaFamilia(ctx, { arte, estilo: 'sereno', pecas: pecas(extra), cores: { cor1: '#1D4E89', cor2: '#F3EBDD' }, W, H, tipo: 'car', pagina: 4, paginas: 4 })
    const tudo = textos.map((t) => t.s).join(' ')
    const pos = ['Siga', 'Salve', 'Envie'].map((p) => textos.findIndex((t) => t.s.startsWith(p) || t.s === p))
    for (const p of pos) expect(p).toBeGreaterThanOrEqual(0)
    expect(pos).toEqual([...pos].sort((a, b) => a - b))
    for (const palavra of ['@Malibu.turismo', 'aeroporto.', 'embarcar']) expect(tudo).toContain(palavra)
    const [siga, salve, envie] = pos.map((i) => textos[i])
    expect(siga.base).toBeLessThanOrEqual(salve.topo)
    expect(salve.base).toBeLessThanOrEqual(envie.topo)
    // o texto das três linhas começa na mesma coluna (alinhado à esquerda)
    expect(salve.esq).toBeCloseTo(siga.esq)
    expect(envie.esq).toBeCloseTo(siga.esq)
    for (const t of textos) {
      expect(t.esq).toBeGreaterThanOrEqual(0); expect(t.dir).toBeLessThanOrEqual(W)
      expect(t.topo).toBeGreaterThanOrEqual(0); expect(t.base).toBeLessThanOrEqual(H)
    }
  })

  test('sem Instagram: só Salve e Envie', () => {
    const { ctx, textos } = canvasFalso()
    desenharDaFamilia(ctx, { arte: 'papel', estilo: 'sereno', pecas: pecas({ fecho: { ...fecho, siga: null } }), cores: { cor1: '#1D4E89', cor2: '#F3EBDD' }, W, H, tipo: 'car', pagina: 4, paginas: 4 })
    const tudo = textos.map((t) => t.s).join(' ')
    expect(tudo).not.toContain('Siga')
    expect(tudo).toContain('Salve')
    expect(tudo).toContain('Envie')
  })
})
