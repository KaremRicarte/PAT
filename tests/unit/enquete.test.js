import { instalarFalsoDom } from './falsoDom.js'
instalarFalsoDom()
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
  expect(dicaDoEnvio(story)).toContain('Faz sentido / Quero saber mais')
  expect(dicaDoEnvio(story)).toContain('Enquete')
  expect(dicaDoEnvio({ ...story, legenda: 'x' })).toBe('Na lista que abrir, toque em Instagram e escolha Stories.')
})

test('quadroDaEnquete: título, pergunta, opções e botão que copia a pergunta', async () => {
  const copiados = [], avisos = []
  Object.defineProperty(globalThis, 'navigator', { value: { clipboard: { writeText: async (s) => { copiados.push(s) } } }, configurable: true })
  const q = quadroDaEnquete(enqueteDoPost(story), { aviso: (m) => avisos.push(m) })
  expect(q.querySelector('h2').textContent).toBe('Enquete para colar no Instagram')
  expect(q.textContent).toContain('Você já pensou em viajar de trem?')
  expect(q.textContent).toContain('Opções: Faz sentido / Quero saber mais')
  const b = q.querySelector('button')
  expect(b.textContent).toBe('Copiar pergunta')
  b.click()
  await new Promise((r) => setTimeout(r, 0))
  expect(copiados).toEqual(['Você já pensou em viajar de trem?'])
  expect(avisos).toEqual(['Pergunta copiada'])
})

test('avisoDoEnvio: enquete fala da pergunta; os outros posts mantêm o aviso da legenda', () => {
  expect(avisoDoEnvio(story, true)).toContain('A pergunta da enquete está copiada')
  const feed = { rede: 'instagram', tipo: 'feed', titulo: 'x', legenda: 'Olá' }
  expect(avisoDoEnvio(feed, true)).toContain('A legenda está copiada')
})
