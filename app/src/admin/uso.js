// Uso da IA no mês, para o painel: por cliente e os totais de clientes reais × contas de teste.
// As linhas vêm de uso_ia; cliente_id nulo é o banco de imagens do admin e fica fora dos totais.

const COTACAO_RESERVA = 6.0 // só para conferir a cota quando o banco ainda não tem cotação
const zero = () => ({ usos: 0, usd: 0, brl: 0 })

// Quanto vale 1 US$ em R$ já com o acréscimo do cartão: cotação × (1 + acréscimo/100).
export const fatorBrl = (cotacao, acrescimo) => ((cotacao ?? COTACAO_RESERVA) * (100 + acrescimo)) / 100

export function resumoDoUso(linhas, clientes, fator = fatorBrl(null, 0)) {
  const porCliente = new Map(clientes.map((c) => [c.id, zero()]))
  const teste = new Map(clientes.map((c) => [c.id, Boolean(c.teste)]))
  const testeFim = new Map(clientes.filter((c) => c.teste_fim).map((c) => [c.id, new Date(c.teste_fim).getTime()]))
  const reais = zero(), testes = zero()
  for (const l of linhas) {
    if (!l.cliente_id) continue
    const usd = Number(l.custo_usd) || 0 // o Postgres devolve numeric como texto
    const brl = l.custo_brl != null ? Number(l.custo_brl) || 0 : usd * fator
    // uso de antes do fim do teste é dinheiro gasto (entra nos totais), mas não conta na cota do cliente
    const antesDoFim = l.criado_em && testeFim.has(l.cliente_id) && new Date(l.criado_em).getTime() < testeFim.get(l.cliente_id)
    if (!antesDoFim) {
      const c = porCliente.get(l.cliente_id) ?? zero()
      c.usos++; c.usd += usd; c.brl += brl
      porCliente.set(l.cliente_id, c)
    }
    const total = teste.get(l.cliente_id) ? testes : reais
    total.usos++; total.usd += usd; total.brl += brl
  }
  return { porCliente, reais, testes }
}

// 5.5 -> "5,50"
export const virgula = (n) => n.toFixed(2).replace('.', ',')

// "US$ 1,84 · R$ 10,72"
export const textoDoUso = ({ usd, brl }) => `US$ ${virgula(usd)} · R$ ${virgula(brl)}`

// Percentual da cota gasto (para a barra, de 0 a 100) e o selo: 80% alerta, 100% esgotada, teste sem limite.
export function situacaoDaCota(brl, cota, teste) {
  const bruto = cota > 0 ? (brl / cota) * 100 : 100 // cota zerada: sem IA no mês
  const pct = Math.min(100, Math.round(bruto))
  if (teste) return { pct, selo: 'teste' }
  return { pct, selo: bruto >= 100 ? 'esgotada' : bruto >= 80 ? 'alerta' : null }
}
