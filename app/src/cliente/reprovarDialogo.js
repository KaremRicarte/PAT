// Janela de reprovar: primeiro pergunta o motivo, depois oferece o que fazer (Gerar outro, Trocar imagem ou Só descartar).
import { t } from '../textos.js'
import { el } from '../comum.js'
import { gerarOutro, LIMITE_TROCAS } from './acoesPost.js'
import { MOTIVOS, limparDetalhe, acoesDoMotivo, linhaDaReprovacao, gravarReprovacao } from './reprovacao.js'

const ERROS_QUE_PERMITEM_TENTAR = () => [t('erro.conexao'), t('erro.geral'), t('post.aguarde')]

// Devolve o <dialog> (quem chama põe no body e abre com showModal).
// Callbacks: aoGerar(postNovo) depois de "Gerar outro" dar certo; aoTrocarImagem(); aoDescartar().
// A janela já fecha antes de chamar aoTrocarImagem e aoDescartar; em aoGerar fecha também.
export function montarReprovar({ supabase, post, restam, podeTrocarImagem, ramoId = null, nicho = null, aoGerar, aoTrocarImagem, aoDescartar }) {
  const ids = { titulo: 'reprovar-titulo', gerar: 'reprovar-gerar', imagem: 'reprovar-imagem', descartar: 'reprovar-descartar' }
  let motivo = null
  let gravada = false // grava a reprovação uma vez por abertura, mesmo que o cliente tente de novo
  let ocupado = false
  let semGerar = false // "Gerar outro" travado por erro que não adianta repetir (limite, nenhum texto novo)

  const radios = MOTIVOS.map((m) => ({
    m,
    input: el('input', { type: 'radio', name: 'reprovar-motivo', value: m }),
  }))
  const detalhe = el('textarea', { id: 'reprovar-detalhe', maxlength: '300', placeholder: t('reprovar.detalhe') })
  detalhe.value = ''
  const caixaDetalhe = el('div', { class: 'opcao' }, el('label', { for: 'reprovar-detalhe', texto: t('reprovar.detalhe') }), detalhe)
  caixaDetalhe.hidden = true
  const escolha = el('p', { class: 'pequeno muted', texto: t('reprovar.escolha') })

  const gerar = el('button', { type: 'button', 'aria-describedby': ids.gerar, texto: t('reprovar.gerar') })
  const imagem = el('button', { type: 'button', 'aria-describedby': ids.imagem, texto: t('reprovar.imagem') })
  const descartar = el('button', { type: 'button', class: 'secundario', 'aria-describedby': ids.descartar, texto: t('reprovar.descartar') })
  const cancelar = el('button', { type: 'button', class: 'secundario', texto: t('reprovar.cancelar') })
  const caixaGerar = el('div', { class: 'opcao' }, gerar, el('p', {
    id: ids.gerar, class: 'pequeno muted',
    texto: restam ? t('reprovar.gerar.dica', { n: restam, total: LIMITE_TROCAS }) : t('reprovar.limite', { total: LIMITE_TROCAS }),
  }))
  const caixaImagem = el('div', { class: 'opcao' }, imagem, el('p', { id: ids.imagem, class: 'pequeno muted', texto: t('reprovar.imagem.dica') }))
  const caixaDescartar = el('div', { class: 'opcao' }, descartar, el('p', { id: ids.descartar, class: 'pequeno muted', texto: t('reprovar.descartar.dica') }))
  const erro = el('p', { class: 'erro', role: 'alert' })
  erro.hidden = true
  // a IA escreve o texto novo na hora: alguns segundos de espera (região viva, para o leitor de tela)
  const esperando = el('p', { class: 'pequeno muted', role: 'status' })

  const legenda = el('legend', { id: ids.titulo, class: 'titulo-pergunta', texto: t('reprovar.titulo') })
  const grupo = el('fieldset', { class: 'motivos' }, legenda,
    ...radios.map(({ m, input }) => el('label', { class: 'motivo' }, input, el('span', { texto: t(`reprovar.motivo.${m}`) }))))
  const dialogo = el('dialog', { class: 'dialogo', 'aria-labelledby': ids.titulo },
    grupo, caixaDetalhe, escolha, caixaGerar, caixaImagem, caixaDescartar, esperando, erro, cancelar)

  // Os botões que cabem ao motivo; sem motivo, ficam apagados até escolher.
  function mostrarAcoes() {
    const acoes = acoesDoMotivo(motivo, { podeTrocarImagem })
    caixaGerar.hidden = !acoes.includes('gerar')
    caixaImagem.hidden = !acoes.includes('imagem')
    caixaDescartar.hidden = !acoes.includes('descartar')
    escolha.hidden = Boolean(motivo)
    caixaDetalhe.hidden = motivo !== 'outro'
    gerar.disabled = !motivo || restam === 0 || semGerar
    imagem.disabled = descartar.disabled = !motivo
  }
  function travarMotivos(sim) {
    for (const { input } of radios) input.disabled = sim
    detalhe.disabled = sim
  }
  for (const { m, input } of radios) {
    input.addEventListener('change', () => {
      if (!input.checked) return
      motivo = m
      erro.hidden = true
      mostrarAcoes()
    })
  }
  mostrarAcoes()

  dialogo.addEventListener('cancel', (ev) => { if (ocupado) ev.preventDefault() }) // Esc não fecha enquanto gera
  dialogo.addEventListener('close', () => dialogo.remove())
  cancelar.addEventListener('click', () => dialogo.close())

  const textoDetalhe = () => (motivo === 'outro' ? limparDetalhe(detalhe.value) : null)

  // Grava o motivo na primeira ação; se não gravar, a ação segue mesmo assim (sem await por quem chama).
  async function gravar(acao) {
    if (gravada) return
    gravada = true
    const linha = linhaDaReprovacao(post, { motivo, detalhe: detalhe.value, acao, ramo: ramoId, nicho })
    await gravarReprovacao({ supabase, linha }) // se falhar, ela mesma registra o erro e a ação segue
  }

  gerar.addEventListener('click', async () => {
    if (!motivo || ocupado) return
    ocupado = true
    gerar.disabled = descartar.disabled = imagem.disabled = cancelar.disabled = true
    travarMotivos(true)
    gerar.textContent = t('reprovar.gerando')
    erro.hidden = true
    esperando.textContent = t('reprovar.gerando.dica')
    gravar('gerar') // sem esperar: a gravação não atrasa a ação
    const r = await gerarOutro({ supabase, post, motivo, detalhe: textoDetalhe() ?? undefined })
    esperando.textContent = ''
    ocupado = false
    cancelar.disabled = descartar.disabled = imagem.disabled = false
    travarMotivos(false)
    gerar.textContent = t('reprovar.gerar')
    if (r.post) {
      dialogo.close()
      aoGerar(r.post)
      return
    }
    erro.textContent = r.erro
    erro.hidden = false
    // Sem conexão: pode tentar de novo. Limite ou nenhum texto novo: só descartar.
    semGerar = !ERROS_QUE_PERMITEM_TENTAR().includes(r.erro)
    gerar.disabled = semGerar
    ;(gerar.disabled ? descartar : gerar).focus()
  })

  imagem.addEventListener('click', () => {
    if (!motivo || ocupado) return
    gravar('imagem')
    dialogo.close()
    aoTrocarImagem()
  })

  descartar.addEventListener('click', () => {
    if (!motivo || ocupado) return
    gravar('descartar')
    dialogo.close()
    aoDescartar()
  })

  // o foco inicial: o primeiro motivo
  dialogo.focoInicial = () => radios[0].input.focus()
  return dialogo
}
