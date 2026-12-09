import { numeroDaVersao, rotuloDaVersao } from '../../app/src/versao.js'

test('numeroDaVersao: dia.mês de Brasília e a contagem do dia', () => {
  expect(numeroDaVersao('2026-12-09T12:44:10.541Z', null)).toBe('v9.12.1')
  expect(numeroDaVersao('2026-12-09T15:00:00.000Z', { numero: 'v9.12.1' })).toBe('v9.12.2')
  expect(numeroDaVersao('2026-12-09T15:00:00.000Z', { numero: 'v9.12.11' })).toBe('v9.12.12')
  // outro dia no ar, sem número (versão antiga) ou número estranho: começa em 1
  expect(numeroDaVersao('2026-12-10T12:00:00.000Z', { numero: 'v9.12.4' })).toBe('v10.12.1')
  expect(numeroDaVersao('2026-12-09T15:00:00.000Z', { versao: '2026-12-09T12:44:10.541Z' })).toBe('v9.12.1')
  expect(numeroDaVersao('2026-12-09T15:00:00.000Z', { numero: 'v9.12.x' })).toBe('v9.12.1')
  // 1h da manhã em UTC ainda é o dia anterior em Brasília
  expect(numeroDaVersao('2026-12-10T01:00:00.000Z', null)).toBe('v9.12.1')
  expect(numeroDaVersao('não é data', null)).toBeNull()
})

test('rotuloDaVersao', () => {
  expect(rotuloDaVersao('v9.12.1')).toBe('v9.12.1')
  expect(rotuloDaVersao(null)).toBeNull()
})
