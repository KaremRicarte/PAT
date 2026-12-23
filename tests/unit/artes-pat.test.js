// Estilo exclusivo do perfil do PAT (ramo marketing): só o ramo marketing usa; os outros ramos não mudam.
import { contextoFalso, TelaFalsa } from './canvasFalso.js'
import { LOOKS, lookDoRamo, estiloDoRamo } from '../../app/src/artes/looks.js'

const { desenharArte } = await import('../../app/src/artes/desenho.js')
const { escolhaDoPat, paletaDoFundo, PAT, FONTE_PAT } = await import('../../app/src/artes/pat.js')
const { modelosDoPost } = await import('../../app/src/artes/comFoto.js')

beforeAll(() => { globalThis.OffscreenCanvas = TelaFalsa })
afterAll(() => { delete globalThis.OffscreenCanvas })

const pecas = (extra = {}) => ({
  rotulo: 'PAT – PRESENÇA ATIVA', titulo: 'Seu negócio merece ser lembrado.', gancho: 'Deixe os posts do mês com o PAT.',
  meio: '', convite: '', enquete: false, ocasiao: null, preco: null, assinatura: { texto: null, logo: false },
  blocos: { gancho: 'Postar de vez em quando não é estratégia.', meios: ['Um.', 'Dois.'], convite: 'Conheça o PAT.' },
  fecho: { siga: 'Siga @pat', salve: 'Salve este post', envie: 'Envie para alguém' }, ...extra,
})
const cores = { cor1: '#87F106', cor2: '#0A0A0A' }

function desenhar(opcoes) {
  const W = 1080, H = opcoes.H ?? 1350
  const { ctx, textos } = contextoFalso({ W, H })
  desenharArte(ctx, { look: lookDoRamo('marketing'), cores, W, H, ...opcoes })
  return textos
}

test('só o ramo marketing usa o estilo do PAT; os outros ramos ficam como estavam', () => {
  expect(estiloDoRamo('marketing')).toBe('pat')
  expect(lookDoRamo('marketing')).toBe(LOOKS.pat)
  expect(lookDoRamo('ferramentas')).toBe(LOOKS.robusto)
  expect(lookDoRamo('criadora')).toBe(LOOKS.varejo)
  expect(lookDoRamo('beleza')).toBe(LOOKS.elegante)
})

test('escolhaDoPat: recorte com foto sem fundo, cena com foto comum, sem foto e páginas de dentro', () => {
  const foto = {}
  expect(escolhaDoPat({ titulo: 'a', foto, recortada: true }).composicao).toBe('recorte')
  expect(escolhaDoPat({ titulo: 'a', foto, recortada: true }).fundo).toBe('claro')
  expect(escolhaDoPat({ titulo: 'a', foto, recortada: false }).composicao).toBe('cena')
  expect(escolhaDoPat({ titulo: 'a', foto: null }).composicao).toBe('semFoto')
  expect(escolhaDoPat({ titulo: 'a', foto: null, pagina: 3 }).composicao).toBe('interna')
  // o mesmo título dá sempre o mesmo fundo; títulos diferentes usam os três fundos
  expect(escolhaDoPat({ titulo: 'x' })).toEqual(escolhaDoPat({ titulo: 'x' }))
  const fundos = new Set(Array.from({ length: 40 }, (_, i) => escolhaDoPat({ titulo: `t${i}` }).fundo))
  expect([...fundos].sort()).toEqual(['claro', 'escuro', 'verde'])
})

test('paletaDoFundo: verde nunca vira cor de texto em fundo claro (tarja verde com texto preto)', () => {
  expect(paletaDoFundo('claro')).toMatchObject({ destaque: 'tarja', tarja: PAT.verde, corDestaque: PAT.preto })
  expect(paletaDoFundo('escuro')).toMatchObject({ destaque: 'cor', corDestaque: PAT.verde, tinta: '#FFFFFF' })
  expect(paletaDoFundo('verde')).toMatchObject({ tarja: '#FFFFFF', tinta: PAT.preto })
})

test('arte única do PAT: título e apoio na Plus Jakarta Sans; o nome no alto quando não há logo', () => {
  const textos = desenhar({ pecas: pecas() })
  const tudo = textos.map((t) => t.s).join(' ')
  expect(tudo).toContain('lembrado.')
  expect(tudo).toContain('Deixe os posts do mês com o PAT.')
  expect(tudo).toContain('PAT – PRESENÇA ATIVA')
  expect(textos.every((t) => t.font.includes('Plus Jakarta Sans'))).toBe(true)
  expect(FONTE_PAT).toContain('Plus Jakarta Sans')
})

test('carrossel do PAT: cada página leva o seu texto, a numeração e o fecho com Siga, Salve e Envie', () => {
  const p = pecas()
  const pagina = (n) => desenhar({ pecas: p, pagina: n, paginas: 6 }).map((t) => t.s).join(' ')
  expect(pagina(1)).toContain('Arraste')
  expect(pagina(2)).toContain('estratégia.')
  expect(pagina(2)).toContain('2/6')
  expect(pagina(3)).toContain('Um.')
  expect(pagina(4)).toContain('Dois.')
  expect(pagina(5)).toContain('Conheça o PAT.')
  expect(pagina(6)).toContain('Siga @pat')
  expect(pagina(6)).toContain('Envie para alguém')
})

test('post com preço do PAT segue a composição de preço de sempre', () => {
  const textos = desenhar({ pecas: pecas({ preco: { por: 'R$ 99', de: null } }) })
  expect(textos.some((t) => t.s.includes('R$ 99'))).toBe(true)
})

test('perfil do PAT não usa os modelos com foto dos outros ramos', () => {
  const post = { id: 'p1', tipo: 'feed', formato: 'arte', titulo: 't', legenda: 'a', foto_path: 'x.png' }
  const r = modelosDoPost(post, { negocio: {}, produtos: [], ramo: { id: 'marketing' }, fotosInfo: [], posts: [post] }, 1)
  expect(r).toEqual([null])
})

test('foto recortada (com transparência) sobe em PNG para não perder o recorte; as outras seguem em JPG', async () => {
  const { tipoDoEnvio } = await import('../../app/src/cliente/negocio.js')
  expect(tipoDoEnvio('image/jpeg', true)).toBe('image/png')
  expect(tipoDoEnvio('image/jpeg', false)).toBe('image/jpeg')
  expect(tipoDoEnvio('image/png', false)).toBe('image/png') // logo já vai em PNG
})

test('story de enquete do PAT: a pergunta é o título (sem apoio) e termina acima do espaço do adesivo', () => {
  const H = 1920, u = 10.8
  const textos = desenhar({ pecas: pecas({ titulo: 'Você planeja seus posts ou decide o que postar na hora?', enquete: true }), H })
  const tudo = textos.map((t) => t.s).join(' ')
  expect(tudo).toContain('hora?')
  expect(tudo).not.toContain('Deixe os posts do mês com o PAT.')
  const limite = H - 20 * u - H * 0.22 - 8 * u // espacoDoAdesivo().y - 8u (sem a seta)
  expect(Math.max(...textos.filter((t) => t.s !== 'PAT – PRESENÇA ATIVA').map((t) => t.base))).toBeLessThan(limite)
})

test('variacoesDoPat: nenhum post repete a forma dos 3 anteriores nem o fundo do vizinho; as 5 formas aparecem', async () => {
  const { variacoesDoPat, FORMAS } = await import('../../app/src/artes/pat.js')
  const seq = Array.from({ length: 30 }, (_, i) => ({ id: `p${i}`, titulo: `Post ${i}` }))
  const v = variacoesDoPat(seq)
  v.forEach((x, i) => {
    for (let j = Math.max(0, i - 3); j < i; j++) expect(x.forma).not.toBe(v[j].forma)
    if (i) expect(x.fundo).not.toBe(v[i - 1].fundo)
  })
  expect(new Set(v.map((x) => x.forma)).size).toBe(FORMAS.length)
  expect(variacoesDoPat(seq)).toEqual(v) // mesma sequência, mesma escolha
})

test('variacaoDoPost: todas as mídias do dia com a mesma forma, lado e fundo', async () => {
  const { variacaoDoPost } = await import('../../app/src/artes/pat.js')
  const midias = [['instagram', 'feed'], ['facebook', 'feed'], ['instagram', 'stories'], ['tiktok', 'video'], ['whatsapp', 'status']]
  const mes = Array.from({ length: 10 }, (_, d) => midias.map(([rede, tipo], k) => ({
    id: `${d}-${k}`, rede, tipo, titulo: `Post ${d} ${tipo}`, data: `2026-12-${String(d + 1).padStart(2, '0')}`, ordem: d * 5 + k,
  }))).flat()
  for (let d = 0; d < 10; d++) {
    const doDia = mes.filter((p) => p.data === `2026-12-${String(d + 1).padStart(2, '0')}`).map((p) => variacaoDoPost(p, mes))
    doDia.forEach((v) => expect(v).toEqual(doDia[0]))
  }
})
