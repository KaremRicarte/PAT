// Story de enquete do Instagram: a arte deixa espaço para o adesivo Enquete; aqui a pergunta vai pronta para copiar.
import { t } from '../textos.js'
import { el, aviso as avisoPadrao } from '../comum.js'
import { textoParaCopiar } from './mes.js'

// { pergunta, opcoes: [a, b] } do story de enquete (linha "Enquete: a / b" na legenda); senão null.
export function enqueteDoPost(post) {
  if (post?.rede !== 'instagram' || post?.tipo !== 'stories') return null
  const m = /^Enquete:\s*(.+?)\s*\/\s*(.+?)\s*$/m.exec(post.legenda ?? '')
  const pergunta = (post.titulo ?? '').trim()
  return m && pergunta ? { pergunta, opcoes: [m[1], m[2]] } : null
}

// O que vai para a área de transferência no "Enviar": a pergunta (enquete) ou a legenda de sempre.
export const textoDoEnvio = (post, ctx) => enqueteDoPost(post)?.pergunta ?? textoParaCopiar(post, ctx)

// A dica abaixo do botão Enviar: com enquete, explica o adesivo e traz as opções.
export function dicaDoEnvio(post) {
  const e = enqueteDoPost(post)
  return e
    ? t('post.enviar.dica.instagram.stories.enquete', { o1: e.opcoes[0], o2: e.opcoes[1] })
    : t(`post.enviar.dica.${post.rede}.${post.tipo}`)
}

// O aviso depois do envio: com enquete (e cópia feita), diz que a pergunta foi copiada.
export const avisoDoEnvio = (post, copiou) => t(copiou ? (enqueteDoPost(post) ? 'post.enviado.enquete' : 'post.enviado') : 'post.enviado.semlegenda')

// O quadro "Enquete para colar no Instagram": pergunta, opções e o botão de copiar.
export function quadroDaEnquete(enquete, { aviso = avisoPadrao } = {}) {
  return el('section', { class: 'enquete-copiar', 'aria-labelledby': 'enquete-titulo' },
    el('h2', { id: 'enquete-titulo', texto: t('post.enquete.titulo') }),
    el('p', { class: 'legenda enquete-pergunta', texto: enquete.pergunta }),
    el('p', { class: 'pequeno muted', texto: t('post.enquete.opcoes', { o1: enquete.opcoes[0], o2: enquete.opcoes[1] }) }),
    el('button', {
      type: 'button', class: 'secundario', 'data-acao': 'copiar-enquete', texto: t('post.enquete.copiar'),
      onclick: async () => {
        try {
          await navigator.clipboard.writeText(enquete.pergunta)
          aviso(t('post.enquete.copiado'))
        } catch (e) {
          console.error(e)
          aviso(t('post.naocopiou'))
        }
      },
    }))
}
