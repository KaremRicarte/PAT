# Pergunta própria da enquete e pergunta na arte — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** (1) Cada ideia do banco tem a pergunta da enquete aprovada pela Karem e o story de enquete usa essa pergunta. (2) A pergunta volta a ser desenhada no alto da arte do story de enquete (sem enquete desenhada; o espaço do adesivo continua), e o app mostra só as opções a digitar.

**Decisões da Karem (2026-12-18):** aprovou as 98 perguntas (`supabase/ideias/criadora-enquetes.json`); "pode colocar a pergunta desenhada na imagem… a ideia é que a postagem fique rápida". Substitui, no ponto da pergunta, o spec `docs/superpowers/specs/2026-12-17-pat-story-enquete-adesivo-design.md` (o resto dele vale).

**Tech Stack:** JS + Vite (app), Supabase Postgres + Edge Functions Deno/TS, Vitest.

## Global Constraints
- Campo novo `ideias.enquete_pergunta text` (check: null ou até 80 caracteres e termina com "?"). JSON: `"enquete_pergunta"`.
- Story de enquete de ideia com `enquete_pergunta`: pergunta = `enquete_pergunta`, opções = `enquete` da ideia; vai com `ia_estado` que a IA não reescreve (texto aprovado, sem gasto de IA).
- Arte: a pergunta (título do story) no alto, legível sobre foto ou cor (véu/sombra como os outros títulos); nenhuma enquete desenhada; o espaço do adesivo (`espacoDoAdesivo`) e o rabisco continuam; contorno só na prévia.
- Textos novos exatos:
  - `post.enquete.titulo`: "Enquete para o Instagram"
  - `post.enquete.passos`: "A pergunta já está na imagem. No Instagram, toque no ícone de adesivos ☺, escolha Enquete, deixe a pergunta em branco e digite as opções:"
  - `post.enviar.dica.instagram.stories.enquete`: "Na lista que abrir, toque em Instagram e escolha Stories. Depois adicione o adesivo Enquete e digite as opções: {o1} / {o2}."
  - `post.enviado.enquete`: "Pronto! Adicione o adesivo Enquete com as opções {o1} / {o2} e, depois de postar, toque em ✓ Postei."
- Sai o botão "Copiar pergunta" (e as chaves `post.enquete.copiar`/`post.enquete.copiado`); `post.enviado.enquete.semcopia` deixa de ser usado (o envio não depende de cópia). O quadro mostra as opções como duas etiquetas.

## Review Focus
- Ideia sem `enquete_pergunta` (turismo, ideias novas) → comportamento de hoje (perguntaDoTema/reserva).
- Pergunta longa (80 caracteres) na arte → quebra em linhas, não invade o espaço do adesivo.
- Foto clara atrás da pergunta → legível.
- `carregar-ideias` com a coluna nova não apaga `ativa` nem dados existentes.
- Story de enquete gerado por data/oferta (aquecimento, dia) → continua com a pergunta da oferta.

---

### Task 1: Pergunta da enquete no banco de ideias

**Files:** Create `supabase/migrations/20261218000001_ideias_enquete_pergunta.sql`; Modify `supabase/ideias/criadora.json` (juntar `criadora-enquetes.json`: `enquete_pergunta` + `enquete` [o1,o2] por id `criadora-autoestima-NNN`; depois apagar `criadora-enquetes.json`), `supabase/functions/_shared/modelos/ideias.ts` (`Ideia.enquete_pergunta: string | null`, `lerIdeia` valida; `ideiaParaAprox` leva `pollQ`), `supabase/functions/_shared/modelos/gerar.ts` (`enqueteDoTema`: `pollQ` primeiro), onde o story de ideia ganha `ia_estado` (não ir para a fila da IA quando a pergunta veio de `enquete_pergunta`), `scripts/carregar-ideias.mjs` (coluna nova). Tests: `tests/unit/gerar-ideias.test.ts`, teste de `lerIdeia`.

- [ ] Testes que falham: `lerIdeia` aceita `enquete_pergunta` válida, recusa 81 caracteres ou sem "?"; mês com a ideia 020 gera o story com título "Você já sentiu que precisava ser escolhida para ter valor?" e legenda "…\n\nEnquete: Já senti / Nunca senti", sem ir para a fila da IA; ideia sem o campo → como hoje; story de oferta → pergunta da oferta.
- [ ] Implementar; `npm test`. Commit `feat(ideias): pergunta própria da enquete no banco`.
- [ ] (Controlador) `db push`, `node scripts/carregar-ideias.mjs criadora`, publicar `gerar-mes refazer-posts trocar-estrategia trocar-post melhorar-posts reescrever-post`, int tests.

### Task 2: Pergunta desenhada no alto da arte e quadro só com as opções

**Files:** Modify `app/src/artes/modelos/paginas.js` (m26), `app/src/artes/familia.js` (`capaDeEnquete`), `app/src/artes/desenho.js` (`arteUnica`), `app/src/artes/adesivo.js` (se precisar do limite de baixo do título), `app/src/cliente/enquete.js` (quadro, dica, aviso), `app/src/cliente/post.js`, `app/src/textos.js`, `app/src/estilo.css`. Tests: `tests/unit/adesivo-enquete.test.js`, `tests/unit/enquete.test.js`.

- [ ] Testes que falham: nos 4 caminhos de desenho do story de enquete, `fillText` recebe (partes d)a pergunta e nenhuma opção; o texto da pergunta termina acima de `espacoDoAdesivo(f).y`; com `previa` o contorno continua; quadro mostra `post.enquete.titulo`, `post.enquete.passos` e as duas opções, sem botão de copiar; dica e aviso com as opções.
- [ ] Implementar; `npm test` e `npm run build`. Commit `feat: pergunta da enquete desenhada na arte e quadro com as opções`.
