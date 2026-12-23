// Liga o desenho aos dados: carrega foto e logo do Storage, espera as fontes e gera os PNGs.
import { pecasDaArte, fotoDoPost, fotosDoPost, ehStoryDeEnquete } from '../cliente/situacao.js'
import { lookDoRamo, fontesDoLook, estiloDoRamo } from './looks.js'
import { variacaoDoPost } from './pat.js'
import { variacaoRobusta } from './robusto.js'
import { medidaDaArte, assinaturaDaArte, nomeNoAlto } from './texto.js'
import { desenharArte } from './desenho.js'
import { escolherArte, postDaFotoDoDia } from './familia.js'
import { coresDaData } from './temas.js'
import { modelosDoPost, fotosDaMontagem } from './comFoto.js'
import { nichoDoCliente } from './modelos/catalogo.js'
import { montarVideoDeFotos, editarVideo, desenharQuadroDeFotos, W_VIDEO, H_VIDEO } from './video.js'
import { variarFoto, vezDaFoto } from './variacao.js'
import { soltarTela } from './modelos/comum.js'

// Cache das imagens por path, com no máximo LIMITE bitmaps (o usado há mais tempo sai primeiro).
// Quem sai do cache tem o bitmap fechado (close), a não ser que esteja preso por prenderImagens.
const LIMITE = 12
const cache = new Map() // path -> { promessa, bitmap }; a ordem do Map é a do uso
const presos = new Map() // path -> quantas chamadas estão usando
const fecharAoSoltar = new Map() // path -> bitmaps já fora do cache, esperando soltar

function fechar(path, bitmap) {
  if (!bitmap) return
  if (presos.get(path)) fecharAoSoltar.set(path, [...(fecharAoSoltar.get(path) ?? []), bitmap])
  else bitmap.close?.()
}

// Tira do cache os mais antigos já carregados e soltos, até voltar ao limite.
function aparar(poupar) {
  for (const [path, item] of cache) {
    if (cache.size <= LIMITE) return
    if (path === poupar || !item.bitmap || presos.get(path)) continue
    cache.delete(path)
    item.bitmap.close?.()
  }
}

async function baixar(supabase, path) {
  try {
    const { data, error } = await supabase.storage.from('marcas').createSignedUrl(path, 3600)
    if (error || !data?.signedUrl) return null
    const r = await fetch(data.signedUrl)
    if (!r.ok) return null
    return await createImageBitmap(await r.blob())
  } catch {
    return null
  }
}

// Foto ou logo do bucket privado `marcas` (URL assinada de 1 h). null se falhar.
// Quem for desenhar a imagem depois de outro await deve prendê-la antes (prenderImagens).
export function carregarImagem(supabase, path) {
  if (!path) return Promise.resolve(null)
  const achado = cache.get(path)
  if (achado) { cache.delete(path); cache.set(path, achado); return achado.promessa }
  const item = { bitmap: null }
  item.promessa = baixar(supabase, path).then((bitmap) => {
    if (cache.get(path) !== item) return bitmap // esquecida enquanto baixava
    if (!bitmap) { cache.delete(path); return null } // falhou: tenta de novo na próxima vez
    item.bitmap = bitmap
    aparar(path)
    return bitmap
  })
  cache.set(path, item)
  return item.promessa
}

// Prende as imagens enquanto são desenhadas: não saem do cache nem são fechadas.
// Devolve a função que solta.
export function prenderImagens(paths) {
  const lista = paths.filter(Boolean)
  for (const p of lista) presos.set(p, (presos.get(p) ?? 0) + 1)
  let solto = false
  return () => {
    if (solto) return
    solto = true
    for (const p of lista) {
      const n = presos.get(p) - 1
      if (n > 0) { presos.set(p, n); continue }
      presos.delete(p)
      for (const b of fecharAoSoltar.get(p) ?? []) b.close?.()
      fecharAoSoltar.delete(p)
    }
    aparar()
  }
}

// Esquece a imagem guardada (depois de trocar a foto no mesmo path) e fecha o bitmap.
export function esquecerImagem(path) {
  const item = cache.get(path)
  cache.delete(path)
  fechar(path, item?.bitmap)
}

// Fecha todas as imagens e esvazia o cache (ao sair da conta).
export function limparImagens() {
  for (const [path, item] of cache) fechar(path, item.bitmap)
  cache.clear()
}

async function esperarFontes(look) {
  try { await Promise.all(fontesDoLook(look).map((f) => document.fonts.load(f))) } catch { /* desenha com a fonte reserva */ }
}

// Tudo o que desenharArte precisa para um post (menos o ctx e a página).
// desenhar: as páginas que vão ser desenhadas (null = todas); só as fotos dos modelos delas são carregadas.
async function prepararArte(supabase, post, { negocio, produtos, ramo, fotosInfo, posts }, desenhar = null) {
  const medida = medidaDaArte(post, ramo?.id)
  if (!medida) return null
  const look = lookDoRamo(ramo?.id)
  const pecas = pecasDaArte(post, negocio, ramo, produtos)
  // a foto do dia: todas as mídias do dia com a mesma foto (familia.js postDaFotoDoDia)
  const daFoto = postDaFotoDoDia(post, posts ?? [])
  const fotoPath = fotoDoPost(daFoto, produtos ?? [], ramo, fotosInfo)
  const logoPath = pecas.assinatura.logo ? negocio.logo_path : null
  // post com foto: o modelo de cada página (escolhido entre os posts do mês) e as fotos extras que ele pede
  const escolhidos = (fotoPath ? modelosDoPost(post, { negocio, produtos, ramo, fotosInfo, posts }, medida.paginas) : [])
    .map((m, i) => (desenhar && !desenhar.includes(i + 1) ? null : m))
  const extras = [...new Set(escolhidos.flatMap((m) => m?.fotos ?? []))].filter((p) => p !== fotoPath)
  const prendidas = prenderImagens([fotoPath, logoPath, ...extras]) // quem chama solta depois de desenhar (todas as fotos)
  const [original, logo, , ...imgExtras] = await Promise.all([
    carregarImagem(supabase, fotoPath),
    carregarImagem(supabase, logoPath),
    esperarFontes(look),
    ...extras.map((p) => carregarImagem(supabase, p)),
  ])
  // foto que voltou em outro dia do mês: espelhada, com outro corte e tom (variacao.js)
  const foto = variarFoto(original, vezDaFoto(daFoto, posts))
  const soltar = () => { prendidas(); if (foto !== original) soltarTela(foto) }
  const imagem = new Map([[fotoPath, foto], ...extras.map((p, i) => [p, imgExtras[i]])])
  // a página cujo modelo perdeu alguma foto (falha ao baixar) fica na família de hoje
  const modelos = escolhidos.map((m) => {
    const fotos = m ? m.fotos.map((p) => imagem.get(p) ?? null) : []
    return m && fotos.every(Boolean) ? { id: m.id, fotos } : null
  })
  pecas.assinatura = assinaturaDaArte(pecas.assinatura, Boolean(logo), negocio.nome)
  pecas.rotulo = nomeNoAlto(pecas.rotulo, pecas.assinatura)
  // a arte da família deste post, entre os posts do mês (sem repetir as vizinhas)
  const arte = escolherArte(post, posts ?? []).id
  return {
    ...medida,
    soltar,
    opcoes: {
      pecas, look, cores: coresDaData({ cor1: negocio.cor1, cor2: negocio.cor2 }, post.ocasiao), foto, logo,
      W: medida.W, H: medida.H, paginas: medida.paginas, capaDeVideo: post.tipo === 'video', arte,
      modelos, nicho: nichoDoCliente(ramo, negocio),
      // estilo do PAT: a forma, o lado e o fundo do post, sem repetir os vizinhos do feed
      // ferragens: a composição, o fundo e o lado do dia, revezando na grade (artes/robusto.js)
      variacao: estiloDoRamo(ramo?.id) === 'pat' ? variacaoDoPost(post, posts ?? [])
        : estiloDoRamo(ramo?.id) === 'robusto' ? variacaoRobusta(post, posts ?? []) : null,
    },
  }
}

function novaTela(W, H) {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  return c
}

// Devolve a memória de um canvas temporário já usado (no iPhone a memória de canvas é curta).
export function soltarCanvas(canvas) {
  canvas.width = 0
  canvas.height = 0
}

// A arte da tela já serve de arquivo, exceto no story de enquete (a tela tem o contorno do adesivo).
export const telaServeDeArquivo = (post) => !ehStoryDeEnquete(post)

// De onde vêm os arquivos: 'tela' (os canvases da tela) ou 'regerar' (desenhar de novo, sem o contorno do adesivo).
export const fonteDosArquivos = (post) => (telaServeDeArquivo(post) ? 'tela' : 'regerar')
// Os arquivos (blobs) do post; `regerar` só é chamada quando a tela não serve, e `telas` só é lida quando serve.
export async function blobsDosArquivos(post, telas, { regerar, png }) {
  return fonteDosArquivos(post) === 'tela' ? Promise.all(telas.map(png)) : regerar()
}

export const paraPng = (canvas) => new Promise((ok, falha) => canvas.toBlob((b) => (b ? ok(b) : falha(new Error('PNG não gerado'))), 'image/png'))

// Um canvas por página da arte, no tamanho real (a arte grande da tela do post). [] se o post não tem arte.
// `previa`: só para mostrar na tela (o story de enquete ganha o contorno do espaço do adesivo); nunca para arquivo.
export async function desenharPaginas(supabase, post, ctxDados, { previa = false } = {}) {
  const arte = await prepararArte(supabase, post, ctxDados)
  if (!arte) return []
  const telas = []
  try {
    for (let pagina = 1; pagina <= arte.paginas; pagina++) {
      const c = novaTela(arte.W, arte.H)
      desenharArte(c.getContext('2d'), { ...arte.opcoes, pagina, previa })
      telas.push(c)
    }
  } finally {
    arte.soltar()
  }
  return telas
}

// PNG de cada página da arte, para "Baixar imagem". [] se o post não tem arte.
// Os canvas são só de passagem: cada um é zerado depois de virar PNG.
export async function gerarImagens(supabase, post, ctxDados) {
  const telas = await desenharPaginas(supabase, post, ctxDados)
  return Promise.all(telas.map((c) => paraPng(c).finally(() => soltarCanvas(c))))
}

// A página 1 da arte, reduzida para `largura`. null se o post não tem arte.
export async function miniatura(supabase, post, ctxDados, largura = 240) {
  const arte = await prepararArte(supabase, post, ctxDados, [1])
  if (!arte) return null
  const grande = novaTela(arte.W, arte.H)
  try {
    desenharArte(grande.getContext('2d'), { ...arte.opcoes, pagina: 1 })
  } finally {
    arte.soltar()
  }
  const pequena = novaTela(largura, Math.round(largura * arte.H / arte.W))
  const ctx = pequena.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(grande, 0, 0, pequena.width, pequena.height)
  soltarCanvas(grande)
  return pequena
}

// A frase do meio do post do feed (Instagram) do mesmo dia e da mesma ideia; '' se não houver ou se repetir a abertura.
export function meioDoDia(post, { negocio, produtos, ramo, posts }, gancho) {
  const irmao = (posts ?? []).find((p) => p.id !== post.id && p.data === post.data && p.tipo === 'feed' && p.rede === 'instagram'
    && (p.ideia_id ?? null) === (post.ideia_id ?? null))
  const meio = irmao ? pecasDaArte(irmao, negocio, ramo, produtos ?? []).meio : ''
  return meio && meio !== gancho ? meio : ''
}

// O que os vídeos do post precisam: textos, estilo, cores, logo e as fotos (paths).
// Fotos e logo ficam presos até soltar(): os bitmaps são desenhados durante toda a gravação.
async function prepararVideo(supabase, post, { negocio, produtos, ramo, fotosInfo, posts }, fotoPaths) {
  const look = lookDoRamo(ramo?.id)
  const pecas = pecasDaArte(post, negocio, ramo, produtos)
  // a legenda do vídeo é curta (abertura e convite): a frase do meio vem do post do feed do mesmo dia e assunto
  if (!pecas.meio) pecas.meio = meioDoDia(post, { negocio, produtos, ramo, posts }, pecas.gancho)
  // criadora: a foto do dia e mais 2 do banco do nicho (a montagem não fica numa foto só)
  const daCriadora = !fotoPaths && ramo?.id === 'criadora' ? fotosDaMontagem(post, { negocio, produtos, ramo, fotosInfo }) : []
  const paths = (fotoPaths ?? (daCriadora.length ? daCriadora : fotosDoPost(postDaFotoDoDia(post, posts ?? []), produtos ?? [], ramo, 4, fotosInfo))).filter(Boolean)
  const logoPath = pecas.assinatura.logo ? negocio.logo_path : null
  const soltar = prenderImagens([...paths, logoPath])
  const [logo, , ...fotos] = await Promise.all([
    carregarImagem(supabase, logoPath),
    esperarFontes(look),
    ...paths.map((p) => carregarImagem(supabase, p)),
  ])
  pecas.assinatura = assinaturaDaArte(pecas.assinatura, Boolean(logo), negocio.nome)
  pecas.rotulo = nomeNoAlto(pecas.rotulo, pecas.assinatura)
  return { soltar, opcoes: { pecas, look, cores: coresDaData({ cor1: negocio.cor1, cor2: negocio.cor2 }, post.ocasiao), logo, fotos: fotos.filter(Boolean) } }
}

// Montagem de 12 s com as fotos do post (sem fotoPaths, a foto do post).
export async function gerarVideoDeFotos(supabase, post, ctxDados, fotoPaths, aoProgredir) {
  const { soltar, opcoes } = await prepararVideo(supabase, post, ctxDados, fotoPaths)
  try {
    return await montarVideoDeFotos(opcoes, aoProgredir)
  } finally {
    soltar()
  }
}

// Prévia animada da montagem num canvas, repetindo os 12 s até parar() (ou o canvas sair da página).
// Com movimento reduzido no aparelho, fica parada no título. Devolve { canvas, parar }.
export async function previaDaMontagem(supabase, post, ctxDados) {
  const { soltar, opcoes } = await prepararVideo(supabase, post, ctxDados)
  const canvas = novaTela(W_VIDEO, H_VIDEO)
  const ctx = canvas.getContext('2d')
  let pedido = null, t0 = null, parada = false
  const parar = () => {
    if (parada) return
    parada = true
    if (pedido !== null) cancelAnimationFrame(pedido)
    soltar()
  }
  desenharQuadroDeFotos(ctx, opcoes, 1.5)
  const reduzido = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (reduzido) { parar(); return { canvas, parar } } // o quadro já está desenhado: pode soltar as imagens
  const passo = (agora) => {
    if (parada) return
    if (t0 !== null && !canvas.isConnected) return parar() // saiu da tela
    t0 ??= agora
    desenharQuadroDeFotos(ctx, opcoes, ((agora - t0) / 1000) % 12)
    pedido = requestAnimationFrame(passo)
  }
  pedido = requestAnimationFrame(passo)
  return { canvas, parar }
}

// O vídeo enviado pelo cliente, com título, assinatura e tela final. Erros: ver editarVideo.
// opcoesDoGesto = { audioCtx, audioExtra, video }: audioCtx e video vêm de criarAudioDoGesto() e
// criarVideoDoGesto(), feitos no toque; seguem iguais para editarVideo.
export async function gerarVideoEditado(supabase, post, ctxDados, arquivo, aoProgredir, opcoesDoGesto) {
  const { soltar, opcoes } = await prepararVideo(supabase, post, ctxDados, [])
  try {
    const { pecas, look, cores, logo } = opcoes
    return await editarVideo(arquivo, { pecas, look, cores, logo, assinatura: pecas.assinatura }, aoProgredir, opcoesDoGesto)
  } finally {
    soltar()
  }
}
