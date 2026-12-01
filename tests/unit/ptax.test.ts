import { lerPtax, urlPtax } from '../../supabase/functions/_shared/ia/ptax.ts'

test('urlPtax cobre 7 dias até hoje, datas MM-DD-YYYY', () => {
  const u = urlPtax('2026-12-01')
  expect(u).toContain("@dataInicial='11-24-2026'")
  expect(u).toContain("@dataFinalCotacao='12-01-2026'")
  expect(u.startsWith('https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarPeriodo(')).toBe(true)
})

test('lerPtax pega a venda do último boletim de cada dia', () => {
  expect(lerPtax({ value: [
    { cotacaoVenda: 5.81, dataHoraCotacao: '2026-11-30 13:05:00.000' },
    { cotacaoVenda: 5.83, dataHoraCotacao: '2026-12-01 13:09:00.000' },
  ] })).toEqual([{ dia: '2026-11-30', usd_brl: 5.81 }, { dia: '2026-12-01', usd_brl: 5.83 }])
  expect(lerPtax({ value: [
    { cotacaoVenda: 5.80, dataHoraCotacao: '2026-12-01 10:00:00.000' },
    { cotacaoVenda: 5.83, dataHoraCotacao: '2026-12-01 13:09:00.000' },
  ] })).toEqual([{ dia: '2026-12-01', usd_brl: 5.83 }])
})

test('lerPtax com lixo devolve []', () => {
  expect(lerPtax(null)).toEqual([])
  expect(lerPtax({})).toEqual([])
  expect(lerPtax({ value: 'x' })).toEqual([])
})
