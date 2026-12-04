import { validarLinhaIdeia } from '../../scripts/_validar-ideia.mjs'

const linha = (extra = {}) => ({
  id: 'cri-001', ramo: 'criadora', categoria: 'Dicas e informação', titulo: 'Título', formato: 'carrossel',
  sazonalidade: null, quadro: null, destino: null, gancho: 'g', conteudo: 'c', conexao: 'x', convite: 'v', enquete: null,
  pede_material: false, subcategoria: 's', tema: 't', objetivo: 'o', etapa_funil: 'topo', publico: 'p', nicho: 'autoestima feminina', tom: 'leve', ...extra,
})

describe('validação das linhas do carregar-ideias', () => {
  test('ideia da criadora com nicho passa', () => {
    expect(validarLinhaIdeia(linha(), 'criadora', new Set(), 1).ideia?.nicho).toBe('autoestima feminina')
  })
  test.each([undefined, null, '', '   '])('ideia da criadora sem nicho (%j) é recusada, com o id no erro', (nicho) => {
    const r = validarLinhaIdeia(linha({ nicho }), 'criadora', new Set(), 3)
    expect(r.erro).toContain('cri-001')
    expect(r.erro).toContain('nicho')
  })
  test('ideia da criadora leva o tom no resultado', () => {
    expect(validarLinhaIdeia(linha({ tom: 'intimo' }), 'criadora', new Set(), 1).ideia?.tom).toBe('intimo')
  })
  test.each([undefined, null, '', 'triste'])('ideia da criadora com tom %j é recusada, com o id no erro', (tom) => {
    const r = validarLinhaIdeia(linha({ tom }), 'criadora', new Set(), 3)
    expect(r.erro).toContain('cri-001')
    expect(r.erro).toContain('tom')
  })
  test('outros ramos continuam sem exigir nicho', () => {
    expect(validarLinhaIdeia(linha({ ramo: 'turismo', nicho: undefined }), 'turismo', new Set(), 1).erro).toBeUndefined()
  })
  test('id repetido ou ramo diferente continuam recusados', () => {
    expect(validarLinhaIdeia(linha(), 'criadora', new Set(['cri-001']), 1).erro).toMatch(/inválida ou repetida/)
    expect(validarLinhaIdeia(linha(), 'turismo', new Set(), 1).erro).toMatch(/inválida ou repetida/)
  })
})
