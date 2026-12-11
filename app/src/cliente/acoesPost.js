// Ações do post que gravam no banco (aprovar, descartar, Postei, os desfazer e a foto).
import { t } from '../textos.js'
import { aviso, invocar } from '../comum.js'
import { ehIphone } from '../aparelho.js'
import { proximoEstado, chaveFormato } from './situacao.js'

const emAndamento = new Set() // ids dos posts com uma ação ainda gravando

// O post tem uma gravação em andamento (a próxima seria ignorada).
export const postOcupado = (post) => emAndamento.has(post.id)

// Uma ação de aprovação/Postei: a mudança vem de proximoEstado e é gravada por gravarMudanca.
export async function aplicarAcao({ supabase, post, acao, aoMudar }) {
  if (emAndamento.has(post.id)) return false
  const mudanca = proximoEstado(post, acao) // lança se a ação não existe: antes de marcar o post
  return gravarMudanca({ supabase, post, mudanca, aoMudar })
}

// Otimista: muda o post na hora e chama aoMudar; se a gravação falhar, volta ao que era,
// chama aoMudar de novo e avisa. Uma gravação por post de cada vez (a outra é ignorada).
// Serve às ações e à troca de foto ({ foto_path, sem_foto }).
export async function gravarMudanca({ supabase, post, mudanca, aoMudar }) {
  if (emAndamento.has(post.id)) return false
  emAndamento.add(post.id)
  const antes = Object.fromEntries(Object.keys(mudanca).map((k) => [k, post[k]]))
  Object.assign(post, mudanca)
  aoMudar?.()
  try {
    const { data, error } = await supabase.from('posts').update(mudanca).eq('id', post.id).select().single()
    if (error) throw error
    Object.assign(post, data) // o banco decide a hora do postado_em
    aoMudar?.()
    return true
  } catch (e) {
    console.error(e)
    Object.assign(post, antes)
    aoMudar?.()
    aviso(t('erro.conexao'))
    return false
  } finally {
    emAndamento.delete(post.id)
  }
}

// ---------- Gerar outro (função trocar-post) ----------
export const LIMITE_TROCAS = 10 // o mesmo LIMITE_TROCAS de supabase/functions/trocar-post/acoes.ts

export const trocasDoMes = (posts) => posts.reduce((soma, p) => soma + (p.trocas ?? 0), 0)
// trocas que ainda restam no mês; conta de teste (painel do admin) não tem limite
export const trocasRestantes = (posts, { teste } = {}) => teste ? LIMITE_TROCAS : Math.max(0, LIMITE_TROCAS - trocasDoMes(posts))

// Pede outro texto para o post. Não muda o post: quem chama aplica o { post } devolvido.
// A IA escreve o texto na hora (até ~30 s; sem ela, vem um modelo): quem chama mostra "Escrevendo…" enquanto espera.
// O post devolvido traz origem e ia_estado (o selo "Melhorado pelo PAT" segue a origem).
// { erro } traz a mensagem da função (limite de trocas, nenhum texto novo…) ou a de sem conexão.
// motivo (e detalhe) da reprovação seguem no corpo só quando vierem.
export async function gerarOutro({ supabase, post, motivo, detalhe }) {
  if (emAndamento.has(post.id)) return { erro: t('post.aguarde') }
  emAndamento.add(post.id)
  try {
    const { data, error } = await invocar(supabase, 'trocar-post', {
      body: { post_id: post.id, ...(motivo && { motivo }), ...(detalhe && { detalhe }) },
    })
    if (!error && data?.post) return { post: data.post }
    console.error(error)
    if (error?.name === 'FunctionsFetchError' || !error?.context?.json) return { erro: t('erro.conexao') }
    try {
      const { erro } = await error.context.json()
      if (erro) return { erro }
    } catch { /* sem corpo: fica a mensagem geral */ }
    return { erro: t('erro.geral') }
  } catch (e) {
    console.error(e)
    return { erro: t('erro.conexao') }
  } finally {
    emAndamento.delete(post.id)
  }
}

// Nome do arquivo baixado: 2026-11-04_instagram_carrossel_2.png (a página só quando houver).
export function nomeDoArquivo(post, pagina, ext) {
  return `${post.data}_${post.rede}_${chaveFormato(post)}${pagina ? `_${pagina}` : ''}.${ext}`
}

// Como entregar o arquivo ao aparelho. No iPhone/iPad o <a download> leva ao app Arquivos;
// o compartilhamento (Web Share) oferece "Salvar imagem", que leva às Fotos.
export function modoDeSalvar({ userAgent = '', maxTouchPoints = 0, podeCompartilharArquivos = false }) {
  return ehIphone(userAgent, maxTouchPoints) && podeCompartilharArquivos ? 'compartilhar' : 'baixar'
}

// Rótulo do botão de baixar/salvar. No iPhone (modo 'compartilhar') diz "Salvar" (vai para as Fotos);
// nos outros, "Baixar". A montagem diz "Montar vídeo" até o vídeo ficar pronto.
export function rotuloDoBaixar({ modo, ehMontagem = false, videoPronto = false, paginas = 1 }) {
  const verbo = modo === 'compartilhar' ? 'post.salvar' : 'post.baixar'
  if (videoPronto) return t(`${verbo}.video`)
  if (ehMontagem) return t('post.montar.video')
  return paginas > 1 ? t(`${verbo}.varias`, { n: paginas }) : t(verbo)
}

// Os arquivos para salvar, prontos antes do toque: um por página (_1, _2… quando há mais de um).
export function arquivosParaSalvar(post, blobs, ext) {
  return blobs.map((b, i) => new File([b], nomeDoArquivo(post, blobs.length > 1 ? i + 1 : null, ext), { type: b.type }))
}
