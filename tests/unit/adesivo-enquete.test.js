// Story de enquete sem enquete desenhada: a arte deixa um espaço livre para o adesivo do Instagram.
import { vi } from 'vitest'
import { contextoFalso, TelaFalsa, fotoFalsa } from './canvasFalso.js'
import { LOOKS } from '../../app/src/artes/looks.js'
import { t } from '../../app/src/textos.js'

const { desenharArte } = await import('../../app/src/artes/desenho.js')
const { espacoDoAdesivo } = await import('../../app/src/artes/adesivo.js')

beforeAll(() => { globalThis.OffscreenCanvas = TelaFalsa })
afterAll(() => { delete globalThis.OffscreenCanvas })

const FORMA = { W: 1080, H: 1920 }
const PERGUNTA = 'Você já se deu um abraço de verdade hoje?'
const base = (extra = {}) => ({
  rotulo: 'ATELIÊ', titulo: PERGUNTA, gancho: '', meio: 'Enquete: Sim, muito / Ainda não', convite: '', enquete: true,
  assinatura: { texto: '@clientedoteste', logo: false }, ...extra,
})
const COR = { cor1: '#9E3B55', cor2: '#FBEDE6' }

function desenhar({ pecas = base(), previa = false, foto = null, arte = null, modelos = null, forma = FORMA } = {}) {
  const { ctx, textos, ops } = contextoFalso(forma)
  const tracos = []
  ctx.setLineDash = (v) => tracos.push(v)
  TelaFalsa.criadas.length = 0
  desenharArte(ctx, { pecas, look: LOOKS.elegante, cores: COR, foto, W: forma.W, H: forma.H, arte, modelos, nicho: null, previa })
  return { textos: textos.map((x) => x.s), ops, tracos }
}
const comTraco = (r) => r.tracos.some((v) => Array.isArray(v) && v.length > 0)

const CAMINHOS = {
  'modelo m26 (foto)': (p) => ({ foto: fotoFalsa(), modelos: [{ id: 'm26', fotos: [fotoFalsa()] }], arte: 'papel', ...p }),
  'família sem foto': (p) => ({ arte: 'papel', ...p }),
  'família com foto': (p) => ({ foto: fotoFalsa(), arte: 'cor', ...p }),
  'arte única (sem família)': (p) => p,
}

describe('espacoDoAdesivo', () => {
  test('faixa centrada, ~72% da largura e ~22% da altura, acima da assinatura', () => {
    const e = espacoDoAdesivo({ W: 1080, H: 1920, u: 10.8 })
    expect(e.w).toBeCloseTo(1080 * 0.72, 0)
    expect(e.h).toBeCloseTo(1920 * 0.22, 0)
    expect(e.x + e.w / 2).toBeCloseTo(540, 0)
    expect(e.y + e.h).toBeLessThan(1920 - 9.5 * 10.8) // acima da assinatura
    expect(e.y).toBeGreaterThan(1920 * 0.5) // no terço de baixo
  })
})

describe.each(Object.keys(CAMINHOS))('story de enquete: %s', (nome) => {
  const op = (p = {}) => CAMINHOS[nome](p)
  test('sem a pergunta, sem "Vote na enquete" e sem opções; fica a assinatura', () => {
    const r = desenhar(op())
    const s = r.textos.join(' ')
    expect(s).not.toContain('abraço')
    expect(s).not.toContain('Vote na enquete')
    expect(r.textos).toContain('@clientedoteste')
  })
  test('com previa: contorno tracejado e o texto do espaço; sem previa: nada disso', () => {
    const com = desenhar(op({ previa: true }))
    expect(comTraco(com)).toBe(true)
    expect(com.textos).toContain(t('arte.enquete.espaco'))
    const sem = desenhar(op({ previa: false }))
    expect(comTraco(sem)).toBe(false)
    expect(sem.textos).not.toContain(t('arte.enquete.espaco'))
  })
  test('o texto do espaço fica dentro do espaço do adesivo', () => {
    const { ctx, textos } = contextoFalso(FORMA)
    ctx.setLineDash = () => {}
    const { W, H } = FORMA
    desenharArte(ctx, { ...op({ previa: true }), pecas: base(), look: LOOKS.elegante, cores: COR, W, H, nicho: null })
    const e = espacoDoAdesivo({ W, H, u: W / 100 })
    const cx = textos.find((x) => x.s === t('arte.enquete.espaco'))
    expect(cx.esq).toBeGreaterThanOrEqual(e.x)
    expect(cx.dir).toBeLessThanOrEqual(e.x + e.w)
    expect(cx.topo).toBeGreaterThanOrEqual(e.y)
    expect(cx.base).toBeLessThanOrEqual(e.y + e.h)
  })
})

describe('story sem enquete e status continuam como antes', () => {
  test('story sem enquete desenha o título e não o espaço do adesivo', () => {
    const r = desenhar({ pecas: base({ enquete: false, gancho: '' }), previa: true })
    expect(r.textos.join(' ')).toContain('abraço')
    expect(r.textos).not.toContain(t('arte.enquete.espaco'))
    expect(comTraco(r)).toBe(false)
  })
  test('status do WhatsApp (arte única vertical sem enquete) desenha o título', () => {
    const r = desenhar({ pecas: base({ enquete: false }), forma: { W: 720, H: 1280 }, previa: true })
    expect(r.textos.join(' ')).toContain('abraço')
    expect(comTraco(r)).toBe(false)
  })
})

test('arquivos: story de enquete regera (nunca lê as telas); feed usa as telas', async () => {
  const { fonteDosArquivos, blobsDosArquivos } = await import('../../app/src/artes/imagens.js')
  const enq = { rede: 'instagram', tipo: 'stories', titulo: 'Pergunta?', legenda: 'Pergunta?\n\nEnquete: a / b' }
  const feed = { rede: 'instagram', tipo: 'feed', titulo: 'x', legenda: 'Enquete: a / b' }
  expect(fonteDosArquivos(enq)).toBe('regerar')
  expect(fonteDosArquivos(feed)).toBe('tela')
  const chamadas = []
  const regerar = async () => { chamadas.push('regerar'); return ['limpo'] }
  const png = async (c) => { chamadas.push(`png:${c}`); return `blob-${c}` }
  expect(await blobsDosArquivos(enq, ['tela1', 'tela2'], { regerar, png })).toEqual(['limpo'])
  expect(chamadas).toEqual(['regerar'])
  chamadas.length = 0
  expect(await blobsDosArquivos(feed, ['tela1', 'tela2'], { regerar, png })).toEqual(['blob-tela1', 'blob-tela2'])
  expect(chamadas).toEqual(['png:tela1', 'png:tela2'])
})

test('o arquivo do story de enquete é desenhado de novo, sem o contorno da tela', async () => {
  const { telaServeDeArquivo } = await import('../../app/src/artes/imagens.js')
  expect(telaServeDeArquivo({ rede: 'instagram', tipo: 'stories', titulo: 'Pergunta?', legenda: 'Pergunta?\n\nEnquete: a / b' })).toBe(false)
  expect(telaServeDeArquivo({ rede: 'instagram', tipo: 'stories', legenda: 'Só um story' })).toBe(true)
  expect(telaServeDeArquivo({ tipo: 'feed', legenda: 'Enquete: a / b' })).toBe(true)
})

test('a pílula escura atrás do aviso só existe com previa', () => {
  const pilula = (r) => r.ops.filter((o) => o.op === 'fill').length
  for (const nome of Object.keys(CAMINHOS)) {
    const com = desenhar(CAMINHOS[nome]({ previa: true })), sem = desenhar(CAMINHOS[nome]({ previa: false }))
    expect(pilula(com), nome).toBeGreaterThan(pilula(sem))
    expect(com.textos.filter((x) => x === t('arte.enquete.espaco'))).toHaveLength(1)
  }
})
