// As vagas de texto dos modelos com foto, preenchidas por regra (sem IA) a partir das peças que o post já tem
// (a mesma forma de pecasDaArte: titulo, gancho, meio, convite, blocos { gancho, meios, convite }, itens opcional).

const LEGENDA_MAX = 120
const quebrarFrases = (s) => String(s ?? '').split(/\n+/).flatMap((l) => l.split(/(?<=[.!?…])\s+/)).map((x) => x.trim()).filter(Boolean)
const semPonto = (s) => s.replace(/[\s.,;:!?…]+$/, '')

// Todos os textos de corpo do post, por linha (gancho, meios, convite).
function linhasDoPost(p) {
  const b = p.blocos ?? {}
  return [p.gancho, p.meio, ...(b.meios ?? []), p.convite, b.convite]
    .flatMap((t) => String(t ?? '').split(/\n+/)).map((x) => x.trim()).filter(Boolean)
}

// `explica` (opcional): a frase que explica o gancho; entra inteira, só depois de todo o gancho e se couber.
function legendaDe(gancho, explica) {
  const frases = quebrarFrases(gancho)
  if (!frases.length) return null
  let s = '', coube = true
  for (const fr of frases) { if ((s ? `${s} ${fr}` : fr).length > LEGENDA_MAX) { coube = false; break } s = s ? `${s} ${fr}` : fr }
  // gancho sem pontuação final: o ponto entra antes da frase de apoio
  const ligado = /[.!?…]$/.test(s) ? s : `${s}.`
  if (coube && explica && `${ligado} ${explica}`.length <= LEGENDA_MAX) s = `${ligado} ${explica}`
  if (s) return s
  const corte = frases[0].slice(0, LEGENDA_MAX).replace(/\s+\S*$/, '')
  return `${semPonto(corte)}…`
}

function antesHoje(p) {
  const frases = [p.gancho, p.meio, ...(p.blocos?.meios ?? [])].flatMap(quebrarFrases)
  const i = frases.findIndex((f) => /^antes\b/i.test(f))
  if (i < 0) return null
  const h = frases.findIndex((f, j) => j > i && /^(hoje|agora)\b/i.test(f))
  return h < 0 ? null : { antes: semPonto(frases[i]), hoje: semPonto(frases[h]) }
}

function itensDe(p) {
  if (Array.isArray(p.itens) && p.itens.length) return p.itens.map((x) => semPonto(String(x).split(/[.,;:!?…—–]/)[0].trim())).filter(Boolean)
  return linhasDoPost(p).map((l) => /^\d+\s*[.)\-–]\s*(.+)$/.exec(l)?.[1]).filter(Boolean)
    .map((x) => x.split(/[.,;:!?…—–]/)[0].trim()).filter(Boolean)
}

// Todo texto composto (NFC): "ê" num só caractere, nunca "e" + acento solto (a fonte desenha o acento fora do lugar).
const nfc = (x) => (typeof x === 'string' ? x.normalize('NFC') : Array.isArray(x) ? x.map(nfc)
  : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, nfc(y)])) : x)

export function vagasDoPost(pecas) {
  return nfc(vagasCruas(pecas))
}

function vagasCruas(pecas) {
  const p = pecas ?? {}
  const titulo = String(p.titulo ?? '').trim()
  const v = { titulo }
  const palavras = titulo.split(/\s+/).filter(Boolean)
  const ultima = palavras.at(-1)?.replace(/[.,;:!?…]+$/, '') ?? ''
  if (palavras.length >= 3 && ultima && ultima.length <= 12) {
    v.palavraMao = ultima
    v.tituloSemPalavra = palavras.slice(0, -1).join(' ')
  }
  const linhas = linhasDoPost(p)
  // as opções vêm da mesma regra do post (pecas.opcoes); sem elas, procura a linha "Enquete:" em qualquer parágrafo
  const doTexto = () => {
    const l = linhas.map((x) => /^Enquete:\s*(.+)$/i.exec(x)?.[1]).find(Boolean)
    const o = l ? l.split('/').map((x) => x.trim()) : []
    return o.length === 2 && o.every(Boolean) ? o : null
  }
  const opcoes = p.enquete ? (Array.isArray(p.opcoes) && p.opcoes.length === 2 ? p.opcoes.map((x) => String(x).trim()) : doTexto()) : null
  if (p.enquete) {
    if (opcoes && titulo) v.enquete = { pergunta: titulo, opcoes }
  } else {
    if (p.gancho) {
      // título afirmativo (sem "?"): o gancho sozinho deixaria a ideia pela metade, então a frase de apoio leva também
      // a 1ª frase do meio (se couber nos 120 caracteres); título-pergunta: só o gancho, como sempre
      const meio = quebrarFrases(p.meio ?? p.blocos?.meios?.[0]).find((f) => !/^(Caixinha|Enquete):/i.test(f))
      const l = legendaDe(p.gancho, /\?\s*$/.test(titulo) ? null : meio)
      if (l) v.legenda = l
    }
    const caixinha = linhas.map((l) => /^Caixinha:\s*(.+)$/i.exec(l)?.[1]).find(Boolean)
    if (caixinha) v.pergunta = caixinha
    else if (/\?\s*$/.test(titulo)) v.pergunta = titulo
  }
  const ah = antesHoje(p)
  if (ah) Object.assign(v, ah)
  const itens = itensDe(p)
  if (itens.length) v.itens = itens
  return v
}
