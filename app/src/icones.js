// Ícones do PAT (marca 2026-12): traço preto arredondado (cor do texto) com uma bolinha verde-limão por trás,
// todos no mesmo desenho. Desenhados com DOM (nada de innerHTML). Os textos continuam com os símbolos de sempre
// (⚙, 🔔, ✓...): comIcones troca cada símbolo pelo ícone na hora de mostrar (el, em comum.js, já faz isso).
// Traços: viewBox 24, linhas de 2px (com base nos ícones Lucide, licença ISC).
const SVG = 'http://www.w3.org/2000/svg'

// nome: { a: [cx, cy, r] da bolinha verde (ou null), d: caminhos, c: círculos [cx, cy, r] }
const DESENHOS = {
  engrenagem: {
    a: [12, 12, 4.5],
    d: ['M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z'],
    c: [[12, 12, 3]],
  },
  sino: { a: [12, 11, 5.5], d: ['M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9', 'M10.3 21a1.94 1.94 0 0 0 3.4 0'] },
  semSino: {
    a: [12, 11, 5.5],
    d: ['M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5', 'M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7', 'M10.3 21a1.94 1.94 0 0 0 3.4 0', 'M2 2l20 20'],
  },
  relogio: { a: [15.5, 8.5, 5.5], d: ['M12 6v6l4 2'], c: [[12, 12, 10]] },
  ampulheta: {
    a: [12, 17.5, 4.5],
    d: ['M5 22h14', 'M5 2h14', 'M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22', 'M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2'],
  },
  balao: { a: [14.5, 10, 6], d: ['M7.9 20A9 9 0 1 0 4 16.1L2 22Z'] },
  enviar: { a: [12, 15.5, 5], d: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'M17 8l-5-5-5 5', 'M12 3v12'] },
  brilho: {
    a: [12, 12, 5],
    d: ['M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z', 'M20 3v4', 'M22 5h-4'],
  },
  calendario: { a: [15, 15.5, 4.5], d: ['M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'M16 2v4', 'M8 2v4', 'M3 10h18'] },
  etiqueta: {
    a: [13.5, 13.5, 5],
    d: ['M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z'],
    c: [[7.5, 7.5, 1]],
  },
  alerta: { a: [12, 15, 5], d: ['M21.73 18l-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3', 'M12 9v4', 'M12 17h.01'] },
  compartilhar: { a: [12, 16.5, 4.5], d: ['M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8', 'M16 6l-4-4-4 4', 'M12 2v13'] },
  adicionar: { a: [15, 9, 5], d: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M8 12h8', 'M12 8v8'] },
  celular: { a: [12, 10, 4.5], d: ['M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z', 'M12 18h.01'] },
  lapis: {
    a: [8, 16, 4.5],
    d: ['M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z', 'M15 5l4 4'],
  },
  seta: { a: [9, 12, 4.5], d: ['M5 12h14', 'M12 5l7 7-7 7'] },
  certo: { a: [9.5, 9.5, 5], d: ['M20 6L9 17l-5-5'] },
  fechar: { a: null, d: ['M18 6L6 18', 'M6 6l12 12'] },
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
  if (d.a) {
    const b = document.createElementNS(SVG, 'circle')
    b.setAttribute('class', 'acento')
    b.setAttribute('cx', d.a[0]); b.setAttribute('cy', d.a[1]); b.setAttribute('r', d.a[2])
    s.append(b)
  }
  for (const p of d.d ?? []) {
    const n = document.createElementNS(SVG, 'path'); n.setAttribute('d', p); s.append(n)
  }
  for (const [cx, cy, r] of d.c ?? []) {
    const n = document.createElementNS(SVG, 'circle')
    n.setAttribute('cx', cx); n.setAttribute('cy', cy); n.setAttribute('r', r); s.append(n)
  }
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
