import { instalarFalsoDom } from './falsoDom.js'
instalarFalsoDom()
import { ehStoryDeEnquete } from '../../app/src/cliente/situacao.js'
import { enqueteDoPost, textoDoEnvio, dicaDoEnvio, quadroDaEnquete, avisoDoEnvio } from '../../app/src/cliente/enquete.js'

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

test('textoDoEnvio: só a pergunta quando há enquete; senão a legenda de sempre', () => {
  expect(textoDoEnvio(story, {})).toBe('Você já pensou em viajar de trem?')
  const feed = { rede: 'instagram', tipo: 'feed', titulo: 'x', legenda: 'Olá', hashtags: [] }
  expect(textoDoEnvio(feed, {})).toContain('Olá')
})

test('dicaDoEnvio: traz as opções; sem enquete usa a dica normal', () => {
  expect(dicaDoEnvio(story)).toBe('Na lista que abrir, toque em Instagram e escolha Stories. Depois adicione o adesivo Enquete e digite as opções: Faz sentido / Quero saber mais.')
  expect(dicaDoEnvio({ ...story, legenda: 'x' })).toBe('Na lista que abrir, toque em Instagram e escolha Stories.')
})

test('quadroDaEnquete: título, passos e as duas opções como etiquetas; sem botão de copiar', () => {
  const q = quadroDaEnquete(enqueteDoPost(story))
  expect(q.querySelector('h2').textContent).toBe('Enquete para o Instagram')
  expect(q.textContent).toContain('A pergunta já está na imagem. No Instagram, toque no ícone de adesivos ☺, escolha Enquete, deixe a pergunta em branco e digite as opções:')
  expect(q.todos().filter((n) => n.className === 'etiqueta-opcao' || n.attrs.class === 'etiqueta-opcao').map((n) => n.textContent)).toEqual(['Faz sentido', 'Quero saber mais'])
  expect(q.querySelector('button')).toBeNull()
  expect(q.textContent).not.toContain('Copiar')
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
