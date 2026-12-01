// O catálogo de ideias do Turismo (supabase/ideias/turismo.json): ids, títulos e formatos da lista da Karem,
// linhas válidas, nenhum texto proibido e todo post gerado com as ideias passa nas checagens.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { lerIdeia, escolherIdeias, CATEGORIAS, type Ideia } from '../../supabase/functions/_shared/modelos/ideias.ts'
import { gerarMes } from '../../supabase/functions/_shared/modelos/gerar.ts'
import { validarPost } from '../../supabase/functions/_shared/modelos/validar.ts'
import { RAMOS } from '../../supabase/functions/_shared/modelos/ramos/index.ts'
import type { Estrategia } from '../../supabase/functions/_shared/modelos/tipos.ts'

const linhas: Record<string, unknown>[] = JSON.parse(readFileSync(new URL('../../supabase/ideias/turismo.json', import.meta.url), 'utf8'))
// a mesma regra de turismo-temas.test.ts (preço e promoção)
const PROMOCAO = /R\$|(?<!\p{L})(promo(ção|ções|cional|cionais|s)?|descontos?|off)(?!\p{L})|black friday/iu

// id → [título, formato] da lista da Karem ("Malibu" → {loja}; a 43 ganhou título genérico, sem {prod})
const LISTA: Record<string, [string, string]> = {
  '001': ['5 praias brasileiras que parecem internacionais', 'carrossel'],
  '002': ['Lugares que você precisa conhecer pelo menos uma vez na vida', 'reels'],
  '003': ['5 destinos para uma viagem romântica', 'carrossel'],
  '004': ['Seu filho vai crescer, mas as lembranças das viagens ficarão para sempre', 'reels'],
  '005': ['Destinos paradisíacos no Brasil', 'carrossel'],
  '006': ['Experiências inesquecíveis ao redor do mundo', 'reels'],
  '007': ['Destinos pouco explorados e surpreendentes', 'carrossel'],
  '008': ['Praias que você não pode deixar de conhecer em Porto Seguro', 'carrossel'],
  '009': ['Cidades portuguesas além de Lisboa', 'carrossel'],
  '010': ['Experiências gastronômicas imperdíveis em Portugal', 'reels'],
  '011': ['Melhores experiências para famílias em Caldas Novas', 'carrossel'],
  '012': ['Natal em destinos encantadores', 'reels'],
  '013': ['Destinos para passar o Réveillon', 'carrossel'],
  '014': ['Onde aproveitar as férias escolares', 'carrossel'],
  '015': ['Viagens para presentear quem você ama', 'estatico'],
  '016': ['Troque presentes por experiências', 'estatico'],
  '017': ['Comece o ano realizando sonhos', 'reels'],
  '018': ['Frases inspiradoras sobre viagens', 'estatico'],
  '019': ['O mundo é maior do que a sua rotina', 'reels'],
  '020': ['Experiências exclusivas em destinos turísticos', 'reels'],
  '021': ['7 erros que você deve evitar ao montar sua mala', 'carrossel'],
  '022': ['Como economizar na compra de passagens', 'reels'],
  '023': ['Checklist para sua primeira viagem internacional', 'carrossel'],
  '024': ['O que fazer quando sua mala é extraviada?', 'carrossel'],
  '025': ['Como escolher um hotel sem arrependimentos', 'reels'],
  '026': ['All inclusive: quando realmente vale a pena?', 'carrossel'],
  '027': ['Como planejar uma viagem sem comprometer seu orçamento', 'carrossel'],
  '028': ['Documentos necessários para viajar com crianças', 'carrossel'],
  '029': ['Como organizar uma viagem em família', 'reels'],
  '030': ['O que ninguém te conta sobre viajar de cruzeiro', 'reels'],
  '031': ['O que fazer em Gramado em 5 dias', 'carrossel'],
  '032': ['Passeios gratuitos em Gramado', 'carrossel'],
  '033': ['Gramado para casais ou famílias?', 'carrossel'],
  '034': ['Quanto custa viajar para Porto Seguro?', 'carrossel'],
  '035': ['Roteiro de 7 dias em Porto Seguro', 'carrossel'],
  '036': ['Primeira vez em Portugal: por onde começar?', 'carrossel'],
  '037': ['Como aproveitar um final de semana em Caldas Novas', 'carrossel'],
  '038': ['Hotel ou resort: qual escolher?', 'carrossel'],
  '039': ['Como preparar a mala para as férias de verão', 'carrossel'],
  '040': ['Calendário de feriados para planejar suas viagens', 'carrossel'],
  '041': ['Curiosidades sobre destinos turísticos', 'reels'],
  '042': ['Como evitar perrengues durante a viagem', 'carrossel'],
  '043': ['O que entra no valor de uma viagem', 'carrossel'],
}
const DESTINOS: Record<string, string> = {
  '008': 'Porto Seguro', '034': 'Porto Seguro', '035': 'Porto Seguro',
  '009': 'Portugal', '010': 'Portugal', '036': 'Portugal',
  '011': 'Caldas Novas', '037': 'Caldas Novas',
  '031': 'Gramado', '032': 'Gramado', '033': 'Gramado',
}
const EPOCAS: Record<string, number[]> = {
  '012': [11, 12], '013': [11, 12], '014': [12, 1, 6, 7], '017': [12, 1], '039': [11, 12, 1, 2], '040': [12, 1],
}
const QUADROS = [
  'Embarque com {loja}', '{loja} Experience', 'Além do Óbvio',
  'Passaporte de Dicas', 'Na Mala com {loja}', 'Quanto Custa Viajar?', 'Minuto do Viajante', 'Viajar sem Perrengue',
]
const num = (l: Record<string, unknown>) => String(l.id).replace('turismo-', '')
const ideias = linhas.map(lerIdeia)

describe('catálogo de ideias do Turismo', () => {
  it('tem os ids esperados, sem repetição', () => {
    const ids = linhas.map((l) => l.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect([...ids].sort()).toEqual(Object.keys(LISTA).map((n) => `turismo-${n}`))
  })

  it('toda linha passa em lerIdeia e tem as colunas obrigatórias do banco', () => {
    for (const [k, l] of linhas.entries()) {
      expect(ideias[k], String(l.id)).not.toBeNull()
      expect(l.ramo).toBe('turismo')
      expect(CATEGORIAS as readonly string[]).toContain(l.categoria)
      for (const c of ['subcategoria', 'tema', 'objetivo', 'etapa_funil', 'publico']) {
        expect(typeof l[c] === 'string' && (l[c] as string).trim() !== '', `${l.id}.${c}`).toBe(true)
      }
      expect('ativa' in l).toBe(false)
    }
  })

  it('títulos, formatos, destinos, épocas e quadros batem com a lista', () => {
    for (const l of linhas) {
      const n = num(l), i = lerIdeia(l)!
      expect(i.titulo, n).toBe(LISTA[n][0])
      expect(i.formato, n).toBe(LISTA[n][1])
      expect(i.titulo, n).not.toContain(' · ')
      expect(i.destino, n).toBe(DESTINOS[n] ?? null)
      expect(i.sazonalidade, n).toEqual(EPOCAS[n] ?? null)
      if (i.quadro) expect(QUADROS, n).toContain(i.quadro)
      expect(i.categoria, n).toBe(Number(n) <= 20 ? 'Inspiração e desejo' : 'Dicas e informação')
    }
  })

  it('o quadro não repete o começo do título', () => {
    for (const l of linhas) {
      const i = lerIdeia(l)!
      if (!i.quadro) continue
      const quadro = i.quadro.replace('{loja}', '').trim().toLowerCase().slice(0, 12)
      expect(i.titulo.toLowerCase().slice(0, 12), num(l)).not.toBe(quadro)
      expect(i.titulo.toLowerCase().startsWith(quadro), num(l)).toBe(false)
    }
  })

  it('nenhum texto tem Malibu, preço, promoção ou undefined', () => {
    for (const l of linhas) {
      const textos = JSON.stringify(l)
      expect(textos, String(l.id)).not.toMatch(/malibu/i)
      expect(textos, String(l.id)).not.toMatch(PROMOCAO)
      expect(textos, String(l.id)).not.toMatch(/undefined/)
      expect(textos, String(l.id)).not.toMatch(/\{prod\}/)
    }
  })
})

describe('o mês do Turismo com as ideias do catálogo', () => {
  const todas = ideias as Ideia[]
  const produtos = [
    { id: 'ps', nome: 'Pacote Porto Seguro 7 dias', descricao: null, preco: 2199, preco_promo: 1799, pacote: { ativo: true } },
    { id: 'pt', nome: 'Portugal', descricao: 'Lisboa e Porto', preco: null, preco_promo: null },
    { id: 'cn', nome: 'Caldas Novas em família', descricao: null, preco: 1500, preco_promo: null },
    { id: 'g', nome: 'Pacote Gramado no Natal', descricao: null, preco: null, preco_promo: null },
  ]
  const doCliente = ['Malibu', ...produtos.flatMap((p) => [p.nome, p.descricao ?? ''])]
  const gerar = (estrategia: Estrategia, anoMes: string, lista: Ideia[]) => gerarMes({
    ramo: 'turismo', estrategia, anoMes, inicio: `${anoMes}-01`,
    negocio: { nome: 'Malibu', insta: '@malibu', tom: 'proximo', horario: '19:00' }, produtos, ideias: lista,
  })
  const checar = (posts: ReturnType<typeof gerarMes>) => {
    for (const p of posts) expect(validarPost(p, RAMOS.turismo, doCliente), `${p.data} ${p.rede} ${p.titulo}`).toEqual([])
  }

  for (const anoMes of ['2026-12', '2027-07']) {
    for (const estrategia of ['vender', 'crescer', 'credibilidade', 'tempo'] as Estrategia[]) {
      it(`${anoMes} ${estrategia}: as ideias escolhidas viram posts válidos`, () => {
        const ids = escolherIdeias({ ideias: todas, estrategia, anoMes, produtos, recentes: [] })
        expect(ids.length).toBeGreaterThan(0)
        const porId = new Map(todas.map((i) => [i.id, i]))
        const posts = gerar(estrategia, anoMes, ids.map((id) => porId.get(id)!))
        expect(posts.some((p) => p.ideia_id)).toBe(true)
        checar(posts)
      })
    }
    it(`${anoMes}: com a lista inteira, todos os posts passam`, () => {
      for (const estrategia of ['vender', 'crescer', 'credibilidade', 'tempo'] as Estrategia[]) checar(gerar(estrategia, anoMes, todas))
    })
  }

  it('cada ideia, sozinha num mês da sua época, gera posts válidos com o seu texto', () => {
    for (const i of todas) {
      // um mês da época da ideia (a de dezembro, se tiver), para a ideia ser elegível de verdade
      const mes = i.sazonalidade === null || i.sazonalidade.includes(12) ? 12 : i.sazonalidade[0]
      const posts = gerar('tempo', mes === 12 ? '2026-12' : `2027-${String(mes).padStart(2, '0')}`, [i])
      const doDia = posts.filter((p) => p.ideia_id === i.id)
      expect(doDia.length, i.id).toBeGreaterThan(0)
      checar(posts)
    }
  })
})
