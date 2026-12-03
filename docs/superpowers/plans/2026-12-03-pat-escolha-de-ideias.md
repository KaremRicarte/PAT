# Escolha das ideias do mês (criadora) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Na criadora com ideias no nicho, a tela dos temas do quiz do mês lista as ideias por categoria; as marcadas saem no mês primeiro.

**Architecture:** Uma RPC `security definer` devolve à criadora logada só o catálogo (id, categoria, título, formato, época) das ideias ativas do nicho dela e o último mês de uso. `escolherIdeias` ganha `escolhidas` (vão na frente). `gerar-mes` aceita `ideias` no corpo (só criadora, filtrado pelas ativas do nicho). O app conta as vagas com a mesma `gerarMes` do servidor e limita a marcação.

**Tech Stack:** vanilla JS (app/src), Supabase Postgres + Edge Functions Deno/TS, vitest (`npm test`, `npm run test:int`).

**Spec:** `docs/superpowers/specs/2026-12-03-pat-escolha-de-ideias-design.md`

## Global Constraints

- Cliente negócio (todo ramo ≠ `criadora`) não vê nada novo, e o `gerar-mes` dele ignora `ideias` do corpo.
- A cliente nunca lê gancho/conteúdo/conexão/convite das ideias pelo app; a RPC devolve só `id, categoria, titulo, formato, sazonalidade, ultimo_uso`.
- Comparação de nicho: sempre `normalizarNicho` (de `_shared/modelos/ideias.ts`); `ideias.nicho` já está normalizado.
- Sem nada marcado, o mês sai idêntico ao de hoje (mesmos `ideias` e posts).
- Textos da tela em `app/src/textos.js` (pt e es, como as outras chaves).
- Pelo menos um tema continua obrigatório (regra atual de `validarItens`).
- Branch `v2-etapa3`; migrations em `supabase/migrations/` com prefixo `20261203…`.

## Review Focus

1. Criadora marca mais ideias que as vagas → a tela não deixa (o contador avisa); o servidor, se receber mais, mantém a ordem e o excedente só não entra (sem erro).
2. Criadora marca uma ideia que foi desativada entre abrir a tela e gerar → o servidor ignora e gera o mês normal.
3. Nicho mudado em "Meu negócio" → a lista mostra as ideias do nicho novo (ou a tela antiga, se não houver).
4. Voltar da tela "Gerando…" com erro → as marcações continuam marcadas.
5. Cliente negócio chamando a RPC → lista vazia; chamando `gerar-mes` com `ideias` → mês igual ao de sem `ideias`.

---

### Task 1: RPC `ideias_do_meu_nicho`

**Files:**
- Create: `supabase/migrations/20261203000001_ideias_do_meu_nicho.sql`
- Test: `tests/int/ideias.test.js` (acrescentar um `describe`)

**Interfaces:**
- Produces: `public.ideias_do_meu_nicho()` → `table (id text, categoria text, titulo text, formato text, sazonalidade int[], ultimo_uso text)`; `ultimo_uso` = maior `meses.ano_mes` do cliente logado em que algum post tem `ideia_id = id`, ou null.

- [ ] **Step 1: Teste de integração** com três casos: (a) criadora com `negocios.nicho = 'Autoestima  Feminina'` recebe só as ideias ativas `ramo='criadora'` e `nicho='autoestima feminina'` (uma inativa e uma de outro nicho ficam de fora), sem as colunas de texto; (b) depois de gerar um mês, a ideia usada vem com `ultimo_uso = '<ano_mes>'`; (c) cliente de turismo recebe `[]`.
- [ ] **Step 2:** `npm run test:int -- ideias` → FAIL (função não existe).
- [ ] **Step 3: Migration.** `language sql stable security definer set search_path = ''`. O nicho do negócio é normalizado no SQL como em `normalizarNicho`: `lower(btrim(regexp_replace(unaccent-equivalente…)))` — use `public.unaccent` se a extensão existir no projeto; se não, crie com `create extension if not exists unaccent with schema extensions` e chame `extensions.unaccent`. Filtra `c.id = auth.uid() and c.ramo = 'criadora'`. `revoke all … from public, anon; grant execute … to authenticated`.
- [ ] **Step 4:** `npx supabase db push --remote --yes` (pat-dev) e `npm run test:int -- ideias` → PASS.
- [ ] **Step 5: Commit** `feat(ideias): rpc ideias_do_meu_nicho para a criadora`.

### Task 2: `escolherIdeias` com escolhidas e `vagasDeIdeias`

**Files:**
- Modify: `supabase/functions/_shared/modelos/ideias.ts`
- Modify: `supabase/functions/_shared/modelos/gerar.ts` (só exportar o que `vagasDeIdeias` precisar)
- Test: `tests/unit/ideias.test.ts`, `tests/unit/gerar-ideias.test.ts`

**Interfaces:**
- Produces: `escolherIdeias({ …atuais, escolhidas?: string[] }): string[]` — as escolhidas elegíveis (época e destino como hoje; recência ignorada), na ordem dada e sem repetidas, vêm primeiro; depois a lista de hoje sem elas; corte em `LIMITE_IDEIAS_DO_MES`.
- Produces: `vagasDeIdeias(p: ParamsGerarMes): { feed: number, stories: number }` — roda `gerarMes` com ideias fictícias (40 de feed e 10 de stories) e conta os `ideia_id` distintos nos posts `instagram/feed` e `instagram/stories`.

- [ ] **Step 1: Testes.** `escolherIdeias`: (a) `escolhidas: ['b','a']` → começa `['b','a', …]`; (b) escolhida usada no mês passado ainda vem primeiro; (c) id desconhecido ou fora de época é ignorado; (d) sem `escolhidas`, resultado idêntico ao atual (teste existente continua). `vagasDeIdeias`: dezembro/2026, `seg_sex`, `crescer`, ramo criadora com 1 tema → `feed` entre 8 e 12 e `stories` igual ao número de semanas com dia de demonstração (afirme o valor exato que sair, conferindo à mão no teste); com 5 escolhidas de feed passadas a `gerarMes`, as 5 aparecem nos posts.
- [ ] **Step 2:** `npx vitest run tests/unit/ideias.test.ts tests/unit/gerar-ideias.test.ts` → FAIL.
- [ ] **Step 3: Implementar** nas assinaturas acima.
- [ ] **Step 4:** mesmos testes → PASS; `npm test` inteiro → PASS.
- [ ] **Step 5: Commit** `feat(ideias): escolhidas na frente e contagem de vagas`.

### Task 3: `gerar-mes` aceita as ideias escolhidas

**Files:**
- Modify: `supabase/functions/gerar-mes/acoes.ts`
- Test: `tests/unit/gerar-mes.test.ts`, `tests/int/gerar-mes.test.js`

**Interfaces:**
- Consumes: `escolherIdeias({ …, escolhidas })` (Task 2).
- Produces: corpo `{ estrategia, ideias?: string[] }`. Só na criadora: `ideias` vira `escolhidas` se for array de strings (máx. 60, o resto descartado); qualquer outro valor = `[]`. Nos outros ramos é ignorado.

- [ ] **Step 1: Testes unit:** criadora com `ideias: ['x2','x1']` → `salvar` recebe `ids` começando por `['x2','x1']`; turismo com `ideias` → `ids` igual ao de sem `ideias`; `ideias: 'lixo'` → igual a sem. **Int:** criadora gera dezembro com 3 escolhidas → os 3 `ideia_id` aparecem em posts do mês.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4:** PASS; `npx supabase functions deploy gerar-mes --yes`; `npm run test:int -- gerar-mes` → PASS.
- [ ] **Step 5: Commit** `feat(gerar-mes): ideias escolhidas pela criadora saem primeiro`.

### Task 4: Tela de escolha no quiz do mês

**Files:**
- Create: `app/src/cliente/escolhaIdeias.js`
- Modify: `app/src/cliente/perguntas.js` (bloco `itens`), `app/src/cliente/mes.js` (carregar a lista, guardar as marcadas no `ctx`, mandar `ideias` ao gerar), `app/src/textos.js`, `app/src/estilo.css`
- Test: `tests/unit/escolhaIdeias.test.js` (com `tests/unit/falsoDom.js`, como os outros testes de tela)

**Interfaces:**
- Consumes: RPC `ideias_do_meu_nicho` (Task 1), `vagasDeIdeias` (Task 2), corpo `ideias` do `gerar-mes` (Task 3).
- Produces: `montarEscolhaIdeias({ ideias, escolhidas: string[], vagas: { feed, stories }, anoMes, aoMudar }) → HTMLElement`; `ideiasDaTela(linhas, anoMes)` puro (tira as fora de época e agrupa por categoria na ordem em que aparecem).

- [ ] **Step 1: Testes.** (a) agrupa por categoria em `<details>` com o total no `<summary>`; (b) cada ideia é um checkbox com título e formato legível (Carrossel, Reels, Post de uma imagem, Story…); (c) ideia com `ultimo_uso` mostra "saiu em <mês abreviado>"; (d) ao chegar em `vagas.feed` marcadas de feed, as outras de feed ficam desabilitadas (stories conta à parte) e o contador diz "N escolhidas · cabem F no feed e S nos stories"; (e) desmarcar reabilita; (f) a ordem de `escolhidas` é a ordem dos cliques; (g) sem ideias (lista vazia), o bloco `itens` da criadora mostra as sugestões do `ramo.lib` como hoje; com ideias, não mostra.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3: Implementar.** Só quando `ramo.id === 'criadora'` e a RPC devolver linhas; erro na RPC = tela de hoje (registrar no console). Título da tela nesse caso: "Sobre o que você quer falar este mês?" (chave nova). As marcadas ficam em `ctx.ideiasEscolhidas` (sobrevivem ao Voltar e ao erro do Gerando). `telaGerando` manda `{ estrategia, ideias: ctx.ideiasEscolhidas }` só se houver alguma.
- [ ] **Step 4:** PASS; `npm test` → PASS; conferir no navegador (largura 390 e 1280) com a conta da criadora no pat-dev.
- [ ] **Step 5: Commit** `feat(app): criadora escolhe as ideias do mês no quiz` e push de `v2-etapa3`.
