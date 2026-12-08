// Versão nova do app: cada publicação grava /versao.json (vite.config.js) e o app compara com a versão que ele
// está rodando. No celular o app instalado fica aberto por dias com o código antigo; assim ele se atualiza sozinho:
// - ao abrir (ou ao voltar para o app depois de um tempo fora): recarrega na hora, antes de a pessoa mexer;
// - no meio do uso: mostra uma faixa "Tem versão nova do PAT" com o botão Atualizar (nada se perde sem querer).
import { t } from './textos.js'
import { el } from './comum.js'

/* global __VERSAO_DO_APP__ */
const minhaVersao = typeof __VERSAO_DO_APP__ === 'string' ? __VERSAO_DO_APP__ : null
const CHAVE = 'pat.recarregouPara'
const FORA_MUITO_TEMPO = 5 * 60_000 // fora do app por mais que isso: ao voltar, pode recarregar direto
const DE_TEMPO_EM_TEMPO = 15 * 60_000

// A versão publicada agora; null se não deu para saber (sem internet, rodando no computador de desenvolvimento…).
export async function versaoPublicada(buscar = globalThis.fetch) {
  try {
    const r = await buscar(`/versao.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!r.ok) return null
    const v = (await r.json())?.versao
    return typeof v === 'string' && v ? v : null
  } catch {
    return null
  }
}

// O que fazer com a versão publicada: 'nada', 'recarregar' (agora, sem perguntar) ou 'avisar' (faixa com botão).
// `jaRecarregou`: a versão para a qual já recarregamos nesta aba (evita recarregar sem parar se algo segurar o antigo).
export function decidir({ minha, publicada, podeRecarregar, jaRecarregou }) {
  if (!minha || !publicada || publicada === minha) return 'nada'
  if (podeRecarregar && jaRecarregou !== publicada) return 'recarregar'
  return 'avisar'
}

let faixa = null
function mostrarFaixa() {
  if (faixa?.isConnected) return
  faixa = el('div', { class: 'faixa-versao', role: 'status' },
    el('span', { texto: t('versao.nova') }),
    el('button', { type: 'button', texto: t('versao.atualizar'), onclick: () => location.reload() }))
  document.body.append(faixa)
}

async function conferir(podeRecarregar) {
  const publicada = await versaoPublicada()
  const acao = decidir({ minha: minhaVersao, publicada, podeRecarregar, jaRecarregou: sessionStorage.getItem(CHAVE) })
  if (acao === 'recarregar') {
    sessionStorage.setItem(CHAVE, publicada)
    location.reload()
  } else if (acao === 'avisar') {
    mostrarFaixa()
  }
}

// Liga a conferência: ao abrir, ao voltar para o app e de tempo em tempo enquanto ele está à vista.
export function vigiarVersao() {
  if (!minhaVersao) return
  conferir(true)
  let saiuEm = null
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { saiuEm = Date.now(); return }
    const ficouFora = saiuEm !== null && Date.now() - saiuEm > FORA_MUITO_TEMPO
    saiuEm = null
    conferir(ficouFora)
  })
  setInterval(() => { if (!document.hidden) conferir(false) }, DE_TEMPO_EM_TEMPO)
}
