// Ícones do PAT (marca 2026-12): sólidos, pintados por inteiro na cor do texto: preto no fundo claro e verde-limão
// no fundo escuro (pedidos da Karem em 2026-12-09: sem bolinha verde, preto sólido, nada de só contorno).
// Desenhados com DOM (nada de innerHTML). Os textos continuam com os símbolos de sempre (⚙, 🔔, ✓...): comIcones
// troca cada símbolo pelo ícone na hora de mostrar (el, em comum.js, já faz isso).
// Desenhos: viewBox 24, um caminho cheio por ícone (com base nos Material Icons, licença Apache 2.0).
const SVG = 'http://www.w3.org/2000/svg'

const DESENHOS = {
  engrenagem: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z',
  sino: 'M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z',
  semSino: 'M20 18.69L7.84 6.14 5.27 3.49 4 4.76l2.8 2.8v.01c-.52.99-.8 2.16-.8 3.42v5l-2 2v1h13.73l2 2L21 19.72l-1-1.03zM12 22c1.11 0 2-.89 2-2h-4c0 1.11.89 2 2 2zm6-7.32V11c0-3.08-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68c-.15.03-.29.08-.42.12-.1.03-.2.07-.3.11h-.01c-.01 0-.01 0-.02.01-.23.09-.46.2-.68.31 0 0-.01 0-.01.01L18 14.68z',
  relogio: 'M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm4.2 14.2L11 13V7h1.5v5.2l4.5 2.7-.8 1.3z',
  ampulheta: 'M6 2v6h.01L6 8.01 10 12l-4 4 .01.01H6V22h12v-5.99h-.01L18 16l-4-4 4-3.99-.01-.01H18V2H6z',
  balao: 'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z',
  enviar: 'M5 20h14v-2H5v2zm0-10h4v6h6v-6h4l-7-7-7 7z',
  brilho: 'M19 9l1.25-2.75L23 5l-2.75-1.25L19 1l-1.25 2.75L15 5l2.75 1.25L19 9zm-7.5.5L9 4 6.5 9.5 1 12l5.5 2.5L9 20l2.5-5.5L17 12l-5.5-2.5zM19 15l-1.25 2.75L15 19l2.75 1.25L19 23l1.25-2.75L23 19l-2.75-1.25L19 15z',
  calendario: 'M8 1h2v2h4V1h2v2h3c1.1 0 2 .9 2 2v3H3V5c0-1.1.9-2 2-2h3V1zM3 10h18v10c0 1.1-.9 2-2 2H5c-1.1 0-2-.9-2-2V10zm10 3v5h5v-5h-5z',
  etiqueta: 'M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58.55 0 1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41 0-.55-.23-1.06-.59-1.42zM5.5 7C4.67 7 4 6.33 4 5.5S4.67 4 5.5 4 7 4.67 7 5.5 6.33 7 5.5 7z',
  alerta: 'M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z',
  compartilhar: 'M16 5l-1.42 1.42-1.59-1.59V16h-1.98V4.83L9.42 6.42 8 5l4-4 4 4zm4 5v11c0 1.1-.9 2-2 2H6c-1.11 0-2-.9-2-2V10c0-1.11.89-2 2-2h3v2H6v11h12V10h-3V8h3c1.1 0 2 .89 2 2z',
  adicionar: 'M19 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-2 10h-4v4h-2v-4H7v-2h4V7h2v4h4v2z',
  celular: 'M15.5 1h-8C6.12 1 5 2.12 5 3.5v17C5 21.88 6.12 23 7.5 23h8c1.38 0 2.5-1.12 2.5-2.5v-17C18 2.12 16.88 1 15.5 1zm-4 21c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm4.5-4H7V4h9v14z',
  lapis: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
  seta: 'M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z',
  certo: 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
  fechar: 'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
}

// Símbolo dos textos → ícone. Setas de navegação (← →) e os triângulos dos menus (▾ ▴) ficam como letra.
const DO_SIMBOLO = new Map([
  ['⚙', 'engrenagem'], ['🔔', 'sino'], ['🔕', 'semSino'], ['🕒', 'relogio'], ['⏳', 'ampulheta'], ['💬', 'balao'],
  ['📤', 'enviar'], ['✨', 'brilho'], ['📅', 'calendario'], ['🏷', 'etiqueta'], ['⚠', 'alerta'], ['⬆', 'compartilhar'],
  ['➕', 'adicionar'], ['📲', 'celular'], ['✏', 'lapis'], ['➜', 'seta'], ['✓', 'certo'], ['✕', 'fechar'],
])
const SIMBOLOS = new RegExp(`(${[...DO_SIMBOLO.keys()].join('|')})️?`, 'gu')

// <svg class="ic"> do ícone `nome` (aria-hidden: o texto ao lado já diz o que é). `simbolo`: o símbolo que ele
// substitui, guardado num <desc> (não aparece, mas o textContent do texto continua o mesmo de antes).
export function icone(nome, simbolo) {
  const d = DESENHOS[nome]
  const s = document.createElementNS(SVG, 'svg')
  s.setAttribute('class', `ic ic-${nome}`)
  s.setAttribute('viewBox', '0 0 24 24')
  s.setAttribute('aria-hidden', 'true')
  s.setAttribute('focusable', 'false')
  if (simbolo) {
    const desc = document.createElementNS(SVG, 'desc'); desc.textContent = simbolo; s.append(desc)
  }
  const p = document.createElementNS(SVG, 'path'); p.setAttribute('d', d); s.append(p)
  return s
}

// Partes de um texto com os símbolos trocados pelos ícones: ['texto', <svg>, 'texto'...]. Sem símbolo: [texto].
export function comIcones(texto) {
  const s = String(texto ?? '')
  const achados = [...s.matchAll(SIMBOLOS)]
  if (!achados.length) return [s]
  const partes = []
  let resto = 0
  for (const m of achados) {
    const antes = s.slice(resto, m.index)
    if (antes) partes.push(antes)
    partes.push(icone(DO_SIMBOLO.get(m[1]), m[0]))
    resto = m.index + m[0].length
  }
  if (resto < s.length) partes.push(s.slice(resto))
  return partes
}

// Troca o conteúdo de `n` pelo texto com ícones (no lugar de n.textContent = texto).
export function porTexto(n, texto) {
  n.replaceChildren(...comIcones(texto))
}
