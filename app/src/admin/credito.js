// Quadro "Crédito da IA": compara o saldo da Anthropic com o que ainda pode ser gasto no mês.
// Tudo em US$; as cotas dos clientes (R$) são convertidas pelo mesmo fator do custo.

const conta = (c) => c.situacao === 'ativo' && !c.teste

export function resumoDoCredito({ clientes, porCliente, gastoMesUsd, gastoTestesEBancoUsd, fator, saldoUsd, gastoDesdeSaldoUsd, diaDoMes, diasNoMes }) {
  const pagantes = clientes.filter(conta)
  const cotasBrl = pagantes.reduce((s, c) => s + (c.cota_brl ?? 0), 0)
  const aindaPodemBrl = pagantes.reduce((s, c) => s + Math.max(0, (c.cota_brl ?? 0) - (porCliente.get(c.id)?.brl ?? 0)), 0)
  const aindaPodemUsd = aindaPodemBrl / fator
  const reservaUsd = (gastoTestesEBancoUsd / diaDoMes) * (diasNoMes - diaDoMes)
  const saldoEstimadoUsd = saldoUsd == null ? null : saldoUsd - gastoDesdeSaldoUsd
  const faltaUsd = saldoEstimadoUsd == null ? null : Math.max(0, aindaPodemUsd + reservaUsd - saldoEstimadoUsd)
  return { cotasBrl, cotasUsd: cotasBrl / fator, gastoMesUsd, aindaPodemUsd, reservaUsd, saldoEstimadoUsd, faltaUsd }
}

// Gasto do mês em US$ de todos os usos, e só o das contas de teste e do banco de imagens (cliente_id nulo).
export function gastosDoMes(linhas, clientes) {
  const teste = new Set(clientes.filter((c) => c.teste).map((c) => c.id))
  let total = 0, testesEBanco = 0
  for (const l of linhas) {
    const usd = Number(l.custo_usd) || 0
    total += usd
    if (!l.cliente_id || teste.has(l.cliente_id)) testesEBanco += usd
  }
  return { total, testesEBanco }
}

// Dia do mês e quantos dias o mês tem, no horário de São Paulo (UTC-3).
export function diasDoMes(agora = new Date()) {
  const sp = new Date(agora.getTime() - 3 * 3600 * 1000)
  return { diaDoMes: sp.getUTCDate(), diasNoMes: new Date(Date.UTC(sp.getUTCFullYear(), sp.getUTCMonth() + 1, 0)).getUTCDate() }
}

// "01/12 14:30" no horário de São Paulo.
export function dataHora(iso) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(iso)).map((x) => [x.type, x.value]))
  return `${p.day}/${p.month} ${p.hour}:${p.minute}`
}
