// Tipos dos modelos de conteúdo. Sem dependências: usados pela função gerar-mes (Deno) e pelo app (Vite).

export type RamoId = string // de propósito: a lista válida é o registro (ramos/index.ts), não um tipo fechado
export type Estrategia = 'vender' | 'crescer' | 'credibilidade' | 'tempo'
export type Tom = 'proximo' | 'tecnico' | 'promo'
export type Pilar = 'demo' | 'aprox' | 'need'
export type Rede = 'instagram' | 'facebook' | 'tiktok' | 'whatsapp'
// Dias de post do cliente (plano escolhido no painel do admin): todos os dias, segunda a sábado,
// dias úteis (segunda a sexta sem feriados nacionais) ou segunda a sexta (com feriados).
export type Frequencia = 'todos' | 'seg_sab' | 'uteis' | 'seg_sex'
export const FREQUENCIAS: readonly Frequencia[] = ['todos', 'seg_sab', 'uteis', 'seg_sex']
export const lerFrequencia = (v: unknown): Frequencia => ((FREQUENCIAS as readonly unknown[]).includes(v) ? v as Frequencia : 'seg_sex')
export const REDES: readonly Rede[] = ['instagram', 'facebook', 'tiktok', 'whatsapp']

// Um produto, serviço ou tema do ramo, com os textos de cada pilar.
export type Item = {
  k: string, nome: string, cat: string, art?: string, curto: string, titulo?: string,
  gancho: string, demo: string, beneficio: string, dor: string, dorG: string, dorT: string, sol: string,
}

// Post de aproximação (bastidores, dicas, equipe...). Em `t` e `f`, {prod} e {loja} são trocados.
export type Aprox = {
  tema: string, fmt: 'Stories' | 'Reels' | 'Carrossel' | 'Post', poll?: string[], pollQ?: string, t: string, f: [string, string][],
}

export type Ramo = {
  id: RamoId, nome: string, desc: string, assunto: string,
  itens: string, itensQ: string, itemOne: string, nomeQ: string, quem: string,
  lib: Item[], aprox: Aprox[], tags: string[], ptags: Record<Pilar, string>,
  convite: Record<Tom, string>, tons: [Tom, string, string][],
  titulo: (it: Item) => string,
  gen: (nome: string, curto: string) => Omit<Item, 'k' | 'nome' | 'cat' | 'curto'>,
  textOnly: boolean, noPromo: boolean, cores: { cor1: string, cor2: string },
  // Opcionais (ausentes = o de sempre):
  // libExata: o item só usa os textos da `lib` quando o nome é o nome inteiro dela (sugestões do quiz);
  //   qualquer outro nome vai para `gen`, que mantém o assunto digitado.
  libExata?: boolean,
  // ideiasTodoDia: com ideias no mês, todo dia de feed sem preço usa a próxima ideia (não só os dias de tema);
  //   os temas do ramo ficam só de reserva, quando as ideias acabam.
  ideiasTodoDia?: boolean,
  // videoMontado: o vídeo sem item sai como montagem (o PAT monta com as fotos), não como roteiro para gravar;
  //   o cliente pode trocar para "Eu gravo" no post.
  videoMontado?: boolean,
  // conviteStatus: o fecho do Status do WhatsApp no lugar do CONVITE_STATUS.
  conviteStatus?: string,
  // enqueteDemo: a enquete do story no dia do item, no lugar de "Você já conhece ...?".
  enqueteDemo?: { pergunta: (item: string) => string, opcoes: [string, string] },
}
