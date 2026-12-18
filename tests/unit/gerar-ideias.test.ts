// O mês com as ideias do banco: os dias de tema usam as ideias escolhidas (na ordem), os Stories recebem
// as ideias de Stories (1 por semana, em dias de demonstração) e, sem ideias, o mês sai igual ao de antes.
import { describe, it, expect } from 'vitest'
import { gerarMes, vagasDeIdeias, type Pacote, type PostGerado } from '../../supabase/functions/_shared/modelos/gerar.ts'
import { refazerUmPost } from '../../supabase/functions/_shared/modelos/refazer.ts'
import { validarPost } from '../../supabase/functions/_shared/modelos/validar.ts'
import { RAMOS } from '../../supabase/functions/_shared/modelos/ramos/index.ts'
import { escolherIdeias, type Ideia } from '../../supabase/functions/_shared/modelos/ideias.ts'

let n = 0
const ideia = (extra: Partial<Ideia> = {}): Ideia => {
  const id = `i${String(++n).padStart(3, '0')}`
  return {
    id, ramo: 'agencia-viagens', categoria: 'Dicas e informação', titulo: `Ideia ${id}`, formato: 'carrossel',
    sazonalidade: null, quadro: null, destino: null, gancho: `Gancho ${id}`, conteudo: `Conteúdo ${id}`, conexao: `Conexão ${id}`,
    convite: `Convite ${id}`, enquete: null, pede_material: false, ...extra,
  }
}

const pacote = (extra: Partial<Pacote> = {}): Pacote => ({
  ramo: 'turismo', estrategia: 'credibilidade', anoMes: '2026-12', inicio: '2026-12-01',
  negocio: { nome: 'Sol Viagens', insta: '@solviagens', tom: 'proximo', horario: '19:00' },
  produtos: [
    { id: 'g', nome: 'Gramado', descricao: null, preco: 2199, preco_promo: 1799, pacote: { ativo: true } },
    { id: 'p', nome: 'Portugal', descricao: null, preco: null, preco_promo: null },
  ],
  ...extra,
})
const doCliente = ['Sol Viagens', 'Gramado', 'Portugal']

const feedIG = (posts: PostGerado[]) => posts.filter((p) => p.rede === 'instagram' && p.tipo === 'feed')
// segunda-feira da semana (segunda a domingo) de uma data
const semana = (data: string) => {
  const d = new Date(`${data}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

describe('gerarMes sem ideias', () => {
  it('sem ideias ou com lista vazia: o mesmo mês, sem a chave ideia_id', () => {
    const sem = gerarMes(pacote())
    expect(gerarMes(pacote({ ideias: [] }))).toEqual(sem)
    expect(JSON.stringify(gerarMes(pacote({ ideias: [] })))).toBe(JSON.stringify(sem))
    for (const p of [...sem, ...gerarMes(pacote({ ideias: [] }))]) expect('ideia_id' in p).toBe(false)
  })
})

describe('tom do post', () => {
  it('sem ideias: todos os posts saem leves', () => {
    const posts = gerarMes(pacote())
    expect(posts.length).toBeGreaterThan(0)
    for (const p of posts) expect(p.tom).toBe('leve')
  })

  it('post de ideia íntima sai íntimo (todos os posts do dia); ideia leve e posts sem ideia, leve', () => {
    const intima = ideia({ tom: 'intimo' }), leve = ideia({ tom: 'leve' })
    const posts = gerarMes(pacote({ ideias: [intima, leve] }))
    const daIntima = posts.filter((p) => p.ideia_id === intima.id)
    expect(daIntima.length).toBeGreaterThan(2)
    for (const p of daIntima) expect(p.tom).toBe('intimo')
    for (const p of posts.filter((p) => p.ideia_id !== intima.id)) expect(p.tom).toBe('leve')
  })

  it('story com ideia de Stories leva o tom dela, não o do dia', () => {
    const story = ideia({ formato: 'stories', tom: 'intimo' })
    const posts = gerarMes(pacote({ ideias: [story] }))
    const doStory = posts.filter((p) => p.ideia_id === story.id)
    expect(doStory.length).toBeGreaterThan(0)
    for (const p of doStory) expect(p.tom).toBe('intimo')
  })

  it('ideia sem tom (linhas antigas) vale leve', () => {
    const i = ideia()
    delete (i as Partial<Ideia>).tom
    for (const p of gerarMes(pacote({ ideias: [i] }))) expect(p.tom).toBe('leve')
  })
})

describe('gerarMes com ideias', () => {
  it('os dias de tema usam as ideias de feed, na ordem; todos os posts do dia levam o mesmo ideia_id', () => {
    const ideias = Array.from({ length: 10 }, () => ideia())
    // vender: menos dias de tema que ideias (credibilidade teria 11 dias de tema e o 11º usaria a reserva)
    const posts = gerarMes(pacote({ ideias, estrategia: 'vender' }))
    const aprox = feedIG(posts).filter((p) => p.pilar === 'aprox')
    expect(aprox.length).toBeGreaterThan(0)
    expect(aprox.length).toBeLessThanOrEqual(ideias.length)
    expect(aprox.map((p) => p.ideia_id)).toEqual(ideias.slice(0, aprox.length).map((i) => i.id))
    for (const dia of aprox) {
      const doDia = posts.filter((p) => p.data === dia.data)
      expect(doDia.length).toBeGreaterThan(2)
      for (const p of doDia) expect(p.ideia_id).toBe(dia.ideia_id)
    }
    // o texto vem da ideia
    const primeira = ideias[0], post = aprox[0]
    expect(post.titulo).toBe(primeira.titulo)
    expect(post.legenda).toContain(primeira.gancho)
    expect(post.legenda).toContain(primeira.conexao)
    expect(post.roteiro).toBe(`Como montar: ${primeira.conteudo}`)
  })

  it('quadro com {loja}: entra no título com o nome do negócio', () => {
    const i = ideia({ quadro: 'Na Mala com {loja}', titulo: 'O que levar para a neve' })
    const posts = gerarMes(pacote({ ideias: [i] }))
    const post = feedIG(posts).find((p) => p.ideia_id === i.id)!
    expect(post.titulo).toBe('Na Mala com Sol Viagens · O que levar para a neve')
    for (const p of posts) expect([p.titulo, p.legenda, p.roteiro ?? ''].join(' ')).not.toContain('{loja}')
  })

  it('título com quadro que não cabe em 90: título sozinho e o quadro na 1ª linha da legenda', () => {
    const nome = 'Agência de Viagens e Turismo Sol Nascente do Litoral Norte SP'.slice(0, 60)
    expect(nome).toHaveLength(60)
    const titulo = 'Cinco coisas que ninguém te conta sobre viajar no fim'.slice(0, 50)
    expect(titulo).toHaveLength(50)
    const i = ideia({ quadro: 'Na Mala com {loja}', titulo })
    const posts = gerarMes(pacote({ ideias: [i], negocio: { nome, insta: null, tom: 'proximo', horario: '19:00' } }))
    const doDia = posts.filter((p) => p.ideia_id === i.id)
    const ig = doDia.find((p) => p.rede === 'instagram' && p.tipo === 'feed')!
    expect(ig.titulo).toBe(titulo)
    expect(ig.titulo.length).toBeLessThanOrEqual(90)
    expect(ig.legenda.split('\n')[0]).toBe(`Na Mala com ${nome}`)
    const fb = doDia.find((p) => p.rede === 'facebook')!
    expect(fb.legenda.startsWith(`Na Mala com ${nome}\n`)).toBe(true)
    const lista = doDia.find((p) => p.tipo === 'lista')
    if (lista) expect(lista.legenda.startsWith(`Na Mala com ${nome}\n`)).toBe(true)
  })

  it('ideia estática: o feed do Instagram sai em arte', () => {
    const i = ideia({ formato: 'estatico' })
    const post = feedIG(gerarMes(pacote({ ideias: [i] }))).find((p) => p.ideia_id === i.id)!
    expect(post.formato).toBe('arte')
    const c = ideia()
    expect(feedIG(gerarMes(pacote({ ideias: [c] }))).find((p) => p.ideia_id === c.id)!.formato).toBe('carrossel')
  })

  it('ideias de Stories: no máximo 1 por semana, em dias de demonstração', () => {
    const stories = [
      ideia({ formato: 'stories_enquete', gancho: 'Praia ou serra?', enquete: ['Praia', 'Serra'] }),
      ideia({ formato: 'stories_quiz', gancho: 'Sem pergunta' }),
      ...Array.from({ length: 4 }, () => ideia({ formato: 'stories' })),
    ]
    const ids = new Set(stories.map((i) => i.id))
    const posts = gerarMes(pacote({ ideias: stories }))
    const comIdeia = posts.filter((p) => p.ideia_id && ids.has(p.ideia_id))
    expect(comIdeia.length).toBeGreaterThan(0)
    for (const p of comIdeia) {
      expect(p.rede).toBe('instagram')
      expect(p.tipo).toBe('stories')
      expect(p.pilar).toBe('demo')
      expect(p.preco_por).toBeNull()
    }
    const semanas = comIdeia.map((p) => semana(p.data))
    expect(new Set(semanas).size).toBe(semanas.length)
    // na ordem da lista
    expect(comIdeia.map((p) => p.ideia_id)).toEqual(stories.slice(0, comIdeia.length).map((i) => i.id))
    // a pergunta é o gancho (se for pergunta) ou o título; as opções, as da enquete ou "Quero / Agora não"
    expect(comIdeia[0].titulo).toBe('Praia ou serra?')
    expect(comIdeia[0].legenda).toContain('Enquete: Praia / Serra')
    expect(comIdeia[0].roteiro).toContain(stories[0].conteudo)
    if (comIdeia[1]) {
      expect(comIdeia[1].titulo).toBe(stories[1].titulo)
      expect(comIdeia[1].legenda).toContain('Enquete: Quero / Agora não')
    }
    // ideias de Stories não entram no feed
    for (const p of feedIG(posts)) expect(p.ideia_id === undefined || !ids.has(p.ideia_id)).toBe(true)
  })

  it('dia de ideia: o vídeo para gravar do TikTok usa o conteúdo da ideia como roteiro', () => {
    const cenas = (k: number) => `Cena 1: texto na tela "Lugar ${k}". Cenas seguintes, uma por lugar, com imagem e o nome escrito.`
    const ideias = Array.from({ length: 12 }, (_, k) => ideia({ formato: 'reels', conteudo: cenas(k) }))
    const posts = gerarMes(pacote({ ideias }))
    const videos = posts.filter((p) => p.rede === 'tiktok' && p.ideia_id)
    expect(videos.length).toBeGreaterThan(0)
    for (const v of videos) {
      const i = ideias.find((x) => x.id === v.ideia_id)!
      expect(v.formato).toBe('gravar')
      expect(v.roteiro).toContain(i.conteudo)
      expect(v.roteiro).not.toContain(i.conexao)
    }
    // dia sem ideia: o vídeo para gravar segue com o meio do tema, como antes
    const semIdeia = gerarMes(pacote()).filter((p) => p.rede === 'tiktok' && p.formato === 'gravar')
    expect(semIdeia.length).toBeGreaterThan(0)
    for (const v of semIdeia) expect(v.roteiro).toMatch(/^1\. Abertura: .*\n2\. Conteúdo: .*\n3\. Fechamento: /)
  })

  it('story com ideia de Stories não leva o item do dia (produto_id null)', () => {
    const stories = Array.from({ length: 4 }, () => ideia({ formato: 'stories_enquete', enquete: ['Sim', 'Não'] }))
    const posts = gerarMes(pacote({ ideias: stories }))
    const comIdeia = posts.filter((p) => p.tipo === 'stories' && p.ideia_id)
    expect(comIdeia.length).toBeGreaterThan(0)
    for (const p of comIdeia) {
      expect(p.produto_id).toBeNull()
      // os outros posts do dia continuam com o item
      expect(posts.find((x) => x.data === p.data && x.rede === 'instagram' && x.tipo === 'feed')!.produto_id).not.toBeNull()
    }
    // story sem ideia num dia de demonstração continua com o item
    expect(gerarMes(pacote()).filter((p) => p.tipo === 'stories' && p.pilar === 'demo').some((p) => p.produto_id)).toBe(true)
  })

  it('story com ideia: a instrução da figurinha segue o formato da ideia', () => {
    const roteiro = (formato: Ideia['formato']) => {
      const i = ideia({ formato, enquete: ['Sim', 'Não'], conteudo: 'Arte com a foto.' })
      return gerarMes(pacote({ ideias: [i] })).find((p) => p.ideia_id === i.id)!.roteiro
    }
    expect(roteiro('stories_enquete')).toBe('Como montar: Arte com a foto. A pergunta na arte e o adesivo de enquete com "Sim" e "Não".')
    expect(roteiro('stories_quiz')).toBe('Como montar: Arte com a foto. A pergunta na arte e o adesivo de quiz.')
    expect(roteiro('stories_perguntas')).toBe('Como montar: Arte com a foto. A pergunta na arte e a caixa de perguntas.')
    expect(roteiro('stories')).toBe('Como montar: Arte com a foto.')
  })

  it('só 1 ideia de feed: os outros dias de tema usam os temas do ramo', () => {
    const i = ideia()
    const aprox = feedIG(gerarMes(pacote({ ideias: [i] }))).filter((p) => p.pilar === 'aprox')
    expect(aprox[0].ideia_id).toBe(i.id)
    const titulos = new Set(RAMOS.turismo.aprox.map((a) => a.t))
    expect(aprox.length).toBeGreaterThan(1)
    for (const p of aprox.slice(1)) {
      expect('ideia_id' in p).toBe(false)
      expect(titulos.has(p.titulo)).toBe(true)
    }
  })

  it('deslocamento 1 muda a ideia do primeiro dia de tema e é determinístico', () => {
    const ideias = Array.from({ length: 10 }, () => ideia())
    const primeiroTema = (posts: PostGerado[]) => feedIG(posts).find((p) => p.pilar === 'aprox')!
    const d0 = primeiroTema(gerarMes(pacote({ ideias })))
    const d1 = primeiroTema(gerarMes(pacote({ ideias, deslocamento: 1 })))
    expect(d1.ideia_id).not.toBe(d0.ideia_id)
    expect(gerarMes(pacote({ ideias, deslocamento: 1 }))).toEqual(gerarMes(pacote({ ideias, deslocamento: 1 })))
  })

  it('todos os posts do mês com ideias passam nas checagens', () => {
    const ideias = [
      ideia({ quadro: 'Na Mala com {loja}' }), ideia({ formato: 'estatico' }), ideia({ formato: 'reels' }),
      ideia({ formato: 'stories_enquete', enquete: ['Sim', 'Não'] }), ideia({ formato: 'stories' }),
      ...Array.from({ length: 6 }, () => ideia()),
    ]
    for (const estrategia of ['vender', 'crescer', 'credibilidade', 'tempo'] as const) {
      for (const p of gerarMes(pacote({ ideias, estrategia }))) expect(validarPost(p, RAMOS.turismo, doCliente)).toEqual([])
    }
  })

  it('refazerUmPost mantém a ideia do post', () => {
    const ideias = Array.from({ length: 10 }, () => ideia())
    const p = pacote({ ideias })
    const temas = feedIG(gerarMes(p)).filter((x) => x.pilar === 'aprox')
    // o post está no lugar de outro dia de tema: a ideia dele pesa mais que a data mais perto
    const post = { ...temas[3], ideia_id: temas[2].ideia_id }
    const novo = refazerUmPost(p, post)
    expect(novo?.ideia_id).toBe(temas[2].ideia_id)
    expect(novo?.data).toBe(temas[3].data)
    expect(refazerUmPost(p, { ...temas[3], ideia_id: null })?.ideia_id).toBe(temas[3].ideia_id)
  })
})

describe('criadora: ideia em todo dia de feed (ideiasTodoDia)', () => {
  const criadora = (extra: Partial<Pacote> = {}): Pacote => ({
    ramo: 'criadora', estrategia: 'crescer', anoMes: '2026-12', inicio: '2026-12-01', frequencia: 'seg_sex',
    negocio: { nome: 'Perfil Teste', insta: '@perfil.teste', tom: 'proximo', horario: '19:00', nicho: 'Autoestima feminina' },
    produtos: [{ id: 't1', nome: 'Autoconfiança', descricao: null, preco: null, preco_promo: null }],
    ...extra,
  })
  const banco = (n: number) => Array.from({ length: n }, () => ideia({ ramo: 'criadora', categoria: 'Engajamento' }))

  it('com ideias de sobra: todo dia de feed sai de uma ideia diferente, na ordem, e o status do dia leva a mesma ideia', () => {
    const ideias = banco(30)
    const posts = gerarMes(criadora({ ideias }))
    const feed = feedIG(posts)
    expect(feed).toHaveLength(23)
    expect(feed.map((p) => p.ideia_id)).toEqual(ideias.slice(0, 23).map((i) => i.id))
    expect(new Set(feed.map((p) => p.pilar)).size).toBeGreaterThan(1)
    for (const p of feed) {
      const status = posts.find((x) => x.rede === 'whatsapp' && x.tipo === 'status' && x.data === p.data)
      expect(status?.ideia_id).toBe(p.ideia_id)
    }
  })

  it('ideias acabam: os dias seguintes voltam aos temas do ramo, sem repetir ideia', () => {
    const ideias = banco(5)
    const feed = feedIG(gerarMes(criadora({ ideias })))
    const comIdeia = feed.filter((p) => p.ideia_id)
    expect(comIdeia.map((p) => p.ideia_id)).toEqual(ideias.map((i) => i.id))
    expect(feed.slice(5).every((p) => !p.ideia_id)).toBe(true)
  })

  it('turismo continua com ideias só nos dias de tema (os de pacote seguem com o pacote)', () => {
    const posts = feedIG(gerarMes(pacote({ ideias: Array.from({ length: 30 }, () => ideia()) })))
    expect(posts.filter((p) => p.ideia_id).every((p) => p.pilar === 'aprox')).toBe(true)
    expect(posts.some((p) => !p.ideia_id)).toBe(true)
  })
})

describe('pergunta própria da enquete (enquete_pergunta)', () => {
  const criadora = (extra: Partial<Pacote> = {}): Pacote => ({
    ramo: 'criadora', estrategia: 'crescer', anoMes: '2026-12', inicio: '2026-12-01', frequencia: 'seg_sex',
    negocio: { nome: 'Perfil Teste', insta: '@perfil.teste', tom: 'proximo', horario: '19:00', nicho: 'Autoestima feminina' },
    produtos: [{ id: 't1', nome: 'Autoconfiança', descricao: null, preco: null, preco_promo: null }],
    ...extra,
  })
  const PERGUNTA = 'Você já sentiu que precisava ser escolhida para ter valor?'
  const storyDe = (posts: PostGerado[], id: string) => posts.find((p) => p.rede === 'instagram' && p.tipo === 'stories' && p.ideia_id === id)!

  it('o story do dia da ideia usa a pergunta e as opções do banco, sem passar pela IA', () => {
    const com = ideia({ ramo: 'criadora', categoria: 'Engajamento', enquete: ['Já senti', 'Nunca senti'], enquete_pergunta: PERGUNTA })
    const posts = gerarMes(criadora({ ideias: [com] }))
    const story = storyDe(posts, com.id)
    expect(story.titulo).toBe(PERGUNTA)
    expect(story.legenda).toBe(`${PERGUNTA}\n\nEnquete: Já senti / Nunca senti`)
    expect(story.enquete_do_banco).toBe(true)
    // só o story leva a marca
    expect(posts.filter((p) => p.enquete_do_banco)).toEqual([story])
  })

  it('ideia sem enquete_pergunta: o story sai como antes, sem a marca', () => {
    const sem = ideia({ ramo: 'criadora', categoria: 'Engajamento', enquete: ['A', 'B'] })
    const posts = gerarMes(criadora({ ideias: [sem] }))
    expect(storyDe(posts, sem.id).titulo).not.toBe(PERGUNTA)
    expect(posts.some((p) => 'enquete_do_banco' in p)).toBe(false)
    expect(gerarMes(criadora({ ideias: [{ ...sem, enquete_pergunta: null }] }))).toEqual(posts)
  })

  it('story de oferta (aquecimento/dia) mantém a pergunta da oferta e não leva a marca', () => {
    const com = ideia({ enquete: ['Já senti', 'Nunca senti'], enquete_pergunta: PERGUNTA })
    const p = pacote({ ideias: Array.from({ length: 30 }, () => ({ ...com, id: `o${++n}` })), produtos: [
      { id: 'g', nome: 'Gramado', descricao: null, preco: 2199, preco_promo: 1799, promo_data: '2026-12-15', pacote: { ativo: true } },
      { id: 'p', nome: 'Portugal', descricao: null, preco: null, preco_promo: null },
    ] })
    const stories = gerarMes(p).filter((x) => x.rede === 'instagram' && x.tipo === 'stories' && x.ocasiao && x.ocasiao.fase !== 'tema')
    expect(stories.length).toBeGreaterThan(0)
    for (const s of stories) {
      expect(s.titulo).not.toBe(PERGUNTA)
      expect(s.legenda).toMatch(/Quero!|Vou!/)
      expect(s.enquete_do_banco).toBeUndefined()
    }
  })

  it('ideia de Stories com enquete_pergunta: a pergunta do banco vale (com as opções da ideia); sem ela, a regra de sempre', () => {
    const com = ideia({ formato: 'stories_enquete', gancho: 'Um gancho sem pergunta', enquete: ['Sim', 'Não'], enquete_pergunta: PERGUNTA })
    const sem = ideia({ formato: 'stories_enquete', gancho: 'Praia ou serra?', enquete: ['Praia', 'Serra'] })
    const s1 = gerarMes(pacote({ ideias: [com] })).find((p) => p.tipo === 'stories' && p.ideia_id === com.id)!
    expect(s1.titulo).toBe(PERGUNTA)
    expect(s1.legenda).toContain('Enquete: Sim / Não')
    const s2 = gerarMes(pacote({ ideias: [sem] })).find((p) => p.tipo === 'stories' && p.ideia_id === sem.id)!
    expect(s2.titulo).toBe('Praia ou serra?')
  })

  it('refazerUmPost mantém a pergunta e a marca do story', () => {
    const com = ideia({ ramo: 'criadora', categoria: 'Engajamento', enquete: ['Já senti', 'Nunca senti'], enquete_pergunta: PERGUNTA })
    const pac = criadora({ ideias: [com] })
    const story = storyDe(gerarMes(pac), com.id)
    const novo = refazerUmPost(pac, { ...story, ideia_id: com.id })!
    expect(novo.titulo).toBe(PERGUNTA)
    expect(novo.enquete_do_banco).toBe(true)
  })
})

describe('vagasDeIdeias', () => {
  // dezembro/2026, segunda a sexta, crescer, criadora com 1 tema
  const criadora = (extra: Partial<Pacote> = {}): Pacote => ({
    ramo: 'criadora', estrategia: 'crescer', anoMes: '2026-12', inicio: '2026-12-01', frequencia: 'seg_sex',
    negocio: { nome: 'Perfil Teste', insta: '@perfil.teste', tom: 'proximo', horario: '19:00', nicho: 'Autoestima feminina' },
    produtos: [{ id: 't1', nome: 'Autoconfiança', descricao: null, preco: null, preco_promo: null }],
    ...extra,
  })

  it('conta as vagas de feed e de stories do mês', () => {
    const v = vagasDeIdeias(criadora())
    // à mão (dez/2026, seg a sex): a criadora usa ideia em todo dia de feed = 23 dias úteis;
    // demonstração sem data especial nos dias 3, 10, 16 e 24 (uma por semana); a do dia 31 é Réveillon = 4
    expect(v).toEqual({ feed: 23, stories: 4 })
    // conferência à mão no mês sem ideias: feed = todos os dias; stories = semanas com dia de demonstração sem data especial
    const sem = feedIG(gerarMes(criadora()))
    expect(sem.length).toBe(v.feed)
    const semanasDemo = new Set(sem.filter((p) => p.pilar === 'demo' && !p.ocasiao && p.preco_por === null).map((p) => semana(p.data)))
    expect(semanasDemo.size).toBe(v.stories)
  })

  it('não depende das ideias que vierem no pacote', () => {
    expect(vagasDeIdeias(criadora({ ideias: [ideia()] }))).toEqual(vagasDeIdeias(criadora()))
  })

  it('5 escolhidas de feed passadas a gerarMes aparecem todas nos posts', () => {
    const banco = Array.from({ length: 30 }, () => ideia({ ramo: 'criadora', categoria: 'Engajamento' }))
    const escolhidas = banco.slice(-5).map((i) => i.id)
    const usadas = (marcadas?: string[]) => {
      const ordem = escolherIdeias({ ideias: banco, estrategia: 'crescer', anoMes: '2026-12', produtos: [], recentes: [], escolhidas: marcadas })
      return new Set(gerarMes(criadora({ ideias: ordem.map((id) => banco.find((i) => i.id === id)!) })).map((p) => p.ideia_id))
    }
    // sem marcar, as 5 últimas ficam de fora (23 dias de feed para 30 ideias)
    for (const id of escolhidas) expect(usadas().has(id)).toBe(false)
    for (const id of escolhidas) expect(usadas(escolhidas).has(id)).toBe(true)
  })
})
