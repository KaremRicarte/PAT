// Painel do banco de imagens: o campo "Nicho" aparece e é obrigatório só no ramo criadora e vai para descrever-fotos.
import { instalarFalsoDom } from './falsoDom.js'
instalarFalsoDom()

const dados = vi.hoisted(() => ({
  listarBanco: vi.fn(async () => []), listarArquivosDoBanco: vi.fn(async () => []),
  enviarParaBanco: vi.fn(async (ramo) => `${ramo}/novo.jpg`), descreverBanco: vi.fn(async () => {}),
  urlDaFoto: vi.fn(async () => null), removerDoBanco: vi.fn(async () => ({})),
}))
vi.mock('../../app/src/admin/dados.js', () => dados)
vi.mock('../../app/src/cliente/negocio.js', () => ({ reduzirFoto: async (f) => f, FOTO_MAX: 1600 }))

import { areaBanco } from '../../app/src/admin/banco.js'

const FOTO = { name: 'a.jpg', type: 'image/jpeg' }
function montar() {
  const no = areaBanco()
  const todos = no.todos()
  const ramo = todos.find((n) => n.tag === 'select')
  const nicho = todos.find((n) => n.tag === 'input' && n.attrs.id === 'banco-nicho')
  const arquivos = todos.find((n) => n.tag === 'input' && n.attrs.type === 'file')
  const escolher = (id) => { ramo.value = id; ramo.ouvintes.change() }
  const enviar = async (fotos) => { arquivos.files = fotos; arquivos.ouvintes.change(); await vi.waitFor(() => expect(dados.descreverBanco.mock.calls.length + dados.enviarParaBanco.mock.calls.length).toBeGreaterThan(0)); await new Promise((r) => setTimeout(r, 0)) }
  return { no, ramo, nicho, arquivos, escolher, enviar }
}
beforeEach(() => vi.clearAllMocks())

test('o campo Nicho so aparece com o ramo criadora', () => {
  const m = montar()
  expect(m.nicho).toBeTruthy()
  expect(m.nicho.hidden).toBe(true)
  m.escolher('criadora'); expect(m.nicho.hidden).toBe(false)
  m.escolher('beleza'); expect(m.nicho.hidden).toBe(true)
})

test('criadora sem nicho: nao envia nada e avisa', async () => {
  const m = montar()
  m.escolher('criadora')
  m.arquivos.files = [FOTO]; m.arquivos.ouvintes.change()
  await new Promise((r) => setTimeout(r, 0))
  expect(dados.enviarParaBanco).not.toHaveBeenCalled()
  expect(m.no.textContent).toMatch(/nicho/i)
})

test('criadora com nicho: descreverBanco recebe o nicho', async () => {
  const m = montar()
  m.escolher('criadora'); m.nicho.value = 'Autoestima Feminina'
  await m.enviar([FOTO])
  expect(dados.descreverBanco).toHaveBeenCalledWith(['criadora/novo.jpg'], 'criadora', 'Autoestima Feminina')
})

test('outro ramo: descreverBanco sem nicho, mesmo com o campo preenchido', async () => {
  const m = montar()
  m.nicho.value = 'sobra'; m.escolher('beleza')
  await m.enviar([FOTO])
  expect(dados.descreverBanco).toHaveBeenCalledWith(['beleza/novo.jpg'], 'beleza', undefined)
})
