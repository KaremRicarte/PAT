import { t } from '../textos.js'
import { el, logo, campo, mostrar, aoEnviar, botaoSair } from '../comum.js'
import { listarClientes, criarCliente, redefinirSenha, definirSituacao, definirRamo, definirRedes, definirFrequencia, definirTeste, definirIdeiasSemIa, definirCota, carregarConfigIA, carregarUsoDoMes, salvarNegocioDoAdmin, iaParada, recolocarNaFila, gastoAnthropicDesde, salvarConfigIA, informarSaldo } from './dados.js'
import { resumoDoUso, textoDoUso, fatorBrl, situacaoDaCota, virgula } from './uso.js'
import { resumoDoCredito, gastosDoMes, diasDoMes, dataHora } from './credito.js'
import { linhaDoNicho } from './criadora.js'
import { validarNegocio } from './negocio.js'
import { reduzirFoto, LOGO_MAX } from '../cliente/negocio.js'
import { FREQUENCIAS } from '../../../supabase/functions/_shared/modelos/tipos.ts'
import { listaRamos } from './ramo.js'
import { areaBanco } from './banco.js'

export function telaSoAdmin(supabase) {
  mostrar(logo(),
    el('p', { texto: t('admin.soadmin') }),
    el('div', { class: 'acoes' }, botaoSair(supabase)))
}

// Quadro com a senha provisória: aparece uma vez só.
function quadroSenha(senha) {
  const botao = el('button', { type: 'button', class: 'secundario', texto: t('admin.copiar') })
  botao.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(senha)
      botao.textContent = t('admin.copiado')
    } catch { /* sem permissão de copiar: a senha continua visível */ }
  })
  return el('div', { class: 'quadro-senha', role: 'status' },
    el('p', { class: 'senha' }, t('admin.senhaprov', { senha: '' }), el('strong', { texto: senha })),
    el('p', { class: 'muted', texto: t('admin.envie') }),
    botao)
}

export async function telaPainel(supabase) {
  const aviso = el('div', { class: 'aviso' })
  const lista = el('div', { class: 'lista' })
  const faixa = el('div')
  const credito = el('div')
  const configuracoes = el('div')
  const formulario = formNovo(aviso, recarregar)
  formulario.hidden = true

  const botaoNovo = el('button', { type: 'button', texto: t('admin.novo') })
  botaoNovo.addEventListener('click', () => {
    formulario.hidden = !formulario.hidden
    if (!formulario.hidden) formulario.querySelector('input').focus()
  })

  const main = document.getElementById('app')
  main.classList.add('largo')
  mostrar(
    el('header', { class: 'topo' }, logo(), botaoSair(supabase)),
    el('div', { class: 'titulo' }, el('h1', { texto: t('admin.titulo') }), botaoNovo),
    faixa, formulario, aviso, credito, lista, configuracoes, areaBanco(),
  )

  async function recarregar() {
    let clientes
    try {
      clientes = await listarClientes()
    } catch {
      lista.replaceChildren(el('p', { class: 'erro', texto: t('erro.geral') }))
      return
    }
    if (!clientes.length) return lista.replaceChildren(el('p', { class: 'muted', texto: t('admin.vazio') }))
    // o uso da IA é extra: se não carregar, a lista aparece com "—"
    let uso = null, config = null, linhas = null
    try { config = await carregarConfigIA() } catch (e) { console.error(e) }
    try {
      linhas = await carregarUsoDoMes()
      uso = resumoDoUso(linhas, clientes, fatorBrl(config?.cotacao ?? null, config?.acrescimo ?? 6))
    } catch (e) { console.error(e) }
    montarBlocosDeIA({ faixa, credito, configuracoes, clientes, uso, config, linhas, aviso, recarregar })
    lista.replaceChildren(
      uso ? el('p', { class: 'muted', texto: t('admin.uso.totais', { reais: textoDoUso(uso.reais), testes: textoDoUso(uso.testes) }) }) : null,
      tabela(clientes, aviso, recarregar, uso, config))
  }
  await recarregar()
}

// Faixa "IA parada", quadro "Crédito da IA" e "Configurações da IA". Cada bloco some se o que ele precisa não carregar.
async function montarBlocosDeIA({ faixa, credito, configuracoes, clientes, uso, config, linhas, aviso, recarregar }) {
  faixa.replaceChildren(); credito.replaceChildren(); configuracoes.replaceChildren()
  if (config) configuracoes.replaceChildren(blocoConfig(config, aviso, recarregar))
  const [parada, quadro] = await Promise.all([
    iaParada().catch((e) => { console.error(e); return null }),
    uso && linhas && config && clientes.every((c) => c.cotasCarregadas !== false) ? quadroDeCredito({ clientes, uso, config, linhas, aviso, recarregar }).catch((e) => { console.error(e); return null }) : null,
  ])
  if (parada) faixa.replaceChildren(faixaIaParada(parada))
  if (quadro) credito.replaceChildren(quadro)
  else if (clientes.some((c) => c.cotasCarregadas === false)) credito.replaceChildren(el('p', { class: 'muted', texto: t('admin.credito.indisponivel') }))
}

function faixaIaParada(p) {
  const msg = el('span', { texto: `${t(p.posts === 1 ? 'admin.parada.um' : 'admin.parada', { quando: dataHora(p.desde), n: p.posts })} ${t(p.credito ? 'admin.parada.credito' : 'admin.parada.chave')}` })
  const botao = el('button', { type: 'button', texto: t('admin.parada.recolocar') })
  const faixa = el('div', { class: 'faixa-ia', role: 'alert' }, msg, botao)
  botao.addEventListener('click', async () => {
    if (!confirm(t('admin.parada.confirma'))) return
    botao.disabled = true
    try {
      const n = await recolocarNaFila()
      faixa.replaceChildren(el('span', { texto: t(n === 1 ? 'admin.parada.feito.um' : 'admin.parada.feito', { n }) }))
    } catch (e) {
      console.error(e)
      botao.disabled = false
      msg.textContent = t('erro.geral')
    }
  })
  return faixa
}

async function quadroDeCredito({ clientes, uso, config, linhas, aviso, recarregar }) {
  const fator = fatorBrl(config.cotacao, config.acrescimo)
  const gastos = gastosDoMes(linhas, clientes)
  const gastoDesdeSaldoUsd = config.saldoUsd != null && config.saldoEm ? await gastoAnthropicDesde(config.saldoEm) : 0
  const r = resumoDoCredito({
    clientes, porCliente: uso.porCliente, gastoMesUsd: gastos.total, gastoTestesEBancoUsd: gastos.testesEBanco,
    fator, saldoUsd: config.saldoUsd, gastoDesdeSaldoUsd, ...diasDoMes(),
  })
  const usd = (n) => `US$ ${virgula(n)}`
  const linha = (rotulo, valor) => el('div', { class: 'linha-credito' }, el('span', { class: 'muted', texto: rotulo }), el('strong', { texto: valor }))
  const saldoTexto = r.saldoEstimadoUsd == null ? '—' : `${usd(r.saldoEstimadoUsd)} (${t('admin.credito.saldo.em', { quando: dataHora(config.saldoEm) })})`
  const situacao = r.faltaUsd == null
    ? el('p', { class: 'muted', texto: t('admin.credito.sem') })
    : el('p', { class: 'situacao-credito ' + (r.faltaUsd > 0 ? 'falta' : 'ok'), texto: r.faltaUsd > 0 ? t('admin.credito.falta', { valor: virgula(r.faltaUsd) }) : t('admin.credito.cobre') })

  const campo = el('input', { type: 'number', step: '0.01', min: '0', 'aria-label': t('admin.credito.saldo.campo'), placeholder: t('admin.credito.saldo.campo') })
  const salvar = el('button', { type: 'submit', texto: t('admin.credito.salvar') })
  const form = el('form', { class: 'saldo-form' }, campo, salvar)
  form.hidden = true
  const abrir = el('button', { type: 'button', class: 'secundario', texto: t('admin.credito.informar') })
  abrir.addEventListener('click', () => { form.hidden = !form.hidden; if (!form.hidden) campo.focus() })
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault()
    const valor = Number(campo.value)
    if (campo.value === '' || !(valor >= 0)) return
    salvar.disabled = true
    const res = await informarSaldo(valor)
    salvar.disabled = false
    if (res.erro) return aviso.replaceChildren(el('p', { class: 'erro', role: 'alert', texto: res.erro }))
    aviso.replaceChildren()
    await recarregar()
  })

  return el('section', { class: 'quadro-credito' },
    el('h2', { texto: t('admin.credito.titulo') }),
    linha(t('admin.credito.cotas'), `R$ ${virgula(r.cotasBrl)} · ${usd(r.cotasUsd)}`),
    linha(t('admin.credito.gasto'), usd(r.gastoMesUsd)),
    linha(t('admin.credito.podem'), usd(r.aindaPodemUsd)),
    linha(t('admin.credito.saldo'), saldoTexto),
    linha(t('admin.credito.reserva'), usd(r.reservaUsd)),
    situacao, abrir, form)
}

function blocoConfig(config, aviso, recarregar) {
  const acrescimo = el('input', { type: 'number', step: '0.1', min: '0', value: String(config.acrescimo) })
  const cotaPadrao = el('input', { type: 'number', step: '0.01', min: '0', value: String(config.cotaPadrao) })
  const salvar = el('button', { type: 'submit', texto: t('admin.config.salvar') })
  const rotulo = (texto, input) => el('label', { class: 'cota-campo' }, el('span', { class: 'muted', texto }), input)
  const form = el('form', { class: 'config-ia' }, rotulo(t('admin.config.acrescimo'), acrescimo), rotulo(t('admin.config.cota'), cotaPadrao), salvar)
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault()
    const a = Number(acrescimo.value), c = Number(cotaPadrao.value)
    if (acrescimo.value === '' || cotaPadrao.value === '' || !(a >= 0) || !(c >= 0)) return
    salvar.disabled = true
    const r = await salvarConfigIA({ acrescimo: a, cotaPadrao: c })
    salvar.disabled = false
    if (r.erro) return aviso.replaceChildren(el('p', { class: 'erro', role: 'alert', texto: r.erro }))
    aviso.replaceChildren(el('p', { class: 'muted', texto: t('admin.config.salvo') }))
    await recarregar()
  })
  const [, mes, dia] = (config.cotacaoDia ?? '').split('-')
  const cotacao = config.cotacao == null
    ? t('admin.config.semcotacao')
    : t('admin.config.cotacao', { valor: virgula(config.cotacao), dia: `${dia}/${mes}` })
  return el('section', { class: 'quadro-credito' }, el('h2', { texto: t('admin.config.titulo') }), form, el('p', { class: 'muted', texto: cotacao }))
}

// <select> de ramo; a lista vem do registro de ramos.
function seletorRamo(atributos, atual = '') {
  return el('select', atributos,
    el('option', { value: '', texto: t('admin.ramo.escolha') }),
    listaRamos().map(r => el('option', { value: r.id, texto: r.nome, selected: r.id === atual })))
}

// Campos do negócio (nome, Instagram, logo). ler() devolve { erro } ou { dados, logoBlob }.
function camposDoNegocio(atual = null) {
  const [rNome, iNome] = campo(t('admin.negocio.nome'), { name: 'negocio_nome', autocomplete: 'off', maxlength: 80, value: atual?.nome ?? '' })
  const [rInsta, iInsta] = campo(t('admin.negocio.insta'), { name: 'negocio_insta', autocomplete: 'off', maxlength: 31, placeholder: '@seunegocio', value: atual?.insta ?? '' })
  const [rLogo, iLogo] = campo(atual?.logo_path ? t('admin.negocio.logo.troca') : t('admin.negocio.logo'),
    { name: 'negocio_logo', type: 'file', accept: 'image/png,image/jpeg,image/webp' })
  return {
    elementos: [rNome, iNome, rInsta, iInsta, rLogo, iLogo],
    async ler() {
      const v = validarNegocio({ nome: iNome.value, insta: iInsta.value })
      if (v.erro) return { erro: t(v.erro) }
      const arquivo = iLogo.files?.[0]
      let logoBlob = null
      if (arquivo) {
        try { logoBlob = await reduzirFoto(arquivo, LOGO_MAX, 'image/png') } catch { return { erro: t('quiz.foto.erro') } }
      }
      return { dados: v.dados, logoBlob }
    },
  }
}

// Janela "Alterar negócio" de um cliente da lista.
function janelaNegocio(c, recarregar) {
  const campos = camposDoNegocio(c.negocio)
  const cancelar = el('button', { type: 'button', class: 'secundario', texto: t('admin.negocio.cancelar') })
  const form = el('form', { method: 'dialog', novalidate: true },
    el('h2', { texto: t('admin.negocio.titulo', { nome: c.nome }) }),
    ...campos.elementos,
    el('div', { class: 'acoes' }, el('button', { type: 'submit', texto: t('admin.negocio.salvar') }), cancelar))
  const janela = el('dialog', { class: 'dialogo' }, form)
  cancelar.addEventListener('click', () => janela.close())
  janela.addEventListener('close', () => janela.remove())
  aoEnviar(form, async () => {
    const lido = await campos.ler()
    if (lido.erro) return lido.erro
    const r = await salvarNegocioDoAdmin(c, lido.dados, lido.logoBlob)
    if (r.erro) return r.erro
    janela.close()
    await recarregar()
    return null
  })
  document.body.append(janela)
  janela.showModal()
}

function formNovo(aviso, recarregar) {
  const ramo = seletorRamo({ id: 'campo-ramo', name: 'ramo', required: true })
  const idioma = el('select', { id: 'campo-idioma', name: 'idioma' },
    el('option', { value: 'pt', texto: t('admin.idioma.pt') }),
    el('option', { value: 'es', texto: t('admin.idioma.es') }))
  const negocio = camposDoNegocio()
  const form = el('form', { class: 'novo', novalidate: true },
    el('h2', { texto: t('admin.novo') }),
    campo(t('admin.nome'), { name: 'nome', autocomplete: 'off', required: true }),
    campo(t('admin.email'), { name: 'email', type: 'email', autocomplete: 'off', required: true }),
    campo(t('admin.telefone'), { name: 'telefone', type: 'tel', autocomplete: 'off', placeholder: '(11) 98765-4321', required: true }),
    el('label', { for: 'campo-ramo', texto: t('admin.ramo') }), ramo,
    el('label', { for: 'campo-idioma', texto: t('admin.idioma') }), idioma,
    ...negocio.elementos,
    el('div', { class: 'acoes' }, el('button', { type: 'submit', texto: t('admin.criar') })),
  )
  aoEnviar(form, async (d) => {
    const lido = await negocio.ler() // confere o negócio antes de criar o cliente
    if (lido.erro) return lido.erro
    const r = await criarCliente({
      nome: d.get('nome'), email: d.get('email'), telefone: d.get('telefone'), idioma: d.get('idioma'), ramo: d.get('ramo'),
    })
    if (r.erro) return r.erro
    const n = await salvarNegocioDoAdmin({ id: r.id, ramo: d.get('ramo'), negocio: null }, lido.dados, lido.logoBlob)
    form.reset()
    form.hidden = true
    aviso.replaceChildren(quadroSenha(r.senhaProvisoria),
      n.erro ? el('p', { class: 'erro', role: 'alert', texto: t('admin.negocio.erro') }) : null)
    await recarregar()
    return null
  })
  return form
}

function tabela(clientes, aviso, recarregar, uso, config) {
  const cab = [t('admin.nome'), t('admin.negocio'), t('admin.email'), t('admin.telefone'), t('admin.ramo'), t('admin.redes'), t('admin.frequencia'), t('admin.idioma'), t('admin.situacao'), t('admin.uso'), t('admin.teste'), '']
  return el('table', { class: 'clientes' },
    el('thead', {}, el('tr', {}, cab.map(c => el('th', { scope: 'col', texto: c })))),
    el('tbody', {}, clientes.map(c => linha(c, aviso, recarregar, uso, config))))
}

const REDES = ['instagram', 'facebook', 'tiktok', 'whatsapp']

function linha(c, aviso, recarregar, uso, config) {
  const bloqueado = c.situacao === 'bloqueado'

  const redefinir = el('button', { type: 'button', class: 'secundario pequeno', texto: t('admin.redefinir') })
  redefinir.addEventListener('click', async () => {
    if (!confirm(t('admin.redefinir.confirma', { nome: c.nome }))) return
    redefinir.disabled = true
    const r = await redefinirSenha(c.id)
    redefinir.disabled = false
    if (r.erro) return aviso.replaceChildren(el('p', { class: 'erro', role: 'alert', texto: r.erro }))
    aviso.replaceChildren(quadroSenha(r.senhaProvisoria))
    await recarregar()
  })

  const alternar = el('button', {
    type: 'button', class: 'secundario pequeno',
    texto: bloqueado ? t('admin.reativar') : t('admin.bloquear'),
  })
  alternar.addEventListener('click', async () => {
    const chave = bloqueado ? 'admin.reativar.confirma' : 'admin.bloquear.confirma'
    if (!confirm(t(chave, { nome: c.nome }))) return
    alternar.disabled = true
    const r = await definirSituacao(c.id, bloqueado ? 'ativo' : 'bloqueado')
    alternar.disabled = false
    if (r.erro) return aviso.replaceChildren(el('p', { class: 'erro', role: 'alert', texto: r.erro }))
    aviso.replaceChildren()
    await recarregar()
  })

  const ramo = seletorRamo({ class: 'pequeno', 'aria-label': t('admin.ramo') + ': ' + c.nome }, c.ramo ?? '')
  ramo.addEventListener('change', async () => {
    if (!ramo.value || !confirm(t('admin.ramo.confirma'))) { ramo.value = c.ramo ?? ''; return }
    ramo.disabled = true
    const r = await definirRamo(c.id, ramo.value)
    ramo.disabled = false
    if (r.erro) return aviso.replaceChildren(el('p', { class: 'erro', role: 'alert', texto: r.erro }))
    aviso.replaceChildren()
    await recarregar()
  })

  const atuais = new Set(c.redes ?? REDES)
  const todasCaixas = []
  const caixas = REDES.map((rede) => {
    const caixa = el('input', { type: 'checkbox', checked: atuais.has(rede) })
    todasCaixas.push(caixa)
    caixa.addEventListener('change', async () => {
      const novas = REDES.filter((x) => (x === rede ? caixa.checked : atuais.has(x)))
      const erro = (msg) => aviso.replaceChildren(el('p', { class: 'erro', role: 'alert', texto: msg }))
      if (!novas.length) { caixa.checked = true; return erro(t('admin.redes.minimo')) }
      todasCaixas.forEach((x) => { x.disabled = true }) // sem cliques em paralelo na mesma linha
      const r = await definirRedes(c.id, novas)
      todasCaixas.forEach((x) => { x.disabled = false })
      if (r.erro) { caixa.checked = !caixa.checked; return erro(r.erro) }
      atuais.clear(); novas.forEach((x) => atuais.add(x))
      aviso.replaceChildren()
    })
    return el('label', { class: 'rede-caixa' }, caixa, ' ', t('rede.' + rede))
  })

  // dias de post (plano do cliente)
  const freqAtual = c.frequencia ?? 'seg_sex'
  const frequencia = el('select', { class: 'pequeno', 'aria-label': t('admin.frequencia') + ': ' + c.nome },
    FREQUENCIAS.map((f) => el('option', { value: f, texto: t('freq.' + f), selected: f === freqAtual })))
  frequencia.addEventListener('change', async () => {
    if (!confirm(t('admin.frequencia.confirma'))) { frequencia.value = freqAtual; return }
    frequencia.disabled = true
    const r = await definirFrequencia(c.id, frequencia.value)
    frequencia.disabled = false
    if (r.erro) { frequencia.value = freqAtual; return aviso.replaceChildren(el('p', { class: 'erro', role: 'alert', texto: r.erro })) }
    aviso.replaceChildren()
    await recarregar()
  })

  // conta de teste: IA e trocas sem limite, e "Recomeçar o mês" no app
  const teste = el('input', { type: 'checkbox', checked: Boolean(c.teste), 'aria-label': t('admin.teste') + ': ' + c.nome })
  teste.addEventListener('change', async () => {
    if (!confirm(t(teste.checked ? 'admin.teste.liga' : 'admin.teste.desliga', { nome: c.nome }))) { teste.checked = !teste.checked; return }
    teste.disabled = true
    const r = await definirTeste(c.id, teste.checked)
    teste.disabled = false
    if (r.erro) { teste.checked = !teste.checked; return aviso.replaceChildren(el('p', { class: 'erro', role: 'alert', texto: r.erro })) }
    aviso.replaceChildren()
    await recarregar()
  })

  // chave das ideias: o mês mantém o texto dos posts que vêm do banco de ideias (sem IA)
  const ideiasSemIa = el('input', { type: 'checkbox', checked: Boolean(c.ideias_sem_ia), 'aria-label': t('admin.ideiasSemIa') + ': ' + c.nome })
  ideiasSemIa.addEventListener('change', async () => {
    if (!confirm(t(ideiasSemIa.checked ? 'admin.ideiasSemIa.liga' : 'admin.ideiasSemIa.desliga', { nome: c.nome }))) { ideiasSemIa.checked = !ideiasSemIa.checked; return }
    ideiasSemIa.disabled = true
    const r = await definirIdeiasSemIa(c.id, ideiasSemIa.checked)
    ideiasSemIa.disabled = false
    if (r.erro) { ideiasSemIa.checked = !ideiasSemIa.checked; return aviso.replaceChildren(el('p', { class: 'erro', role: 'alert', texto: r.erro })) }
    aviso.replaceChildren()
    await recarregar()
  })
  const nicho = linhaDoNicho(c)

  // cota de IA em R$ por mês: vazia na tabela = vale a cota padrão
  const cotaVale = c.cota_brl ?? config?.cotaPadrao ?? 0
  const cota = el('input', { type: 'number', step: '0.01', min: '0', value: String(cotaVale), 'aria-label': t('admin.cota') + ': ' + c.nome })
  cota.addEventListener('change', async () => {
    const valor = Number(cota.value)
    if (cota.value === '' || !(valor >= 0)) { cota.value = String(cotaVale); return }
    if (!confirm(t('admin.cota.confirma', { nome: c.nome, valor: valor.toFixed(2).replace('.', ',') }))) { cota.value = String(cotaVale); return }
    cota.disabled = true
    const r = await definirCota(c.id, valor)
    cota.disabled = false
    if (r.erro) { cota.value = String(cotaVale); return aviso.replaceChildren(el('p', { class: 'erro', role: 'alert', texto: r.erro })) }
    aviso.replaceChildren()
    await recarregar()
  })

  // gasto do mês: texto, barra e selo (sem o resumo do uso, fica "—")
  const gasto = uso?.porCliente.get(c.id) ?? { usos: 0, usd: 0, brl: 0 }
  const sit = situacaoDaCota(gasto.brl, cotaVale, Boolean(c.teste))
  const SELOS = { alerta: ['alerta', 'admin.cota.alerta'], esgotada: ['esgotada', 'admin.cota.esgotada'], teste: ['teste', 'admin.cota.teste'] }
  const selo = sit.selo ? el('span', { class: 'selo ' + SELOS[sit.selo][0], texto: t(SELOS[sit.selo][1]) }) : null
  const usoCelula = uso ? [
    el('div', { texto: textoDoUso(gasto) }),
    c.teste ? null : el('div', { class: 'barra-cota ' + (sit.selo ?? '') , role: 'img', 'aria-label': t('admin.cota.de', { pct: sit.pct, cota: cotaVale.toFixed(2).replace('.', ',') }) },
      el('span', { style: `width:${sit.pct}%` })),
    c.teste ? null : el('div', { class: 'muted', texto: t('admin.cota.de', { pct: sit.pct, cota: cotaVale.toFixed(2).replace('.', ',') }) }),
    selo,
  ] : ['—']

  const alterarNegocio = el('button', { type: 'button', class: 'secundario pequeno', texto: t('admin.negocio.alterar') })
  alterarNegocio.addEventListener('click', () => janelaNegocio(c, recarregar))
  const n = c.negocio

  const celula = (rotulo, ...filhos) => el('td', { 'data-rotulo': rotulo }, ...filhos)
  return el('tr', {},
    celula(t('admin.nome'), el('strong', { texto: c.nome }),
      c.teste ? el('span', { class: 'selo teste', texto: t('admin.teste.etiqueta') }) : null),
    celula(t('admin.negocio'),
      n ? el('strong', { texto: n.nome }) : el('span', { class: 'selo ruim', texto: t('admin.negocio.falta') }),
      n?.insta ? el('div', { class: 'muted', texto: n.insta }) : null,
      nicho ? el('div', { class: 'muted', texto: nicho }) : null,
      n ? el('div', { class: 'muted', texto: n.logo_path ? t('resumo.logo') : t('resumo.semlogo') }) : null,
      alterarNegocio),
    celula(t('admin.email'), c.email),
    celula(t('admin.telefone'), c.telefone),
    celula(t('admin.ramo'), ramo,
      c.ramo ? null : el('span', { class: 'selo ruim', texto: t('admin.semramo') })),
    celula(t('admin.redes'), el('div', { class: 'redes-admin' }, caixas)),
    celula(t('admin.frequencia'), frequencia),
    celula(t('admin.idioma'), c.idioma === 'es' ? t('admin.idioma.es') : t('admin.idioma.pt')),
    celula(t('admin.situacao'),
      el('span', { class: bloqueado ? 'selo ruim' : 'selo bom', texto: bloqueado ? t('admin.bloqueado') : t('admin.ativo') }),
      c.senha_provisoria ? el('span', { class: 'selo neutro', texto: t('admin.provisoria') }) : null),
    celula(t('admin.uso'), ...usoCelula,
      el('label', { class: 'cota-campo' }, el('span', { class: 'muted', texto: t('admin.cota') }), cota)),
    celula(t('admin.teste'),
      el('label', { class: 'rede-caixa' }, teste, ' ', t('admin.teste')),
      el('label', { class: 'rede-caixa' }, ideiasSemIa, ' ', t('admin.ideiasSemIa'))),
    el('td', { class: 'acoes-linha' }, redefinir, alternar))
}
