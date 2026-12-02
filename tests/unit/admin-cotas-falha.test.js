// listarClientes: se cotas_ia não carregar, a lista continua e cada cliente vem com cotasCarregadas: false.
const respostas = {}
const consulta = (tabela) => new Proxy({}, {
  get: (_, nome) => (nome === 'then' ? (ok) => ok(respostas[tabela]) : () => consulta(tabela)),
})
vi.mock('../../app/src/supabase.js', () => ({ default: { from: (tabela) => consulta(tabela) } }))

test('listarClientes marca cotasCarregadas e loga quando cotas_ia falha', async () => {
  const { listarClientes } = await import('../../app/src/admin/dados.js')
  const erro = vi.spyOn(console, 'error').mockImplementation(() => {})
  respostas.clientes = { data: [{ id: 'A', nome: 'A' }], error: null }
  respostas.negocios = { data: [], error: null }
  respostas.ideias = { data: [], error: null }
  respostas.cotas_ia = { data: [{ cliente_id: 'A', cota_brl: '30' }], error: null }
  let r = await listarClientes()
  expect(r[0].cotasCarregadas).toBe(true)
  expect(r[0].cota_brl).toBe(30)
  respostas.cotas_ia = { data: null, error: { message: 'x' } }
  r = await listarClientes()
  expect(r).toHaveLength(1)
  expect(r[0].cotasCarregadas).toBe(false)
  expect(r[0].cota_brl).toBeNull()
  expect(erro).toHaveBeenCalled()
  erro.mockRestore()
})
