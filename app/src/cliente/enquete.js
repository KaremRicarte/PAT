// Story de enquete do Instagram: a arte traz a pergunta e deixa espaço para o adesivo Enquete; aqui ficam o passo a passo e as opções.
import { t } from '../textos.js'
import { el, aviso } from '../comum.js'
import { textoParaCopiar } from './mes.js'
import { enqueteDoPost } from './situacao.js'

// A regra mora em situacao.js (a arte e o quadro usam a mesma).
export { enqueteDoPost }

// O que vai para a área de transferência no "Enviar": a legenda de sempre; na enquete, nada (a pergunta já está na arte
// e a pessoa deixa a pergunta da figurinha em branco).
export const textoDoEnvio = (post, ctx) => enqueteDoPost(post) ? '' : textoParaCopiar(post, ctx)

// A dica abaixo do botão Enviar: com enquete, explica o adesivo e traz as opções.
export function dicaDoEnvio(post) {
  const e = enqueteDoPost(post)
  return e
    ? t('post.enviar.dica.instagram.stories.enquete', { o1: e.opcoes[0], o2: e.opcoes[1] })
    : t(`post.enviar.dica.${post.rede}.${post.tipo}`)
}

// O aviso depois do envio: com enquete, lembra do adesivo e das opções (não depende de cópia); senão o da legenda.
export function avisoDoEnvio(post, copiou) {
  const e = enqueteDoPost(post)
  if (e) return t('post.enviado.enquete', { o1: e.opcoes[0], o2: e.opcoes[1] })
  return t(copiou ? 'post.enviado' : 'post.enviado.semlegenda')
}

// Qual figurinha o story pede: a caixa de perguntas (ideia de Stories "perguntas", dita no roteiro) ou a enquete.
export const figurinhaDoStory = (post) => (/caixa de perguntas/i.test(post?.roteiro ?? '') ? 'perguntas' : 'enquete')

// O passo a passo do story (pedido da Karem em 2026-12-23: um facilitador, leve, tocando em cada botão), com as
// opções da enquete para copiar. A pergunta já está desenhada na arte: a da figurinha fica em branco.
export function passosDaEnquete(enquete, figurinha = 'enquete') {
  const [o1, o2] = enquete.opcoes
  if (figurinha === 'perguntas') return [t('post.enquete.p1'), t('post.enquete.perguntas.p2'), t('post.enquete.perguntas.p3'), t('post.enquete.perguntas.p4'), t('post.enquete.p7')]
  return [t('post.enquete.p1'), t('post.enquete.p2'), t('post.enquete.p3'), t('post.enquete.p4', { o1 }), t('post.enquete.p5', { o2 }), t('post.enquete.p6'), t('post.enquete.p7')]
}
export function quadroDaEnquete(enquete, post = null) {
  const figurinha = figurinhaDoStory(post)
  const copiar = (o) => async () => {
    try { await navigator.clipboard.writeText(o); aviso(t('post.enquete.copiada', { o })) } catch { /* sem área de transferência: a opção está escrita no passo */ }
  }
  return el('section', { class: 'enquete-copiar', 'aria-labelledby': 'enquete-titulo' },
    el('h2', { id: 'enquete-titulo', texto: t(figurinha === 'perguntas' ? 'post.enquete.titulo.perguntas' : 'post.enquete.titulo') }),
    el('ol', { class: 'passos' }, ...passosDaEnquete(enquete, figurinha).map((p) => el('li', { texto: p }))),
    figurinha === 'perguntas' ? null : el('p', { class: 'pequeno muted', texto: t('post.enquete.copiar') }),
    figurinha === 'perguntas' ? null : el('p', { class: 'enquete-opcoes' },
      ...enquete.opcoes.map((o) => el('button', { type: 'button', class: 'etiqueta-opcao', texto: o, onclick: copiar(o) }))))
}

// ---------- roteiro do vídeo para gravar ----------
// O roteiro vem do mês em 3 linhas ("1. Abertura: …", "2. Conteúdo: …", "3. Fechamento: …"); null se não vier assim.
export function cenasDoRoteiro(roteiro) {
  const linhas = String(roteiro ?? '').split('\n').map((l) => /^\s*\d+\.\s*[^:]+:\s*(.+?)\s*$/.exec(l)?.[1]).filter(Boolean)
  return linhas.length === 3 ? { abertura: linhas[0], conteudo: linhas[1], fechamento: linhas[2] } : null
}
// O roteiro para gravar, como um passo a passo leve: preparar, as 3 cenas com o tempo de cada uma e o envio.
export function quadroDoRoteiro(roteiro) {
  const c = cenasDoRoteiro(roteiro)
  const fala = (x) => el('p', { class: 'fala', texto: `\u201C${x.replace(/^["\u201C]|["\u201D]$/g, '')}\u201D` })
  return el('section', { class: 'roteiro roteiro-video', 'aria-labelledby': 'roteiro-titulo' },
    el('h2', { id: 'roteiro-titulo', texto: t('post.video.roteiro.titulo') }),
    el('p', { class: 'pequeno', texto: t('post.video.roteiro.antes') }),
    ...(c ? [
      el('p', { class: 'cena', texto: t('post.video.roteiro.cena1') }), fala(c.abertura),
      el('p', { class: 'cena', texto: t('post.video.roteiro.cena2') }), el('p', { class: 'fala', texto: c.conteudo }),
      el('p', { class: 'pequeno muted', texto: t('post.video.roteiro.dica') }),
      el('p', { class: 'cena', texto: t('post.video.roteiro.cena3') }), fala(c.fechamento),
    ] : [el('p', { class: 'legenda', texto: roteiro })]),
    el('p', { class: 'pequeno', texto: t('post.video.roteiro.gravou') }),
    el('p', { class: 'pequeno muted', texto: t('post.video.roteiro.errou') }))
}
