// Regras da função gerar-mes, sem nenhuma API do Deno (o Vitest importa este arquivo).
// Etapa 2: só modelos prontos. Etapa 3: a IA entra antes, e os modelos viram a reserva.
import type { Resposta } from '../admin-clientes/acoes.ts'
import { REDES, type Estrategia, type Rede, type Tom } from '../_shared/modelos/tipos.ts'
import { lerFrequencia } from '../_shared/modelos/tipos.ts'
import { RAMOS, SO_CRESCER, estrategiasDoRamo, ramoValido } from '../_shared/modelos/ramos/index.ts'
import { mesAlvo } from '../_shared/modelos/calendario.ts'
import { agendaDoPacote, gerarMes, type Pacote, type PostGerado } from '../_shared/modelos/gerar.ts'
import { temPromocao, validarMes, validarPost } from '../_shared/modelos/validar.ts'
import { textosDoItem } from '../_shared/modelos/pacote.ts'
import { escolherIdeias, lerIdeia, normalizarNicho, MESES_SEM_REPETIR, type Ideia } from '../_shared/modelos/ideias.ts'

export type DepsMes = {
  cliente: () => Promise<{ id: string, situacao: string, senha_provisoria: boolean, ramo: string | null, redes?: string[] | null, frequencia?: string | null, ideias_sem_ia?: boolean | null } | null>,
  negocio: () => Promise<{ nome: string, insta: string | null, tom: Tom, horario: string, nicho?: string | null, siga_frase?: string | null } | null>,
  produtos: () => Promise<Pacote['produtos']>,
  mesesGerados: () => Promise<string[]>,
  hoje: () => string,
  // Banco de ideias: as ativas do ramo e as usadas pelo cliente nos meses [desde, ate).
  ideias: (ramo: string, nicho: string | null) => Promise<unknown[]>,
  ideiasRecentes: (desde: string, ate: string) => Promise<{ ideia_id: string, ano_mes: string }[]>,
  // Chave "usar o texto das ideias como está": marca os posts com ideia do mês como 'pulado' (a IA não os reescreve).
  pularIdeias?: (mesId: string) => Promise<void>,
  // stories de enquete com pergunta aprovada do banco (nas datas dadas): saem da fila da IA
  pularEnquetes?: (mesId: string, datas: string[]) => Promise<void>,
  salvar: (anoMes: string, estrategia: Estrategia, posts: PostGerado[], redes: Rede[], ideias: string[]) => Promise<{ id: string } | 'repetido'>,
}

const ESTRATEGIAS: readonly string[] = ['vender', 'crescer', 'credibilidade', 'tempo']
const r = (status: number, erro: string): Resposta => ({ status, corpo: { erro } })

// 'AAAA-MM' menos n meses.
export function mesesAntes(anoMes: string, n: number): string {
  const total = Number(anoMes.slice(0, 4)) * 12 + Number(anoMes.slice(5, 7)) - 1 - n
  return `${Math.floor(total / 12)}-${String(total % 12 + 1).padStart(2, '0')}`
}

// Redes do cliente (definidas pela administradora), na ordem de REDES e sem repetidas.
// Ausentes, vazias ou inválidas = todas.
export function lerRedes(valor: unknown): Rede[] {
  if (Array.isArray(valor)) {
    const certas = REDES.filter((x) => valor.includes(x))
    if (certas.length && valor.every((x) => (REDES as readonly unknown[]).includes(x))) return [...certas]
  }
  return [...REDES]
}

export async function gerarMesDoCliente(entrada: unknown, deps: DepsMes): Promise<Resposta> {
  const cliente = await deps.cliente()
  if (!cliente || cliente.situacao !== 'ativo' || cliente.senha_provisoria) {
    return r(403, 'Seu acesso não permite gerar o mês.')
  }
  if (!ramoValido(cliente.ramo)) return r(400, 'Seu ramo ainda não foi definido. Fale com a administração.')

  const e = (entrada && typeof entrada === 'object' ? entrada : {}) as Record<string, unknown>
  const estrategia = e.estrategia
  if (typeof estrategia !== 'string' || !ESTRATEGIAS.includes(estrategia)) return r(400, 'Escolha uma estratégia.')
  if (!(estrategiasDoRamo(cliente.ramo) as string[]).includes(estrategia)) return r(400, SO_CRESCER)
  const redes = lerRedes(cliente.redes)

  const [negocio, produtos, gerados] = await Promise.all([deps.negocio(), deps.produtos(), deps.mesesGerados()])
  if (!negocio || !produtos.length) return r(400, 'Complete o cadastro do seu negócio antes.')

  const ramo = RAMOS[cliente.ramo]
  // Criadora: o nicho ("Sobre o que é o seu perfil?") entra nos textos; cadastro antigo ou ramo trocado no painel
  // pode estar sem ele.
  const nicho = ramo.id === 'criadora' ? negocio.nicho?.trim() ?? '' : ''
  if (ramo.id === 'criadora' && !nicho) return r(400, 'Responda "Sobre o que é o seu perfil?" em Meu negócio antes de gerar o mês.')

  // Em ramos com regras de conselho, o texto escrito pelo cliente também não pode falar de preço/promoção.
  if (ramo.noPromo) {
    const textos = [negocio.nome, ...(nicho ? [nicho] : []), ...produtos.flatMap(textosDoItem)]
    const ruim = textos.find(temPromocao)
    if (ruim) return r(400, `Revise "${ruim}": em ${ramo.nome} os textos não podem falar de preço nem de promoção.`)
  }

  const alvo = mesAlvo(deps.hoje(), gerados)
  if (!alvo) return r(409, 'O próximo mês fica disponível a partir do dia 21.')

  const est = estrategia as Estrategia
  const doCliente = [negocio.nome, ...(nicho ? [nicho] : []), ...(negocio.siga_frase?.trim() ? [negocio.siga_frase.trim()] : []), ...produtos.flatMap(textosDoItem)]
  const frequencia = lerFrequencia(cliente.frequencia)

  // Ideias do mês: ativas do ramo, sem repetir as dos últimos MESES_SEM_REPETIR meses (o mês alvo fica de fora).
  const [linhas, recentes] = await Promise.all([
    deps.ideias(cliente.ramo, ramo.id === 'criadora' ? normalizarNicho(nicho) : null), deps.ideiasRecentes(mesesAntes(alvo.anoMes, MESES_SEM_REPETIR), alvo.anoMes),
  ])
  const ativas = linhas.map(lerIdeia).filter((i): i is Ideia => i !== null)
  // Só a criadora escolhe ideias: array de strings (até 60); qualquer outro valor vale como nenhuma.
  const pedidas = e.ideias
  const escolhidas = ramo.id === 'criadora' && Array.isArray(pedidas) && pedidas.every((x) => typeof x === 'string')
    ? (pedidas as string[]).slice(0, 60) : []
  const ids = escolherIdeias({ ideias: ativas, estrategia: est, anoMes: alvo.anoMes, produtos, recentes, escolhidas })
  const ideias = ids.map((id) => ativas.find((i) => i.id === id)!)

  const posts = gerarMes({ ramo: cliente.ramo, estrategia: est, ...alvo, negocio, produtos, redes, frequencia, ideias })
  const problemas = [
    ...validarMes(posts, agendaDoPacote({ ramo: cliente.ramo, estrategia: est, ...alvo, produtos, frequencia }), redes),
    ...posts.flatMap((p) => validarPost(p, ramo, doCliente).map((x) => `${p.data} ${p.rede}/${p.tipo}: ${x}`)),
  ]
  if (problemas.length) {
    console.error('gerar-mes: validação recusou o mês', cliente.id, problemas)
    return r(500, 'Não foi possível montar o mês.')
  }

  const salvo = await deps.salvar(alvo.anoMes, est, posts, redes, ids)
  if (salvo === 'repetido') return r(409, 'Este mês já foi gerado.')
  // Chave ligada e o mês tem posts de ideia: eles saem da fila da IA já na criação (Refazer volta a pô-los na fila)
  // A criadora fica na fila: lá o post de ideia só ganha a foto do banco do nicho (sem IA) e o texto fica como está.
  if (cliente.ideias_sem_ia === true && cliente.ramo !== 'criadora' && deps.pularIdeias && posts.some((p) => p.ideia_id)) {
    // o mês já está gravado: se o pulo falhar, só registra (os posts de ideia ficam na fila e usam a IA)
    try { await deps.pularIdeias(salvo.id) } catch (e) { console.error('gerar-mes: não consegui pular as ideias', salvo.id, e) }
  }
  // story com a pergunta aprovada do banco: o texto fica como está, sem gastar IA
  const datasEnquete = posts.filter((p) => p.enquete_do_banco).map((p) => p.data)
  if (datasEnquete.length && deps.pularEnquetes) {
    try { await deps.pularEnquetes(salvo.id, datasEnquete) } catch (e) { console.error('gerar-mes: não consegui pular as enquetes', salvo.id, e) }
  }
  return { status: 201, corpo: { id: salvo.id, anoMes: alvo.anoMes, total: posts.length } }
}
