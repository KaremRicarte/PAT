// A versão do app que está rodando, gravada no build por vite.config.js:
// - __VERSAO_DO_APP__: a hora da publicação (o app compara com /versao.json para se atualizar);
// - __NUMERO_DA_VERSAO__: o número que aparece no pé das telas, "v9.12.1" = dia 9/12, 1ª publicação do dia.
/* global __VERSAO_DO_APP__, __NUMERO_DA_VERSAO__ */
export const minhaVersao = typeof __VERSAO_DO_APP__ === 'string' ? __VERSAO_DO_APP__ : null
const meuNumero = typeof __NUMERO_DA_VERSAO__ === 'string' ? __NUMERO_DA_VERSAO__ : null

// O dia e o mês (horário de Brasília) de uma data ISO, sem zero à esquerda: { dia: 9, mes: 12 }.
function diaDeBrasilia(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const p = Object.fromEntries(new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'numeric' })
    .formatToParts(d).map((x) => [x.type, Number(x.value)]))
  return { dia: p.day, mes: p.month }
}

// O número de uma publicação nova: "v{dia}.{mês}.{n}", n = 1 na primeira do dia; se a que está no ar é do mesmo dia,
// o n dela + 1. `noAr` = o /versao.json publicado ({ numero }), ou null se não deu para ler.
export function numeroDaVersao(agoraISO, noAr) {
  const hoje = diaDeBrasilia(agoraISO)
  if (!hoje) return null
  const prefixo = `v${hoje.dia}.${hoje.mes}.`
  const anterior = typeof noAr?.numero === 'string' && noAr.numero.startsWith(prefixo) ? Number(noAr.numero.slice(prefixo.length)) : 0
  return `${prefixo}${Number.isInteger(anterior) && anterior > 0 ? anterior + 1 : 1}`
}

// O que aparece no pé das telas ("v9.12.1"); null sem número (computador de desenvolvimento).
export const rotuloDaVersao = (numero = meuNumero) => numero || null
