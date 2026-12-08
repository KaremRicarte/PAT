// Versão nova do app: recarrega ao abrir (uma vez por versão) e, no meio do uso, só avisa.
import { decidir, versaoPublicada } from '../../app/src/atualizar.js'

test('decidir', () => {
  const base = { minha: 'v1', publicada: 'v2', podeRecarregar: true, jaRecarregou: null }
  expect(decidir(base)).toBe('recarregar')
  expect(decidir({ ...base, podeRecarregar: false })).toBe('avisar')
  // já recarregou para a v2 e continua na v1 (algo segurou o antigo): avisa em vez de recarregar sem parar
  expect(decidir({ ...base, jaRecarregou: 'v2' })).toBe('avisar')
  expect(decidir({ ...base, publicada: 'v1' })).toBe('nada')
  expect(decidir({ ...base, publicada: null })).toBe('nada')
  expect(decidir({ ...base, minha: null })).toBe('nada')
})

test('versaoPublicada: lê o JSON sem cache; erro ou resposta ruim = null', async () => {
  const chamadas = []
  const ok = async (url, op) => { chamadas.push([url, op]); return { ok: true, json: async () => ({ versao: 'v9' }) } }
  expect(await versaoPublicada(ok)).toBe('v9')
  expect(chamadas[0][0]).toMatch(/^\/versao\.json\?t=\d+$/)
  expect(chamadas[0][1]).toEqual({ cache: 'no-store' })
  expect(await versaoPublicada(async () => ({ ok: false }))).toBeNull()
  expect(await versaoPublicada(async () => { throw new Error('offline') })).toBeNull()
  expect(await versaoPublicada(async () => ({ ok: true, json: async () => ({}) }))).toBeNull()
})
