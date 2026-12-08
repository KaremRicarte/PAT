// Modelos 17 (close de revista) e 34 (cor só no rosto) recortam o rosto: nunca com foto de costas, silhueta ou só mãos.
import { fotoSemRosto } from '../../app/src/artes/modelos/catalogo.js'
import { escolherModelos } from '../../app/src/artes/modelos/escolha.js'

test.each([
  ['Mulher de costas, sentada descalça na ponta de um deque.', true],
  ['Mulher de costas, em silhueta, caminhando no meio de uma estrada.', true],
  ['Silhueta de uma mulher contra o pôr do sol.', true],
  ['Close de uma mão estendendo uma rosa vermelha de caule longo.', true],
  ['Close das mãos segurando uma xícara.', true],
  ['Mesa de café com flores e um caderno aberto, sem pessoas.', true],
  ['Retrato em close de uma mulher sorrindo, olhando por cima do ombro para a câmera.', false],
  ['Mulher segura um buquê que cobre a parte de baixo do rosto e olha para a câmera.', false],
  ['', false], [null, false],
])('fotoSemRosto(%j) = %s', (d, esperado) => {
  expect(fotoSemRosto(d)).toBe(esperado)
})

const post = (i) => ({ id: `p${i}`, lugar: 'capa', tom: 'leve', pecas: { titulo: `Deixa a luz entrar agora ${i}x`, blocos: { meios: [] } } })

test('foto do post sem rosto: nunca m17 nem m34', () => {
  const seq = Array.from({ length: 300 }, (_, i) => ({ ...post(i), fotos: [{ path: `c${i}.jpg`, expressao: 'neutra', semRosto: true }] }))
  const ids = escolherModelos(seq, { nicho: 'autoestima feminina' }).filter(Boolean).map((x) => x.id)
  expect(ids.length).toBeGreaterThan(200)
  expect(ids).not.toContain('m17'); expect(ids).not.toContain('m34')
})

test('foto com rosto: m17 e m34 continuam aparecendo', () => {
  const seq = Array.from({ length: 300 }, (_, i) => ({ ...post(i), fotos: [{ path: `r${i}.jpg`, expressao: 'sorrindo' }] }))
  const ids = escolherModelos(seq, { nicho: 'autoestima feminina' }).filter(Boolean).map((x) => x.id)
  expect(ids).toContain('m17'); expect(ids).toContain('m34')
})
