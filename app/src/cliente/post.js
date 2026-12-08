// Tela do post: a arte grande, as ações (aprovar, Postei, reprovar), os textos (copiar) e baixar/salvar.
import { t } from '../textos.js'
import { el, mostrar, aviso, filhosValidos } from '../comum.js'
import { situacaoDoPost, diaPorExtenso, chaveFormato, rotuloOcasiao } from './situacao.js'
import { aplicarAcao, gravarMudanca, gerarOutro, arquivosParaSalvar, trocasRestantes, LIMITE_TROCAS, rotuloDoBaixar } from './acoesPost.js'
import { entregar, baixarArquivos, modoDoAparelho, aparelhoEnvia, enviarParaRede } from './salvarArquivo.js'
import { textoParaCopiar, linhaDoWhatsApp } from './mes.js'
import { medidaDaArte } from '../artes/texto.js'
import { desenharPaginas, gerarImagens, gerarVideoDeFotos, previaDaMontagem, paraPng } from '../artes/imagens.js'
import { codigoDoErro } from '../artes/video.js'
import { abrirTrocaDeFoto, gravarEscolhaDeFoto } from './trocarFoto.js'
import { criarEnvioDeVideo } from './enviarVideo.js'
import { telaRefazerPost } from './refazerPost.js'
import { telaEditarPacote, temEditarPacote } from './editarPacote.js'
import { hojeEmSaoPaulo } from '../../../supabase/functions/_shared/modelos/calendario.ts'

const movimentoReduzido = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

// Páginas do carrossel lado a lado (scroll-snap), com "1/5" e os botões Anterior/Próxima.
function carrossel(telas, titulo) {
  const total = telas.length
  const faixa = el('div', { class: 'carrossel', tabindex: '0', role: 'region', 'aria-label': titulo },
    telas.map((c, i) => el('div', { class: 'pagina', role: 'group', 'aria-label': t('post.pagina.rotulo', { n: i + 1, total }) }, c)))
  const contador = el('span', { class: 'contador' })
  const anterior = el('button', { type: 'button', class: 'secundario', texto: t('post.anterior') })
  const proxima = el('button', { type: 'button', class: 'secundario', texto: t('post.proxima') })
  const atual = () => Math.round(faixa.scrollLeft / (faixa.clientWidth || 1))
  const ir = (i) => faixa.scrollTo({ left: i * faixa.clientWidth, behavior: movimentoReduzido() ? 'auto' : 'smooth' })
  const marcar = () => {
    const i = Math.min(total - 1, Math.max(0, atual()))
    contador.textContent = t('post.pagina', { n: i + 1, total })
    anterior.disabled = i === 0
    proxima.disabled = i === total - 1
  }
  faixa.addEventListener('scroll', marcar, { passive: true })
  anterior.addEventListener('click', () => ir(atual() - 1))
  proxima.addEventListener('click', () => ir(atual() + 1))
  marcar()
  return el('div', { class: 'carrossel-caixa' }, faixa, el('div', { class: 'carrossel-nav' }, anterior, contador, proxima))
}

// ctx: o do calendário ({ supabase, negocio, produtos, ramo, posts, miniaturas, aoMudarPost… }).
// aoVoltar: volta ao calendário, no dia do post.
// Só a criadora escolhe como sai o vídeo (montagem automática ou gravado por ela).
export const temEscolhaDoVideo = (post, ramo) => ramo?.id === 'criadora' && post.tipo === 'video' && ['montagem', 'gravar'].includes(post.formato)

export function telaPost(ctx, post, aoVoltar) {
  const { supabase } = ctx
  const medida = medidaDaArte(post, ctx.ramo?.id)
  const ehMontagem = post.tipo === 'video' && post.formato === 'montagem'
  const ehLista = post.tipo === 'lista'
  const modo = modoDoAparelho()
  let pararPrevia = null
  let vezDaArte = 0
  let arquivos = null // os PNGs da arte, preparados logo depois de desenhar (o toque compartilha sem esperar)
  let preparando = false
  let videoPronto = null // a montagem já gravada, à espera do toque em "Salvar vídeo"
  const arte = el('section', { class: 'arte-grande' })
  // Para gravar: o vídeo enviado e editado aparece no lugar da capa.
  const envioDeVideo = post.formato === 'gravar'
    ? criarEnvioDeVideo({ supabase, post, ctx, modo, aoMostrarVideo: (sim) => { arte.hidden = sim } })
    : null

  const voltar = el('button', {
    type: 'button', class: 'secundario voltar', texto: t('post.voltar'),
    onclick: () => { pararPrevia?.(); envioDeVideo?.parar(); aoVoltar() },
  })

  // Vídeo da criadora: "PAT monta" (montagem com as fotos e as frases) ou "Eu gravo" (envia o vídeo e o PAT edita).
  // A escolha fica gravada no post (formato) e a tela abre de novo no outro jeito.
  const escolhaDoVideo = temEscolhaDoVideo(post, ctx.ramo) ? (() => {
    const opcao = (formato, texto) => el('button', {
      type: 'button', class: 'opcao-video', 'aria-pressed': String(post.formato === formato), texto,
      onclick: async () => {
        if (post.formato === formato) return
        pararPrevia?.(); envioDeVideo?.parar()
        const ok = await gravarMudanca({ supabase, post, mudanca: { formato }, aoMudar: () => ctx.aoMudarPost?.(post) })
        if (ok) telaPost(ctx, post, aoVoltar)
      },
    })
    return el('div', { class: 'escolha-video', role: 'group', 'aria-label': t('post.video.escolha') },
      opcao('montagem', t('post.video.montar')), opcao('gravar', t('post.video.gravar')),
      el('p', { class: 'pequeno muted', texto: t(post.formato === 'montagem' ? 'post.video.montar.dica' : 'post.video.gravar.dica') }))
  })() : null
  const cabecalho = el('header', { class: 'cabecalho-post' })
  const textos = el('section', { class: 'textos-post' })
  const acoes = el('section', { class: 'acoes-post' })
  const extras = el('section', { class: 'acoes-post extras-post' })

  // ---------- cabeçalho: rede, formato, título, quando e situação ----------
  function desenharCabecalho() {
    const sit = situacaoDoPost(post)
    cabecalho.replaceChildren(...filhosValidos([
      el('p', { class: 'rede', texto: `${t(`rede.${post.rede}`)} · ${t(`formato.${chaveFormato(post)}`)}` }),
      post.origem === 'ia' ? el('span', { class: 'selo bom', texto: t('post.ia.selo') }) : null,
      // ainda na fila do PAT: o cliente pode mexer, e a versão dele vence
      post.origem !== 'ia' && ['fila', 'trabalhando'].includes(post.ia_estado)
        ? el('p', { class: 'aviso-fila-ia', texto: t('post.ia.fila') }) : null,
      rotuloOcasiao(post.ocasiao) ? el('p', { class: 'ocasiao', texto: rotuloOcasiao(post.ocasiao) }) : null,
      el('h1', { tabindex: '-1', texto: post.titulo }),
      el('p', { class: 'quando' },
        el('span', { texto: t('post.quando', { dia: diaPorExtenso(post.data), hora: post.horario }) }),
        el('span', { class: `situacao ${sit}`, texto: t(`cal.situacao.${sit}`) }))]))
  }

  // ---------- arte grande ----------
  async function desenharArteGrande() {
    pararPrevia?.()
    pararPrevia = null
    const vez = ++vezDaArte
    arquivos = null
    preparando = Boolean(medida && !ehMontagem)
    atualizarBaixar()
    if (!medida) {
      arte.replaceChildren(el('p', { class: 'muted sem-arte', texto: t('post.semarte') }))
      return
    }
    const espera = el('div', { class: 'espera', texto: t('post.desenhando') })
    espera.style.aspectRatio = `${medida.W} / ${medida.H}`
    espera.style.width = `min(100%, calc(55svh * ${medida.W} / ${medida.H}))` // como a arte: até 55% da tela
    espera.style.background = ctx.negocio.cor2 // na cor do cliente enquanto desenha
    arte.replaceChildren(espera)
    try {
      if (ehMontagem) {
        const previa = await previaDaMontagem(supabase, post, ctx)
        if (vez !== vezDaArte || !arte.isConnected) return previa.parar()
        pararPrevia = previa.parar
        previa.canvas.setAttribute('role', 'img')
        previa.canvas.setAttribute('aria-label', post.titulo)
        arte.replaceChildren(previa.canvas)
        return
      }
      const telas = await desenharPaginas(supabase, post, ctx)
      if (vez !== vezDaArte) return
      if (!arte.isConnected || !telas.length) { preparando = false; return atualizarBaixar() }
      prepararArquivos(telas, vez)
      if (telas.length > 1) return arte.replaceChildren(carrossel(telas, post.titulo))
      telas[0].setAttribute('role', 'img')
      telas[0].setAttribute('aria-label', post.titulo)
      arte.replaceChildren(telas[0])
    } catch (e) {
      console.error(e)
      espera.textContent = '' // fica o fundo na cor do cliente
      if (vez === vezDaArte) { preparando = false; atualizarBaixar() } // o toque gera de novo e baixa
    }
  }

  async function prepararArquivos(telas, vez) {
    try {
      const blobs = await Promise.all(telas.map(paraPng))
      if (vez === vezDaArte) arquivos = arquivosParaSalvar(post, blobs, 'png')
    } catch (e) {
      console.error(e)
    } finally {
      if (vez === vezDaArte) { preparando = false; atualizarBaixar() }
    }
  }

  // ---------- legenda, hashtags e roteiro ----------
  // "Escrevendo…" enquanto a IA reescreve a legenda para a foto nova (região viva: o leitor de tela avisa)
  const escrevendo = el('p', { class: 'pequeno muted', role: 'status', hidden: true })
  function desenharTextos() {
    textos.replaceChildren(escrevendo, el('div', { class: 'texto-post' },
      el('p', { class: 'legenda', texto: post.legenda }),
      // pacote de viagem: a chamada para o WhatsApp da empresa (vai junto ao copiar e ao enviar)
      ...[linhaDoWhatsApp(post, ctx)].filter(Boolean).map((linha) => el('p', { class: 'legenda', texto: linha })),
      post.hashtags?.length ? el('p', { class: 'muted hashtags', texto: post.hashtags.join(' ') }) : null,
      post.roteiro
        ? el('div', { class: 'roteiro' }, el('h2', { texto: t('mes.roteiro') }),
          el('p', { class: 'legenda', texto: post.roteiro.replace(/^Como montar: /, '') }))
        : null),
    copiar)
  }

  // ---------- botões que guardam estado (ficam os mesmos entre um desenho e outro) ----------
  const copiar = el('button', {
    type: 'button', class: 'secundario', 'data-acao': 'copiar', texto: t(ehLista ? 'post.copiar.lista' : 'post.copiar'),
    onclick: async () => {
      try {
        await navigator.clipboard.writeText(textoParaCopiar(post, ctx))
        aviso(t(ehLista ? 'post.copiado.lista' : 'post.copiado'))
      } catch (e) {
        console.error(e)
        aviso(t('post.naocopiou'))
      }
    },
  })

  // "Salvar" no iPhone, "Baixar" nos outros; a montagem diz "Montar vídeo" até o vídeo ficar pronto.
  const rotuloBaixar = () => rotuloDoBaixar({ modo, ehMontagem, videoPronto: Boolean(videoPronto), paginas: medida?.paginas })
  const baixar = medida ? el('button', { type: 'button', class: 'secundario', 'data-acao': 'baixar', texto: rotuloBaixar() }) : null
  const progresso = el('progress', { max: '100', value: '0', hidden: true })
  const sobreBaixar = el('p', { class: 'pequeno', hidden: true })
  let baixando = false

  // ---------- Enviar para a rede social: a janela de compartilhar do celular (Instagram, WhatsApp…) ----------
  // Não aparece no vídeo para gravar (o vídeo editado tem o próprio botão) nem em aparelho que não compartilha.
  // O botão diz a rede do post, para o cliente achar o app certo na lista do celular.
  const rotuloEnviar = t(`post.enviar.${post.rede}.${post.tipo}`) // ex.: "Enviar para o Instagram – Story"
  const enviar = aparelhoEnvia() && (ehLista || (medida && post.formato !== 'gravar'))
    ? el('button', { type: 'button', 'data-acao': 'enviar', texto: rotuloEnviar }) : null
  const sobreEnviar = enviar ? el('p', { class: 'pequeno muted', texto: t(`post.enviar.dica.${post.rede}.${post.tipo}`) }) : null
  // Os arquivos ficam prontos depois do desenho (o compartilhar não pode esperar depois do toque).
  function atualizarEnviar() {
    if (!enviar) return
    const falhou = !ehLista && !ehMontagem && !preparando && !arquivos // a arte não virou PNG: só o Baixar gera de novo
    enviar.hidden = sobreEnviar.hidden = (ehMontagem && !videoPronto) || falhou
    enviar.disabled = !ehLista && !ehMontagem && !arquivos
    enviar.textContent = enviar.disabled ? t('post.baixando') : rotuloEnviar
  }
  enviar?.addEventListener('click', () => {
    const texto = textoParaCopiar(post, ctx)
    // Tudo no mesmo toque, sem await antes: o compartilhar e o copiar pedem o gesto.
    const envio = enviarParaRede({ arquivos: ehLista ? null : ehMontagem ? videoPronto : arquivos, texto })
    const copia = ehLista ? Promise.resolve(false)
      : (navigator.clipboard?.writeText(texto) ?? Promise.reject(new Error('sem área de transferência'))).then(() => true, () => false)
    Promise.all([envio, copia]).then(([r, copiou]) => {
      if (r === 'compartilhado') aviso(t(ehLista ? 'post.enviado.lista' : copiou ? 'post.enviado' : 'post.enviado.semlegenda'))
      else if (r === 'sem-suporte') aviso(t('post.enviar.semsuporte'))
    }).catch((e) => { console.error(e); aviso(t('erro.geral')) })
  })

  // No iPhone, enquanto os PNGs não ficam prontos, o botão espera: o compartilhamento não pode esperar depois do toque.
  function atualizarBaixar() {
    atualizarEnviar()
    if (!baixar || baixando) return
    const esperando = preparando && modo === 'compartilhar'
    baixar.disabled = esperando
    baixar.textContent = esperando ? t('post.baixando') : rotuloBaixar()
  }
  function dizer(texto, classe = 'pequeno muted') {
    sobreBaixar.className = classe
    sobreBaixar.removeAttribute('role')
    sobreBaixar.textContent = texto
    sobreBaixar.hidden = !texto
  }
  function mostrarErro(e) {
    console.error(e)
    dizer(ehMontagem ? t(`video.erro.${codigoDoErro(e)}`) : t('erro.geral'), 'pequeno erro')
    sobreBaixar.setAttribute('role', 'alert')
  }
  function avisarEntrega(resultado, lista) {
    if (resultado === 'cancelado') return
    if (resultado === 'compartilhado') return aviso(t('post.salvo'))
    aviso(ehMontagem ? t('post.baixado.video') : lista.length > 1 ? t('post.baixadas', { n: lista.length }) : t('post.baixado'))
  }
  function ocupar(texto) {
    baixando = true
    baixar.disabled = true
    if (texto) baixar.textContent = texto
  }
  function liberar() {
    baixando = false
    baixar.disabled = false
    atualizarBaixar()
  }

  // Arquivos já prontos: entrega no mesmo toque (sem await antes do compartilhamento).
  function entregarAgora(lista) {
    dizer('')
    baixando = true // um segundo toque com a janela de compartilhar aberta seria recusado
    entregar(lista, modo)
      .then((r) => avisarEntrega(r, lista))
      .catch(mostrarErro)
      .finally(() => { baixando = false })
  }

  // Montagem: gravar demora, então o primeiro toque grava e o "Salvar vídeo" pede um segundo toque.
  async function montarVideo() {
    ocupar(t('post.montando', { p: 0 }))
    dizer(t('post.montando.dica'))
    progresso.value = 0
    progresso.hidden = false
    const vez = vezDaArte // se o texto mudar (Gerar outro) durante a gravação, este vídeo fica velho
    try {
      const { blob, ext } = await gerarVideoDeFotos(supabase, post, ctx, null, (p) => {
        const pc = Math.round(p * 100)
        progresso.value = pc
        baixar.textContent = t('post.montando', { p: pc })
      })
      if (vez === vezDaArte) {
        videoPronto = arquivosParaSalvar(post, [blob], ext)
        const pronto = t('post.video.pronto', { botao: rotuloBaixar() })
        dizer(pronto)
        aviso(pronto)
      } else dizer('')
    } catch (e) {
      mostrarErro(e)
    } finally {
      progresso.hidden = true
      liberar()
      baixar.focus()
    }
  }

  // A arte não ficou pronta antes do toque (ainda desenhando ou falhou): gera e baixa.
  async function gerarEBaixar() {
    ocupar(t('post.baixando'))
    dizer('')
    try {
      const lista = arquivosParaSalvar(post, await gerarImagens(supabase, post, ctx), 'png')
      await baixarArquivos(lista)
      avisarEntrega('baixado', lista)
    } catch (e) {
      mostrarErro(e)
    } finally {
      liberar()
    }
  }

  baixar?.addEventListener('click', () => {
    if (baixando) return
    if (videoPronto) return entregarAgora(videoPronto)
    if (ehMontagem) return montarVideo()
    if (arquivos) return entregarAgora(arquivos)
    gerarEBaixar()
  })

  // ---------- ações que gravam ----------
  // Na tela, redesenha; se o cliente já voltou ao calendário (Desfazer tocado depois), redesenha o calendário.
  const aoMudar = () => {
    if (acoes.isConnected) { desenharCabecalho(); desenharAcoes() } else ctx.aoMudarPost?.(post)
  }
  async function agir(acao, textoOk, acaoDesfazer) {
    const ok = await aplicarAcao({ supabase, post, acao, aoMudar })
    if (!ok) return
    aviso(t(textoOk), acaoDesfazer ? { desfazer: () => agir(acaoDesfazer, 'post.desfeito') } : undefined)
  }

  // ---------- Trocar imagem ----------
  // O calendário guarda a miniatura de cada post: a do texto ou da foto antiga não serve mais.
  const esquecerMiniaturas = () => {
    for (const chave of [...(ctx.miniaturas?.keys() ?? [])]) {
      if (chave.startsWith(`${post.id}|`)) ctx.miniaturas.delete(chave)
    }
  }
  async function escolherFoto(escolha) {
    let ultima = null
    // Chamado na hora (otimista), com a resposta do banco e, se falhar, ao voltar à foto anterior.
    const aoMudarFoto = () => {
      const chave = `${post.foto_path}|${post.sem_foto}`
      if (chave === ultima) return // a resposta do banco igual ao que já está desenhado
      ultima = chave
      esquecerMiniaturas()
      if (!arte.isConnected) return ctx.aoMudarPost?.(post) // já voltou ao calendário
      videoPronto = null // a montagem gravada tinha a foto antiga
      dizer('')
      desenharArteGrande()
    }
    // Depois da foto, a IA reescreve a legenda para ela (alguns segundos, com "Escrevendo…").
    let textoNovo = false
    const aoEscrevendo = (sim) => {
      escrevendo.textContent = sim ? t('foto.escrevendo') : ''
      escrevendo.hidden = !sim
    }
    const aoMudarTexto = () => {
      textoNovo = true
      esquecerMiniaturas() // o título da arte mudou
      if (!arte.isConnected) return ctx.aoMudarPost?.(post)
      desenharTudo()
    }
    const ok = await gravarEscolhaDeFoto({ supabase, uid: ctx.cliente.id, post, escolha, aoMudar: aoMudarFoto, aoEscrevendo, aoMudarTexto, fotosInfo: ctx.fotosInfo })
    if (ok) aviso(t(escolha.sem_foto ? (textoNovo ? 'foto.tirada.reescrita' : 'foto.tirada') : (textoNovo ? 'foto.reescrita' : 'foto.trocada')))
  }
  const trocarImagem = () => abrirTrocaDeFoto({ supabase, post, produtos: ctx.produtos, ramo: ctx.ramo, fotosInfo: ctx.fotosInfo, aoEscolher: escolherFoto })
  const enviarVideo = () => envioDeVideo?.abrir() // direto no toque: o som e a galeria pedem o gesto
  // Refazer este post: corrige o item e o PAT refaz só este post; depois, o calendário recarrega no mesmo dia
  const refazerEste = () => telaRefazerPost(ctx, post, {
    aoCancelar: () => telaPost(ctx, post, aoVoltar),
    aoRefeito: () => { ctx.mesDosPosts = null; aoVoltar() },
  })

  // ✏️ Editar pacote (Turismo): o mesmo cadastro do Editar/Importar, direto do post
  const editarPacote = () => telaEditarPacote(ctx, post, {
    aoCancelar: () => telaPost(ctx, post, aoVoltar),
    aoSalvo: () => { ctx.mesDosPosts = null; aoVoltar() },
  })

  function desenharAcoes() {
    const naTela = (no) => acoes.contains(no) || extras.contains(no)
    const focoAntes = naTela(document.activeElement) ? document.activeElement.dataset?.acao : null
    const sit = situacaoDoPost(post)
    const botao = (acao, texto, onclick, atributos = {}) =>
      el('button', { type: 'button', 'data-acao': acao, texto, onclick, ...atributos })
    const dica = (texto) => el('p', { class: 'pequeno muted', texto })

    let principais
    if (sit === 'reprovado') {
      principais = [
        el('p', { class: 'estado-post reprovado', texto: `✕ ${t('post.descartado')}` }),
        dica(t('post.descartado.dica')),
        botao('desfazer', t('comum.desfazer'), () => agir('desfazer', 'post.desfeito')),
      ]
    } else if (sit === 'postado') {
      principais = [
        el('p', { class: 'estado-post postado', texto: t('post.postado') }),
        dica(t('post.postado.dica')),
        botao('despostar', t('comum.desfazer'), () => agir('despostar', 'post.desfeito'), { class: 'secundario' }),
      ]
    } else {
      const aprovado = sit === 'aprovado'
      principais = [
        aprovado
          ? botao('aprovar', t('post.aprovado'), () => agir('desaprovar', 'post.desaprovar.ok'), { class: 'aprovado-btn' })
          : botao('aprovar', t('post.aprovar'), () => agir('aprovar', 'post.aprovar.ok')),
        aprovado ? dica(t('post.aprovado.dica')) : null,
        botao('postei', t('post.postei'), () => agir('postei', 'cal.postei.ok', 'despostar'), { class: aprovado ? null : 'secundario' }),
        botao('reprovar', t('post.reprovar'), abrirReprovar, { class: 'secundario perigo' }),
      ]
    }

    const outras = sit === 'reprovado' ? [] : [
      medida ? botao('trocarimagem', t('post.trocarimagem'), trocarImagem, { class: 'secundario' }) : null,
      post.formato === 'gravar' ? botao('enviarvideo', t('post.enviarvideo'), enviarVideo, { class: 'secundario' }) : null,
      // só posts que faltam (não postados, de hoje em diante): os outros a função não refaz
      sit !== 'postado' && post.data >= hojeEmSaoPaulo() ? botao('refazer1', t('post.refazer1'), refazerEste, { class: 'secundario' }) : null,
    ].filter(Boolean)
    const mais = outras.length
      ? el('details', { class: 'mais' }, el('summary', { texto: t('post.mais') }), el('div', { class: 'mais-lista' }, outras))
      : null

    // Logo abaixo da arte, o que decide; os textos vêm depois; baixar e "Mais opções" por último.
    acoes.replaceChildren(...filhosValidos(principais)) // o replaceChildren nativo escreveria "null"
    copiar.hidden = sit === 'reprovado'
    // ✏️ Editar pacote fica à vista (não dentro de "Mais opções")
    const pacote = temEditarPacote(post, ctx.ramo, ctx.produtos) ? botao('editarpacote', t('post.editarpacote'), editarPacote, { class: 'secundario' }) : null
    extras.replaceChildren(...filhosValidos([sit === 'reprovado' ? null : [enviar, sobreEnviar, baixar, progresso, sobreBaixar, pacote], mais]))
    atualizarEnviar()
    extras.hidden = !extras.childElementCount
    if (focoAntes) {
      (acoes.querySelector(`[data-acao="${focoAntes}"]`) ?? extras.querySelector(`[data-acao="${focoAntes}"]`)
        ?? acoes.querySelector('button'))?.focus()
    }
  }

  // ---------- Reprovar: Gerar outro ou Só descartar ----------
  function abrirReprovar() {
    const restam = trocasRestantes(ctx.posts ?? [post], { teste: ctx.cliente?.teste })
    const ids = { titulo: 'reprovar-titulo', gerar: 'reprovar-gerar', descartar: 'reprovar-descartar' }
    const gerar = el('button', { type: 'button', 'aria-describedby': ids.gerar, disabled: restam === 0, texto: t('reprovar.gerar') })
    const descartar = el('button', { type: 'button', class: 'secundario', 'aria-describedby': ids.descartar, texto: t('reprovar.descartar') })
    const cancelar = el('button', { type: 'button', class: 'secundario', texto: t('reprovar.cancelar') })
    const erro = el('p', { class: 'erro', role: 'alert', hidden: true })
    // a IA escreve o texto novo na hora: alguns segundos de espera (região viva, para o leitor de tela)
    const esperando = el('p', { class: 'pequeno muted', role: 'status' })
    const dialogo = el('dialog', { class: 'dialogo', 'aria-labelledby': ids.titulo },
      el('h2', { id: ids.titulo, texto: t('reprovar.titulo') }),
      el('div', { class: 'opcao' }, gerar, el('p', {
        id: ids.gerar, class: 'pequeno muted',
        texto: restam ? t('reprovar.gerar.dica', { n: restam, total: LIMITE_TROCAS }) : t('reprovar.limite', { total: LIMITE_TROCAS }),
      })),
      el('div', { class: 'opcao' }, descartar, el('p', { id: ids.descartar, class: 'pequeno muted', texto: t('reprovar.descartar.dica') })),
      esperando,
      erro,
      cancelar)
    let ocupado = false
    dialogo.addEventListener('cancel', (ev) => { if (ocupado) ev.preventDefault() }) // Esc não fecha enquanto gera
    dialogo.addEventListener('close', () => dialogo.remove())
    cancelar.addEventListener('click', () => dialogo.close())

    gerar.addEventListener('click', async () => {
      ocupado = true
      gerar.disabled = descartar.disabled = cancelar.disabled = true
      gerar.textContent = t('reprovar.gerando')
      erro.hidden = true
      esperando.textContent = t('reprovar.gerando.dica')
      const r = await gerarOutro({ supabase, post })
      esperando.textContent = ''
      ocupado = false
      cancelar.disabled = descartar.disabled = false
      gerar.textContent = t('reprovar.gerar')
      if (r.post) {
        esquecerMiniaturas() // o texto mudou: redesenha a miniatura
        Object.assign(post, r.post)
        dialogo.close()
        desenharTudo()
        cabecalho.querySelector('h1').focus() // o leitor de tela lê o título novo
        aviso(t('reprovar.ok'))
        return
      }
      erro.textContent = r.erro
      erro.hidden = false
      // Sem conexão: pode tentar de novo. Limite ou nenhum texto novo: só descartar.
      gerar.disabled = ![t('erro.conexao'), t('erro.geral'), t('post.aguarde')].includes(r.erro)
      ;(gerar.disabled ? descartar : gerar).focus()
    })

    descartar.addEventListener('click', () => {
      dialogo.close()
      agir('descartar', 'post.descartar.ok', 'desfazer')
      acoes.querySelector('button')?.focus() // o Desfazer da tela
    })

    document.body.append(dialogo)
    dialogo.showModal()
    ;(restam ? gerar : descartar).focus()
  }

  function desenharTudo() {
    videoPronto = null // o texto mudou: a montagem gravada é do texto antigo
    envioDeVideo?.limpar() // e o vídeo editado tinha o título antigo
    dizer('')
    desenharCabecalho()
    desenharTextos()
    desenharAcoes()
    desenharArteGrande()
  }

  desenharCabecalho()
  desenharTextos()
  desenharAcoes()
  mostrar(voltar, cabecalho, escolhaDoVideo, arte, envioDeVideo?.secao, acoes, textos, extras) // ver, decidir e, se quiser, ler e baixar
  window.scrollTo(0, 0)
  desenharArteGrande()
}
