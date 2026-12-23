import { instalarFalsoDom } from './falsoDom.js'
instalarFalsoDom()
// o "✓ Postei" do passo a passo vira o ícone (svg)
globalThis.document.createElementNS ??= (_ns, tag) => globalThis.document.createElement(tag)
import { ehStoryDeEnquete } from '../../app/src/cliente/situacao.js'
import { enqueteDoPost, textoDoEnvio, dicaDoEnvio, quadroDaEnquete, avisoDoEnvio, passosDaEnquete, cenasDoRoteiro, quadroDoRoteiro } from '../../app/src/cliente/enquete.js'

const story = {
  rede: 'instagram', tipo: 'stories', titulo: ' Você já pensou em viajar de trem? ',
  legenda: 'Conta pra gente!\nEnquete: Faz sentido / Quero saber mais',
}

test('enqueteDoPost: pergunta e opções do story', () => {
  expect(enqueteDoPost(story)).toEqual({ pergunta: 'Você já pensou em viajar de trem?', opcoes: ['Faz sentido', 'Quero saber mais'] })
})

test('enqueteDoPost: sem a linha, ou em outra rede/tipo, é null', () => {
  expect(enqueteDoPost({ ...story, legenda: 'Só texto' })).toBeNull()
  expect(enqueteDoPost({ ...story, rede: 'whatsapp', tipo: 'status' })).toBeNull()
  expect(enqueteDoPost({ ...story, tipo: 'feed' })).toBeNull()
})

test('textoDoEnvio: vazio quando há enquete (a pergunta já está na arte); senão a legenda de sempre', () => {
  expect(textoDoEnvio(story, {})).toBe('')
  const feed = { rede: 'instagram', tipo: 'feed', titulo: 'x', legenda: 'Olá', hashtags: [] }
  expect(textoDoEnvio(feed, {})).toContain('Olá')
})

test('dicaDoEnvio: traz as opções; sem enquete usa a dica normal', () => {
  expect(dicaDoEnvio(story)).toBe('Na lista que abrir, toque em Instagram e escolha Stories. Depois adicione o adesivo Enquete e digite as opções: Faz sentido / Quero saber mais.')
  expect(dicaDoEnvio({ ...story, legenda: 'x' })).toBe('Na lista que abrir, toque em Instagram e escolha Stories.')
})

test('quadroDaEnquete: o passo a passo com as opções escritas e as opções como botões de copiar', () => {
  const q = quadroDaEnquete(enqueteDoPost(story), story)
  expect(q.querySelector('h2').textContent).toBe('Bora montar a enquete? Leva 30 segundos.')
  expect(q.textContent).toContain('Toque na primeira caixa e escreva Faz sentido.')
  expect(q.textContent).toContain('Toque na segunda caixa e escreva Quero saber mais.')
  expect(q.textContent).toContain('arraste para o espaço vazio logo abaixo da pergunta')
  expect(q.todos().filter((n) => n.className === 'etiqueta-opcao' || n.attrs.class === 'etiqueta-opcao').map((n) => n.textContent)).toEqual(['Faz sentido', 'Quero saber mais'])
  expect(passosDaEnquete(enqueteDoPost(story))).toHaveLength(7)
})

test('caixa de perguntas: passos da figurinha Perguntas, sem opções para copiar', () => {
  const q = quadroDaEnquete(enqueteDoPost(story), { ...story, roteiro: 'Como montar: x A pergunta na arte e a caixa de perguntas.' })
  expect(q.querySelector('h2').textContent).toBe('Bora abrir a caixinha? Leva 30 segundos.')
  expect(q.textContent).toContain('escolha Perguntas')
  expect(q.querySelector('button')).toBeNull()
})

test('roteiro do vídeo para gravar: as 3 cenas com o texto exato; fora do formato, o roteiro inteiro', () => {
  const r = '1. Abertura: Esse é o rosto por trás deste perfil.\n2. Conteúdo: Pessoas confiam em pessoas.\n3. Fechamento: Manda para alguém que precisa ver isso.'
  expect(cenasDoRoteiro(r)).toEqual({ abertura: 'Esse é o rosto por trás deste perfil.', conteudo: 'Pessoas confiam em pessoas.', fechamento: 'Manda para alguém que precisa ver isso.' })
  const q = quadroDoRoteiro(r)
  expect(q.textContent).toContain('Hora de gravar!')
  expect(q.textContent).toContain('Cena 1 · até 3 s.')
  expect(q.textContent).toContain('\u201CEsse é o rosto por trás deste perfil.\u201D')
  expect(q.textContent).toContain('Enviar meu vídeo')
  expect(cenasDoRoteiro('texto solto')).toBeNull()
  expect(quadroDoRoteiro('texto solto').textContent).toContain('texto solto')
})

test('avisoDoEnvio: enquete lembra o adesivo e as opções (com ou sem cópia); os outros mantêm o aviso da legenda', () => {
  const esperado = 'Pronto! Adicione o adesivo Enquete com as opções Faz sentido / Quero saber mais e, depois de postar, toque em ✓ Postei.'
  expect(avisoDoEnvio(story, true)).toBe(esperado)
  expect(avisoDoEnvio(story, false)).toBe(esperado)
  const feed = { rede: 'instagram', tipo: 'feed', titulo: 'x', legenda: 'Olá' }
  expect(avisoDoEnvio(feed, true)).toContain('A legenda está copiada')
  expect(avisoDoEnvio(feed, false)).toContain('legenda')
})

test('ehStoryDeEnquete concorda com enqueteDoPost nos casos de borda', () => {
  const casos = [
    story,
    { ...story, legenda: 'Enquete: só uma' },
    { ...story, titulo: '   ' },
    { ...story, rede: 'facebook' },
    { ...story, rede: 'whatsapp', tipo: 'status' },
    { ...story, legenda: 'Enquete: a / b / c' },
    { ...story, legenda: 'Oi\r\nEnquete: a / b\r\nFim' },
    { ...story, legenda: 'Enquete:   a   /   b   ' },
    { ...story, legenda: undefined },
  ]
  for (const c of casos) expect(ehStoryDeEnquete(c)).toBe(Boolean(enqueteDoPost(c)))
  expect(enqueteDoPost(casos[6]).opcoes).toEqual(['a', 'b'])
  expect(enqueteDoPost(casos[5])).toBeNull() // 3 opções: não é enquete (o adesivo tem duas)
  expect(enqueteDoPost({ ...story, legenda: 'Enquete: a / ' })).toBeNull()
})
