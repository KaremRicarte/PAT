// Aviso "Você usou toda a IA do mês": abre uma vez por mês, na tela do calendário, quando a cota acabou.
// O app só sabe "esgotada: sim/não"; nenhum valor chega ao cliente.
import { t } from '../textos.js'
import { el } from '../comum.js'
import { CONTATO_ADMIN, linkWhatsApp } from '../contato.js'
import { RAMOS } from '../../../supabase/functions/_shared/modelos/ramos/index.ts'
import { hojeEmSaoPaulo } from '../../../supabase/functions/_shared/modelos/calendario.ts'

// visto: 'AAAA-MM' do último aviso mostrado (ou null); anoMes: o mês atual.
export const deveAvisar = ({ esgotada, visto, anoMes }) => Boolean(esgotada) && visto !== anoMes

// '2026-12' → '31/12'
export function ultimoDiaDoMes(anoMes) {
  const [ano, mes] = anoMes.split('-').map(Number)
  const dia = new Date(Date.UTC(ano, mes, 0)).getUTCDate()
  return `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}`
}

export function janelaAvisoCota({ nicho, aoFechar }) {
  const entendi = el('button', { type: 'button', texto: t('cota.aviso.entendi') })
  const janela = el('dialog', { class: 'dialogo janela-cota', 'aria-labelledby': 'aviso-cota-titulo', 'aria-modal': 'true' },
    el('span', { class: 'pilula-cota', texto: t('cota.aviso.pilula') }),
    el('h2', { id: 'aviso-cota-titulo' }, el('span', { class: 'sublinhado', texto: t('cota.aviso.titulo') })),
    el('p', { class: 'cota-bom', texto: t('cota.aviso.bom') }),
    el('p', { texto: t('cota.aviso.explica') }),
    el('p', { texto: t('cota.aviso.tranquilo', { nicho }) }),
    el('p', { texto: t('cota.aviso.volta') }),
    entendi,
    el('a', { class: 'link-cota', href: linkWhatsApp(CONTATO_ADMIN.whatsapp, t('cota.aviso.mensagem')), target: '_blank', rel: 'noopener', texto: t('cota.aviso.mais') }))
  const fechar = () => { if (janela.open) janela.close(); janela.remove(); aoFechar() }
  entendi.addEventListener('click', fechar)
  janela.addEventListener('cancel', (ev) => { ev.preventDefault(); fechar() }) // Esc
  return janela
}

// Abre o aviso se for o caso (uma vez por abertura do app). Qualquer falha deixa o app seguir sem aviso.
export function abrirAvisoCota(ctx) {
  const anoMes = hojeEmSaoPaulo().slice(0, 7)
  if (ctx.avisoCotaMostrado || !deveAvisar({ esgotada: ctx.iaEsgotada, visto: ctx.cliente?.aviso_cota_visto ?? null, anoMes })) return
  ctx.avisoCotaMostrado = true
  const janela = janelaAvisoCota({
    nicho: RAMOS[ctx.cliente.ramo]?.nome ?? '',
    aoFechar: async () => {
      ctx.cliente.aviso_cota_visto = anoMes
      try { await ctx.supabase.rpc('marcar_aviso_cota_visto') } catch (e) { console.error(e) } // falhou: volta na próxima abertura
    },
  })
  document.body.append(janela)
  janela.showModal()
  janela.querySelector('button').focus()
}
