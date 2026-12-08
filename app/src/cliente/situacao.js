// Regras puras do calendário e do post (sem DOM).
import { blocosDoCarrossel, fechoDoRoteiro } from '../artes/texto.js'
import { t } from '../textos.js'
import { daData } from '../../../supabase/functions/_shared/modelos/gerar.ts'
import { diaMes } from '../../../supabase/functions/_shared/modelos/datas.ts'
import { indiceDoRevezamento } from '../../../supabase/functions/_shared/modelos/revezamento.ts'
import { pacoteAtivo, noitesDoPacote, textoDasRefeicoes } from '../../../supabase/functions/_shared/modelos/pacote.ts'
import { formatarWhatsApp } from '../contato.js'
import { palavraDoFundo } from '../artes/tipografica.js'
import { fraseDoFecho } from '../artes/fecho.js'

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

// "2026-11-04" -> "4 de novembro".
export function diaPorExtenso(data) {
  const [, m, d] = data.split('-').map(Number)
  return `${d} de ${MESES[m - 1]}`
}

// Chave do formato mostrado ("Carrossel", "Stories"…): no feed e no vídeo é o formato; nos outros, o tipo.
export const chaveFormato = (p) => (p.tipo === 'feed' || p.tipo === 'video' ? p.formato : p.tipo)

// Situação de um post para o calendário. "reprovado" aparece na tela como "Descartado".
export function situacaoDoPost(post) {
  if (post.postado_em) return 'postado'
  if (post.estado === 'reprovado') return 'reprovado'
  if (post.estado === 'aprovado') return 'aprovado'
  return 'pendente'
}

// Cor do dia: postado só se todos os não descartados foram postados; depois pendente,
// reprovado (descartado) e aprovado. null = dia sem post.
export function corDoDia(posts) {
  if (!posts.length) return null
  const sit = posts.map(situacaoDoPost)
  const ativos = sit.filter((x) => x !== 'reprovado')
  if (ativos.length && ativos.every((x) => x === 'postado')) return 'postado'
  if (sit.includes('pendente')) return 'pendente'
  if (sit.includes('reprovado')) return 'reprovado'
  return 'aprovado'
}

export function resumoDoMes(posts) {
  const r = { postado: 0, aprovado: 0, pendente: 0, reprovado: 0 }
  for (const p of posts) r[situacaoDoPost(p)]++
  return r
}

// Dia que abre selecionado: hoje se for do mês; senão o primeiro dia com post; senão o dia 1.
export function diaInicial(anoMes, hoje, posts) {
  if (hoje.startsWith(anoMes)) return hoje
  const datas = posts.map((p) => p.data).sort()
  return datas[0] ?? `${anoMes}-01`
}

// Dias do mês em semanas de domingo a sábado; null antes do dia 1 e depois do último dia.
export function gradeDoMes(anoMes) {
  const [ano, mes] = anoMes.split('-').map(Number)
  const antes = new Date(Date.UTC(ano, mes - 1, 1)).getUTCDay()
  const total = new Date(Date.UTC(ano, mes, 0)).getUTCDate()
  const dias = Array(antes).fill(null)
  for (let d = 1; d <= total; d++) dias.push(`${anoMes}-${String(d).padStart(2, '0')}`)
  while (dias.length % 7) dias.push(null)
  return dias
}

// Fotos de um item: as do banco, ou a foto única de antes (foto_path) quando não houver lista.
export const fotosDoProduto = (p, fotosInfo) => fotosQueServem(p.fotos?.length ? p.fotos : p.foto_path ? [p.foto_path] : [], fotosInfo)

// Tira as fotos que a análise reprovou (serve === false). fotosInfo: Map path -> { serve, motivo }; foto sem análise serve.
export const fotosQueServem = (paths, fotosInfo) => paths.filter((p) => fotosInfo?.get(p)?.serve !== false)

// Andamento dos posts escritos pela IA, de hoje em diante: feitos de total, e se ainda há fila.
export function progressoIA(posts, hoje) {
  const nossos = posts.filter((p) => p.data >= hoje && ['fila', 'trabalhando', 'pronto', 'desistiu'].includes(p.ia_estado))
  return {
    feitos: nossos.filter((p) => p.ia_estado === 'pronto' || p.ia_estado === 'desistiu').length,
    total: nossos.length,
    ativo: nossos.some((p) => p.ia_estado === 'fila' || p.ia_estado === 'trabalhando'),
  }
}

// Selo do post no calendário: 'pronto' (melhorado pelo PAT), 'fila', 'trabalhando' (o PAT está melhorando) ou null.
export function estadoIA(post, hoje) {
  if (post.origem === 'ia') return 'pronto'
  if (post.data >= hoje && (post.ia_estado === 'fila' || post.ia_estado === 'trabalhando')) return post.ia_estado
  return null
}

// O dia ainda tem post esperando o PAT (na fila ou sendo melhorado)?
export const diaEsperandoPAT = (posts, hoje) => posts.some((p) => ['fila', 'trabalhando'].includes(estadoIA(p, hoje)))

// Marca da data especial do post: "📅 Natal", "🏷️ Oferta de Natal · 25/12", "🏷️ Vem aí: oferta de Natal · 25/12".
// null = post comum (ou ocasião em formato inesperado).
export function rotuloOcasiao(o) {
  if (!o || typeof o !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(o.data ?? '')) return null
  if (o.fase === 'tema') return o.nome ? t('ocasiao.tema', { nome: o.nome }) : null
  if (o.fase !== 'dia' && o.fase !== 'aquecimento') return null
  const oferta = o.nome ? `Oferta ${daData(o.nome)}` : 'Oferta'
  return o.fase === 'dia'
    ? t('ocasiao.dia', { oferta, dia: diaMes(o.data) })
    : t('ocasiao.aquecimento', { oferta: oferta.replace(/^O/, 'o'), dia: diaMes(o.data) })
}

// Todas as fotos de todos os itens, na ordem dos itens e sem repetir.
export const todasAsFotos = (produtos, fotosInfo) => [...new Set(produtos.flatMap((p) => fotosDoProduto(p, fotosInfo)))]

// Foto do post (null = arte só com texto):
// 1. sem_foto em ramo só de texto -> nenhuma; 2. a foto escolhida para o post (mesmo reprovada pela IA:
//    a escolha do cliente vale; o aviso aparece em Meu negócio);
// 3. post de um item -> só as fotos DELE, revezando pela ordem do post e pelo mês (nunca a de outro item);
// 4. post geral (fora dos ramos só de texto) -> reveza todas as fotos pela ordem do post;
//    com uma foto só, alterna foto e só texto, para não repetir a mesma foto o mês todo.
export function fotoDoPost(post, produtos, ramo, fotosInfo) {
  const soTexto = Boolean(ramo?.textOnly)
  if (post.sem_foto && soTexto) return null
  if (post.foto_path) return post.foto_path
  const produto = post.produto_id ? produtos.find((p) => p.id === post.produto_id) : null
  if (produto) {
    const f = fotosDoProduto(produto, fotosInfo)
    return f.length ? f[indiceDoRevezamento(post.ordem, post.data, f.length)] : null
  }
  if (soTexto) return null
  // Turismo: as fotos dos pacotes são destinos; num post geral, só a foto escolhida para ele (que combina com o texto).
  // Sem ela, a arte tipográfica.
  if (ramo?.id === 'turismo') return null
  const fotos = todasAsFotos(produtos, fotosInfo)
  if (!fotos.length) return null
  const ciclo = fotos.length === 1 ? [fotos[0], null] : fotos
  return ciclo[indiceDoRevezamento(post.ordem, post.data, ciclo.length)]
}

// Fotos para a montagem de vídeo: as do item a partir da foto da vez, até `max`; post geral -> só a foto da vez.
export function fotosDoPost(post, produtos, ramo, max = 4, fotosInfo) {
  const primeira = fotoDoPost(post, produtos, ramo, fotosInfo)
  if (!primeira) return []
  const produto = post.produto_id ? produtos.find((p) => p.id === post.produto_id) : null
  const f = produto ? fotosDoProduto(produto, fotosInfo) : []
  const i = f.indexOf(primeira)
  if (i < 0) return [primeira]
  return [...f.slice(i), ...f.slice(0, i)].slice(0, max)
}

// Fotos que os modelos de arte com foto podem usar no post ({ path, expressao }): a foto do post primeiro (entra
// sempre na arte), depois as outras para os modelos de 2–4 fotos, sem repetir. [] = post sem foto.
// - criadora: as cópias do banco do nicho dela (fotos_ia origem 'banco', do mesmo nicho, que servem); só quando a
//   foto do post também é do banco do nicho (foto própria escolhida fica sozinha; nunca foto de outro nicho);
// - post de um item: as outras fotos do item; turismo, post geral: só a foto escolhida; outros: as fotos da cliente;
//   sempre da mesma origem da foto do post: foto do banco só com fotos do banco; foto da cliente só com as dela.
const ehDoBanco = (p, fotosInfo) => fotosInfo?.get(p)?.origem === 'banco' || /(^|\/)banco\//.test(p)

export function fotosParaModelos(post, produtos, ramo, fotosInfo, nicho) {
  const principal = fotoDoPost(post, produtos, ramo, fotosInfo)
  if (!principal) return []
  const produto = post.produto_id ? produtos.find((p) => p.id === post.produto_id) : null
  let outras = []
  if (ramo?.id === 'criadora') {
    const doBanco = (p) => { const i = fotosInfo?.get(p); return i?.origem === 'banco' && i.serve !== false && Boolean(nicho) && i.nicho === nicho }
    if (doBanco(principal)) outras = [...(fotosInfo?.keys() ?? [])].filter(doBanco).sort()
  } else {
    if (produto) outras = fotosDoProduto(produto, fotosInfo)
    else if (ramo?.id !== 'turismo') outras = todasAsFotos(produtos, fotosInfo)
    if (ehDoBanco(principal, fotosInfo)) {
      // foto do banco (cópia ilustrativa): as outras cópias do banco da cliente que servem, nunca as fotos dela
      const serve = (p) => fotosInfo?.get(p)?.serve !== false
      outras = produto || ramo?.id === 'turismo' ? outras.filter((p) => ehDoBanco(p, fotosInfo) && serve(p))
        : [...(fotosInfo?.keys() ?? [])].filter((p) => fotosInfo.get(p)?.origem === 'banco' && serve(p)).sort()
    } else outras = outras.filter((p) => !ehDoBanco(p, fotosInfo))
  }
  return [principal, ...outras.filter((p) => p !== principal)]
    .map((path) => ({ path, expressao: fotosInfo?.get(path)?.expressao ?? null, ...(fotosInfo?.get(path)?.semRosto ? { semRosto: true } : {}) }))
}

// Quantos itens estão sem foto (para o aviso do calendário). Nos ramos só de texto a foto é opcional.
export function servicosSemFoto(produtos, ramo, fotosInfo) {
  if (ramo?.textOnly) return 0
  return produtos.filter((p) => !fotosDoProduto(p, fotosInfo).length).length
}

// 2199 -> 'R$ 2.199'; 1999.9 -> 'R$ 1.999,90' (centavos só quando houver).
function dinheiro(v) {
  const n = Number(v)
  const temCentavos = Math.round(n * 100) % 100 !== 0
  return 'R$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: temCentavos ? 2 : 0, maximumFractionDigits: temCentavos ? 2 : 0 }).replace(/ /g, ' ')
}

// Preço do selo da arte: null sem preço ou nos ramos que não fazem promoção.
function precoDaArte(post, ramo) {
  if (ramo?.noPromo || post.preco_por == null) return null
  return { de: post.preco_de != null ? dinheiro(post.preco_de) : null, por: dinheiro(post.preco_por) }
}

const TOTAL = { pessoa: 'Total por pessoa:', casal: 'Total por casal:', noite: 'Por noite:', pacote: 'Pacote completo:' }
const diaMesCurto = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`

// Arte do pacote (Turismo, pacote marcado), no estilo das agências: nos posts com preço, nos posts que mostram o
// pacote com "Entrar em contato" e nos posts da data da promoção. null nos outros casos: a arte fica como antes.
function cartaoDoPacote(post, negocio, ramo, produtos) {
  if (ramo?.id !== 'turismo' || !post.produto_id) return null
  const produto = (produtos ?? []).find((p) => p.id === post.produto_id)
  const p = produto ? pacoteAtivo(produto.pacote) : null
  if (!p) return null
  const comPreco = post.preco_por != null
  const daData = Boolean(produto.ocultar_preco) && (post.ocasiao?.fase === 'dia' || post.ocasiao?.fase === 'aquecimento')
  // "Entrar em contato para as condições": a arte vai nos posts que mostram o pacote, sem valor
  const contato = Boolean(produto.ocultar_preco)
  if (!comPreco && !daData && !(contato && post.pilar === 'demo')) return null
  const n = noitesDoPacote(p)
  const r = p.refeicoes
  const datas = p.ida && p.volta && n > 0 ? `${diaMesCurto(p.ida)} a ${diaMesCurto(p.volta)}` : p.ida ? diaMesCurto(p.ida) : null
  const linha = [p.hotel, datas, textoDasRefeicoes(r)].filter(Boolean).join(' · ')
  const por = Number(post.preco_por)
  return {
    nome: produto.nome,
    chamada: t('arte.pacote.chamada'),
    dias: n == null ? null : n === 0 ? t('arte.pacote.batevolta') : t('arte.pacote.dias', { n: n + 1 }),
    icones: [p.transporte, p.hotel ? 'hotel' : null, p.transfer ? 'transfer' : null,
      r.cafe || r.almoco || r.jantar ? 'refeicao' : null].filter(Boolean),
    linha: linha || null,
    de: comPreco && post.preco_de != null ? dinheiro(post.preco_de) : null,
    total: comPreco ? [`${TOTAL[p.preco_por] ?? 'Por'} ${dinheiro(por)}`, p.taxas ? 'taxas inclusas' : null].filter(Boolean).join(' · ') : null,
    caixa: comPreco
      ? { topo: t('arte.pacote.apartir'), meio: p.parcelas ? `${p.parcelas}X` : null, valor: dinheiro(p.parcelas ? Math.round(por / p.parcelas * 100) / 100 : por) }
      : null,
    pix: comPreco && p.pix ? t('arte.pacote.pix', { p: p.pix }) : null,
    contato: contato && !comPreco ? t('arte.pacote.contato') : null,
    whatsapp: negocio?.whatsapp ? formatarWhatsApp(negocio.whatsapp) : null,
  }
}

// Textos da arte. Legenda: gancho (1º), meio (2º) e convite (penúltimo; o último se houver até 3).
// produtos: os itens do cliente (para o cartão do pacote do Turismo).
export function pecasDaArte(post, negocio, ramo, produtos = []) {
  const par = (post.legenda ?? '').split(/\n\n+/).map((x) => x.trim()).filter(Boolean)
  const convite = par.length < 2 ? '' : par.length <= 3 ? par[par.length - 1] : par[par.length - 2]
  const modo = negocio.assinatura
  // story em enquete: a pergunta é o título; a frase de apoio chama para o adesivo de enquete
  const enquete = post.tipo === 'stories' && /^Enquete: /m.test(post.legenda ?? '')
  const insta = (negocio.insta ?? '').trim()
  const pacote = cartaoDoPacote(post, negocio, ramo, produtos)
  // roteiro da criadora: a última página é o último parágrafo dela, inteiro (artes/texto.js fechoDoRoteiro)
  const proprio = fechoDoRoteiro(post, ramo?.id)
  return {
    rotulo: (negocio.nome ?? '').toUpperCase(),
    titulo: post.titulo,
    gancho: enquete ? t('arte.enquete') : par[0] ?? '',
    enquete,
    meio: par.length >= 3 ? par[1] : '',
    convite,
    // carrossel: o texto da legenda dividido em páginas (artes/texto.js)
    blocos: blocosDoCarrossel(post.legenda, { fechoProprio: Boolean(proprio) }),
    // última página do carrossel: Siga (o @ do cliente), Salve e Envie, falando do assunto do post (artes/fecho.js)
    // criadora de conteúdo: o Siga fala do nicho do perfil
    fecho: proprio ? { proprio } : fraseDoFecho(post, ramo?.id, insta, ramo?.id === 'criadora' ? negocio.nicho : undefined),
    // data especial do post: as cores e a faixa da data na arte (artes/temas.js)
    ocasiao: post.ocasiao ?? null,
    preco: precoDaArte(post, ramo),
    assinatura: {
      texto: (modo === 'insta' || modo === 'ambos') && insta ? insta : null,
      logo: modo === 'logo' || modo === 'ambos',
    },
    // pacote de viagem (Turismo): só quando há cartão, para as outras artes ficarem iguais
    ...(pacote ? { pacote } : {}),
    // Turismo: a palavra-tema da arte tipográfica (usada quando o post não tem foto)
    ...(ramo?.id === 'turismo' ? { palavra: palavraDoFundo(post, { enquete }) } : {}),
  }
}

// Mudança a gravar no post para cada ação. 'agora' vira a hora do servidor ao gravar.
export function proximoEstado(post, acao) {
  switch (acao) {
    case 'aprovar': return { estado: 'aprovado' }
    case 'desaprovar':
    case 'desfazer': return { estado: 'gerado' }
    case 'descartar': return { estado: 'reprovado' }
    case 'postei': return { estado: 'aprovado', postado_em: new Date().toISOString() }
    case 'despostar': return { postado_em: null }
    default: throw new Error(`ação desconhecida: ${acao}`)
  }
}
