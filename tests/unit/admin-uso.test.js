import { resumoDoUso, textoDoUso } from '../../app/src/admin/uso.js'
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
  expect(resumoDoUso([], clientes).porCliente.get('C')).toEqual({ usos: 0, usd: 0 })
  expect(resumoDoUso(linhas, clientes).porCliente.get('C')).toEqual({ usos: 0, usd: 0 })
})

test('custo nulo conta o uso e não soma dinheiro', () => {
  const r = resumoDoUso([{ cliente_id: 'A', custo_usd: null }], clientes)
  expect(r.porCliente.get('A')).toEqual({ usos: 1, usd: 0 })
})

test('textos do uso e da chave de teste', () => {
  expect(textoDoUso({ usos: 2, usd: 0.15 })).toBe('2 usos · US$ 0,15')
  expect(textoDoUso({ usos: 1, usd: 0 })).toBe('1 uso · US$ 0,00')
  expect(t('admin.teste')).toBe('Conta de teste')
  expect(t('admin.teste.etiqueta')).toBe('TESTE')
})
