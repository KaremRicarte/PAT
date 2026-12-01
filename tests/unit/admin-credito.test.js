import { resumoDoCredito, gastosDoMes, diasDoMes, dataHora } from '../../app/src/admin/credito.js'

const cli = (id, extra = {}) => ({ id, situacao: 'ativo', teste: false, cota_brl: 25, ...extra })
const base = { clientes: [], porCliente: new Map(), gastoMesUsd: 0, gastoTestesEBancoUsd: 0, fator: 5, saldoUsd: null, gastoDesdeSaldoUsd: 0, diaDoMes: 10, diasNoMes: 31 }

test('cotas: só ativos e não teste', () => {
  const clientes = [cli('A'), cli('B', { situacao: 'pausado' }), cli('C', { teste: true })]
  const r = resumoDoCredito({ ...base, clientes })
  expect(r.cotasBrl).toBe(25)
  expect(r.cotasUsd).toBe(5)
})

test('ainda podem gastar desconta o já gasto e não fica negativo', () => {
  const clientes = [cli('A'), cli('B')]
  const porCliente = new Map([['A', { brl: 30 }], ['B', { brl: 10 }]])
  const r = resumoDoCredito({ ...base, clientes, porCliente })
  expect(r.aindaPodemUsd).toBeCloseTo(3) // (0 + 15) / 5
})

test('reserva projeta o gasto de testes e banco até o fim do mês', () => {
  const r = resumoDoCredito({ ...base, gastoTestesEBancoUsd: 2 })
  expect(r.reservaUsd).toBeCloseTo(4.2)
})

test('falta = ainda podem + reserva − saldo estimado; com saldo de sobra, 0', () => {
  const clientes = [cli('A')]
  const entrada = { ...base, clientes, gastoTestesEBancoUsd: 2, saldoUsd: 10, gastoDesdeSaldoUsd: 4 }
  const r = resumoDoCredito(entrada)
  expect(r.saldoEstimadoUsd).toBeCloseTo(6)
  expect(r.faltaUsd).toBeCloseTo(5 + 4.2 - 6)
  expect(resumoDoCredito({ ...entrada, saldoUsd: 100 }).faltaUsd).toBe(0)
})

test('sem saldo informado: saldoEstimadoUsd e faltaUsd null', () => {
  const r = resumoDoCredito({ ...base, clientes: [cli('A')] })
  expect(r.saldoEstimadoUsd).toBeNull()
  expect(r.faltaUsd).toBeNull()
})

test('gastosDoMes separa testes e banco de imagens do total', () => {
  const linhas = [{ cliente_id: 'A', custo_usd: '1' }, { cliente_id: 'T', custo_usd: 2 }, { cliente_id: null, custo_usd: 0.5 }]
  expect(gastosDoMes(linhas, [{ id: 'A' }, { id: 'T', teste: true }])).toEqual({ total: 3.5, testesEBanco: 2.5 })
})

test('diasDoMes e dataHora usam o horário de São Paulo', () => {
  expect(diasDoMes(new Date('2026-12-01T02:00:00Z'))).toEqual({ diaDoMes: 30, diasNoMes: 30 }) // ainda é 30/11 em SP
  expect(dataHora('2026-12-01T17:30:00Z')).toBe('01/12 14:30')
})
