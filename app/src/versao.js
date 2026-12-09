// A versão do app que está rodando (a hora da publicação, gravada no build por vite.config.js).
/* global __VERSAO_DO_APP__ */
export const minhaVersao = typeof __VERSAO_DO_APP__ === 'string' ? __VERSAO_DO_APP__ : null

// O número curto que aparece no pé das telas: dia/mês e hora de Brasília da publicação ("versão 09/12 09:44").
// null sem versão (computador de desenvolvimento) ou versão que não é uma data.
export function rotuloDaVersao(versao = minhaVersao) {
  const d = versao ? new Date(versao) : null
  if (!d || Number.isNaN(d.getTime())) return null
  const p = Object.fromEntries(new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(d).map((x) => [x.type, x.value]))
  return `versão ${p.day}/${p.month} ${p.hour}:${p.minute}`
}
