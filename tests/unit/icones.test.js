// Ícones do PAT: os símbolos dos textos viram <svg class="ic"> e o texto continua o mesmo (o símbolo fica no <desc>).
import { beforeAll, afterAll, describe, expect, test } from 'vitest'

class No {
  constructor(tag) { this.tag = tag; this.attrs = {}; this.filhos = []; this._texto = '' }
  setAttribute(k, v) { this.attrs[k] = String(v) }
  append(...n) { this.filhos.push(...n) }
  set textContent(v) { this._texto = v }
  get textContent() { return this._texto + this.filhos.map((f) => (typeof f === 'string' ? f : f.textContent)).join('') }
}
beforeAll(() => { globalThis.document = { createElementNS: (_ns, tag) => new No(tag) } })
afterAll(() => { delete globalThis.document })

const { comIcones, icone } = await import('../../app/src/icones.js')
const texto = (partes) => partes.map((p) => (typeof p === 'string' ? p : p.textContent)).join('')

describe('comIcones', () => {
  test('troca os símbolos pelos ícones e mantém o texto igual', () => {
    for (const s of ['⚙ Meu negócio', 'Aprovado ✓', '🏷️ Vem aí: Natal · 25/12', '✨ O PAT está melhorando… 3 de 9', '🔕']) {
      const partes = comIcones(s)
      expect(partes.some((p) => typeof p !== 'string'), s).toBe(true)
      expect(texto(partes), s).toBe(s)
    }
    const [ic, resto] = comIcones('⚙ Meu negócio')
    expect(ic.attrs.class).toBe('ic ic-engrenagem')
    expect(ic.attrs['aria-hidden']).toBe('true')
    expect(resto).toBe(' Meu negócio')
  })
  test('texto sem símbolo (e as setas de navegação) fica como está', () => {
    expect(comIcones('Sair')).toEqual(['Sair'])
    expect(comIcones('← Voltar para o calendário')).toEqual(['← Voltar para o calendário'])
    expect(comIcones('')).toEqual([''])
  })
  test('ícone sólido: um caminho cheio só, sem bolinha verde', () => {
    for (const n of ['sino', 'engrenagem', 'fechar']) {
      const f = icone(n).filhos
      expect(f.map((x) => x.tag)).toEqual(['path'])
      expect(f[0].attrs.d.length).toBeGreaterThan(10)
    }
  })
})
