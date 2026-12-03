// "Voltar" no 1º passo do quiz do mês: nunca some (no 1º mês leva ao "Meu negócio").
import { instalarFalsoDom } from './falsoDom.js'
instalarFalsoDom()
import { voltarDoQuizMes } from '../../app/src/cliente/mes.js'

describe('voltarDoQuizMes', () => {
  it('com meses gerados, volta ao calendário (atualizar)', () => {
    const atualizar = () => {}
    expect(voltarDoQuizMes({ meses: [{ ano_mes: '2026-12' }], atualizar })).toBe(atualizar)
  })
  it('no 1º mês (sem meses), abre o "Meu negócio" com o mesmo ctx', () => {
    const ctx = { meses: [], atualizar: () => {} }
    const abertos = []
    const voltar = voltarDoQuizMes(ctx, (c) => abertos.push(c))
    expect(typeof voltar).toBe('function')
    voltar()
    expect(abertos).toEqual([ctx])
  })
})
