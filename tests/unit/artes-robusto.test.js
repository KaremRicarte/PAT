// Estilo das lojas de ferragens (artes/robusto.js): o ramo ferramentas usa; as composições se revezam no feed sem
// repetir a vizinha; nenhum texto sai da arte em nenhuma composição, formato ou página.
import { contextoFalso, TelaFalsa } from './canvasFalso.js'
import { LOOKS, lookDoRamo, estiloDoRamo } from '../../app/src/artes/looks.js'

const { desenharArte } = await import('../../app/src/artes/desenho.js')
const { desenharRobusto, composicaoRobusta, variacaoRobustaDoIndice, variacaoRobusta, numeroDoTitulo, paletaRobusta, CAPAS_SEM_FOTO, CAPAS_COM_FOTO, INTERNAS } = await import('../../app/src/artes/robusto.js')

beforeAll(() => { globalThis.OffscreenCanvas = TelaFalsa })
afterAll(() => { delete globalThis.OffscreenCanvas })

const longo = 'Você já perdeu um dia inteiro de obra porque a ferramenta não deu conta do concreto? A gente sabe como isso atrasa tudo.'
const pecas = (titulo = `Anticonstitucionalissimam ${longo}`) => ({
  rotulo: 'FERRAGENS E MATERIAIS DE CONSTRUÇÃO SÃO JOÃO DA BOA VISTA', titulo, gancho: `O ${longo}`,
  blocos: { gancho: longo, meios: [longo, longo + ' ' + longo, 'Curto.'], convite: longo },
  assinatura: { texto: '@lojadoteste', logo: false },
  fecho: { siga: 'Siga @lojadoteste para mais dicas de obra e reparo.', salve: `Salve este post para ${longo}`, envie: `Envie este post para ${longo}` },
})
const cores = { cor1: '#F2A21B', cor2: '#151925' }
const FORMAS = [{ W: 1080, H: 1350 }, { W: 1080, H: 1920 }]
const fotoComum = { width: 800, height: 1000, recortada: false }
const fotoRecortada = { width: 600, height: 600, recortada: true }

// (a interrogação gigante é enfeite e sai cortada pela borda de propósito)
function dentro(textos, W, H, rotulo) {
  expect(textos.length, rotulo).toBeGreaterThan(0)
  for (const t of textos.filter((x) => x.s !== '?')) {
    expect(t.esq, `${rotulo}: ${t.s}`).toBeGreaterThanOrEqual(-0.5)
    expect(t.dir, `${rotulo}: ${t.s}`).toBeLessThanOrEqual(W + 0.5)
    expect(t.topo, `${rotulo}: ${t.s}`).toBeGreaterThanOrEqual(-0.5)
    expect(t.base, `${rotulo}: ${t.s}`).toBeLessThanOrEqual(H + 0.5)
  }
}

test('o ramo ferramentas usa o estilo robusto; os outros ramos não mudam', () => {
  expect(estiloDoRamo('ferramentas')).toBe('robusto')
  expect(lookDoRamo('ferramentas')).toBe(LOOKS.robusto)
  expect(lookDoRamo('turismo')).toBe(LOOKS.varejo)
  expect(lookDoRamo('marketing')).toBe(LOOKS.pat)
})

test('as cores vêm sempre da loja: o acento é a cor viva e o escuro a cor escura dela', () => {
  expect(paletaRobusta(cores)).toMatchObject({ acento: '#F2A21B', escuro: '#151925' })
  expect(paletaRobusta({ cor1: '#151925', cor2: '#F2A21B' })).toMatchObject({ acento: '#F2A21B', escuro: '#151925' })
  // sem cor viva ou sem cor escura: amarelo de obra e quase preto
  expect(paletaRobusta({ cor1: '#555555', cor2: '#666666' })).toMatchObject({ acento: '#F5B400', escuro: '#141414' })
})

test('a variação gira na grade: composição, fundo e lado diferentes da vizinha; o fundo também difere do de cima', () => {
  for (let i = 1; i < 40; i++) {
    const a = variacaoRobustaDoIndice(i - 1), b = variacaoRobustaDoIndice(i)
    expect(b.fundo).not.toBe(a.fundo)
    expect(b.lado).not.toBe(a.lado)
    expect(composicaoRobusta({ foto: null, pagina: 1, indice: i })).not.toBe(composicaoRobusta({ foto: null, pagina: 1, indice: i - 1 }))
    expect(composicaoRobusta({ foto: fotoComum, pagina: 1, indice: i })).not.toBe(composicaoRobusta({ foto: fotoComum, pagina: 1, indice: i - 1 }))
    if (i >= 3) expect(b.fundo).not.toBe(variacaoRobustaDoIndice(i - 3).fundo)
  }
})

test('todas as mídias do dia recebem a mesma variação (a do post principal do dia)', () => {
  const posts = [
    { id: 'f1', data: '2027-01-04', rede: 'instagram', tipo: 'feed', titulo: 'a', ordem: 1 },
    { id: 's1', data: '2027-01-04', rede: 'instagram', tipo: 'stories', titulo: 'b', ordem: 1 },
    { id: 'w1', data: '2027-01-04', rede: 'whatsapp', tipo: 'status', titulo: 'c', ordem: 1 },
    { id: 'f2', data: '2027-01-05', rede: 'instagram', tipo: 'feed', titulo: 'd', ordem: 1 },
  ]
  const v = variacaoRobusta(posts[0], posts)
  expect(variacaoRobusta(posts[1], posts)).toEqual(v)
  expect(variacaoRobusta(posts[2], posts)).toEqual(v)
  expect(variacaoRobusta(posts[3], posts)).not.toEqual(v)
})

test('composição: o título pode pedir número gigante ou interrogação; enquete, recorte e páginas de dentro', () => {
  expect(numeroDoTitulo('3 dicas para tirar a ferrugem')).toEqual(['3', 'dicas para tirar a ferrugem'])
  expect(numeroDoTitulo('Top 5 mais procurados')).toEqual(['5', 'mais procurados'])
  expect(numeroDoTitulo('Martelo: indispensável')).toBeNull()
  expect(composicaoRobusta({ foto: null, pagina: 1, indice: 1, titulo: '3 dicas para tirar a ferrugem' })).toBe('numero')
  expect(composicaoRobusta({ foto: null, pagina: 1, indice: 2, titulo: 'Qual usar?' })).toBe('pergunta')
  expect(composicaoRobusta({ foto: null, pagina: 1, indice: 1, titulo: 'Qual usar?' })).toBe(CAPAS_SEM_FOTO[1])
  expect(composicaoRobusta({ foto: fotoComum, pagina: 1, indice: 0, titulo: '3 dicas' })).toBe(CAPAS_COM_FOTO[0])
  expect(composicaoRobusta({ foto: fotoRecortada, pagina: 1, indice: 3 })).toBe('vitrine')
  expect(composicaoRobusta({ foto: fotoComum, enquete: true, pagina: 1 })).toBe('cunha')
  expect(composicaoRobusta({ foto: null, pagina: 2 })).toBe('interna')
})

test('nenhum texto sai da arte: todas as capas, com e sem foto, em todos os fundos e formatos', () => {
  const titulos = [`Anticonstitucionalissimam ${longo}`, '12 ferramentas que não podem faltar na sua caixa de ferramentas em casa', 'Disco de corte, desbaste ou lixa: qual usar quando o serviço aperta?', 'Curto']
  for (const { W, H } of FORMAS) {
    for (let i = 0; i < 18; i++) {
      for (const foto of [null, fotoComum, fotoRecortada]) {
        for (const titulo of titulos) {
          const { ctx, textos, pilha } = contextoFalso({ W, H })
          desenharRobusto(ctx, { pecas: pecas(titulo), cores, foto, W, H, variacao: variacaoRobustaDoIndice(i) })
          dentro(textos, W, H, `capa ${i} ${foto ? (foto.recortada ? 'recorte' : 'foto') : 'sem foto'} ${W}x${H} "${titulo.slice(0, 20)}"`)
          expect(pilha.length).toBe(0)
        }
      }
    }
  }
})

test('nenhum texto sai da arte: as páginas de dentro (4 estilos), o convite, o fecho e o story de enquete', () => {
  for (const estilo of INTERNAS) {
    for (let pagina = 2; pagina <= 6; pagina++) {
      const { ctx, textos } = contextoFalso()
      desenharRobusto(ctx, { pecas: pecas(), cores, W: 1080, H: 1350, pagina, paginas: 6, variacao: { ...variacaoRobustaDoIndice(pagina), interna: estilo } })
      dentro(textos, 1080, 1350, `${estilo} página ${pagina}`)
    }
  }
  for (let i = 0; i < 3; i++) {
    const { ctx, textos } = contextoFalso({ W: 1080, H: 1920 })
    desenharRobusto(ctx, { pecas: { ...pecas(), enquete: { pergunta: 'x', opcoes: ['a', 'b'] } }, cores, W: 1080, H: 1920, previa: true, variacao: variacaoRobustaDoIndice(i) })
    dentro(textos, 1080, 1920, `enquete ${i}`)
  }
})

test('desenharArte manda o ramo ferramentas para o estilo robusto; preço e pacote seguem a arte de sempre', () => {
  const { ctx, textos } = contextoFalso()
  desenharArte(ctx, { pecas: pecas('Ferramenta boa é a que não te deixa na mão.'), look: LOOKS.robusto, cores, W: 1080, H: 1350, variacao: variacaoRobustaDoIndice(0) })
  expect(textos.some((t) => t.font.includes('Montserrat'))).toBe(true)
  const preco = contextoFalso()
  desenharArte(preco.ctx, { pecas: { ...pecas('Oferta'), preco: { de: null, por: 'R$ 99,90' } }, look: LOOKS.robusto, cores, W: 1080, H: 1350 })
  expect(preco.textos.some((t) => t.s === 'R$ 99,90')).toBe(true)
})
