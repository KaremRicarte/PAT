# Motivo da reprovação (Parte 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ao reprovar, o cliente diz o motivo (obrigatório); o PAT grava a reprovação com cópia do post, corrige conforme o motivo, e os textos/artes passam a ter sentido completo.

**Architecture:** Tabela nova `reprovacoes` (insert pelo próprio cliente com RLS). A janela de reprovar em `app/src/cliente/post.js` ganha o passo do motivo; as ações dependem do motivo (helpers puros em `app/src/cliente/reprovacao.js`). A função `trocar-post` aceita `motivo`/`detalhe` e os repassa ao prompt da IA. Regras de "mensagem completa" no prompt e nos modelos sem IA.

**Tech Stack:** JS puro + Vite (app), Supabase (Postgres/RLS, Edge Functions Deno/TS), Vitest (`npm test`, `npm run test:int` contra o pat-dev).

**Spec:** `docs/superpowers/specs/2026-12-11-pat-motivo-da-reprovacao-design.md`

## Global Constraints

- Motivos (chave → texto): `incompleta` → "Mensagem incompleta ou confusa"; `imagem` → "A imagem não combina com a mensagem"; `nicho` → "Assunto fora do meu nicho"; `outro` → "Outro motivo".
- Motivo obrigatório; `detalhe` opcional, só em `outro`, até 300 caracteres (corta espaços; vazio = null).
- Ações gravadas: `gerar`, `imagem`, `descartar`. Cancelar não grava nada.
- Todo texto de tela em `app/src/textos.js`; nada de texto solto no JS.
- Acessível: rádios com `<label>`, `fieldset`/`legend`, foco no 1º rádio ao abrir, `role="alert"` nos erros.
- Trocar imagem não consome troca de texto; conta de teste continua sem limite.
- Migração nova: `supabase/migrations/20261211000001_reprovacoes.sql`.

## Review Focus

- Cliente toca "Gerar outro" e a troca falha (sem conexão / limite): a reprovação já gravada não duplica ao tentar de novo → gravar só uma vez por abertura da janela (teste na Task 3).
- Motivo `imagem` num post sem foto possível (story/só texto, `opcoesDeFoto` vazio e sem `semFoto`) → mostra "Gerar outro" em vez de "Trocar imagem" (teste na Task 2).
- `detalhe` com 1000 caracteres ou só espaços → cortado em 300 / vira null, no cliente e no banco (`check`) (Tasks 1 e 2).
- `motivo` inválido no corpo da trocar-post (`"xpto"`, número) → ignorado, troca segue como antes, sem 400 (Task 4).
- Cliente tenta inserir reprovação de post de outro cliente → RLS recusa (Task 1).

---

### Task 1: Tabela `reprovacoes` com RLS

**Files:**
- Create: `supabase/migrations/20261211000001_reprovacoes.sql`
- Test: `tests/int/reprovacoes.test.js` (siga o padrão de `tests/int/negocio-rls.test.js` e `tests/int/ajuda.js`)

**Interfaces:**
- Produces: tabela `public.reprovacoes(id uuid pk default gen_random_uuid(), cliente_id uuid not null default auth.uid() references clientes(id) on delete cascade, post_id uuid references posts(id) on delete set null, motivo text not null check in ('incompleta','imagem','nicho','outro'), detalhe text check (detalhe is null or char_length(detalhe) <= 300), acao text not null check in ('gerar','imagem','descartar'), ramo text, nicho text, rede text, tipo text, formato text, pilar text, origem text, ideia_id text, titulo text, legenda text, foto_path text, produto_id uuid, criado_em timestamptz not null default now())`. Índices em `(cliente_id, criado_em)` e `(motivo)`.

- [ ] **Step 1: Testes de integração que falham**
  - `cliente insere reprovação do próprio post` → insert ok, select devolve 1 linha com `cliente_id = uid`.
  - `cliente não insere reprovação de post de outro cliente` → erro RLS.
  - `cliente não insere com cliente_id de outro` → erro.
  - `cliente não lê reprovações de outro cliente` → select vazio.
  - `admin lê todas` → vê as duas.
  - `detalhe com 301 caracteres é recusado` e `motivo 'xpto' é recusado`.
  - `cliente não altera nem apaga` → update/delete afetam 0 linhas.
- [ ] **Step 2: Rodar** `npm run test:int -- tests/int/reprovacoes.test.js` → FAIL (tabela não existe).
- [ ] **Step 3: Migração.** RLS no padrão de `20261202000001_banco_de_ideias.sql`: `revoke all ... from anon, authenticated; grant select, insert on ... to authenticated;` policy insert `with check (cliente_id = (select auth.uid()) and (post_id is null or exists (select 1 from posts p join meses m on m.id = p.mes_id where p.id = post_id and m.cliente_id = (select auth.uid()))))`; policy select `using (cliente_id = (select auth.uid()) or (select public.is_admin()))`.
- [ ] **Step 4: Aplicar no pat-dev e rodar** o teste → PASS.
- [ ] **Step 5: Commit** `feat: tabela reprovacoes (motivo da reprovação)`.

### Task 2: Regras puras da reprovação (app)

**Files:**
- Create: `app/src/cliente/reprovacao.js`
- Modify: `app/src/cliente/acoesPost.js` (`gerarOutro`)
- Test: `tests/unit/reprovacao.test.js`

**Interfaces:**
- Produces:
  - `MOTIVOS: readonly ['incompleta','imagem','nicho','outro']`
  - `limparDetalhe(texto: string|null|undefined): string|null` — trim, corta em 300, vazio → null.
  - `acoesDoMotivo(motivo: string, { podeTrocarImagem: boolean }): ('gerar'|'imagem'|'descartar')[]` — `imagem` + podeTrocarImagem → `['imagem','descartar']`; senão `['gerar','descartar']`.
  - `linhaDaReprovacao(post, { motivo, detalhe, acao, ramo, nicho }): object` — colunas da Task 1 (sem `id`, `cliente_id`, `criado_em`); `post_id: post.id`; `detalhe` só quando `motivo === 'outro'` (via `limparDetalhe`).
  - `gravarReprovacao({ supabase, linha }): Promise<{ ok: true } | { erro: string }>` — `insert` em `reprovacoes`; erro → `{ erro: t('erro.conexao') }`, com `console.error`.
  - `gerarOutro({ supabase, post, motivo?, detalhe? })` — o corpo enviado passa a ser `{ post_id, motivo, detalhe }` (só as chaves presentes).
- Consumes: `opcoesDeFoto` de `trocarFoto.js` (quem chama calcula `podeTrocarImagem = fotos.length > 0 || semFoto`).

- [ ] **Step 1: Testes que falham**
  - `acoesDoMotivo('imagem', { podeTrocarImagem: true })` → `['imagem','descartar']`; `{ podeTrocarImagem: false }` → `['gerar','descartar']`; `'incompleta'`, `'nicho'`, `'outro'` → `['gerar','descartar']`.
  - `limparDetalhe('  ')` → `null`; `limparDetalhe('a'.repeat(1000)).length` → `300`; `limparDetalhe(' oi ')` → `'oi'`.
  - `linhaDaReprovacao(post, { motivo: 'incompleta', detalhe: 'x', acao: 'gerar', ramo: 'criadora', nicho: 'autoestima' })` → `detalhe: null`, `titulo/legenda/rede/tipo/formato/pilar/origem/ideia_id/foto_path/produto_id` copiados do post.
  - `gerarOutro` com motivo envia `{ post_id, motivo: 'nicho' }` (mock de `invocar`, como nos testes de `acoesPost` existentes).
- [ ] **Step 2: Rodar** `npx vitest run tests/unit/reprovacao.test.js` → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar** → PASS; `npm test` inteiro verde.
- [ ] **Step 5: Commit** `feat: regras da reprovação com motivo`.

### Task 3: Janela de reprovar com o motivo

**Files:**
- Modify: `app/src/cliente/post.js:436-492` (`abrirReprovar`)
- Modify: `app/src/textos.js` (perto de `reprovar.*`, linha ~506)
- Modify: `app/src/estilo.css` (só se precisar de espaçamento dos rádios)
- Test: `tests/unit/post-reprovar.test.js` (jsdom, como os testes de tela existentes; se não houver padrão de tela, testar a função de montagem extraída)

**Interfaces:**
- Consumes: tudo da Task 2; `abrirTrocaDeFoto` (já usado em `post.js:365` como `trocarImagem`).
- Textos novos (exatos):
  - `reprovar.titulo`: "Por que este post não serve?"
  - `reprovar.motivo.incompleta`: "Mensagem incompleta ou confusa"
  - `reprovar.motivo.imagem`: "A imagem não combina com a mensagem"
  - `reprovar.motivo.nicho`: "Assunto fora do meu nicho"
  - `reprovar.motivo.outro`: "Outro motivo"
  - `reprovar.detalhe`: "Conte o que não serviu (opcional)"
  - `reprovar.escolha`: "Escolha um motivo para continuar."
  - `reprovar.imagem`: "Trocar imagem"
  - `reprovar.imagem.dica`: "Escolhe outra foto para este post. Não gasta troca."
  - mantém `reprovar.gerar`, `reprovar.descartar`, dicas e `reprovar.cancelar`.

Comportamento:
1. Abre com o título, um `fieldset` com 4 rádios (legend = título, visualmente o h2), o campo `textarea maxlength=300` que só aparece com `outro`, e os botões das ações.
2. Os botões das ações ficam `disabled` até escolher um motivo; ao trocar de motivo, os botões mostrados seguem `acoesDoMotivo`.
3. Ao tocar numa ação: grava a reprovação **uma vez por abertura** (guarda um `gravada` booleano; um erro na gravação não impede a ação, só vai para `console.error`), depois executa:
   - `gerar` → `gerarOutro({ supabase, post, motivo, detalhe })` (fluxo atual de espera/erro);
   - `imagem` → fecha a janela e chama `trocarImagem()`;
   - `descartar` → fluxo atual.

- [ ] **Step 1: Testes que falham**
  - abrir → 4 rádios; botões de ação desabilitados.
  - escolher `imagem` num post com foto → botões "Trocar imagem" e "Só descartar"; sem foto possível → "Gerar outro" e "Só descartar".
  - escolher `outro` → textarea visível; os outros → escondida.
  - tocar "Gerar outro" duas vezes com a 1ª falhando (mock `{ erro: t('erro.conexao') }`) → `insert` em reprovacoes chamado 1 vez; `invocar` chamado 2 vezes com `motivo`.
  - Cancelar → nenhum insert.
- [ ] **Step 2: Rodar** → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar** → PASS; `npm test` verde; `npm run build` sem erro.
- [ ] **Step 5: Commit** `feat: janela de reprovar pergunta o motivo`.

### Task 4: trocar-post usa o motivo

**Files:**
- Modify: `supabase/functions/trocar-post/acoes.ts`
- Modify: `supabase/functions/_shared/ia/naHora.ts` (`escreverNaHora` aceita `motivo`)
- Modify: `supabase/functions/_shared/ia/entrada.ts` / `escrever.ts` (`EntradaPost.motivo?: string | null`, linha no prompt)
- Test: `tests/unit/trocar-post.test.ts`, `tests/unit/ia-escrever.test.ts`

**Interfaces:**
- Produces:
  - `lerMotivo(entrada: unknown): { motivo: Motivo, detalhe: string | null } | null` em `trocar-post/acoes.ts` (`Motivo = 'incompleta'|'imagem'|'nicho'|'outro'`; inválido → null; detalhe só em `outro`, trim, ≤300).
  - `textoDoMotivo(m: { motivo, detalhe }): string` — frase para a IA:
    - incompleta: "O cliente reprovou o texto anterior porque a mensagem ficou incompleta ou confusa: o título e o gancho precisam ter sentido completo sozinhos (a afirmação e o porquê)."
    - imagem: "O cliente reprovou o post anterior porque a imagem não combinava com a mensagem: escreva um texto que combine com a foto deste post."
    - nicho: "O cliente reprovou o post anterior porque o assunto estava fora do nicho do perfil: escolha um ângulo claramente dentro do nicho."
    - outro: "O cliente reprovou o post anterior. Comentário dele: \"{detalhe}\"" (sem detalhe: "O cliente reprovou o post anterior sem dizer o motivo.")
  - `EntradaPost.motivo` → no prompt, após o bloco `evitar`: `'', '# Por que o cliente reprovou o post anterior', motivo`.
- Mudanças em `trocarPostDoCliente`:
  - passa `evitar: post.titulo` (título que foi reprovado) e `motivo: textoDoMotivo(...)` para `escreverNaHora` quando houver motivo;
  - motivo `nicho` com `post.ideia_id` → `evitar.ideias` inclui o `post.ideia_id` atual (mesmo sem ideias do mês, `evitar.ideias = [post.ideia_id]`).
  - `deps.post` passa a ler `titulo` também (atualizar `index.ts` select e o tipo `PostDoMes`).

- [ ] **Step 1: Testes que falham**
  - `lerMotivo({ post_id, motivo: 'xpto' })` → `null`; `lerMotivo({ motivo: 3 })` → `null`; `lerMotivo({ motivo: 'outro', detalhe: ' ' })` → `{ motivo: 'outro', detalhe: null }`; `lerMotivo({ motivo: 'nicho', detalhe: 'x' })` → `detalhe: null`.
  - troca com `motivo: 'incompleta'` → o `chamar` mockado recebe prompt contendo "# Por que o cliente reprovou o post anterior" e "sentido completo".
  - troca com `motivo: 'xpto'` → status 200, prompt sem esse bloco.
  - troca com `motivo: 'nicho'` num post com `ideia_id: 'criadora-autoestima-004'` → o novo post não tem esse `ideia_id`.
- [ ] **Step 2: Rodar** `npx vitest run tests/unit/trocar-post.test.ts tests/unit/ia-escrever.test.ts` → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar** → PASS; `npm test` verde.
- [ ] **Step 5: Publicar** `trocar-post` no pat-dev e rodar `npm run test:int -- tests/int/trocar-post.test.js` → PASS.
- [ ] **Step 6: Commit** `feat: trocar-post corrige conforme o motivo da reprovação`.

### Task 5: "Mensagem completa" no prompt da IA

**Files:**
- Modify: `supabase/functions/_shared/ia/escrever.ts` (regras fixas do prompt — onde ficam as regras gerais de escrita; e o bloco `if (l.tipo === 'stories')` em ~linha 216)
- Test: `tests/unit/ia-escrever.test.ts`

Textos exatos:
- Regra geral (todo post): "Cada post precisa fazer sentido sozinho: quem vê só a arte entende a mensagem inteira. Se o título é uma afirmação, o gancho diz o porquê ou o que muda com isso; nunca deixe uma afirmação solta que gere a pergunta \"por quê?\"."
- Stories (acrescentar ao fim da linha atual): " A pergunta nomeia o assunto (nada de \"esse assunto\", \"isso\" ou \"este tema\" sem dizer qual)."
- Checagem nova em `montar` para stories: título que contém `/\b(esse|este) (assunto|tema)\b|\bisso\b/i` sem outro substantivo → problema `'a pergunta do story não diz qual é o assunto'`. Implementação simples: recusar se casar `/^(esse|este) (assunto|tema)\b/i` ou `/^isso\b/i` no início do título.

- [ ] **Step 1: Testes que falham** — prompt de qualquer post contém "precisa fazer sentido sozinho"; prompt de stories contém "A pergunta nomeia o assunto"; resposta da IA com título "Esse assunto faz sentido para você?" num story gera nova tentativa (o `chamar` mock é chamado 2 vezes).
- [ ] **Step 2: Rodar** → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar** → PASS; `npm test` verde.
- [ ] **Step 5: Publicar** `melhorar-posts`, `trocar-post`, `reescrever-post`, `refazer-posts` no pat-dev (todas usam `escrever.ts`).
- [ ] **Step 6: Commit** `feat: IA escreve posts com sentido completo`.

### Task 6: Posts sem IA com sentido completo

**Files:**
- Modify: `supabase/functions/_shared/modelos/gerar.ts:261-268` (`enqueteDoTema`)
- Modify: `app/src/artes/modelos/vagas.js` (`legenda`)
- Modify: `app/src/artes/modelos/catalogo.js` (marca `apoio: true`) e `app/src/artes/modelos/escolha.js` (filtro)
- Test: `tests/unit/gerar.test.ts` (ou o arquivo de testes de `gerar.ts` existente), `tests/unit/vagas.test.js`, `tests/unit/escolha.test.js` (use os existentes)

Regras:
1. **Stories sem pergunta própria:** no lugar de `'Esse assunto faz sentido para você?'`, `perguntaDoTema(titulo)`: `"${t}": faz sentido para você?` onde `t` = título sem pontuação final; se passar de 90 caracteres, `t` é cortado na última palavra inteira que caiba, com "…" antes das aspas de fechamento.
2. **Frase de apoio da arte (`v.legenda`):** se o título não termina com `?`, a legenda junta o gancho e a 1ª frase do meio (`legendaDe` recebe `[gancho, meio].join(' ')`), respeitando os 120 caracteres atuais (não corta frase no meio; se só o gancho couber, fica só ele). Título com `?`: como hoje (só gancho).
3. **Escolha do modelo:** post de feed em arte única (`tipo` não é stories/vídeo, `formato === 'arte'`), título sem `?` e com `v.legenda` → só modelos com `apoio: true`. Marque `apoio: true` nos modelos cujo desenho mostra `v.legenda` (hoje: os de `vagas` com `'legenda'` — m16, m31 — e os que desenham `v.legenda` em `capas.js:69`, `capas.js:238`, `capas2.js:290`; confira lendo cada um). Sem candidato → `null` (a família de hoje, que já mostra o gancho como apoio em `desenho.js:604`).

- [ ] **Step 1: Testes que falham**
  - `perguntaDoTema('Você não precisa merecer o descanso')` → `'"Você não precisa merecer o descanso": faz sentido para você?'`; com título de 120 caracteres → resultado ≤ 90 caracteres, termina com `…": faz sentido para você?`.
  - mês gerado com ideia de stories sem `enquete` → nenhuma pergunta igual a `'Esse assunto faz sentido para você?'`.
  - `vagasDoPost({ titulo: 'Você não precisa merecer o descanso', gancho: 'Você não precisa terminar tudo para ter direito de parar.', meio: 'Descanso não é prêmio por produtividade. É necessidade de quem é gente.' }).legenda` → `'Você não precisa terminar tudo para ter direito de parar. Descanso não é prêmio por produtividade.'`.
  - mesmo com título `'Você se cobra até para descansar?'` → legenda só com o gancho.
  - escolha para post de arte única com título afirmativo → modelo escolhido tem `apoio: true` ou é `null`; carrossel → sem esse filtro.
- [ ] **Step 2: Rodar** → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar** → PASS; `npm test` verde; `npm run build` ok.
- [ ] **Step 5: Publicar** `gerar-mes`, `refazer-posts`, `trocar-estrategia`, `trocar-post` no pat-dev (usam `gerar.ts`).
- [ ] **Step 6: Commit** `fix: posts sem IA com sentido completo (stories e arte única)`.
