import { comLimiteEUso, CUSTO_RESERVA_BRL, type RegistroUso, type TipoUso } from '../../supabase/functions/_shared/ia/uso.ts'
import { custoImagemGerada } from '../../supabase/functions/_shared/ia/custo.ts'
import type { ChamarIA, PedidoIA, RespostaIA } from '../../supabase/functions/_shared/ia/escrever.ts'

beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}) })
afterEach(() => { vi.restoreAllMocks() })

const PEDIDO: PedidoIA = { sistema: 's', conteudo: [{ tipo: 'texto', texto: 'oi' }], esquema: {}, maxTokens: 10 }

function montar(respostas: (RespostaIA | Error)[], restanteInicial: number | null = null) {
  const registros: RegistroUso[] = []
  let chamadas = 0
  const chamar: ChamarIA = async () => {
    const r = respostas[Math.min(chamadas++, respostas.length - 1)]
    if (r instanceof Error) throw r
    return r
  }
  const restanteNoMes = vi.fn(async () => restanteInicial)
  const registrar = vi.fn(async (r: RegistroUso) => { registros.push(r) })
  return { chamar, registros, restanteNoMes, registrar, chamadas: () => chamadas }
}

test('a reserva por chamada em andamento é R$ 0,30', () => {
  expect(CUSTO_RESERVA_BRL).toBe(0.30)
})

test('registra cada chamada com tokens e custo', async () => {
  const m = montar([{ ok: true, dados: { a: 1 }, tokensEntrada: 1000, tokensSaida: 100 }])
  const chamar = comLimiteEUso(m.chamar, { clienteId: 'c1', tipo: 'foto', registrar: m.registrar, restanteNoMes: m.restanteNoMes })
  const r = await chamar(PEDIDO)
  expect(r).toEqual({ ok: true, dados: { a: 1 }, tokensEntrada: 1000, tokensSaida: 100 })
  expect(m.registros).toEqual([{ clienteId: 'c1', tipo: 'foto', tokensEntrada: 1000, tokensSaida: 100, custoUsd: (1000 * 4 + 100 * 20) / 1e6, falha: null }])
})

test('falha da IA também conta (com os tokens que vierem, ou zero)', async () => {
  const m = montar([
    { ok: false, motivo: 'recusa', tokensEntrada: 50, tokensSaida: 5 },
    { ok: false, motivo: 'tempo' },
  ])
  const chamar = comLimiteEUso(m.chamar, { clienteId: 'c1', tipo: 'post', registrar: m.registrar, restanteNoMes: m.restanteNoMes })
  expect(await chamar(PEDIDO)).toMatchObject({ ok: false, motivo: 'recusa' })
  expect(await chamar(PEDIDO)).toMatchObject({ ok: false, motivo: 'tempo' })
  expect(m.registros.map((r) => [r.tokensEntrada, r.tokensSaida])).toEqual([[50, 5], [0, 0]])
})

test('chamada que lança erro vira { ok:false, motivo:"erro" } e é registrada', async () => {
  const m = montar([new Error('rede')])
  const chamar = comLimiteEUso(m.chamar, { clienteId: 'c1', tipo: 'troca', registrar: m.registrar, restanteNoMes: m.restanteNoMes })
  expect(await chamar(PEDIDO)).toEqual({ ok: false, motivo: 'erro' })
  expect(m.registros).toHaveLength(1)
})

test('sem limite (restante null): chama a IA e registra', async () => {
  const m = montar([{ ok: true, dados: {}, tokensEntrada: 1, tokensSaida: 1 }], null)
  const chamar = comLimiteEUso(m.chamar, { clienteId: 'c1', tipo: 'post', registrar: m.registrar, restanteNoMes: m.restanteNoMes })
  expect((await chamar(PEDIDO)).ok).toBe(true)
  expect(m.chamadas()).toBe(1)
  expect(m.registros).toHaveLength(1)
})

test.each([0, -0.01])('restante <= 0 (%s): recusa sem chamar a IA e sem registrar', async (restante) => {
  const m = montar([{ ok: true, dados: {}, tokensEntrada: 1, tokensSaida: 1 }], restante)
  const chamar = comLimiteEUso(m.chamar, { clienteId: 'c1', tipo: 'post', registrar: m.registrar, restanteNoMes: m.restanteNoMes })
  expect(await chamar(PEDIDO)).toEqual({ ok: false, motivo: 'limite' })
  expect(m.chamadas()).toBe(0)
  expect(m.registros).toHaveLength(0)
})

test('restante 0,10 e uma chamada em andamento: a segunda em paralelo é recusada', async () => {
  let liberar: () => void = () => {}
  const porta = new Promise<void>((res) => { liberar = res })
  let chamadas = 0
  const lenta: ChamarIA = async () => { chamadas++; await porta; return { ok: true, dados: {}, tokensEntrada: 1, tokensSaida: 1 } }
  const registrar = vi.fn(async () => {})
  const chamar = comLimiteEUso(lenta, { clienteId: 'c1', tipo: 'foto', registrar, restanteNoMes: async () => 0.10 })
  const a = chamar(PEDIDO)
  const b = chamar(PEDIDO)
  // a primeira já está em andamento (reserva 0,30 > 0,10) quando a segunda consulta
  await new Promise((r) => setTimeout(r, 0))
  liberar()
  const rs = await Promise.all([a, b])
  expect(rs.filter((r) => r.ok)).toHaveLength(1)
  expect(rs.filter((r) => !r.ok && r.motivo === 'limite')).toHaveLength(1)
  expect(chamadas).toBe(1)
})

test('sem cliente (banco da administradora): não há limite, mas registra com cliente null', async () => {
  const m = montar([{ ok: true, dados: {}, tokensEntrada: 2, tokensSaida: 3 }], 10_000)
  const chamar = comLimiteEUso(m.chamar, { clienteId: null, tipo: 'foto', registrar: m.registrar, restanteNoMes: m.restanteNoMes })
  expect((await chamar(PEDIDO)).ok).toBe(true)
  expect(m.restanteNoMes).not.toHaveBeenCalled()
  expect(m.registros[0]).toMatchObject({ clienteId: null, tipo: 'foto' })
})

test('erro ao consultar o restante: motivo erro, sem chamar', async () => {
  const m = montar([{ ok: true, dados: {}, tokensEntrada: 1, tokensSaida: 1 }])
  const chamar = comLimiteEUso(m.chamar, {
    clienteId: 'c1', tipo: 'post', registrar: m.registrar, restanteNoMes: async () => { throw new Error('banco fora') },
  })
  expect(await chamar(PEDIDO)).toEqual({ ok: false, motivo: 'erro' })
  expect(m.chamadas()).toBe(0)
})

test('erro ao registrar não derruba a resposta da IA', async () => {
  const m = montar([{ ok: true, dados: { x: 1 }, tokensEntrada: 1, tokensSaida: 1 }])
  const chamar = comLimiteEUso(m.chamar, {
    clienteId: 'c1', tipo: 'post', restanteNoMes: m.restanteNoMes, registrar: async () => { throw new Error('insert falhou') },
  })
  expect(await chamar(PEDIDO)).toMatchObject({ ok: true, dados: { x: 1 } })
  expect(console.error).toHaveBeenCalled()
})

describe('imagem gerada: custo', () => {
  it('cobra US$ 0,003 por megapixel arredondado para cima', () => {
    expect(custoImagemGerada(864, 1080)).toBe(0.003)
    expect(custoImagemGerada(1024, 1024)).toBe(0.006)
    expect(custoImagemGerada(576, 1024)).toBe(0.003)
  })

  it('aceita o tipo gerada', () => {
    const tipo: TipoUso = 'gerada'
    expect(tipo).toBe('gerada')
  })
})

test('falha da conta é registrada: credito', async () => {
  const m = montar([{ ok: false, motivo: 'erro', falhaDaConta: 'credito' }])
  const chamar = comLimiteEUso(m.chamar, { clienteId: 'c1', tipo: 'post', registrar: m.registrar, restanteNoMes: m.restanteNoMes })
  expect(await chamar(PEDIDO)).toMatchObject({ ok: false, motivo: 'erro' })
  expect(m.registros[0]).toMatchObject({ falha: 'credito' })
})

test('sucesso e falha passageira registram falha null', async () => {
  const m = montar([{ ok: true, dados: {}, tokensEntrada: 1, tokensSaida: 1 }, { ok: false, motivo: 'ocupado' }])
  const chamar = comLimiteEUso(m.chamar, { clienteId: 'c1', tipo: 'post', registrar: m.registrar, restanteNoMes: m.restanteNoMes })
  await chamar(PEDIDO)
  await chamar(PEDIDO)
  expect(m.registros.map((r) => r.falha)).toEqual([null, null])
})
