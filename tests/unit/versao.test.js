import { rotuloDaVersao } from '../../app/src/versao.js'

test('rotuloDaVersao: dia/mês e hora de Brasília', () => {
  expect(rotuloDaVersao('2026-12-09T12:44:10.541Z')).toBe('versão 09/12 09:44')
  expect(rotuloDaVersao('2026-12-10T02:05:00.000Z')).toBe('versão 09/12 23:05')
  expect(rotuloDaVersao(null)).toBeNull()
  expect(rotuloDaVersao('não é data')).toBeNull()
})
