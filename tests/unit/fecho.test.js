import { fraseDoFecho } from '../../app/src/artes/fecho.js'

test('turismo: post de bagagem fala da mala', () => {
  const f = fraseDoFecho({ titulo: 'Mala pronta para dezembro? Antes de fechar, confira o peso', legenda: 'x' }, 'turismo')
  expect(f).toMatch(/arrumar a mala/)
  expect(f).toMatch(/quem vai embarcar com você/)
})

test('o assunto também sai do começo da legenda quando o título não diz', () => {
  const f = fraseDoFecho({ titulo: 'Antes de sair de casa', legenda: 'Separe o passaporte e o visto.\n\nResto.' }, 'turismo')
  expect(f).toMatch(/documento/)
})

test('beleza: post de cabelo fala dos fios', () => {
  expect(fraseDoFecho({ titulo: 'Hidratação: de quanto em quanto tempo?', legenda: '' }, 'beleza')).toMatch(/fios/)
})

test('sem assunto conhecido: a frase do ramo; ramo sem frase: a geral', () => {
  expect(fraseDoFecho({ titulo: 'Nossa equipe', legenda: '' }, 'turismo')).toMatch(/próxima viagem/)
  expect(fraseDoFecho({ titulo: 'Nossa equipe', legenda: '' }, 'outro')).toMatch(/quem precisa saber disso/)
})

test('a forma da frase varia entre posts e é sempre a mesma para o mesmo post', () => {
  const titulos = ['Mala A', 'Mala B', 'Mala C', 'Mala D', 'Mala E', 'Mala F']
  const frases = new Set(titulos.map((titulo) => fraseDoFecho({ titulo, legenda: '' }, 'turismo')))
  expect(frases.size).toBeGreaterThan(1)
  expect(fraseDoFecho({ titulo: 'Mala A' }, 'turismo')).toBe(fraseDoFecho({ titulo: 'Mala A' }, 'turismo'))
})

test('nunca a frase antiga e repetitiva', () => {
  expect(fraseDoFecho({ titulo: 'Qualquer', legenda: '' }, 'beleza')).not.toMatch(/ver de novo depois/)
})

import { nomeNoAlto } from '../../app/src/artes/texto.js'

test('o nome do negócio aparece uma vez só: com logo ou com o nome na assinatura, sai do alto', () => {
  expect(nomeNoAlto('MALIBU TURISMO', { texto: null, logo: true }, 'Malibu Turismo')).toBe('')
  expect(nomeNoAlto('MALIBU TURISMO', { texto: '@malibu', logo: true }, 'Malibu Turismo')).toBe('')
  expect(nomeNoAlto('MALIBU TURISMO', { texto: 'Malibu Turismo', logo: false }, 'Malibu Turismo')).toBe('')
  expect(nomeNoAlto('MALIBU TURISMO', { texto: '@malibu', logo: false }, 'Malibu Turismo')).toBe('MALIBU TURISMO')
})
