// Escolha das ideias do mês (só a criadora, quando o nicho dela tem ideias): fica no passo dos temas do quiz do mês.
// A lista vem da RPC ideias_do_meu_nicho (título, categoria, formato, época e último mês em que saiu).
// O que ela marcar vai para o gerar-mes e sai primeiro; o limite é o número de vagas do mês (feed e stories à parte).
import { t } from '../textos.js'
import { el } from '../comum.js'
import { ehDeStories, MESES_SEM_REPETIR } from '../../../supabase/functions/_shared/modelos/ideias.ts'
import { vagasDeIdeias } from '../../../supabase/functions/_shared/modelos/gerar.ts'
import { lerFrequencia } from '../../../supabase/functions/_shared/modelos/tipos.ts'
import { RAMOS, estrategiasDoRamo } from '../../../supabase/functions/_shared/modelos/ramos/index.ts'
import { lerRedes, mesesAntes } from '../../../supabase/functions/gerar-mes/acoes.ts'

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

// '2026-10' -> 'out/2026'
export function mesCurto(anoMes) {
  const [ano, mes] = anoMes.split('-')
  return `${MESES_CURTOS[Number(mes) - 1]}/${ano}`
}

// A ideia saiu nos últimos MESES_SEM_REPETIR meses antes do mês alvo (a mesma janela do gerar-mes)?
export const saiuHaPouco = (ultimoUso, anoMes) =>
  Boolean(ultimoUso) && ultimoUso >= mesesAntes(anoMes, MESES_SEM_REPETIR) && ultimoUso < anoMes

// Tira as ideias de época que não caem no mês e agrupa por categoria, na ordem em que aparecem.
// Devolve [{ categoria, ideias }].
export function ideiasDaTela(linhas, anoMes) {
  const mes = Number(anoMes.slice(5, 7))
  const grupos = new Map()
  for (const i of linhas ?? []) {
    if (i.sazonalidade?.length && !i.sazonalidade.includes(mes)) continue
    if (!grupos.has(i.categoria)) grupos.set(i.categoria, [])
    grupos.get(i.categoria).push(i)
  }
  return [...grupos].map(([categoria, ideias]) => ({ categoria, ideias }))
}

// Quantas ideias cabem no mês, com a mesma regra do servidor (gerar-mes): { feed, stories }.
export function vagasDoMes({ cliente, alvo, negocio, produtos }) {
  const ramo = RAMOS[cliente.ramo]
  const lista = estrategiasDoRamo(ramo.id)
  return vagasDeIdeias({
    ramo: cliente.ramo, estrategia: lista.length === 1 ? lista[0] : 'crescer', anoMes: alvo.anoMes, inicio: alvo.inicio,
    negocio, produtos, redes: lerRedes(cliente.redes), frequencia: lerFrequencia(cliente.frequencia),
  })
}

const texto = (escolhidas, vagas) =>
  t(escolhidas === 1 ? 'ideias.contador.1' : 'ideias.contador', { n: escolhidas, feed: vagas.feed, stories: vagas.stories })

// A lista para marcar: uma categoria recolhível por grupo, cada ideia com título, formato e "saiu em <mês>".
// escolhidas: ids já marcados (ex.: ao voltar). aoMudar(ids) recebe a lista nova, na ordem dos cliques.
export function montarEscolhaIdeias({ ideias, escolhidas = [], vagas, anoMes, aoMudar }) {
  const grupos = ideiasDaTela(ideias, anoMes)
  const naTela = grupos.flatMap((g) => g.ideias)
  const porId = new Map(naTela.map((i) => [i.id, i]))
  let marcadas = escolhidas.filter((id) => porId.has(id))
  const caixas = []
  const contador = el('p', { class: 'contador-ideias', 'aria-live': 'polite' })

  function atualizar() {
    const stories = marcadas.filter((id) => ehDeStories(porId.get(id))).length
    const cheio = { feed: marcadas.length - stories >= vagas.feed, stories: stories >= vagas.stories }
    for (const { caixa, ideia } of caixas) caixa.disabled = !caixa.checked && cheio[ehDeStories(ideia) ? 'stories' : 'feed']
    contador.textContent = texto(marcadas.length, vagas)
  }

  const item = (ideia) => {
    const id = `ideia-${ideia.id}`
    const caixa = el('input', { type: 'checkbox', id, value: ideia.id, checked: marcadas.includes(ideia.id) })
    caixa.checked = marcadas.includes(ideia.id)
    caixa.addEventListener('change', () => {
      marcadas = caixa.checked ? [...marcadas, ideia.id] : marcadas.filter((x) => x !== ideia.id)
      atualizar()
      aoMudar(marcadas)
    })
    caixas.push({ caixa, ideia })
    const detalhe = [t(`ideias.formato.${ideia.formato}`), saiuHaPouco(ideia.ultimo_uso, anoMes) ? t('ideias.saiu', { mes: mesCurto(ideia.ultimo_uso) }) : null]
    return el('label', { class: 'caixinha ideia', for: id }, caixa,
      el('span', {}, el('strong', { texto: ideia.titulo }), el('small', { texto: detalhe.filter(Boolean).join(' · ') })))
  }

  const lista = grupos.map((g) => el('details', { class: 'ideias-cat', open: g.ideias.some((i) => marcadas.includes(i.id)) || undefined },
    el('summary', { texto: `${g.categoria} (${g.ideias.length})` }), ...g.ideias.map(item)))
  atualizar()
  return el('div', { class: 'escolha-ideias' },
    el('p', { class: 'muted', texto: t('ideias.dica') }), contador, lista)
}
