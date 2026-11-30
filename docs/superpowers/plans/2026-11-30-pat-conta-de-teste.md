# Conta de teste – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Uma chave "Conta de teste" por cliente (só no painel): ligada, a IA e as trocas não têm limite e o app mostra "Recomeçar o mês"; o painel mostra o uso da IA do mês.

**Architecture:** Coluna `clientes.teste`. Os contadores do servidor (`uso_ia_no_mes`, `uso_ia_geradas_no_mes`) devolvem 0 para conta de teste, então todas as funções que já checam limite passam a liberar sem mudar o código delas. A troca (limite de 10 por mês) checa `cliente.teste` em `trocarPostDoCliente`. "Recomeçar o mês" é uma RPC `security definer` que confere `teste` antes de apagar. O painel lê `uso_ia` direto (o admin já tem select) e agrega no navegador.

**Tech Stack:** Supabase (Postgres, Edge Functions em Deno/TS), app em JS puro + Vite, Vitest (unit e `test:int`).

**Spec:** `docs/superpowers/specs/2026-11-30-pat-conta-de-teste-design.md`

## Global Constraints

- Branch `v2-etapa3`. Projeto Supabase `pat-dev` (CLI v3: `--remote --yes`). `test:int` rodar arquivo por arquivo.
- Só o admin altera `clientes.teste` (política `clientes_admin_altera`, já a única de update em `clientes`).
- Chave desligada = comportamento idêntico ao de hoje.
- O uso continua sendo registrado em `uso_ia` também nas contas de teste.
- Textos novos em PT e ES em `app/src/textos.js`. Visual: tema claro atual; verde só em pílula/sublinhado, nunca como cor de letra.

## Review Focus

- Cliente comum chamando `recomecar_mes` direto pela API → recusa, nada apagado (teste em Task 1).
- Cliente tentando `update clientes set teste = true` em si mesmo → sem efeito (teste em Task 1).
- `recomecar_mes` com mês inexistente ou de outro cliente → não apaga nada de ninguém (teste em Task 1).
- Desligar a chave no meio do mês → o limite volta a contar todo o uso real do mês (o registro nunca parou) (teste em Task 1).
- Admin com cliente sem nenhum uso no mês → coluna mostra 0, sem erro (teste em Task 3).

---

### Task 1: Banco – coluna `teste`, contadores e `recomecar_mes`

**Files:**
- Create: `supabase/migrations/20261130000001_conta_de_teste.sql`
- Test: `tests/int/conta-teste.test.js` (seguir o padrão de `tests/int/rls.test.js` / `ajuda.js`)

**Interfaces:**
- Produces: `clientes.teste boolean not null default false`; `uso_ia_no_mes(uuid)` e `uso_ia_geradas_no_mes(uuid)` devolvem 0 quando o cliente é de teste; `public.recomecar_mes(p_ano_mes text) returns boolean` (true = apagou), executável por `authenticated`, usa `auth.uid()`.

- [ ] **Step 1: Testes de integração (falham)** em `tests/int/conta-teste.test.js`:
  - `cliente não liga a própria chave`: cliente logado faz update `teste=true` em si → linha continua `teste=false`.
  - `contador zera para conta de teste`: com 3 linhas em `uso_ia` do cliente no mês, `uso_ia_no_mes` = 3; admin liga `teste` → 0; desliga → 3 de novo.
  - `recomecar_mes recusa conta comum`: cliente com `teste=false` e um mês → RPC devolve false (ou erro) e o mês continua.
  - `recomecar_mes apaga só o próprio mês`: cliente de teste com mês `2026-12` e posts; outro cliente de teste com `2026-12` → RPC do primeiro devolve true, os posts dele somem (cascade), o mês do outro continua.
  - `recomecar_mes com mês inexistente`: devolve false, nada muda.
- [ ] **Step 2:** `npx vitest run --config vitest.int.config.js tests/int/conta-teste.test.js` → FAIL (coluna/função não existem).
- [ ] **Step 3: Migração.** `alter table clientes add column teste ...`; `create or replace` das duas funções de contagem com `where ... and not coalesce((select teste from public.clientes where id = p_cliente), false)` (mesma `set search_path = ''`, mesmos revoke/grant). `recomecar_mes`: `security definer`, `set search_path = ''`, apaga de `public.meses` onde `cliente_id = auth.uid() and ano_mes = p_ano_mes` e existe cliente `id = auth.uid() and teste and situacao = 'ativo'`; devolve `found`. `revoke ... from public, anon; grant execute ... to authenticated`.
- [ ] **Step 4:** `npx supabase db push --remote --yes` (sessão principal) e rodar o teste → PASS.
- [ ] **Step 5:** Commit `feat(banco): conta de teste – coluna, contadores sem limite e recomecar_mes`.

### Task 2: Trocas sem limite na conta de teste

**Files:**
- Modify: `supabase/functions/trocar-post/acoes.ts:47-57` (tipo do `cliente` ganha `teste?: boolean`)
- Modify: `supabase/functions/trocar-post/index.ts:45` (select inclui `teste`)
- Modify: `app/src/cliente/main.js:31` (select inclui `teste`), `app/src/cliente/acoesPost.js:46-48`, `app/src/cliente/post.js:418`
- Test: `tests/unit/trocar-post.test.ts`, `tests/unit/acoesPost.test.js`

**Interfaces:**
- Consumes: `clientes.teste` (Task 1).
- Produces: `trocasRestantes(posts, { teste }): number` em `acoesPost.js` — `teste` → sempre `LIMITE_TROCAS`; senão `max(0, LIMITE_TROCAS - trocasDoMes(posts))`. `ctx.cliente.teste` disponível no app.

- [ ] **Step 1: Testes (falham):**
  - `trocar-post.test.ts`: `conta de teste troca além do limite` — `cliente.teste=true`, `trocasDoMes` → 10 → não devolve 429. E o caso existente com `teste` ausente continua 429.
  - `acoesPost.test.js`: `trocasRestantes` → `([{trocas:10}], {teste:false}) === 0`, `([{trocas:10}], {teste:true}) === 10`, `([{trocas:3}], {}) === 7`.
- [ ] **Step 2:** `npx vitest run tests/unit/trocar-post.test.ts tests/unit/acoesPost.test.js` → FAIL.
- [ ] **Step 3:** Implementar; em `post.js:418` usar `trocasRestantes(ctx.posts ?? [post], { teste: ctx.cliente?.teste })`.
- [ ] **Step 4:** Mesmos testes → PASS; `npm test` inteiro verde.
- [ ] **Step 5:** Commit `feat: conta de teste troca posts sem limite`.

### Task 3: Painel – chave, etiqueta TESTE e uso da IA do mês

**Files:**
- Create: `app/src/admin/uso.js`
- Modify: `app/src/admin/dados.js` (select inclui `teste`; novas `definirTeste`, `carregarUsoDoMes`), `app/src/admin/telas.js:152-230` (coluna "Teste", coluna "IA no mês", totais acima da tabela), `app/src/textos.js`
- Test: `tests/unit/admin-uso.test.js`

**Interfaces:**
- Produces:
  - `definirTeste(id: string, teste: boolean): Promise<{ok: boolean, erro?: string}>` (mesmo formato de `definirFrequencia`).
  - `carregarUsoDoMes(): Promise<Array<{cliente_id: string|null, custo_usd: number|string|null}>>` — `uso_ia` com `criado_em >=` 1º dia do mês corrente em São Paulo (`-03:00`).
  - `resumoDoUso(linhas, clientes): { porCliente: Map<string, {usos: number, usd: number}>, reais: {usos, usd}, testes: {usos, usd} }` — `cliente_id` nulo (banco de imagens) fica fora dos dois totais; `custo_usd` vem como string do Postgres.

- [ ] **Step 1: Teste (falha)** `admin-uso.test.js`:
  - 2 linhas do cliente A (`teste:false`, custos `'0.05'` e `0.10`), 1 do B (`teste:true`, `0.20`), 1 com `cliente_id:null` → `porCliente.get('A')` = `{usos:2, usd:0.15}` (toBeCloseTo), `reais` = `{usos:2,...}`, `testes` = `{usos:1, usd:0.2}`.
  - cliente C sem linhas → `porCliente.get('C')` = `{usos:0, usd:0}`.
  - `t('admin.teste')` = `'Conta de teste'`, `t('admin.teste.etiqueta')` = `'TESTE'`.
- [ ] **Step 2:** `npx vitest run tests/unit/admin-uso.test.js` → FAIL.
- [ ] **Step 3:** Implementar `uso.js` e as funções de `dados.js`. Em `telas.js`: caixinha "Conta de teste" por cliente (com `confirm` igual à frequência; ao ligar/desligar recarrega a lista) e a pílula **TESTE** junto do nome; coluna "IA no mês" no formato `N usos · US$ 0,00`; acima da tabela, `Clientes: N usos · US$ X — Testes: N usos · US$ Y`. Erro ao carregar o uso não quebra o painel (mostra "—").
- [ ] **Step 4:** Teste → PASS; `npm test` verde.
- [ ] **Step 5:** Commit `feat(admin): chave Conta de teste e uso da IA do mês`.

### Task 4: App – "Recomeçar o mês" no cartão Este mês

**Files:**
- Modify: `app/src/cliente/esteMes.js:22-36`, `app/src/textos.js`
- Test: `tests/unit/esteMes.test.js`

**Interfaces:**
- Consumes: `recomecar_mes(p_ano_mes)` (Task 1), `ctx.cliente.teste` (Task 2).
- Produces: botão só quando `ctx.cliente.teste === true`.

- [ ] **Step 1: Teste (falha)** em `esteMes.test.js`: textos `t('este.recomecar')` = `'Recomeçar o mês'`, `t('este.recomecar.confirma', { mes: 'dezembro' })` = `'Apagar os posts de dezembro e gerar de novo? Suas fotos, itens e Meu negócio continuam.'`; e, se o ambiente de teste renderiza DOM (ver `tela.test.js`), `cartaoEsteMes` com `teste:false` não tem o botão e com `teste:true` tem.
- [ ] **Step 2:** `npx vitest run tests/unit/esteMes.test.js` → FAIL.
- [ ] **Step 3:** Botão secundário no fim do cartão; `confirm` com o texto acima; chama `supabase.rpc('recomecar_mes', { p_ano_mes: mes.ano_mes })`; `true` → recarrega o app (`location.reload()` serve); `false`/erro → mensagem `t('este.recomecar.erro')` = `'Não deu para recomeçar o mês. Tente de novo.'`. ES equivalente.
- [ ] **Step 4:** Teste → PASS; `npm test` e `npm run build` verdes.
- [ ] **Step 5:** Commit `feat: conta de teste pode recomeçar o mês`.

### Task 5: Publicar e preparar as contas (sessão principal)

- [ ] `npx supabase functions deploy trocar-post --project-ref bvliykfmrgbrqimmdria`.
- [ ] `git -c http.sslBackend=schannel push origin v2-etapa3` (Cloudflare publica sozinho).
- [ ] Ligar `teste=true` em thiago.malibu@gmail.com e edna.lucia@gmail.com (via service role).
- [ ] Re-enfileirar do Thiago: `ia_estado='fila'` onde `ia_estado='desistiu' and origem='modelo' and estado in ('gerado','reprovado') and postado_em is null and data >= current_date`; conferir que a fila anda (`ia_estado` virando `pronto`).
