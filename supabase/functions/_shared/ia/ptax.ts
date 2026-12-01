// Cotação do dólar (PTAX, Banco Central). Puro: a rede fica na função cotacao-dolar.
const BASE = 'https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarPeriodo(dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)'
const DIAS = 7

const mdY = (d: Date) => `${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}-${d.getUTCFullYear()}`

// 'YYYY-MM-DD' -> endpoint que cobre os 7 dias até essa data (datas no formato MM-DD-YYYY)
export function urlPtax(hoje: string): string {
  const fim = new Date(`${hoje}T00:00:00Z`)
  const ini = new Date(fim.getTime() - DIAS * 86_400_000)
  return `${BASE}?@dataInicial='${mdY(ini)}'&@dataFinalCotacao='${mdY(fim)}'&$format=json`
}

// Resposta do BCB -> um item por dia (o último boletim do dia), com a cotação de venda. Qualquer lixo -> [].
export function lerPtax(json: unknown): { dia: string, usd_brl: number }[] {
  const lista = (json as { value?: unknown } | null)?.value
  if (!Array.isArray(lista)) return []
  const porDia = new Map<string, { hora: string, usd_brl: number }>()
  for (const item of lista) {
    const venda = (item as { cotacaoVenda?: unknown } | null)?.cotacaoVenda
    const hora = (item as { dataHoraCotacao?: unknown } | null)?.dataHoraCotacao
    if (typeof venda !== 'number' || !(venda > 0) || typeof hora !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(hora)) continue
    const dia = hora.slice(0, 10)
    const atual = porDia.get(dia)
    if (!atual || hora > atual.hora) porDia.set(dia, { hora, usd_brl: venda })
  }
  return [...porDia.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([dia, v]) => ({ dia, usd_brl: v.usd_brl }))
}
