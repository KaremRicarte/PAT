// Uso da IA no mês, para o painel: por cliente e os totais de clientes reais × contas de teste.
// As linhas vêm de uso_ia; cliente_id nulo é o banco de imagens do admin e fica fora dos totais.

const zero = () => ({ usos: 0, usd: 0 })

export function resumoDoUso(linhas, clientes) {
  const porCliente = new Map(clientes.map((c) => [c.id, zero()]))
  const teste = new Map(clientes.map((c) => [c.id, Boolean(c.teste)]))
  const reais = zero(), testes = zero()
  for (const l of linhas) {
    if (!l.cliente_id) continue
    const usd = Number(l.custo_usd) || 0 // o Postgres devolve numeric como texto
    const c = porCliente.get(l.cliente_id) ?? zero()
    c.usos++; c.usd += usd
    porCliente.set(l.cliente_id, c)
    const total = teste.get(l.cliente_id) ? testes : reais
    total.usos++; total.usd += usd
  }
  return { porCliente, reais, testes }
}

// "2 usos · US$ 0,15"
export const textoDoUso = ({ usos, usd }) =>
  `${usos} ${usos === 1 ? 'uso' : 'usos'} · US$ ${usd.toFixed(2).replace('.', ',')}`
