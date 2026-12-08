// Vídeo com legenda curta (abertura e convite): a frase do meio vem do post do feed do mesmo dia e da mesma ideia.
import { meioDoDia } from '../../app/src/artes/imagens.js'
import { momentoDaMontagem } from '../../app/src/artes/video.js'

const RAMO = { id: 'criadora', textOnly: true }
const negocio = { nome: 'Floresça', insta: 'floresca.voce', nicho: 'Autoestima feminina' }
const video = { id: 'v', data: '2026-12-23', tipo: 'video', rede: 'tiktok', ideia_id: 'i1', titulo: 'T', legenda: 'Abertura.\n\nSalva este post.' }
const feed = { id: 'f', data: '2026-12-23', tipo: 'feed', rede: 'instagram', ideia_id: 'i1', titulo: 'T',
  legenda: 'Abertura.\n\nA frase do meio.\n\nOutra.\n\nSalva este post.' }

test('pega a frase do meio do feed do mesmo dia e ideia', () => {
  expect(meioDoDia(video, { negocio, produtos: [], ramo: RAMO, posts: [video, feed] }, 'Abertura.')).toBe('A frase do meio.')
})
test('outro dia, outra ideia ou frase igual à abertura: nenhuma', () => {
  const ctx = (p) => ({ negocio, produtos: [], ramo: RAMO, posts: [video, p] })
  expect(meioDoDia(video, ctx({ ...feed, data: '2026-12-24' }), 'Abertura.')).toBe('')
  expect(meioDoDia(video, ctx({ ...feed, ideia_id: 'i2' }), 'Abertura.')).toBe('')
  expect(meioDoDia(video, ctx(feed), 'A frase do meio.')).toBe('')
})
test('a montagem continua com 4 partes de 3 s', () => {
  expect(momentoDaMontagem(4, 3).parte).toBe(1)
  expect(momentoDaMontagem(7, 3).parte).toBe(2)
})
