// Página-resumo "Meu negócio": uma linha por pergunta fixa, com 'Alterar' que abre só aquela pergunta.
// As redes são definidas pela administração (sem botão).
import { t } from '../textos.js'
import { el, logo, mostrar } from '../comum.js'
import { RAMOS } from '../../../supabase/functions/_shared/modelos/ramos/index.ts'
import { perguntasDoNegocio, estadoDoNegocio, resumoDaPergunta, nomesDasRedes, identidadeDoNegocio } from './perguntas.js'
import { telaPassos } from './quiz.js'
import { salvarDadosNegocio, salvarFotosDoNegocio, carregarNegocio, carregarFotosInfo } from './negocio.js'

// Linhas puras: [{ chave, rotulo, resumo }] na ordem das perguntas do ramo (cores têm resumo vazio).
export function linhasDoResumo(estado, ramo) {
  return [...perguntasDoNegocio(ramo), 'fotos'].map((chave) => ({ chave, rotulo: t(`meu.rotulo.${chave}`), resumo: resumoDaPergunta(chave, estado, ramo) }))
}

// ctx: { supabase, cliente, negocio, produtos, atualizar }
export function telaMeuNegocio(ctx) {
  const { supabase, cliente } = ctx
  const ramo = RAMOS[cliente.ramo]
  const estado = estadoDoNegocio(ctx.negocio, ctx.produtos, ramo)

  const linhas = linhasDoResumo(estado, ramo).map(({ chave, rotulo, resumo }) => {
    const valor = chave === 'cores'
      ? el('span', { class: 'valor' }, ...[estado.cor1, estado.cor2].map((c) => el('span', { class: 'quadrado-cor', style: `background:${c}`, 'aria-hidden': 'true' })))
      : el('span', { class: 'valor', texto: resumo })
    const alterar = el('button', { type: 'button', class: 'secundario', texto: t('meu.alterar'), 'aria-label': `${t('meu.alterar')}: ${rotulo}`, onclick: () => alterarUma(chave) })
    return el('div', { class: 'linha-negocio' }, el('div', {}, el('span', { class: 'rotulo-linha', texto: rotulo }), valor), alterar)
  })

  // nome, Instagram e logo: definidos pela administração, sem botão
  const identidade = el('div', { class: 'linha-negocio' }, el('div', {},
    el('span', { class: 'rotulo-linha', texto: t('meu.rotulo.nome') }),
    el('span', { class: 'valor', texto: identidadeDoNegocio(estado) }),
    el('small', { class: 'muted', texto: t('meu.identidade.aviso') })))

  mostrar(logo(),
    el('h1', { texto: t('meu.titulo') }),
    identidade,
    ...linhas,
    el('div', { class: 'linha-negocio' }, el('div', {},
      el('span', { class: 'rotulo-linha', texto: t('meu.rotulo.redes') }),
      el('span', { class: 'valor', texto: nomesDasRedes(cliente.redes) }),
      el('small', { class: 'muted', texto: t('meu.redes.aviso') }))),
    el('div', { class: 'acoes' }, el('button', { type: 'button', class: 'secundario', texto: t('meu.voltar'), onclick: () => ctx.atualizar() })))

  function alterarUma(chave) {
    const e = estadoDoNegocio(ctx.negocio, ctx.produtos, ramo)
    telaPassos({
      titulo: t('meu.titulo'), perguntas: [chave], rotuloFinal: t('quiz.salvar.so'),
      ctx: { ramo, estado: e, supabase, fotosInfo: ctx.fotosInfo },
      aoCancelar: () => telaMeuNegocio(ctx),
      aoSalvar: async (novo, aoProgredir) => {
        if (chave === 'fotos') { // não dispara a pergunta de refazer (spec §7.19)
          await salvarFotosDoNegocio(supabase, cliente.id, novo.fotosNegocio, aoProgredir, { aoFotosInfo: (m) => { ctx.fotosInfo = m } })
          const { negocio, produtos } = await carregarNegocio(supabase, cliente.id)
          const fotosInfo = await carregarFotosInfo(supabase, cliente.id)
          // o mesmo objeto: a descrição que chega depois (aoFotosInfo) atualiza o ctx da tela mostrada
          return telaMeuNegocio(Object.assign(ctx, { negocio, produtos, fotosInfo }))
        }
        await salvarDadosNegocio(supabase, cliente.id, novo, ramo)
        const { negocio, produtos } = await carregarNegocio(supabase, cliente.id)
        telaMeuNegocio(Object.assign(ctx, { negocio, produtos }))
      },
    })
  }
}
