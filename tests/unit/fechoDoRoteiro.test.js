// Roteiro da criadora: a última página da arte mostra o último parágrafo dela, inteiro e sem emoji.
import { instalarFalsoDom } from './falsoDom.js'
instalarFalsoDom()
import { fechoDoRoteiro, blocosDoCarrossel, medidaDaArte } from '../../app/src/artes/texto.js'
import { pecasDaArte } from '../../app/src/cliente/situacao.js'

const legenda = [
  'Você recebe um pedido e começa a procurar uma justificativa.',
  'Quando sua agenda está cheia:\n“Não consigo assumir isso nesta semana.”',
  'Quando a pessoa insiste:\n“Eu entendo, mas não vou conseguir.”',
  'Gostou de ler isso? Você vai gostar do que vem por aí. ✨ Siga o perfil para continuar recebendo conteúdos que fazem a diferença no seu dia.',
].join('\n\n')
const FIM = 'Gostou de ler isso? Você vai gostar do que vem por aí. Siga o perfil para continuar recebendo conteúdos que fazem a diferença no seu dia.'
const post = { tipo: 'feed', formato: 'carrossel', ideia_id: 'criadora-autoestima-101', titulo: '4 formas de dizer não', legenda }
const negocio = { nome: 'Floresça', insta: 'floresca', assinatura: 'insta', nicho: 'autoestima feminina' }

describe('fechoDoRoteiro', () => {
  test('criadora, post de ideia em carrossel: o último parágrafo inteiro, sem o emoji', () => {
    expect(fechoDoRoteiro(post, 'criadora')).toBe(FIM)
  })
  test('outro ramo, post sem ideia ou que não é carrossel: null (fecho automático de hoje)', () => {
    expect(fechoDoRoteiro(post, 'turismo')).toBeNull()
    expect(fechoDoRoteiro({ ...post, ideia_id: null }, 'criadora')).toBeNull()
    expect(fechoDoRoteiro({ ...post, formato: 'arte' }, 'criadora')).toBeNull()
  })
  test('sem página de convite: a página que sobraria vai para o fecho próprio', () => {
    const comum = medidaDaArte(post, 'turismo').paginas
    expect(medidaDaArte(post, 'criadora').paginas).toBe(comum - 1)
    expect(blocosDoCarrossel(legenda, { fechoProprio: true }).convite).toBe('')
    expect(blocosDoCarrossel(legenda).convite).not.toBe('')
  })
  test('pecasDaArte: o fecho é o texto dela, e os outros ramos seguem com Siga/Salve/Envie', () => {
    const p = pecasDaArte(post, negocio, { id: 'criadora' })
    expect(p.fecho).toEqual({ proprio: FIM })
    expect(p.blocos.convite).toBe('')
    const outro = pecasDaArte(post, negocio, { id: 'beleza' })
    expect(outro.fecho.proprio).toBeUndefined()
    expect(outro.fecho.salve).toBeTruthy()
  })
})

import { desenharDaFamilia, FAMILIA } from '../../app/src/artes/familia.js'
import { contextoFalso } from './canvasFalso.js'

test('a última página desenha o texto dela (em linhas), sem o emoji e sem Siga/Salve/Envie', () => {
  const pecas = pecasDaArte(post, negocio, { id: 'criadora' })
  const paginas = medidaDaArte(post, 'criadora').paginas
  for (const f of FAMILIA) {
    const { ctx, textos } = contextoFalso()
    desenharDaFamilia(ctx, { arte: f.id, estilo: 'elegante', pecas, cores: { cor1: '#9E3B55', cor2: '#FBEDE6' }, W: 1080, H: 1350, tipo: 'car', pagina: paginas, paginas })
    const tudo = textos.map((t) => t.s).join(' ').replace(/\s+/g, ' ')
    expect(tudo).toContain('Gostou de ler isso?')
    expect(tudo).toContain('diferença no seu dia.')
    expect(tudo).not.toContain('✨')
    expect(tudo).not.toMatch(/Salve |Envie /)
  }
})
