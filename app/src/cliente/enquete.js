// Story de enquete do Instagram: a arte traz a pergunta e deixa espaço para o adesivo Enquete; aqui ficam o passo a passo e as opções.
import { t } from '../textos.js'
import { el } from '../comum.js'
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

// O quadro "Enquete para o Instagram": o passo a passo do adesivo e as duas opções como etiquetas.
// A pergunta já está desenhada na arte, por isso não há o que copiar.
export function quadroDaEnquete(enquete) {
  return el('section', { class: 'enquete-copiar', 'aria-labelledby': 'enquete-titulo' },
    el('h2', { id: 'enquete-titulo', texto: t('post.enquete.titulo') }),
    el('p', { class: 'pequeno muted', texto: t('post.enquete.passos') }),
    el('p', { class: 'enquete-opcoes' }, ...enquete.opcoes.map((o) => el('span', { class: 'etiqueta-opcao', texto: o }))))
}
