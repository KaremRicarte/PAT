import { vagasDoPost } from '../../app/src/artes/modelos/vagas.js'
import { nichoDoCliente } from '../../app/src/artes/modelos/catalogo.js'
import { normalizarNicho } from '../../supabase/functions/_shared/modelos/ideias.ts'

describe('vagasDoPost', () => {
  test('"Volte para você" -> palavra à mão "você"', () => {
    const v = vagasDoPost({ titulo: 'Volte para você' })
    expect(v.palavraMao).toBe('você')
    expect(v.tituloSemPalavra).toBe('Volte para')
    expect(v.titulo).toBe('Volte para você')
  })
  test('título de 2 palavras ou palavra longa -> sem palavra à mão', () => {
    expect(vagasDoPost({ titulo: 'Volte você' }).palavraMao).toBeUndefined()
    expect(vagasDoPost({ titulo: 'Cuide da sua extraordinariamente' }).palavraMao).toBeUndefined()
  })
  test('itens numerados viram frases curtas, cortadas no primeiro sinal', () => {
    const v = vagasDoPost({ titulo: 'Sinais', blocos: { gancho: 'g', convite: '', meios: ['1. Por ter uma opinião diferente.\n2. Por dizer não, sem culpa.\n3. Por se cuidar'] } })
    expect(v.itens).toEqual(['Por ter uma opinião diferente', 'Por dizer não', 'Por se cuidar'])
  })
  test('gancho "Antes eu… Hoje eu…" -> antes e hoje', () => {
    const v = vagasDoPost({ titulo: 'Mudei', gancho: 'Antes eu me escondia. Hoje eu me mostro.' })
    expect(v.antes).toBe('Antes eu me escondia')
    expect(v.hoje).toBe('Hoje eu me mostro')
    expect(vagasDoPost({ titulo: 'x y z', gancho: 'Hoje eu venci.' }).antes).toBeUndefined()
  })
  test('legenda: o gancho cortado em frase inteira (até ~120 caracteres)', () => {
    const g = `${'Primeira frase curta aqui.'} ${'Segunda frase um pouco maior que a primeira, mas cabe ainda.'} ${'Terceira frase que estoura o limite de cento e vinte caracteres com folga.'}`
    const l = vagasDoPost({ titulo: 'a b c', gancho: g }).legenda
    expect(l.length).toBeLessThanOrEqual(120)
    expect(l.endsWith('.')).toBe(true)
    expect(vagasDoPost({ titulo: 'a b c', gancho: 'x'.repeat(40) + ' ' + 'y'.repeat(200) }).legenda.length).toBeLessThanOrEqual(121)
  })
  test('enquete: legenda com 4+ parágrafos e a linha Enquete por último ainda vale (opcoes da pecas ou do texto)', () => {
    const p = { titulo: 'Você prefere?', enquete: true, gancho: 'Vote', meio: 'Um', convite: 'Dois', blocos: { meios: ['a', 'b', 'c', 'Enquete: Café / Chá'] } }
    expect(vagasDoPost({ ...p, opcoes: ['Café', 'Chá'] }).enquete).toEqual({ pergunta: 'Você prefere?', opcoes: ['Café', 'Chá'] })
  })
  test('enquete e caixinha dos stories', () => {
    const e = vagasDoPost({ titulo: 'Você prefere?', enquete: true, gancho: 'Vote', meio: 'Enquete: Café / Chá' })
    expect(e.enquete).toEqual({ pergunta: 'Você prefere?', opcoes: ['Café', 'Chá'] })
    expect(e.legenda).toBeUndefined()
    expect(vagasDoPost({ titulo: 'Conta pra mim', convite: 'Caixinha: o que te trava?' }).pergunta).toBe('o que te trava?')
  })
})

describe('nichoDoCliente', () => {
  test('criadora usa o nicho do perfil normalizado; outros ramos, o próprio ramo', () => {
    expect(nichoDoCliente('criadora', { nicho: 'Autoestima  Feminina' })).toBe('autoestima feminina')
    expect(nichoDoCliente({ id: 'advocacia' }, { nicho: 'x' })).toBe('advocacia')
    expect(nichoDoCliente('criadora', {})).toBe('criadora')
  })
  test('normalizarNicho (importado do servidor)', () => {
    expect(normalizarNicho('Autoestima  Feminina')).toBe('autoestima feminina')
  })
})

test('vagasDoPost devolve todo texto composto (NFC), mesmo com as peças decompostas (NFD)', async () => {
  const { vagasDoPost } = await import('../../app/src/artes/modelos/vagas.js')
  const d = (s) => s.normalize('NFD')
  const v = vagasDoPost({
    titulo: d('Você não precisa ser perfeita?'), gancho: d('Antes eu me escondia. Hoje eu me mostro. Caixinha: o que você sente?'),
    meio: d('1. Água\n2. Café\n3. Sono'), enquete: false,
  })
  const textos = JSON.stringify(v)
  expect(textos).toBe(textos.normalize('NFC'))
  expect(v.palavraMao).toBe('perfeita')
  const e = vagasDoPost({ titulo: d('Você prefere?'), gancho: d('Enquete: manhã / à noite'), enquete: true })
  expect(e.enquete.opcoes).toEqual(['manhã', 'à noite'])
})

describe('frase de apoio (legenda) com sentido completo', () => {
  const pecas = (titulo) => ({
    titulo, gancho: 'Você não precisa terminar tudo para ter direito de parar.',
    meio: 'Descanso não é prêmio por produtividade. É necessidade de quem é gente.',
  })
  test('título afirmativo: gancho + 1ª frase do meio', () => {
    expect(vagasDoPost(pecas('Você não precisa merecer o descanso')).legenda)
      .toBe('Você não precisa terminar tudo para ter direito de parar. Descanso não é prêmio por produtividade.')
  })
  test('título com "?": só o gancho', () => {
    expect(vagasDoPost(pecas('Você se cobra até para descansar?')).legenda).toBe('Você não precisa terminar tudo para ter direito de parar.')
  })
  test('se o meio não cabe nos 120 caracteres, fica só o gancho (sem cortar frase)', () => {
    const v = vagasDoPost({ titulo: 'Título afirmativo aqui', gancho: 'Um gancho bem comprido que ocupa quase todo o espaço da frase de apoio da arte inteira.', meio: 'E uma explicação que não cabe junto.' })
    expect(v.legenda).toBe('Um gancho bem comprido que ocupa quase todo o espaço da frase de apoio da arte inteira.')
  })
  test('gancho sem pontuação final e meio que estouraria 120: só o gancho, sem "…"', () => {
    const g = 'Um gancho sem ponto final que ocupa boa parte do espaço da frase de apoio da arte'
    const v = vagasDoPost({ titulo: 'Afirmativo', gancho: g, meio: 'Uma explicação que passa do limite de caracteres da legenda inteira.' })
    expect(v.legenda).toBe(g)
    expect(v.legenda).not.toContain('…')
  })
  test('gancho sem pontuação final e meio curto que cabe: gancho inteiro + 1ª frase do meio, sem "…"', () => {
    const v = vagasDoPost({ titulo: 'Afirmativo', gancho: 'Um gancho sem ponto final', meio: 'Explicação curta. Outra frase.' })
    expect(v.legenda).toBe('Um gancho sem ponto final. Explicação curta.')
    expect(v.legenda).not.toContain('…')
  })
  test('o meio pula linhas de Caixinha: e Enquete: ao escolher a frase de apoio', () => {
    const v = vagasDoPost({ titulo: 'Afirmativo', gancho: 'Um gancho.', meio: 'Caixinha: o que você quer saber?\nEnquete: A / B\nFrase de apoio boa.' })
    expect(v.legenda).toBe('Um gancho. Frase de apoio boa.')
    expect(v.legenda).not.toMatch(/Caixinha|Enquete/)
  })
  test('sem meio: só o gancho', () => {
    expect(vagasDoPost({ titulo: 'Afirmativo', gancho: 'Só o gancho.' }).legenda).toBe('Só o gancho.')
  })
})
