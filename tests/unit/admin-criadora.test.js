// Painel: a chave das ideias sem IA e a linha do nicho da criadora.
import { normalizarNicho } from '../../supabase/functions/_shared/modelos/ideias.ts'

const chamadas = []
let porTabela = {}
const consultaDe = (tabela) => new Proxy({}, {
  get: (_, nome) => (nome === 'then'
    ? (ok) => ok(porTabela[tabela] ?? { data: [], error: null })
    : (...args) => { chamadas.push([tabela, nome, ...args]); return consultaDe(tabela) }),
})
vi.mock('../../app/src/supabase.js', () => ({ default: { from: (tabela) => consultaDe(tabela) } }))

beforeEach(() => { chamadas.length = 0; porTabela = {} })

test('definirIdeiasSemIa grava a coluna ideias_sem_ia e devolve erro se falhar', async () => {
  const { definirIdeiasSemIa } = await import('../../app/src/admin/dados.js')
  expect(await definirIdeiasSemIa('A', true)).toEqual({})
  expect(chamadas).toContainEqual(['clientes', 'update', { ideias_sem_ia: true }])
  porTabela.clientes = { data: null, error: { message: 'x' } }
  expect((await definirIdeiasSemIa('A', false)).erro).toBeTruthy()
})

test('listarClientes traz ideias_sem_ia e conta as ideias ativas do nicho só da criadora', async () => {
  const { listarClientes } = await import('../../app/src/admin/dados.js')
  porTabela.clientes = { data: [
    { id: 'C', nome: 'Cri', ramo: 'criadora', ideias_sem_ia: true },
    { id: 'B', nome: 'Bel', ramo: 'beleza', ideias_sem_ia: false },
    { id: 'S', nome: 'Sem', ramo: 'criadora', ideias_sem_ia: false },
  ], error: null }
  porTabela.negocios = { data: [
    { cliente_id: 'C', nome: 'N', nicho: 'Autoestima  Feminina ' },
    { cliente_id: 'B', nome: 'N2', nicho: null },
    { cliente_id: 'S', nome: 'N3', nicho: null },
  ], error: null }
  porTabela.ideias = { data: [
    { nicho: 'autoestima feminina' }, { nicho: 'autoestima feminina' }, { nicho: 'financas' },
  ], error: null }
  const r = await listarClientes()
  const por = Object.fromEntries(r.map((c) => [c.id, c]))
  expect(por.C.ideias_sem_ia).toBe(true)
  expect(por.C.ideiasAtivas).toBe(2)
  expect(por.B.ideiasAtivas).toBeUndefined()
  expect(por.S.ideiasAtivas).toBe(0)
  expect(chamadas).toContainEqual(['ideias', 'eq', 'ramo', 'criadora'])
  expect(chamadas).toContainEqual(['ideias', 'eq', 'ativa', true])
  expect(normalizarNicho('Autoestima  Feminina ')).toBe('autoestima feminina')
})

test('listarClientes: se as ideias não carregam, a lista continua sem a contagem', async () => {
  const { listarClientes } = await import('../../app/src/admin/dados.js')
  porTabela.clientes = { data: [{ id: 'C', nome: 'Cri', ramo: 'criadora' }], error: null }
  porTabela.negocios = { data: [{ cliente_id: 'C', nicho: 'x' }], error: null }
  porTabela.ideias = { data: null, error: { message: 'x' } }
  const r = await listarClientes()
  expect(r[0].ideiasAtivas).toBeNull()
})

test('linhaDoNicho: contagem, sem ideias, não respondido e outro ramo', async () => {
  const { linhaDoNicho } = await import('../../app/src/admin/criadora.js')
  const base = { ramo: 'criadora', negocio: { nicho: 'Autoestima  Feminina ' } }
  expect(linhaDoNicho({ ...base, ideiasAtivas: 3 })).toBe('Nicho: Autoestima Feminina · 3 ideias ativas')
  expect(linhaDoNicho({ ...base, ideiasAtivas: 1 })).toBe('Nicho: Autoestima Feminina · 1 ideia ativa')
  expect(linhaDoNicho({ ...base, ideiasAtivas: 0 })).toBe('Nicho: Autoestima Feminina · sem ideias')
  expect(linhaDoNicho({ ramo: 'criadora', negocio: { nicho: null } })).toBe('Nicho: não respondido')
  expect(linhaDoNicho({ ramo: 'criadora', negocio: null })).toBe('Nicho: não respondido')
  expect(linhaDoNicho({ ramo: 'beleza', negocio: { nicho: 'x' }, ideiasAtivas: 2 })).toBeNull()
})
