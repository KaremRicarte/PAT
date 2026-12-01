// Cota em R$ e registro de uso da IA. Puro: o banco entra por `restanteNoMes` e `registrar`.
// Fica em volta da ChamarIA porque escreverPost/descreverFoto devolvem null sem os tokens quando a IA falha:
// assim TODA chamada feita (inclusive as novas tentativas e as que falham) é registrada e conta no limite.
import type { ChamarIA, RespostaIA } from './escrever.ts'
import { custoUsd } from './custo.ts'

// custo estimado (R$) de uma chamada em andamento, descontado do restante enquanto ela não é registrada
export const CUSTO_RESERVA_BRL = 0.30

export type TipoUso = 'foto' | 'post' | 'troca' | 'imagem' | 'gerada'
export type RegistroUso = {
  clienteId: string | null, tipo: TipoUso, tokensEntrada: number, tokensSaida: number, custoUsd: number,
  // falha da conta na Anthropic (sem crédito / conta com problema); null = sucesso ou falha passageira
  falha: 'credito' | 'conta' | null,
}

export function comLimiteEUso(chamar: ChamarIA, o: {
  // null = banco de imagens da administradora: registra, mas sem limite
  clienteId: string | null,
  tipo: TipoUso,
  registrar: (r: RegistroUso) => Promise<void>,
  // R$ que restam da cota do mês (ia_restante_brl); null = sem limite
  restanteNoMes: (clienteId: string) => Promise<number | null>,
}): ChamarIA {
  // chamadas deste invólucro já liberadas e ainda não registradas: entram na conta (CUSTO_RESERVA_BRL cada).
  // Só protege chamadas feitas por esta mesma instância do invólucro; posts em paralelo na fila (outras instâncias
  // ou execuções da função) podem passar da cota por algumas chamadas, o que o design aceita como "alguns centavos".
  let emAndamento = 0
  return async (pedido) => {
    if (o.clienteId !== null) {
      let restante: number | null
      try {
        restante = await o.restanteNoMes(o.clienteId)
      } catch (e) {
        // sem saber o restante, não arrisca gastar: segue com modelos
        console.error('uso da IA: não consegui ler o restante da cota', o.clienteId, e)
        return { ok: false, motivo: 'erro' }
      }
      if (restante !== null && restante - emAndamento * CUSTO_RESERVA_BRL <= 0) return { ok: false, motivo: 'limite' }
    }

    emAndamento++
    try {
      let r: RespostaIA
      try {
        r = await chamar(pedido)
      } catch (e) {
        console.error('uso da IA: a chamada falhou', e)
        r = { ok: false, motivo: 'erro' }
      }

      const tokensEntrada = r.tokensEntrada ?? 0
      const tokensSaida = r.tokensSaida ?? 0
      try {
        await o.registrar({ clienteId: o.clienteId, tipo: o.tipo, tokensEntrada, tokensSaida, custoUsd: custoUsd(tokensEntrada, tokensSaida),
          falha: (!r.ok && r.falhaDaConta) || null })
      } catch (e) {
        console.error('uso da IA: não consegui registrar', o.clienteId, o.tipo, e)
      }
      return r
    } finally {
      emAndamento--
    }
  }
}
