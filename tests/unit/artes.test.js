import { lookDoRamo, LOOKS } from '../../app/src/artes/looks.js'
import { corTexto, quebrarLinhas, medidaDaArte, contrasteBom, encaixarTexto, assinaturaDaArte } from '../../app/src/artes/texto.js'

const medir = (s) => s.length

test('quebrarLinhas quebra nas palavras sem passar da largura', () => {
  expect(quebrarLinhas('Furadeira de impacto profissional', 10, medir)).toEqual(['Furadeira', 'de impacto', 'profissional'])
  expect(quebrarLinhas('  a   b  ', 10, medir)).toEqual(['a b'])
  expect(quebrarLinhas('', 10, medir)).toEqual([])
})

test('quebrarLinhas: palavra maior que a largura fica sozinha na linha', () => {
  expect(quebrarLinhas('oi supercalifragilístico tchau', 6, medir)).toEqual(['oi', 'supercalifragilístico', 'tchau'])
})

test('lookDoRamo: fontes de cada estilo; ramos sem estilo próprio usam varejo', () => {
  expect(lookDoRamo('advocacia').fd).toContain('Playfair Display')
  expect(lookDoRamo('beleza')).toBe(LOOKS.elegante)
  expect(lookDoRamo('psicologia')).toBe(LOOKS.sereno)
  expect(lookDoRamo('turismo')).toEqual(LOOKS.varejo)
  expect(lookDoRamo('ferramentas')).toBe(LOOKS.robusto)
  expect(lookDoRamo(undefined)).toEqual(LOOKS.varejo)
  expect(LOOKS.elegante.center).toBe(true)
  expect(LOOKS.varejo.box).toBe(true)
})

test('corTexto: texto escuro em cor clara e branco em cor escura', () => {
  expect(corTexto('#CEFB14')).toBe('#111111')
  expect(corTexto('#151925')).toBe('#FFFFFF')
  expect(corTexto('#FFFFFF')).toBe('#111111')
  expect(corTexto('lixo')).toBe('#FFFFFF')
})

test('contrasteBom: cor principal sobre o fundo só com contraste de 3:1', () => {
  expect(contrasteBom('#1D4E89', '#FFFFFF')).toBe(true)
  expect(contrasteBom('#F3EBDD', '#FFFFFF')).toBe(false)
})

test('medidaDaArte para cada tipo de post', () => {
  expect(medidaDaArte({ tipo: 'feed', formato: 'arte' })).toEqual({ W: 1080, H: 1350, paginas: 1 })
  // carrossel: capa, gancho, uma página por parágrafo do meio, convite e fecho
  expect(medidaDaArte({ tipo: 'feed', formato: 'carrossel', legenda: 'Gancho.\n\nUm.\n\nDois.\n\nConvite.' })).toEqual({ W: 1080, H: 1350, paginas: 6 })
  expect(medidaDaArte({ tipo: 'feed', formato: 'carrossel', preco_por: 99, legenda: 'a' })).toEqual({ W: 1080, H: 1350, paginas: 5 })
  expect(medidaDaArte({ tipo: 'stories', formato: 'arte' })).toEqual({ W: 1080, H: 1920, paginas: 1 })
  expect(medidaDaArte({ tipo: 'status', formato: 'arte' })).toEqual({ W: 1080, H: 1920, paginas: 1 })
  // capa do vídeo no tamanho que TikTok/Reels pedem (o vídeo montado continua em W_VIDEO×H_VIDEO)
  expect(medidaDaArte({ tipo: 'video', formato: 'gravar' })).toEqual({ W: 1080, H: 1920, paginas: 1 })
  expect(medidaDaArte({ tipo: 'video', formato: 'montagem' })).toEqual({ W: 1080, H: 1920, paginas: 1 })
  expect(medidaDaArte({ tipo: 'lista', formato: 'texto' })).toBeNull()
})

test('encaixarTexto: diminui a letra até caber e, no limite, corta com reticências', () => {
  // altura = linhas × tamanho; largura medida em caracteres × tamanho
  const quebra = (t, tam) => quebrarLinhas(t, 20, (s) => s.length * tam / 10)
  const r1 = encaixarTexto('curto', { tamanho: 10, minimo: 5, alturaMax: 100, quebra, altura: (n, tam) => n * tam })
  expect(r1).toEqual({ tamanho: 10, linhas: ['curto'] })

  const longo = 'uma frase bem comprida que não cabe numa linha só de jeito nenhum'
  const r2 = encaixarTexto(longo, { tamanho: 10, minimo: 5, alturaMax: 30, quebra, altura: (n, tam) => n * tam })
  expect(r2.tamanho).toBeLessThan(10)
  expect(r2.linhas.length * r2.tamanho).toBeLessThanOrEqual(30)

  const r3 = encaixarTexto(longo, { tamanho: 10, minimo: 9, alturaMax: 20, quebra, altura: (n, tam) => n * tam })
  expect(r3.tamanho).toBe(9)
  expect(r3.linhas.length).toBe(2)
  expect(r3.linhas[1].endsWith('…')).toBe(true)
  for (const l of r3.linhas) expect(l.length * 9 / 10).toBeLessThanOrEqual(20)
})

test('assinaturaDaArte: @ do Instagram com arroba; sem logo nem @, fica sem assinatura (sem o nome)', () => {
  expect(assinaturaDaArte({ texto: 'loja.x', logo: true }, true, 'Loja X')).toEqual({ texto: '@loja.x', logo: true })
  expect(assinaturaDaArte({ texto: '@loja.x', logo: false }, true, 'Loja X')).toEqual({ texto: '@loja.x', logo: false })
  expect(assinaturaDaArte({ texto: null, logo: true }, true, 'Loja X')).toEqual({ texto: null, logo: true })
  expect(assinaturaDaArte({ texto: null, logo: true }, false, 'Loja X')).toEqual({ texto: null, logo: false })
  expect(assinaturaDaArte({ texto: null, logo: false }, true, 'Loja X')).toEqual({ texto: null, logo: false })
})

// Canvas de mentira: guarda cada texto pintado com a caixa que ele ocupa.
function canvasFalso() {
  const textos = [], caixas = []
  const tamanho = (font) => Number(/([\d.]+)px/.exec(font)[1])
  const ctx = {
    font: '10px x', textAlign: 'left', textBaseline: 'alphabetic', fillStyle: '', strokeStyle: '', globalAlpha: 1, lineWidth: 1,
    measureText(s) { return { width: s.length * tamanho(this.font) * 0.6 } },
    fillText(s, x, y, max) {
      const tam = tamanho(this.font), w = Math.min(this.measureText(s).width, max ?? Infinity)
      const esq = this.textAlign === 'center' ? x - w / 2 : this.textAlign === 'right' ? x - w : x
      const topo = this.textBaseline === 'middle' ? y - tam / 2 : this.textBaseline === 'bottom' ? y - tam : y
      textos.push({ s, esq, dir: esq + w, topo, base: topo + tam })
    },
    save() {}, restore() {}, clearRect() {}, fillRect() {}, strokeRect() {}, beginPath() {}, rect() {},
    roundRect(x, y, w, h) { caixas.push({ esq: x, dir: x + w, topo: y, base: y + h }) },
    fill() {}, stroke() {}, arc() {}, drawImage() {}, createLinearGradient: () => ({ addColorStop() {} }),
  }
  return { ctx, textos, caixas }
}

test('desenharArte: nenhum texto sai da arte, em todos os estilos e formas, com textos longos', async () => {
  const { desenharArte } = await import('../../app/src/artes/desenho.js')
  const longo = 'Você já perdeu um dia inteiro de obra porque a ferramenta não deu conta do concreto? A gente sabe como isso atrasa tudo e encarece o serviço no fim do mês.'
  const palavra = 'Anticonstitucionalissimam' // 25 letras
  const pecas = {
    rotulo: 'FERRAGENS E MATERIAIS DE CONSTRUÇÃO SÃO JOÃO DA BOA VISTA', titulo: `${palavra} ${longo}`, gancho: `O ${palavra} ${longo}`, meio: longo + ' ' + longo, convite: longo,
    assinatura: { texto: '@lojadoteste', logo: false },
    fecho: { siga: `Siga @${palavra} para mais dicas de obra e reparo.`, salve: `Salve este post para ${longo}`, envie: `Envie este post para ${longo}` },
  }
  const formas = [
    { W: 1080, H: 1350, paginas: 1 }, { W: 1080, H: 1350, paginas: 5 }, { W: 1080, H: 1920, paginas: 1 }, { W: 720, H: 1280, paginas: 1, capaDeVideo: true },
  ]
  // (o estilo das ferragens tem o próprio teste, com todas as composições: artes-robusto.test.js)
  for (const look of Object.values(LOOKS).filter((l) => l !== LOOKS.robusto)) {
    for (const forma of formas) {
      for (let pagina = 1; pagina <= forma.paginas; pagina++) {
        const { ctx, textos, caixas } = canvasFalso()
        desenharArte(ctx, { pecas, look, cores: { cor1: '#1D4E89', cor2: '#FFFFFF' }, foto: null, logo: null, ...forma, pagina })
        expect(textos.length).toBeGreaterThan(0)
        for (const tx of [...textos, ...caixas]) {
          expect(tx.esq).toBeGreaterThanOrEqual(0)
          expect(tx.dir).toBeLessThanOrEqual(forma.W)
          expect(tx.topo).toBeGreaterThanOrEqual(0)
          expect(tx.base).toBeLessThanOrEqual(forma.H)
        }
      }
    }
  }
})

test('desenharArte: selo de preço aparece, risca o valor antigo e não sai da arte nem passa de 40% da largura', async () => {
  const { desenharArte } = await import('../../app/src/artes/desenho.js')
  const base = { rotulo: 'LOJA', titulo: 'Oferta da semana', gancho: 'Aproveite agora', meio: '', convite: '', assinatura: { texto: '@loja', logo: false } }
  const formas = [{ W: 1080, H: 1350, paginas: 1 }, { W: 1080, H: 1350, paginas: 5 }, { W: 1080, H: 1920, paginas: 1 }, { W: 720, H: 1280, paginas: 1, capaDeVideo: true }]
  for (const look of Object.values(LOOKS)) {
    for (const forma of formas) {
      for (const preco of [{ de: 'R$ 2.199', por: 'R$ 1.799' }, { de: null, por: 'R$ 1.999,90' }]) {
        const riscos = []
        const { ctx, textos, caixas } = canvasFalso()
        const fr = ctx.fillRect
        ctx.fillRect = (x, y, w, h) => { riscos.push({ x, y, w, h }); fr(x, y, w, h) }
        desenharArte(ctx, { pecas: { ...base, preco }, look, cores: { cor1: '#1D4E89', cor2: '#FFFFFF' }, foto: null, logo: null, ...forma, pagina: 1 })
        const valor = textos.find((x) => x.s === preco.por)
        expect(valor).toBeTruthy()
        expect(valor.dir - valor.esq).toBeLessThanOrEqual(forma.W * 0.4)
        if (preco.de) {
          const antigo = textos.find((x) => x.s === preco.de)
          expect(antigo).toBeTruthy()
          expect(riscos.some((r) => r.h < forma.W * 0.01 && r.y >= antigo.topo && r.y <= antigo.base && r.w > 0)).toBe(true)
        } else expect(textos.some((x) => x.s === 'R$ 2.199')).toBe(false)
        for (const tx of [...textos, ...caixas]) {
          expect(tx.esq).toBeGreaterThanOrEqual(0); expect(tx.dir).toBeLessThanOrEqual(forma.W)
          expect(tx.topo).toBeGreaterThanOrEqual(0); expect(tx.base).toBeLessThanOrEqual(forma.H)
        }
        const assin = textos.find((x) => x.s === '@loja')
        expect(valor.base).toBeLessThanOrEqual(assin.topo)
      }
    }
  }
  const { ctx, textos } = canvasFalso()
  desenharArte(ctx, { pecas: { ...base, preco: null }, look: LOOKS.varejo, cores: { cor1: '#1D4E89', cor2: '#FFFFFF' }, W: 1080, H: 1350 })
  expect(textos.some((x) => x.s.startsWith('R$'))).toBe(false)
})

test('encaixarTexto: linha mais larga que o máximo também conta como "não coube"', () => {
  const quebra = (t, tam) => quebrarLinhas(t, 20, (s) => s.length * tam / 10)
  const r = encaixarTexto('oi Anticonstitucionalissimam', {
    tamanho: 10, minimo: 5, alturaMax: 1000, quebra, altura: (n, tam) => n * tam,
    larguraMax: 20, largura: (s, tam) => s.length * tam / 10,
  })
  expect(r.tamanho).toBeLessThan(10)
  for (const l of r.linhas) expect(l.length * r.tamanho / 10).toBeLessThanOrEqual(20)
})

describe('arte do pacote no estilo agência (Turismo)', () => {
  const completo = {
    nome: 'Gramado', chamada: 'PACOTE EXCLUSIVO', dias: '6 dias', icones: ['aviao', 'hotel', 'transfer', 'refeicao'],
    linha: 'Hotel Fazenda Recanto das Hortênsias e Araucárias da Serra Gaúcha · 12/12 a 17/12 · Pensão completa',
    de: 'R$ 2.800', total: 'Total por pessoa: R$ 2.390 · taxas inclusas', caixa: { topo: 'A PARTIR DE', meio: '10X', valor: 'R$ 239' },
    pix: '5% OFF À VISTA NO PIX', contato: null, whatsapp: '(83) 99999-0000',
  }
  const contato = { ...completo, de: null, total: null, caixa: null, pix: null, contato: 'Condições especiais: fale com a loja' }
  const base = { rotulo: 'MALIBU', titulo: 'Título longo do post que não vai na arte do pacote', gancho: '', meio: '', convite: '', assinatura: { texto: '@malibu', logo: false } }
  const formas = [{ W: 1080, H: 1350, paginas: 1 }, { W: 1080, H: 1350, paginas: 5 }, { W: 1080, H: 1920, paginas: 1 }, { W: 720, H: 1280, paginas: 1, capaDeVideo: true }]

  for (const [nome, pacote, preco] of [['com preço', completo, { de: 'R$ 2.800', por: 'R$ 2.390' }], ['contato', contato, null]]) {
    test(`${nome}: tudo aparece e nada sai da arte, em todos os estilos e formas`, async () => {
      const { desenharArte } = await import('../../app/src/artes/desenho.js')
      for (const look of Object.values(LOOKS)) {
        for (const forma of formas) {
          const { ctx, textos, caixas } = canvasFalso()
          desenharArte(ctx, { pecas: { ...base, preco, pacote }, look, cores: { cor1: '#1D4E89', cor2: '#FFFFFF' }, foto: null, logo: null, ...forma, pagina: 1, arte: 'a1' })
          const tem = (s) => textos.some((x) => x.s.includes(s))
          expect(tem('GRAMADO')).toBe(true)
          expect(tem('6 dias')).toBe(true)
          expect(tem('PACOTE EXCLUSIVO')).toBe(true)
          expect(tem('Fale com a loja')).toBe(true)
          expect(tem('Título longo do post')).toBe(false)
          if (preco) {
            for (const s of ['A PARTIR DE', '10X', 'R$ 239', 'Total por pessoa', '5% OFF']) expect(tem(s)).toBe(true)
          } else {
            expect(tem('Condições especiais')).toBe(true)
            expect(textos.some((x) => x.s.startsWith('R$'))).toBe(false)
          }
          // a linha longa aparece inteira, em até 2 linhas
          const daLinha = textos.filter((x) => completo.linha.includes(x.s) && x.s.length > 8)
          expect(daLinha.length).toBeLessThanOrEqual(2)
          expect(daLinha.map((x) => x.s).join(' ')).toBe(completo.linha)
          for (const tx of [...textos, ...caixas]) {
            expect(tx.esq).toBeGreaterThanOrEqual(0); expect(tx.dir).toBeLessThanOrEqual(forma.W)
            expect(tx.topo).toBeGreaterThanOrEqual(0); expect(tx.base).toBeLessThanOrEqual(forma.H)
          }
          const assin = textos.find((x) => x.s === '@malibu')
          const whats = textos.find((x) => x.s.includes('Fale com a loja'))
          expect(whats.base).toBeLessThanOrEqual(assin.topo)
        }
      }
    })
  }
  test('pacote só com preço e sem WhatsApp: sem dias, ícones nem botão', async () => {
    const { desenharArte } = await import('../../app/src/artes/desenho.js')
    const { ctx, textos } = canvasFalso()
    const pacote = { ...completo, dias: null, icones: [], linha: null, whatsapp: null }
    desenharArte(ctx, { pecas: { ...base, preco: { de: null, por: 'R$ 99' }, pacote }, look: LOOKS.varejo, cores: { cor1: '#1D4E89', cor2: '#FFFFFF' }, W: 1080, H: 1350 })
    expect(textos.some((x) => x.s.includes('GRAMADO'))).toBe(true)
    expect(textos.some((x) => x.s.includes('Fale com a loja'))).toBe(false)
  })
})

describe('marca d\'água da logo (todos os ramos)', () => {
  const logo = { width: 600, height: 300 }
  const comLogo = () => {
    const c = canvasFalso()
    const desenhos = []
    for (const m of ['moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo', 'closePath', 'stroke', 'ellipse', 'setLineDash', 'translate', 'rotate', 'scale', 'clip', 'arcTo', 'strokeText']) c.ctx[m] ??= () => {}
    c.ctx.createRadialGradient ??= () => ({ addColorStop() {} })
    c.ctx.drawImage = (img, x, y, w, h) => { if (img === logo) desenhos.push({ x, y, w, h, alfa: c.ctx.globalAlpha }) }
    return { ...c, desenhos }
  }
  const pecas = (marcaDagua) => ({ rotulo: 'M', titulo: 'Título', gancho: 'Gancho', meio: '', convite: '', assinatura: { texto: '@malibu', logo: true } })
  const formas = [{ W: 1080, H: 1350 }, { W: 1080, H: 1920 }]

  test('arte comum e arte de família: logo pequena, transparente, no canto de baixo à direita', async () => {
    const { desenharArte } = await import('../../app/src/artes/desenho.js')
    for (const arte of [null, 'papel', 'arco', 'bilhete', 'cor', 'pergunta', 'horizonte', 'ondas', 'pedra', 'cartao', 'janela']) {
      for (const forma of formas) {
        const { ctx, desenhos } = comLogo()
        desenharArte(ctx, { pecas: pecas(true), look: LOOKS.varejo, cores: { cor1: '#1D4E89', cor2: '#FFFFFF' }, logo, ...forma, arte })
        // a logo é desenhada 2 vezes no mesmo lugar (sombra fininha e brilho)
        expect(desenhos.length).toBeGreaterThan(0)
        for (const o of desenhos) expect([o.x, o.y, o.w, o.h]).toEqual([desenhos[0].x, desenhos[0].y, desenhos[0].w, desenhos[0].h])
        const d = desenhos[0]
        expect(d.w).toBeLessThanOrEqual(forma.W * 0.16)
        expect(d.alfa).toBeLessThan(1)
        expect(d.x + d.w).toBeGreaterThan(forma.W * 0.85)
        expect(d.y + d.h).toBeGreaterThan(forma.H * 0.9)
      }
    }
  })
  test('arte do pacote: a logo também vira marca d\'água', async () => {
    const { desenharArte } = await import('../../app/src/artes/desenho.js')
    const pacote = { nome: 'Gramado', chamada: 'PACOTE EXCLUSIVO', dias: null, icones: [], linha: null, de: null, total: null, caixa: null, pix: null, contato: null, whatsapp: null }
    const { ctx, desenhos } = comLogo()
    desenharArte(ctx, { pecas: { ...pecas(true), preco: { de: null, por: 'R$ 99' }, pacote }, look: LOOKS.varejo, cores: { cor1: '#1D4E89', cor2: '#FFFFFF' }, logo, W: 1080, H: 1350 })
    expect(desenhos[0].w).toBeLessThanOrEqual(1080 * 0.16)
    expect(desenhos[0].alfa).toBeLessThan(1)
  })
})

test('carrossel com preço: o fecho (5/5) tem Siga, Salve e Envie e o convite (4/5) não repete esses pedidos', async () => {
  const { desenharArte } = await import('../../app/src/artes/desenho.js')
  const pecas = {
    rotulo: 'LOJA', titulo: 'Oferta da semana', gancho: 'Aproveite', meio: 'Meio', convite: 'Chame no WhatsApp. Salve este post e mande para uma amiga.',
    assinatura: { texto: '@loja', logo: false }, preco: { de: null, por: 'R$ 99' },
    fecho: { siga: 'Siga @loja para mais dicas de beleza.', salve: 'Salve para cuidar dos fios.', envie: 'Envie para uma amiga.' },
  }
  const pagina = (n) => {
    const { ctx, textos } = canvasFalso()
    desenharArte(ctx, { pecas, look: Object.values(LOOKS)[0], cores: { cor1: '#1D4E89', cor2: '#FFFFFF' }, foto: null, logo: null, W: 1080, H: 1350, paginas: 5, pagina: n })
    return textos.map((t) => t.s).join(' ')
  }
  expect(pagina(4)).toContain('WhatsApp')
  expect(pagina(4)).not.toMatch(/Salve|mande/)
  const fim = pagina(5)
  expect(fim.indexOf('Siga')).toBeGreaterThanOrEqual(0)
  expect(fim.indexOf('Siga')).toBeLessThan(fim.indexOf('Salve'))
  expect(fim.indexOf('Salve')).toBeLessThan(fim.indexOf('Envie'))
})
