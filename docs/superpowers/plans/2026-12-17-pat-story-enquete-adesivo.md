# Story de enquete com o adesivo — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Story de enquete sai sem enquete desenhada e sem a pergunta na imagem, com espaço livre para o adesivo; o app entrega a pergunta para copiar.

**Architecture:** Função pura `enqueteDoPost` em `app/src/cliente/enquete.js`; desenho com opção `previa` para o contorno; tela do post ganha o quadro e o envio copia a pergunta.

**Tech Stack:** JS puro + Vite, canvas, Vitest (falsoDom em `tests/unit/falsoDom.js`).

**Spec:** `docs/superpowers/specs/2026-12-17-pat-story-enquete-adesivo-design.md`

## Global Constraints
- Textos exatos: `post.enquete.titulo` "Enquete para colar no Instagram"; `post.enquete.copiar` "Copiar pergunta"; `post.enquete.copiado` "Pergunta copiada"; `post.enquete.opcoes` "Opções: {o1} / {o2}"; `arte.enquete.espaco` "Adesivo da enquete aqui"; `post.enviar.dica.instagram.stories.enquete` "Na lista que abrir, toque em Instagram e escolha Stories. Depois toque no ícone de adesivos ☺, escolha Enquete, cole a pergunta e digite as opções: {o1} / {o2}."
- Espaço livre: centrado, ~72% da largura × ~22% da altura, acima da assinatura.
- Arquivo baixado/enviado nunca tem o contorno; só desenhos com `previa: true`.
- Só story de enquete do Instagram muda; feed, status, carrossel e caixinha ficam iguais.

## Review Focus
- Story sem linha `Enquete:` (story comum) → arte e envio como hoje.
- Opções longas (20 caracteres) na dica e no quadro → sem cortar.
- Baixar logo depois de abrir a tela → PNG sem contorno.
- Navegador sem clipboard → aviso de erro existente (`post.naocopiou`), sem quebrar o envio.
- Pergunta com aspas/emoji → copiada igual ao título.

---

### Task 1: Arte do story de enquete sem enquete desenhada

**Files:** Modify `app/src/artes/modelos/paginas.js` (m26), `app/src/artes/familia.js`, `app/src/artes/desenho.js` (`arteUnica`, `desenharArte`), `app/src/cliente/situacao.js` (`pecasDaArte`: gancho de enquete deixa de ser `t('arte.enquete')`), quem desenha a prévia de tela (achar quem chama `desenharArte`/modelos para a tela e para o arquivo), `app/src/textos.js`. Tests: `tests/unit/modelos-desenho.test.js` e afins (canvas falso existente nesses testes).

**Interfaces — Produces:** `desenharArte(ctx, { …, previa = false })` e o equivalente dos modelos com foto/família recebem `previa`; função `espacoDoAdesivo(f) → { x, y, w, h }` (num só lugar, usada pelos três desenhos).

- [ ] Testes que falham: m26 com enquete não chama `fillText` com a pergunta nem com as opções; arte de família/look de story de enquete não pinta o título-pergunta nem "Vote na enquete aqui embaixo"; com `previa: true` há `setLineDash` com traço e o texto `arte.enquete.espaco`; com `previa: false` nada disso; story sem enquete desenha o título como antes.
- [ ] Rodar → FAIL. Implementar. Rodar → PASS. `npm test` e `npm run build`.
- [ ] Commit `feat: story de enquete sem enquete desenhada (espaço para o adesivo)`.

### Task 2: Pergunta para copiar e envio do story de enquete

**Files:** Create `app/src/cliente/enquete.js`; Modify `app/src/cliente/post.js` (quadro na área de textos; `enviar` copia a pergunta; dica com as opções), `app/src/textos.js`, `app/src/estilo.css` (quadro). Tests: `tests/unit/enquete.test.js`.

**Interfaces — Produces:** `enqueteDoPost(post) → { pergunta: string, opcoes: [string, string] } | null` (só `rede === 'instagram' && tipo === 'stories'` com linha `^Enquete: a / b` na legenda; pergunta = `post.titulo.trim()`); `textoDoEnvio(post, ctx) → string` (pergunta quando há enquete; senão `textoParaCopiar(post, ctx)`); `dicaDoEnvio(post) → string`.

- [ ] Testes que falham: `enqueteDoPost` com legenda "Enquete: Faz sentido / Quero saber mais" → opções certas; sem a linha → null; status do WhatsApp → null; `textoDoEnvio` devolve só a pergunta; `dicaDoEnvio` traz "{o1} / {o2}"; o quadro (montado por função testável com falsoDom) mostra título, pergunta, opções e o botão; o botão chama `clipboard.writeText(pergunta)`.
- [ ] Rodar → FAIL. Implementar. Rodar → PASS. `npm test` e `npm run build`.
- [ ] Commit `feat: pergunta da enquete para copiar no story do Instagram`.
