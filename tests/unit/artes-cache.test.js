import { vi, beforeEach, afterEach } from 'vitest'
import { carregarImagem, esquecerImagem, limparImagens, prenderImagens, desenharPaginas } from '../../app/src/artes/imagens.js'

const desenhadas = []
vi.mock('../../app/src/artes/desenho.js', async (original) => ({ ...(await original()), desenharArte: (ctx, op) => { desenhadas.push(op) } }))

const supabase = {
  storage: { from: () => ({ createSignedUrl: async (path) => ({ data: { signedUrl: `https://x/${path}` }, error: null }) }) },
}
let criadas

beforeEach(() => {
  criadas = []
  vi.stubGlobal('fetch', async () => ({ ok: true, blob: async () => ({}) }))
  vi.stubGlobal('createImageBitmap', async () => { const b = { close: vi.fn() }; criadas.push(b); return b })
})
afterEach(() => { limparImagens(); vi.unstubAllGlobals() })

const carregarVarias = async (n, de = 1) => { for (let i = de; i < de + n; i++) await carregarImagem(supabase, `p${i}`) }

test('guarda a imagem: a segunda chamada do mesmo path não baixa de novo', async () => {
  const a = await carregarImagem(supabase, 'p1')
  expect(await carregarImagem(supabase, 'p1')).toBe(a)
  expect(criadas).toHaveLength(1)
})

test('o 13º path tira o mais antigo do cache e fecha o bitmap dele', async () => {
  await carregarVarias(12)
  expect(criadas.every((b) => !b.close.mock.calls.length)).toBe(true)
  await carregarImagem(supabase, 'p13')
  expect(criadas[0].close).toHaveBeenCalledTimes(1)
  expect(criadas.slice(1).every((b) => !b.close.mock.calls.length)).toBe(true)
  await carregarImagem(supabase, 'p1') // saiu: baixa de novo
  expect(criadas).toHaveLength(14)
})

test('usar uma imagem a põe no fim da fila', async () => {
  await carregarVarias(12)
  await carregarImagem(supabase, 'p1')
  await carregarImagem(supabase, 'p13')
  expect(criadas[0].close).not.toHaveBeenCalled()
  expect(criadas[1].close).toHaveBeenCalledTimes(1)
})

test('imagem presa (em uso) não sai do cache nem é fechada', async () => {
  const soltar = prenderImagens(['p1'])
  await carregarVarias(13)
  expect(criadas[0].close).not.toHaveBeenCalled()
  expect(criadas[1].close).toHaveBeenCalledTimes(1)
  soltar()
})

test('esquecerImagem fecha o bitmap; se estiver preso, fecha só ao soltar', async () => {
  await carregarImagem(supabase, 'p1')
  esquecerImagem('p1')
  expect(criadas[0].close).toHaveBeenCalledTimes(1)

  const soltar = prenderImagens(['p2'])
  await carregarImagem(supabase, 'p2')
  esquecerImagem('p2')
  expect(criadas[1].close).not.toHaveBeenCalled()
  soltar()
  expect(criadas[1].close).toHaveBeenCalledTimes(1)
  await carregarImagem(supabase, 'p2')
  expect(criadas).toHaveLength(3)
})

test('limparImagens fecha tudo e esvazia o cache', async () => {
  await carregarVarias(3)
  limparImagens()
  expect(criadas.every((b) => b.close.mock.calls.length === 1)).toBe(true)
  await carregarImagem(supabase, 'p1')
  expect(criadas).toHaveLength(4)
})

test('falha ao carregar devolve null e não fica guardada', async () => {
  vi.stubGlobal('createImageBitmap', async () => { throw new Error('ruim') })
  expect(await carregarImagem(supabase, 'p1')).toBeNull()
  vi.stubGlobal('createImageBitmap', async () => { const b = { close: vi.fn() }; criadas.push(b); return b })
  expect(await carregarImagem(supabase, 'p1')).not.toBeNull()
})

// Task 7: as fotos extras dos modelos (2–4 fotos) ficam presas só enquanto a arte é desenhada; depois, soltas.
describe('fotos extras dos modelos com foto', () => {
  beforeEach(() => {
    desenhadas.length = 0
    vi.stubGlobal('document', {
      createElement: () => ({ width: 0, height: 0, getContext: () => ({}), toBlob: (cb) => cb({}) }),
      fonts: { load: async () => {} },
    })
  })

  test('desenharPaginas carrega as fotos do modelo, prende durante o desenho e solta depois', async () => {
    {
      const banco = Array.from({ length: 6 }, (_, i) => `u1/banco/f${i}.jpg`)
      const fotosInfo = new Map(banco.map((p, i) => [p, { serve: true, expressao: ['sorrindo', 'seria', 'neutra'][i % 3], origem: 'banco', nicho: 'autoestima feminina' }]))
      const negocio = { nome: 'Ateliê', insta: 'atelie', assinatura: 'insta', cor1: '#9E3B55', cor2: '#FBEDE6', nicho: 'Autoestima feminina' }
      const ramo = { id: 'criadora', textOnly: true }
      // um mês com muitos posts: pelo menos um deles sai num modelo de 2+ fotos
      const posts = Array.from({ length: 24 }, (_, i) => ({
        id: `p${i}`, data: `2026-12-${String(i + 1).padStart(2, '0')}`, ordem: 0, rede: 'instagram', tipo: 'feed', formato: 'arte',
        titulo: 'Você não precisa estar pronta para começar', legenda: 'Antes eu me escondia.\n\nHoje eu apareço.\n\nMe conta.',
        tom: 'leve', foto_path: banco[i % 6],
      }))
      let multi = null
      for (const post of posts) {
        desenhadas.length = 0
        const telas = await desenharPaginas(supabase, post, { negocio, produtos: [], ramo, fotosInfo, posts })
        expect(telas).toHaveLength(1)
        const m = desenhadas[0].modelos?.[0]
        expect(m).toBeTruthy()
        expect(m.fotos.every(Boolean)).toBe(true)
        if (m.fotos.length > 1) { multi = m; break }
      }
      expect(multi).not.toBeNull()
      // soltas: enchendo o cache com outras imagens, as do modelo saem e são fechadas
      await carregarVarias(13, 100)
      for (const b of multi.fotos) expect(b.close).toHaveBeenCalled()
    }
  })
})
