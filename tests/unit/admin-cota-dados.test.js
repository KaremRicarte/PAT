// definirCota: update na linha do cliente; 0 linhas alteradas ou erro viram { erro }.
let resposta
const consulta = new Proxy({}, {
  get: (_, nome) => (nome === 'then' ? (ok) => ok(resposta) : () => consulta),
})
vi.mock('../../app/src/supabase.js', () => ({ default: { from: () => consulta } }))

test('definirCota: sucesso, 0 linhas e erro', async () => {
  const { definirCota } = await import('../../app/src/admin/dados.js')
  resposta = { data: [{ cliente_id: 'A' }], error: null }
  expect(await definirCota('A', 30)).toEqual({})
  resposta = { data: [], error: null }
  expect((await definirCota('A', 30)).erro).toBeTruthy()
  resposta = { data: null, error: { message: 'x' } }
  expect((await definirCota('A', 30)).erro).toBeTruthy()
})
