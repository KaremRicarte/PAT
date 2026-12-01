import { resumoDoUso, textoDoUso, fatorBrl, situacaoDaCota } from '../../app/src/admin/uso.js'
import { t } from '../../app/src/textos.js'

const clientes = [{ id: 'A', teste: false }, { id: 'B', teste: true }, { id: 'C', teste: false }]
const linhas = [
  { cliente_id: 'A', custo_usd: '0.05' },
  { cliente_id: 'A', custo_usd: 0.1 },
  { cliente_id: 'B', custo_usd: 0.2 },
  { cliente_id: null, custo_usd: 1 }, // banco de imagens do admin: fora dos totais
]

test('uso do mês por cliente e totais de clientes reais × testes', () => {
  const r = resumoDoUso(linhas, clientes)
  expect(r.porCliente.get('A').usos).toBe(2)
  expect(r.porCliente.get('A').usd).toBeCloseTo(0.15)
  expect(r.reais.usos).toBe(2)
  expect(r.reais.usd).toBeCloseTo(0.15)
  expect(r.testes.usos).toBe(1)
  expect(r.testes.usd).toBeCloseTo(0.2)
})

test('cliente sem uso no mês aparece com zero', () => {
  expect(resumoDoUso([], clientes).porCliente.get('C')).toEqual({ usos: 0, usd: 0, brl: 0 })
  expect(resumoDoUso(linhas, clientes).porCliente.get('C')).toEqual({ usos: 0, usd: 0, brl: 0 })
})

test('custo nulo conta o uso e não soma dinheiro', () => {
  const r = resumoDoUso([{ cliente_id: 'A', custo_usd: null }], clientes)
  expect(r.porCliente.get('A')).toEqual({ usos: 1, usd: 0, brl: 0 })
})

test('fatorBrl: 5 com 6% = 5.3; sem cotação usa 6', () => {
  expect(fatorBrl(5, 6)).toBe(5.3)
  expect(fatorBrl(null, 6)).toBeCloseTo(6.36)
})

test('resumoDoUso soma custo_brl e, sem ele, converte custo_usd', () => {
  const r = resumoDoUso([{ cliente_id: 'A', custo_usd: '1', custo_brl: '5.3' }, { cliente_id: 'A', custo_usd: '1', custo_brl: null }], clientes, 5.3)
  expect(r.porCliente.get('A').brl).toBeCloseTo(10.6)
  expect(r.porCliente.get('A').usd).toBe(2)
  expect(r.reais.brl).toBeCloseTo(10.6)
})

test('textoDoUso: US$ 1,84 · R$ 10,72', () => {
  expect(textoDoUso({ usd: 1.84, brl: 10.72 })).toBe('US$ 1,84 · R$ 10,72')
})

test('situacaoDaCota: 79% sem selo, 80% alerta, 100% esgotada, teste sem limite', () => {
  expect(situacaoDaCota(19.75, 25, false)).toEqual({ pct: 79, selo: null })
  expect(situacaoDaCota(20, 25, false)).toEqual({ pct: 80, selo: 'alerta' })
  expect(situacaoDaCota(30, 25, false)).toEqual({ pct: 100, selo: 'esgotada' })
  expect(situacaoDaCota(30, 25, true)).toEqual({ pct: 100, selo: 'teste' })
})

test('teste_fim: uso de antes do fim do teste não entra na cota do cliente, mas entra nos totais', () => {
  const cs = [{ id: 'D', teste: false, teste_fim: '2026-12-10T00:00:00Z' }]
  const ls = [
    { cliente_id: 'D', custo_usd: 1, custo_brl: 5, criado_em: '2026-12-05T00:00:00Z' },
    { cliente_id: 'D', custo_usd: 1, custo_brl: 3, criado_em: '2026-12-12T00:00:00Z' },
  ]
  const r = resumoDoUso(ls, cs)
  expect(r.porCliente.get('D').brl).toBe(3)
  expect(r.porCliente.get('D').usos).toBe(1)
  expect(r.reais.brl).toBe(8)
})

test('situacaoDaCota: cota 0 não teste é esgotada com 100%', () => {
  expect(situacaoDaCota(0, 0, false)).toEqual({ pct: 100, selo: 'esgotada' })
  expect(situacaoDaCota(0, 0, true)).toEqual({ pct: 100, selo: 'teste' })
})

test('textos da chave de teste', () => {
  expect(t('admin.teste')).toBe('Conta de teste')
  expect(t('admin.teste.etiqueta')).toBe('TESTE')
})
