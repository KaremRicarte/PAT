import { instalarFalsoDom } from './falsoDom.js'
instalarFalsoDom()
import { resumoServicos } from '../../app/src/cliente/esteMes.js'
import { RAMOS } from '../../supabase/functions/_shared/modelos/ramos/index.ts'

test('a estratégia não muda depois de gerar: a tela de gerar avisa e o cartão diz que foi definida ao gerar', async () => {
  const { t } = await import('../../app/src/textos.js')
  expect(t('mesq.aviso', { mes: 'dezembro' })).toBe('Atenção: depois de gerar, a estratégia de dezembro não poderá ser trocada.')
  expect(t('este.estrategia.fixa')).toBe('Definida ao gerar o mês.')
})

test('resumo dos serviços: quantidade e quantos estão sem foto', () => {
  const com = { id: 1, nome: 'A', fotos: ['a.jpg'] }
  const sem = { id: 2, nome: 'B', fotos: [] }
  expect(resumoServicos([com, sem, sem, com], RAMOS.beleza)).toBe('4 itens · 2 sem foto')
  expect(resumoServicos([com, sem], RAMOS.beleza)).toBe('2 itens · 1 sem foto')
  expect(resumoServicos([com], RAMOS.beleza)).toBe('1 item')
  expect(resumoServicos([], RAMOS.beleza)).toBe('0 itens')
})

test('conta de teste: textos de recomeçar o mês', async () => {
  const { t } = await import('../../app/src/textos.js')
  expect(t('este.recomecar')).toBe('Recomeçar o mês')
  expect(t('este.recomecar.confirma', { mes: 'dezembro' }))
    .toBe('Apagar os posts de dezembro e gerar de novo? Suas fotos, itens e Meu negócio continuam.')
  expect(t('este.recomecar.erro')).toBe('Não deu para recomeçar o mês. Tente de novo.')
})

test('cartão Este mês mostra o selo só quando esgotada e no mês atual', async () => {
  const { cartaoEsteMes } = await import('../../app/src/cliente/esteMes.js')
  const { hojeEmSaoPaulo } = await import('../../supabase/functions/_shared/modelos/calendario.ts')
  const atual = hojeEmSaoPaulo().slice(0, 7)
  const outro = atual === '2020-01' ? '2020-02' : '2020-01'
  const monta = (iaEsgotada, ano_mes) => cartaoEsteMes(
    { cliente: { ramo: 'beleza' }, produtos: [], iaEsgotada }, { ano_mes, estrategia: 'crescer', redes: ['instagram'] }).textContent
  expect(monta(true, atual)).toMatch(/Modelos do PAT até \d\d\/\d\d/)
  expect(monta(false, atual)).not.toContain('Modelos do PAT')
  expect(monta(true, outro)).not.toContain('Modelos do PAT')
})
