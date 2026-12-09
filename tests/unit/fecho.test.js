import { fraseDoFecho } from '../../app/src/artes/fecho.js'

// O fecho tem uma linha para cada ação: Siga, Salve e Envie (sem Instagram, só Salve e Envie).
const MALA = { titulo: 'Mala pronta para dezembro? Antes de fechar, confira o peso', legenda: 'x' }

test('três linhas, nesta ordem: Siga, Salve, Envie, falando do assunto do post', () => {
  const f = fraseDoFecho(MALA, 'turismo', '@Malibu.turismo')
  expect(Object.keys(f)).toEqual(['siga', 'salve', 'envie'])
  expect(f.siga).toBe('Siga @Malibu.turismo para mais dicas de viagem.')
  expect(f.salve).toMatch(/^Salve .*arrumar a mala sem surpresa no aeroporto\.$/)
  expect(f.envie).toMatch(/^Envie .*quem vai embarcar com você\.$/)
})

test('o Siga leva um "@" só, com ou sem arroba no cadastro', () => {
  expect(fraseDoFecho(MALA, 'turismo', 'Malibu.turismo').siga).toBe('Siga @Malibu.turismo para mais dicas de viagem.')
  expect(fraseDoFecho(MALA, 'turismo', ' @@Malibu.turismo ').siga).toBe('Siga @Malibu.turismo para mais dicas de viagem.')
})

test('sem Instagram: só Salve e Envie', () => {
  for (const insta of [null, undefined, '', '  ', '@']) {
    const f = fraseDoFecho(MALA, 'turismo', insta)
    expect(f.siga).toBeNull()
    expect(f.salve).toMatch(/^Salve/)
    expect(f.envie).toMatch(/^Envie/)
  }
})

test('o assunto do Siga muda com o ramo', () => {
  const siga = (ramo) => fraseDoFecho({ titulo: 'Nossa equipe' }, ramo, '@x').siga
  expect(siga('turismo')).toBe('Siga @x para mais dicas de viagem.')
  expect(siga('beleza')).toBe('Siga @x para mais dicas de beleza.')
  expect(siga('advocacia')).toBe('Siga @x para mais informação sobre os seus direitos.')
  expect(siga('psicologia')).toBe('Siga @x para mais conteúdos sobre saúde emocional.')
  expect(siga('ferramentas')).toBe('Siga @x para mais dicas de obra e reparo.')
  expect(siga('outro')).toBe('Siga @x para mais conteúdos como este.')
})

test('cada frase fala só da sua ação', () => {
  const titulos = ['Mala A', 'Mala B', 'Mala C', 'Passaporte', 'Seguro', 'Nossa equipe', 'Praia linda']
  for (const ramo of ['turismo', 'beleza', 'advocacia', 'psicologia', 'ferramentas', 'outro']) {
    for (const titulo of titulos) {
      const f = fraseDoFecho({ titulo, legenda: '' }, ramo, '@x')
      expect(f.siga).not.toMatch(/salv|guard|envi|mand|compartilh|marqu/i)
      expect(f.salve).not.toMatch(/\bsig|envi|mand|compartilh|marqu/i)
      expect(f.envie).not.toMatch(/\bsig|salv|guard/i)
    }
  }
})

test('turismo: post de bagagem fala da mala', () => {
  const f = fraseDoFecho(MALA, 'turismo')
  expect(f.salve).toMatch(/arrumar a mala/)
  expect(f.envie).toMatch(/quem vai embarcar com você/)
})

test('o assunto também sai do começo da legenda quando o título não diz', () => {
  const f = fraseDoFecho({ titulo: 'Antes de sair de casa', legenda: 'Separe o passaporte e o visto.\n\nResto.' }, 'turismo')
  expect(f.salve).toMatch(/documento/)
})

test('beleza: post de cabelo fala dos fios', () => {
  expect(fraseDoFecho({ titulo: 'Hidratação: de quanto em quanto tempo?', legenda: '' }, 'beleza').salve).toMatch(/fios/)
})

test('sem assunto conhecido: a frase do ramo; ramo sem frase: a geral', () => {
  expect(fraseDoFecho({ titulo: 'Nossa equipe', legenda: '' }, 'turismo').salve).toMatch(/próxima viagem/)
  expect(fraseDoFecho({ titulo: 'Nossa equipe', legenda: '' }, 'outro').envie).toMatch(/quem precisa saber disso/)
})

test('a forma da frase varia entre posts e é sempre a mesma para o mesmo post', () => {
  const titulos = ['Mala A', 'Mala B', 'Mala C', 'Mala D', 'Mala E', 'Mala F']
  const frases = new Set(titulos.map((titulo) => fraseDoFecho({ titulo, legenda: '' }, 'turismo').salve))
  expect(frases.size).toBeGreaterThan(1)
  expect(fraseDoFecho({ titulo: 'Mala A' }, 'turismo', '@x')).toEqual(fraseDoFecho({ titulo: 'Mala A' }, 'turismo', '@x'))
})

test('nunca a frase antiga e repetitiva', () => {
  expect(fraseDoFecho({ titulo: 'Qualquer', legenda: '' }, 'beleza').salve).not.toMatch(/ver de novo depois/)
})

import { nomeNoAlto } from '../../app/src/artes/texto.js'

test('o nome do negócio aparece uma vez só: só com o @ sem a logo', () => {
  expect(nomeNoAlto('MALIBU TURISMO', { texto: null, logo: true }, 'Malibu Turismo')).toBe('')
  expect(nomeNoAlto('MALIBU TURISMO', { texto: '@malibu', logo: true }, 'Malibu Turismo')).toBe('')
  expect(nomeNoAlto('MALIBU TURISMO', { texto: '@malibu', logo: false }, 'Malibu Turismo')).toBe('MALIBU TURISMO')
  // sem logo e sem @: nada de nome
  expect(nomeNoAlto('MALIBU TURISMO', { texto: null, logo: false })).toBe('')
})

test('criadora: o Siga fala do nicho do perfil', () => {
  expect(fraseDoFecho({ titulo: 'Oi' }, 'criadora', '@perfil', 'Autoestima feminina').siga)
    .toBe('Siga @perfil para mais conteúdo sobre autoestima feminina.')
  expect(fraseDoFecho({ titulo: 'Oi' }, 'criadora', '@perfil', '  Receitas  fáceis ').siga)
    .toBe('Siga @perfil para mais conteúdo sobre receitas fáceis.')
  // sigla fica como foi digitada
  expect(fraseDoFecho({ titulo: 'Oi' }, 'criadora', '@perfil', 'TDAH na vida adulta').siga)
    .toBe('Siga @perfil para mais conteúdo sobre TDAH na vida adulta.')
  // sem nicho: a frase geral
  expect(fraseDoFecho({ titulo: 'Oi' }, 'criadora', '@perfil').siga).toBe('Siga @perfil para mais conteúdos como este.')
})

test('o nicho não muda o Siga dos outros ramos', () => {
  expect(fraseDoFecho({ titulo: 'Oi' }, 'beleza', '@x', 'Qualquer coisa').siga).toBe('Siga @x para mais dicas de beleza.')
})

test('criadora com frase própria do fechamento: "Siga @perfil. <frase>"', () => {
  const frase = 'Que você se escolha, se descubra e floresça'
  expect(fraseDoFecho({ titulo: 'Oi' }, 'criadora', '@perfil', 'autoestima feminina', frase).siga)
    .toBe('Siga @perfil. Que você se escolha, se descubra e floresça.')
  expect(fraseDoFecho({ titulo: 'Oi' }, 'criadora', '@perfil', 'autoestima feminina', `${frase}!`).siga)
    .toBe('Siga @perfil. Que você se escolha, se descubra e floresça!')
  // frase vazia: volta ao nicho
  expect(fraseDoFecho({ titulo: 'Oi' }, 'criadora', '@perfil', 'autoestima feminina', '  ').siga)
    .toBe('Siga @perfil para mais conteúdo sobre autoestima feminina.')
})
