import { instalarFalsoDom } from './falsoDom.js'
instalarFalsoDom()
import { deveAvisar, ultimoDiaDoMes, janelaAvisoCota } from '../../app/src/cliente/avisoCota.js'

test('deveAvisar: esgotada e não visto neste mês', () => {
  expect(deveAvisar({ esgotada: true, visto: null, anoMes: '2026-12' })).toBe(true)
  expect(deveAvisar({ esgotada: true, visto: '2026-11', anoMes: '2026-12' })).toBe(true)
  expect(deveAvisar({ esgotada: true, visto: '2026-12', anoMes: '2026-12' })).toBe(false)
  expect(deveAvisar({ esgotada: false, visto: null, anoMes: '2026-12' })).toBe(false)
  expect(deveAvisar({ esgotada: false, visto: '2026-12', anoMes: '2026-12' })).toBe(false)
})

test('ultimoDiaDoMes: 2026-12 → 31/12; 2027-02 → 28/02', () => {
  expect(ultimoDiaDoMes('2026-12')).toBe('31/12')
  expect(ultimoDiaDoMes('2027-02')).toBe('28/02')
})

test('janela tem o texto da spec com o nicho e o link do WhatsApp', () => {
  const j = janelaAvisoCota({ nicho: 'Turismo', aoFechar: () => {} })
  expect(j.textContent).toContain('Você usou toda a IA do mês.')
  expect(j.textContent).toContain('feitos sob medida para Turismo.')
  expect(j.textContent).toContain('No dia 1º, a IA volta com tudo.')
  const a = j.querySelector('a')
  expect(a.getAttribute('href').startsWith('https://wa.me/5561981270063?text=')).toBe(true)
  expect(a.target).toBe('_blank')
  expect(a.rel).toBe('noopener')
})

test('"Entendi" fecha a janela e avisa', () => {
  let fechou = 0
  const j = janelaAvisoCota({ nicho: 'Turismo', aoFechar: () => { fechou++ } })
  j.querySelector('button').click()
  expect(fechou).toBe(1)
})
