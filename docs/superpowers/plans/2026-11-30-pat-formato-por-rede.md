# Formato por rede – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Facebook em imagem única, convite próprio no Status do WhatsApp, capa do vídeo 1080×1920, IA instruída por rede.
**Architecture:** A pauta do dia vira posts por rede em `gerarMes` (gerar.ts); a medida da arte sai de `medidaDaArte` (texto.js).
**Tech Stack:** Deno/TS (funções), JS (app), Vitest.
**Spec:** `docs/superpowers/specs/2026-11-30-pat-formato-por-rede-design.md`

## Global Constraints
- Texto exato do convite do Status: `Me chama aqui que eu te passo os detalhes.`
- Medidas: feed 1080×1350; stories/status 1080×1920; capa do vídeo 1080×1920; vídeo renderizado continua `W_VIDEO`×`H_VIDEO` (720×1280).

## Review Focus
- Facebook em dia de preço/promoção/pacote → continua arte única com preço (já era `arte`).
- Ramos só de texto (psicologia/advocacia) no Facebook → arte única sem foto não quebra (desenho de família/tipográfica).
- "Gerar outro"/trocar-post procura o post pelo lugar (rede/tipo/formato) → o formato novo do Facebook precisa bater com o regerado.
- Facebook já gerado como carrossel e não postado → vira `arte`; postado ou passado fica como está.

### Task 1: gerar.ts – Facebook arte única e convite do Status
**Files:** Modify `supabase/functions/_shared/modelos/gerar.ts:326-341`; Test `tests/unit/gerar.test.ts`
- [ ] Teste (falha): todo post `rede:'facebook'` de um mês gerado (ramos ferramentas, turismo, psicologia) tem `formato === 'arte'`; todo `tipo:'status'` tem a legenda terminando em `Me chama aqui que eu te passo os detalhes.`; o Instagram feed continua com carrosséis.
- [ ] Implementar: Facebook com `formato: 'arte'`; Status com `CONVITE_STATUS` no lugar de `conv`.
- [ ] `npx vitest run tests/unit/gerar.test.ts tests/unit/troca.test.ts tests/unit/refazer-posts.test.ts` verde; commit.

### Task 2: IA – instruções por rede
**Files:** Modify `supabase/functions/_shared/ia/instrucoes.ts:38,42`
- [ ] Facebook: "imagem única (não é carrossel): a legenda carrega o conteúdo, mais explicativa e conversada". Status: "o convite puxa a conversa no WhatsApp, por exemplo 'Me chama aqui que eu te passo os detalhes.'".
- [ ] `npx vitest run tests/unit/ia-escrever.test.ts` verde; commit.

### Task 3: capa do vídeo 1080×1920
**Files:** Modify `app/src/artes/texto.js:76`; Test `tests/unit/artes.test.js`
- [ ] Teste (falha): `medidaDaArte({ tipo: 'video' })` → `{ W: 1080, H: 1920, paginas: 1 }`.
- [ ] Implementar; `npm test` e `npm run build`; commit.

### Task 4: dados e publicação (sessão principal)
- [ ] Migração `20261130000003_facebook_arte_unica.sql`: `update posts set formato='arte' where rede='facebook' and tipo='feed' and formato='carrossel' and postado_em is null and data >= (now() at time zone 'America/Sao_Paulo')::date`.
- [ ] `db push`; deploy gerar-mes, refazer-posts, trocar-post, trocar-estrategia, melhorar-posts, reescrever-post (`--yes`); push `v2-etapa3`.
