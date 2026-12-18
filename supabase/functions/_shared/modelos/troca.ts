// "Gerar outro": monta um post novo, com os modelos prontos, para o mesmo lugar do calendário.
import { gerarMes, type Pacote, type PostGerado } from './gerar.ts'

// O lugar do post original. `formato` e `horario` (quando vierem) são mantidos;
// `legenda` é a atual, que a troca nunca devolve.
export type Alvo = Pick<PostGerado, 'data' | 'rede' | 'tipo' | 'ordem'> &
  Partial<Pick<PostGerado, 'formato' | 'horario' | 'legenda'>>

// Quantos deslocamentos a mais procurar antes de desistir.
const ALEM = 8

const dias = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86400000

// O que já está em outros posts do mês (banco de ideias): a troca não oferece de novo.
// ideias: os ideia_id dos posts de outros dias; legendas: as dos outros posts da mesma rede e tipo.
export type Evitar = { ideias?: Iterable<string>, legendas?: Iterable<string> }

// Uma troca, dado o que o cliente já viu. A geração é determinística, então o histórico
// (trocas 1..n-1) é refeito aqui mesmo, sem precisar guardar nada no banco.
export function gerarTroca(p: Pacote, alvo: Alvo, n: number, evitar: Evitar = {}): PostGerado | null {
  const ideiasOcupadas = new Set(evitar.ideias ?? [])
  const legendasOcupadas = new Set(evitar.legendas ?? [])
  // candidato que repetiria uma ideia de outro dia ou o texto de outro post do mês
  const ocupado = (x: PostGerado) => legendasOcupadas.has(x.legenda) || (x.ideia_id !== undefined && ideiasOcupadas.has(x.ideia_id))
  const meses = new Map<number, PostGerado[]>()
  const doMes = (d: number) => {
    if (!meses.has(d)) {
      meses.set(d, gerarMes({ ...p, deslocamento: d }).filter((x) => x.rede === alvo.rede && x.tipo === alvo.tipo &&
        // vídeo de montagem e vídeo para gravar têm roteiros de natureza diferente
        (x.tipo !== 'video' || !alvo.formato || x.formato === alvo.formato)))
    }
    return meses.get(d)!
  }
  // O post que ocupa o lugar do alvo no mês deslocado em `d`: a mesma data ou, num mês gerado a partir
  // do meio (agenda um pouco diferente), a ordem mais próxima.
  const doLugar = (d: number) => {
    const c = doMes(d)
    return c.find((x) => x.data === alvo.data) ??
      c.reduce<PostGerado | undefined>((a, b) => (!a || Math.abs(b.ordem - alvo.ordem) < Math.abs(a.ordem - alvo.ordem) ? b : a), undefined)
  }

  const procurar = (m: number, vistos: Set<string>): PostGerado | undefined => {
    // 1º o mesmo lugar, girando produtos e temas; 2º outra data do mês, a mais próxima
    for (let d = m; d <= m + ALEM; d++) {
      const x = doLugar(d)
      if (x && !vistos.has(x.legenda) && !ocupado(x)) return x
    }
    for (let d = m; d <= m + ALEM; d++) {
      const x = [...doMes(d)].sort((a, b) => dias(a.data, alvo.data) - dias(b.data, alvo.data) || a.ordem - b.ordem)
        .find((y) => !vistos.has(y.legenda) && !ocupado(y))
      if (x) return x
    }
  }

  const vistos = new Set<string>()
  if (alvo.legenda !== undefined) vistos.add(alvo.legenda)
  const original = doLugar(0)
  if (original) vistos.add(original.legenda)
  for (let m = 1; m < n; m++) {
    const antes = procurar(m, vistos)
    if (antes) vistos.add(antes.legenda)
  }

  const novo = procurar(n, vistos)
  if (!novo) return null
  return {
    data: alvo.data, rede: alvo.rede, tipo: alvo.tipo, ordem: alvo.ordem,
    formato: alvo.formato ?? novo.formato, horario: alvo.horario ?? novo.horario,
    titulo: novo.titulo, legenda: novo.legenda, hashtags: novo.hashtags, roteiro: novo.roteiro,
    pilar: novo.pilar, produto_id: novo.produto_id,
    // preços atuais do item, se o lugar regerado for de preço; senão, null
    preco_de: novo.preco_de, preco_por: novo.preco_por, ocasiao: novo.ocasiao,
    // a ideia do banco do lugar regerado (a chave só existe quando o post vem de ideia)
    ...(novo.ideia_id ? { ideia_id: novo.ideia_id } : {}),
    ...(novo.enquete_do_banco ? { enquete_do_banco: true as const } : {}),
    tom: novo.tom,
  }
}
