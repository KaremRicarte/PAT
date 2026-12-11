// DOM mínimo para testar peças de tela montadas com el() (não há jsdom no projeto).
class No {
  constructor(tag) { this.tag = tag; this.attrs = {}; this.filhos = []; this.ouvintes = {}; this.className = ''; this._texto = '' }
  setAttribute(k, v) { this.attrs[k] = String(v) }
  getAttribute(k) { return this.attrs[k] ?? null }
  get href() { return this.attrs.href }
  get target() { return this.attrs.target }
  get rel() { return this.attrs.rel }
  append(...fs) { this.filhos.push(...fs) }
  replaceChildren(...fs) { this.filhos = [...fs] }
  addEventListener(nome, f) { this.ouvintes[nome] = f }
  remove() {}
  close() { this.fechado = true; this.ouvintes.close?.() }
  focus() { this.focado = true }
  click() { this.ouvintes.click?.() }
  set textContent(v) { this._texto = v }
  get textContent() { return this._texto + this.filhos.map((f) => (typeof f === 'string' ? f : f.textContent)).join('') }
  querySelector(tag) { return this.todos().find((n) => n.tag === tag) ?? null }
  todos() { return this.filhos.flatMap((f) => (typeof f === 'string' ? [] : [f, ...f.todos()])) }
}
export const instalarFalsoDom = () => {
  globalThis.document = { createElement: (tag) => new No(tag), addEventListener() {}, removeEventListener() {} }
}
