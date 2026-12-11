// Regras puras do motivo da reprovação (sem tela): o que cada motivo oferece e a linha gravada em `reprovacoes`.
import { t } from '../textos.js'

export const MOTIVOS = Object.freeze(['incompleta', 'imagem', 'nicho', 'outro'])
const LIMITE_DETALHE = 300 // o mesmo limite da coluna reprovacoes.detalhe

// Texto livre do "Outro": sem espaços nas pontas, até 300 letras; vazio vira null.
export function limparDetalhe(texto) {
  const limpo = String(texto ?? '').trim().slice(0, LIMITE_DETALHE).trim()
  return limpo || null
}

// O que fazer depois do motivo. Imagem ruim só leva a trocar a imagem se o post tem como trocar.
export function acoesDoMotivo(motivo, { podeTrocarImagem }) {
  return motivo === 'imagem' && podeTrocarImagem ? ['imagem', 'descartar'] : ['gerar', 'descartar']
}

// A linha de `reprovacoes`: o retrato do post agora (o post pode mudar ou sumir depois).
// Sem id, cliente_id e criado_em: o banco preenche.
export function linhaDaReprovacao(post, { motivo, detalhe, acao, ramo, nicho }) {
  return {
    post_id: post.id,
    motivo,
    detalhe: motivo === 'outro' ? limparDetalhe(detalhe) : null,
    acao,
    ramo,
    nicho,
    rede: post.rede,
    tipo: post.tipo,
    formato: post.formato,
    pilar: post.pilar,
    origem: post.origem,
    ideia_id: post.ideia_id,
    titulo: post.titulo,
    legenda: post.legenda,
    foto_path: post.foto_path,
    produto_id: post.produto_id,
  }
}

export async function gravarReprovacao({ supabase, linha }) {
  try {
    const { error } = await supabase.from('reprovacoes').insert(linha)
    if (error) throw error
    return { ok: true }
  } catch (e) {
    console.error(e)
    return { erro: t('erro.conexao') }
  }
}
