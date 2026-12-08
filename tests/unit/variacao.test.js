// Foto repetida no mês: cada volta sai com outra variação; o mesmo dia, a mesma variação.
import { vezDaFoto, variacaoDaVez, VARIACOES } from '../../app/src/artes/variacao.js'

const p = (data, foto_path = 'u/banco/banco-a.jpg') => ({ data, foto_path })

test('vezDaFoto conta os dias anteriores com a mesma foto (não os posts)', () => {
  const posts = [p('2026-12-01'), p('2026-12-01'), p('2026-12-05'), p('2026-12-09', 'u/banco/banco-b.jpg'), p('2026-12-20')]
  expect(vezDaFoto(p('2026-12-01'), posts)).toBe(0)
  expect(vezDaFoto(p('2026-12-05'), posts)).toBe(1)
  expect(vezDaFoto(p('2026-12-20'), posts)).toBe(2)
  expect(vezDaFoto(p('2026-12-09', 'u/banco/banco-b.jpg'), posts)).toBe(0)
  expect(vezDaFoto({ data: '2026-12-20', foto_path: null }, posts)).toBe(0)
  expect(vezDaFoto(p('2026-12-20'), undefined)).toBe(0)
})

test('variacaoDaVez: 0 = a foto como está; depois um ciclo de variações diferentes entre si', () => {
  expect(variacaoDaVez(0)).toBeNull()
  const ciclo = [1, 2, 3, 4].map(variacaoDaVez)
  expect(new Set(ciclo.map((v) => JSON.stringify(v))).size).toBe(4)
  expect(variacaoDaVez(5)).toEqual(variacaoDaVez(1))
  for (const v of VARIACOES) expect(v.zoom).toBeGreaterThan(1)
})
