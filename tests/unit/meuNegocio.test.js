import { linhasDoResumo } from '../../app/src/cliente/meuNegocio.js'
import { estadoDoNegocio } from '../../app/src/cliente/perguntas.js'
import { RAMOS } from '../../supabase/functions/_shared/modelos/ramos/index.ts'

test('linhasDoResumo: uma linha por pergunta fixa, sem redes', () => {
  const ramo = RAMOS.beleza
  const linhas = linhasDoResumo(estadoDoNegocio({ nome: 'Studio Ana', insta: '@ana', horario: '19:00' }, [], ramo), ramo)
  expect(linhas.map((l) => l.chave)).toEqual(['marca', 'tom', 'horario', 'cores', 'fotos'])
  expect(linhas[0]).toEqual({ chave: 'marca', rotulo: 'Assinatura das artes', resumo: 'Logo e @' })
  expect(linhas[3].resumo).toBe('')
})

test('linha "Minhas fotos" mostra N fotos, 1 foto ou Nenhuma foto', () => {
  const ramo = RAMOS.beleza
  const resumo = (fotos) => linhasDoResumo(estadoDoNegocio({ nome: 'X', fotos }, [], ramo), ramo).find((l) => l.chave === 'fotos')
  expect(resumo(['a', 'b', 'c'])).toEqual({ chave: 'fotos', rotulo: 'Minhas fotos', resumo: '3 fotos' })
  expect(resumo(['a']).resumo).toBe('1 foto')
  expect(resumo([]).resumo).toBe('Nenhuma foto')
  expect(resumo(undefined).resumo).toBe('Nenhuma foto')
})

test('criadora: Meu negócio tem a linha do assunto do perfil, depois da assinatura', () => {
  const ramo = RAMOS.criadora
  const linhas = linhasDoResumo(estadoDoNegocio({ nome: 'Perfil', nicho: 'Receitas fáceis' }, [], ramo), ramo)
  expect(linhas.map((l) => l.chave)).toEqual(['marca', 'nicho', 'tom', 'horario', 'cores', 'fotos'])
  expect(linhas[1]).toEqual({ chave: 'nicho', rotulo: 'Assunto do perfil', resumo: 'Receitas fáceis' })
})
