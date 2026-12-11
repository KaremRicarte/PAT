// Janela de reprovar: pergunta o motivo antes de oferecer as ações.
import { instalarFalsoDom } from './falsoDom.js'
instalarFalsoDom()
import { t } from '../../app/src/textos.js'
import { montarReprovar } from '../../app/src/cliente/reprovarDialogo.js'

vi.mock('../../app/src/comum.js', async () => {
  const real = await vi.importActual('../../app/src/comum.js')
  return { ...real, aviso: vi.fn(), invocar: (sb, nome, o) => sb.functions.invoke(nome, o) }
})

const POST = { id: 'p1', rede: 'instagram', tipo: 'feed', formato: 'estatico', pilar: 'x', origem: 'modelo', ideia_id: null, titulo: 'T', legenda: 'L', foto_path: null, produto_id: null }

const nos = (raiz, tag) => raiz.todos().filter((n) => n.tag === tag)
const botao = (raiz, texto) => nos(raiz, 'button').find((b) => b.textContent === texto)
const radio = (raiz, motivo) => nos(raiz, 'input').find((i) => i.getAttribute('value') === motivo)
const escolher = (raiz, motivo) => { const r = radio(raiz, motivo); r.checked = true; r.ouvintes.change() }
const visivel = (n) => !n.hidden

// o botão e a caixa em volta (a que recebe `hidden`)
const caixaDo = (raiz, texto) => raiz.todos().find((n) => n.tag === 'div' && n.filhos.includes(botao(raiz, texto)))

function montar({ podeTrocarImagem = true, restam = 5, respostas = [{ data: { post: { titulo: 'Novo' } } }] } = {}) {
  const inserts = []
  const invocacoes = []
  const fila = [...respostas]
  const supabase = {
    from: (tabela) => ({ insert: async (linha) => { inserts.push({ tabela, linha }); return { error: null } } }),
    functions: { invoke: async (nome, o) => { invocacoes.push({ nome, body: o.body }); return fila.shift() } },
  }
  const chamadas = { gerou: [], imagem: 0, descartou: 0 }
  const dialogo = montarReprovar({
    supabase, post: { ...POST }, restam, podeTrocarImagem, ramoId: 'loja', nicho: 'moda',
    aoGerar: (p) => chamadas.gerou.push(p),
    aoTrocarImagem: () => { chamadas.imagem++ },
    aoDescartar: () => { chamadas.descartou++ },
  })
  return { dialogo, inserts, invocacoes, chamadas }
}

describe('janela de reprovar', () => {
  it('abre com 4 motivos e os botões das ações desabilitados', () => {
    const { dialogo } = montar()
    expect(nos(dialogo, 'input').map((i) => i.getAttribute('value'))).toEqual(['incompleta', 'imagem', 'nicho', 'outro'])
    expect(nos(dialogo, 'fieldset')).toHaveLength(1)
    expect(dialogo.textContent).toContain(t('reprovar.titulo'))
    expect(dialogo.textContent).toContain(t('reprovar.escolha'))
    for (const texto of [t('reprovar.gerar'), t('reprovar.descartar')]) expect(botao(dialogo, texto).disabled).toBe(true)
  })

  it('motivo "imagem" num post com foto: Trocar imagem e Só descartar', () => {
    const { dialogo } = montar({ podeTrocarImagem: true })
    escolher(dialogo, 'imagem')
    expect(visivel(caixaDo(dialogo, t('reprovar.imagem')))).toBe(true)
    expect(visivel(caixaDo(dialogo, t('reprovar.gerar')))).toBe(false)
    expect(visivel(caixaDo(dialogo, t('reprovar.descartar')))).toBe(true)
    expect(botao(dialogo, t('reprovar.imagem')).disabled).toBe(false)
    expect(botao(dialogo, t('reprovar.descartar')).disabled).toBe(false)
  })

  it('motivo "imagem" sem foto possível: Gerar outro e Só descartar', () => {
    const { dialogo } = montar({ podeTrocarImagem: false })
    escolher(dialogo, 'imagem')
    expect(visivel(caixaDo(dialogo, t('reprovar.imagem')))).toBe(false)
    expect(visivel(caixaDo(dialogo, t('reprovar.gerar')))).toBe(true)
    expect(botao(dialogo, t('reprovar.gerar')).disabled).toBe(false)
  })

  it('sem trocas no mês, Gerar outro continua desabilitado depois de escolher o motivo', () => {
    const { dialogo } = montar({ restam: 0 })
    escolher(dialogo, 'nicho')
    expect(botao(dialogo, t('reprovar.gerar')).disabled).toBe(true)
    expect(botao(dialogo, t('reprovar.descartar')).disabled).toBe(false)
    expect(dialogo.textContent).toContain(t('reprovar.limite', { total: 10 }))
  })

  it('o campo de texto só aparece com "Outro motivo"', () => {
    const { dialogo } = montar()
    const area = nos(dialogo, 'textarea')[0]
    expect(area.getAttribute('maxlength')).toBe('300')
    const caixa = dialogo.todos().find((n) => n.filhos.includes(area))
    expect(visivel(caixa)).toBe(false)
    escolher(dialogo, 'outro')
    expect(visivel(caixa)).toBe(true)
    escolher(dialogo, 'nicho')
    expect(visivel(caixa)).toBe(false)
  })

  it('Gerar outro duas vezes, a 1ª falhando: grava uma vez e chama a função duas vezes com o motivo', async () => {
    const { dialogo, inserts, invocacoes, chamadas } = montar({
      respostas: [{ error: { name: 'FunctionsFetchError' } }, { data: { post: { titulo: 'Novo' } } }],
    })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    escolher(dialogo, 'nicho')
    const gerar = botao(dialogo, t('reprovar.gerar'))
    gerar.click()
    await vi.waitFor(() => expect(invocacoes).toHaveLength(1))
    await vi.waitFor(() => expect(gerar.disabled).toBe(false))
    expect(dialogo.textContent).toContain(t('erro.conexao'))
    gerar.click()
    await vi.waitFor(() => expect(chamadas.gerou).toHaveLength(1))
    expect(invocacoes).toHaveLength(2)
    expect(invocacoes.every((i) => i.nome === 'trocar-post' && i.body.motivo === 'nicho')).toBe(true)
    expect(inserts).toHaveLength(1)
    expect(inserts[0].tabela).toBe('reprovacoes')
    expect(inserts[0].linha).toMatchObject({ motivo: 'nicho', acao: 'gerar', ramo: 'loja', nicho: 'moda', post_id: 'p1' })
    expect(dialogo.fechado).toBe(true)
  })

  it('falha no Gerar e depois "Só descartar": ainda uma gravação só', async () => {
    const { dialogo, inserts, invocacoes, chamadas } = montar({ respostas: [{ error: { name: 'FunctionsFetchError' } }] })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    escolher(dialogo, 'incompleta')
    const gerar = botao(dialogo, t('reprovar.gerar'))
    gerar.click()
    await vi.waitFor(() => expect(invocacoes).toHaveLength(1))
    await vi.waitFor(() => expect(gerar.disabled).toBe(false))
    botao(dialogo, t('reprovar.descartar')).click()
    expect(inserts).toHaveLength(1)
    expect(chamadas.descartou).toBe(1)
  })

  it('o texto de "Outro" vai limpo para a função e para a linha gravada', async () => {
    const { dialogo, inserts, invocacoes } = montar()
    escolher(dialogo, 'outro')
    nos(dialogo, 'textarea')[0].value = '  muito formal  '
    botao(dialogo, t('reprovar.gerar')).click()
    await vi.waitFor(() => expect(invocacoes).toHaveLength(1))
    expect(invocacoes[0].body).toMatchObject({ motivo: 'outro', detalhe: 'muito formal' })
    expect(inserts[0].linha.detalhe).toBe('muito formal')
  })

  it('Trocar imagem grava a reprovação e abre a troca', () => {
    const { dialogo, inserts, chamadas } = montar()
    escolher(dialogo, 'imagem')
    botao(dialogo, t('reprovar.imagem')).click()
    expect(inserts[0].linha).toMatchObject({ motivo: 'imagem', acao: 'imagem' })
    expect(chamadas.imagem).toBe(1)
    expect(dialogo.fechado).toBe(true)
  })

  it('Cancelar não grava nada', () => {
    const { dialogo, inserts, invocacoes } = montar()
    escolher(dialogo, 'nicho')
    botao(dialogo, t('reprovar.cancelar')).click()
    expect(dialogo.fechado).toBe(true)
    expect(inserts).toHaveLength(0)
    expect(invocacoes).toHaveLength(0)
  })

  it('enquanto gera, motivos e texto ficam travados; erro de limite mantém o Gerar travado ao trocar de motivo', async () => {
    let responder
    const espera = new Promise((r) => { responder = r })
    const { dialogo } = montar({ respostas: [espera] })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    escolher(dialogo, 'nicho')
    const gerar = botao(dialogo, t('reprovar.gerar'))
    gerar.click()
    expect(nos(dialogo, 'input').every((i) => i.disabled)).toBe(true)
    expect(nos(dialogo, 'textarea')[0].disabled).toBe(true)
    responder({ error: { context: { json: async () => ({ erro: 'Limite de trocas' }) } } })
    await vi.waitFor(() => expect(dialogo.textContent).toContain('Limite de trocas'))
    expect(nos(dialogo, 'input').some((i) => i.disabled)).toBe(false)
    expect(gerar.disabled).toBe(true)
    escolher(dialogo, 'incompleta')
    expect(gerar.disabled).toBe(true)
  })

  it('o campo de texto tem id e o rótulo aponta para ele', () => {
    const { dialogo } = montar()
    const area = nos(dialogo, 'textarea')[0]
    expect(nos(dialogo, 'label').some((l) => l.getAttribute('for') === area.getAttribute('id'))).toBe(true)
  })
})
