# Perfil de criadora de conteúdo – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Um ramo `criadora` (Criadora de conteúdo) com nicho digitado pela usuária, banco de ideias por nicho e a chave "Usar o texto das ideias como está".

**Architecture:** `criadora` é mais um ramo do registro (`ramos/index.ts`), `textOnly` e `noPromo`. O nicho digitado fica em `negocios.nicho` e substitui `ramo.assunto` onde o assunto do perfil aparece (gerador, IA, fecho). As ideias da criadora ficam em `ideias` com `ramo = 'criadora'` e `nicho` normalizado. A chave é `clientes.ideias_sem_ia`, escrita só pelo admin, lida pelo melhorar-posts.

**Tech Stack:** JS puro (app em `app/src`), Supabase (Postgres + Edge Functions em Deno/TypeScript), Vitest (`npm test`; integração `npm run test:int`).

**Spec:** `docs/superpowers/specs/2026-12-02-pat-perfil-criadora-design.md`

Branch: `v2-etapa3` (a branch de trabalho de sempre). Push com `git -c http.sslBackend=schannel push`.

## Global Constraints

- Nada do perfil da Karem no código: nem "Floresça por Você", nem "@floresca.voce", nem `#5B3A8C`/`#F3EEFA`, nem "autoestima feminina" fora de testes.
- Clientes dos outros ramos não veem nenhuma mudança: sem pergunta do nicho, mesmas estratégias, mesmos textos, mesmo banco de ideias do Turismo.
- Ramo `criadora`: id `criadora`, nome `Criadora de conteúdo`, `textOnly: true`, `noPromo: true`, `itens: 'Temas'`, `itemOne: 'tema'`, `itensQ: 'Sobre quais temas você quer falar este mês?'`.
- Criadora nunca recebe texto de venda: sem preço, promoção, "agende", "agendar", "orçamento", "fale com nossa equipe", "WhatsApp" no texto de modelo.
- Criadora só tem a estratégia `crescer`.
- Pergunta do nicho: título `Sobre o que é o seu perfil?`, texto livre obrigatório, 2 a 60 caracteres, só no ramo `criadora`.
- Nicho normalizado = sem acento, minúsculas, espaços nas pontas removidos e espaços repetidos viram um só.
- A chave: coluna `clientes.ideias_sem_ia boolean not null default false`, rótulo no painel `Usar o texto das ideias como está`; ligada, só a geração do mês (melhorar-posts) pula posts com `ideia_id`. Reescrever, Gerar outro e Refazer continuam com IA.
- Sem cota de IA o mês da criadora continua saindo (modelos do ramo + ideias).
- Commits em português, terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- NÃO rodar `tests/int/cota-ia.test.js` (mexe em dados do pat-dev). Migrações: `supabase db push --remote --yes` (CLI v3), só no pat-dev, pelo controlador.

## Review Focus

1. Nicho digitado com acento/maiúscula/espaço extra ("Autoestima  Feminina ") tem de achar as ideias gravadas como "autoestima feminina" (teste na Task 3).
2. Criadora com nicho vazio (cadastro antigo, ou ramo trocado no painel depois do cadastro) ao gerar o mês: erro amigável, não 500 (teste na Task 2).
3. Cliente Beleza/Turismo: o quiz do negócio não mostra a pergunta do nicho e o quiz do mês mostra as 4 estratégias de antes (teste na Task 4).
4. Chave ligada num mês com posts de ideia e posts sem ideia: só os de ideia pulam a IA; os outros continuam sendo escritos (teste na Task 6).
5. Texto da IA para a criadora com "agende"/preço: barrado pela validação, como nos ramos noPromo (teste na Task 5).

---

### Task 1: Banco – nicho, chave e ideias por nicho

**Files:**
- Create: `supabase/migrations/20261202000002_perfil_criadora.sql`
- Test: `tests/int/criadora.test.js`

**Interfaces:**
- Produces: `negocios.nicho text null check (nicho is null or char_length(btrim(nicho)) between 2 and 60)`; `clientes.ideias_sem_ia boolean not null default false` (o cliente não consegue mudar: mesmo esquema de proteção da coluna `teste`, ver `20261130000001_conta_de_teste.sql`); `ideias.nicho text null` + índice `(ramo, nicho, ativa)`. O select do cliente e do painel passa a poder ler `nicho` e `ideias_sem_ia`.

- [ ] **Step 1:** Teste de integração `criadora.test.js`: (a) cliente grava `negocios.nicho = 'Autoestima feminina'` e lê de volta; (b) nicho de 1 caractere e de 61 é recusado; (c) cliente tenta `update clientes set ideias_sem_ia = true` no próprio registro e a coluna continua `false`; (d) admin (service role) liga e lê `true`. Limpar o que criar.
- [ ] **Step 2:** Rodar `npx vitest run --config vitest.int.config.js tests/int/criadora.test.js` → FAIL (coluna não existe). *(o controlador aplica a migração no pat-dev; o implementador escreve o SQL e o teste)*
- [ ] **Step 3:** Escrever a migração.
- [ ] **Step 4:** Controlador: `supabase db push --remote --yes`; rodar o teste → PASS.
- [ ] **Step 5:** Commit `feat(criadora): nicho, chave das ideias e ideias por nicho no banco`.

### Task 2: Ramo criadora e o nicho no gerador

**Files:**
- Create: `supabase/functions/_shared/modelos/ramos/criadora.ts`
- Modify: `supabase/functions/_shared/modelos/ramos/index.ts` (registro + `assuntoDoPerfil`), `supabase/functions/_shared/modelos/gerar.ts` (o "Siga ... sobre ..." e onde mais `ramo.assunto` entra no texto), `supabase/functions/gerar-mes/acoes.ts` + `index.ts` (ler `negocios.nicho`; criadora sem nicho → 400)
- Test: `tests/unit/ramos.test.ts`, `tests/unit/gerar.test.ts`, `tests/unit/gerar-mes.test.ts`

**Interfaces:**
- Produces: `assuntoDoPerfil(ramo: Ramo, negocio: { nicho?: string | null }): string` em `ramos/index.ts` → `negocio.nicho.trim()` quando `ramo.id === 'criadora'` e há nicho; senão `ramo.assunto`. O tipo do negócio no pacote de geração ganha `nicho?: string | null`.
- Produces: gerar-mes responde `400 'Responda "Sobre o que é o seu perfil?" em Meu negócio antes de gerar o mês.'` quando o ramo é criadora e o nicho está vazio.

- [ ] **Step 1:** Testes:
  - `ramos.test.ts`: o ramo `criadora` passa nos testes estruturais que já rodam para todos os ramos; tem os valores do Global Constraints; nenhum texto de modelo (`lib`, `aprox`, `gen`, `convite`, `tags`) casa com `/agend|whats|orçament|promo|desconto|R\$|nossa equipe|serviço/i`.
  - `gerar.test.ts`: `gerarMes` com ramo `criadora`, estratégia `crescer`, negócio `{ nicho: 'Autoestima feminina', insta: '@perfil.teste', ... }` e dois temas sem preço → `validarPost` sem problemas em todos os posts; nenhuma legenda com "R$"; a frase "Siga @perfil.teste para mais conteúdo sobre autoestima feminina." aparece onde hoje aparece a do ramo; os demais ramos seguem iguais (o teste "deslocamento 0"/ETAPA2 existente continua passando).
  - `gerar-mes.test.ts`: criadora com `nicho: null` → 400 com a mensagem acima; criadora com nicho → 200.
- [ ] **Step 2:** `npx vitest run tests/unit/ramos.test.ts tests/unit/gerar.test.ts tests/unit/gerar-mes.test.ts` → FAIL.
- [ ] **Step 3:** Escrever `criadora.ts` (modelo: `psicologia.ts`). Textos de criadora de conteúdo que servem para qualquer nicho: o "item" é um tema (ex.: demonstração = "explicar o tema na prática, com um exemplo do dia a dia", nunca "mostrar o serviço passo a passo"); `convite` nos três tons chama para salvar/enviar/comentar/seguir; `quem: 'quem te segue'`; `cores` neutras (escolha do implementador, contraste ≥ 4,5 entre cor1 e cor2); `lib` pode ficar vazia ou com poucos temas gerais (sugestões do quiz). Registrar no índice e escrever `assuntoDoPerfil`; usar no gerar.ts.
- [ ] **Step 4:** Mesmos testes → PASS; `npm test` → tudo PASS.
- [ ] **Step 5:** Commit `feat(criadora): ramo Criadora de conteúdo com o nicho digitado`.

### Task 3: Ideias por nicho

**Files:**
- Modify: `supabase/functions/_shared/modelos/ideias.ts` (`normalizarNicho`, `lerIdeia` aceita `nicho`), `supabase/functions/gerar-mes/acoes.ts` + `index.ts` (`deps.ideias(ramo, nicho)`), `scripts/carregar-ideias.mjs` (grava `nicho` normalizado)
- Test: `tests/unit/ideias.test.ts`, `tests/unit/gerar-mes.test.ts`

**Interfaces:**
- Consumes: `ideias.nicho` (Task 1), `negocio.nicho` (Task 2).
- Produces: `normalizarNicho(s: string | null | undefined): string | null` (vazio → `null`); `deps.ideias: (ramo: string, nicho: string | null) => Promise<unknown[]>`: ramo `criadora` → `.eq('ramo','criadora').eq('nicho', nicho).eq('ativa', true)`, e `[]` quando `nicho` é null; outros ramos → como hoje (ignora nicho).

- [ ] **Step 1:** Testes: `normalizarNicho('  Autoestima   Feminina ')` → `'autoestima feminina'`; `normalizarNicho('Autoestima Femínina')` → `'autoestima feminina'`; `normalizarNicho('  ')` → `null`; `lerIdeia` com `nicho` não perde o campo; gerar-mes de criadora chama `deps.ideias('criadora', 'autoestima feminina')` quando o negócio tem `'Autoestima  Feminina'`; gerar-mes de turismo continua chamando com o ramo e as ideias de antes.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar. No `carregar-ideias.mjs`, o arquivo `supabase/ideias/<arquivo>.json` pode trazer `"nicho"` em cada ideia; o script normaliza antes do upsert e continua sem mexer em `ativa` de linhas existentes.
- [ ] **Step 4:** Rodar → PASS; `npm test` → PASS.
- [ ] **Step 5:** Commit `feat(criadora): ideias pelo nicho digitado`.

### Task 4: App – pergunta do nicho, temas e só "Crescer o perfil"

**Files:**
- Modify: `app/src/cliente/perguntas.js` (pergunta `nicho`), o lugar que monta a lista de perguntas do cadastro e de Meu negócio (`app/src/cliente/meuNegocio.js` e quem chama `telaPassos` para o cadastro), `app/src/cliente/negocio.js` (ler/gravar `nicho`), `app/src/cliente/mes.js` (estratégias), `app/src/artes/fecho.js` (Siga com o nicho), `app/src/textos.js`
- Test: `tests/unit/perguntas.test.js`, `tests/unit/meuNegocio.test.js`, `tests/unit/negocio.test.js`, `tests/unit/mes.test.js`, `tests/unit/fecho.test.js`

**Interfaces:**
- Consumes: `negocios.nicho` (Task 1); ramo `criadora` (Task 2).
- Produces: `estado.nicho` no estado do negócio; `estrategiasDoRamo(ramo): string[]` em `mes.js` → `['crescer']` para criadora, a lista de hoje para os outros; `fraseDoFecho(post, ramoId, insta, nicho?)` usa "mais conteúdo sobre <nicho>" na linha Siga da criadora.

- [ ] **Step 1:** Testes: perguntas do cadastro para criadora incluem `nicho` logo depois do nome/marca; para beleza não incluem; validar `nicho` vazio → mensagem de obrigatório, 1 caractere → mínimo, 61 → máximo; `estadoDoNegocio` lê `nicho`; gravar o negócio envia `nicho` só quando o ramo é criadora; `estrategiasDoRamo(criadora)` → `['crescer']` e `estrategiasDoRamo(beleza)` → `['vender','crescer','credibilidade','tempo']`; fecho da criadora com nicho "Autoestima feminina" → Siga "...sobre autoestima feminina.". O rótulo dos itens vem de `ramo.itens`/`itemOne` (Temas/tema) sem mudança de código, conferir num teste.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar seguindo as regras de usabilidade do app (uma pergunta por tela, texto curto). Quando há uma só estratégia, o quiz do mês pula a tela da estratégia e usa `crescer`.
- [ ] **Step 4:** Rodar → PASS; `npm test` → PASS.
- [ ] **Step 5:** Commit `feat(criadora): pergunta do nicho no app e só Crescer o perfil`.

### Task 5: IA – instruções de criadora

**Files:**
- Modify: `supabase/functions/_shared/ia/instrucoes.ts` (`INSTRUCOES_CRIADORA`), `supabase/functions/_shared/ia/escrever.ts` (escolhe as instruções pelo ramo; `dadosDoPost` usa `assuntoDoPerfil` e diz "Nicho do perfil: …" para a criadora), as funções que montam `EntradaPost` (melhorar-posts, reescrever-post, trocar-post, refazer-posts) passam `negocio.nicho`
- Test: `tests/unit/ia-escrever.test.ts`, `tests/unit/melhorar-posts.test.ts`

**Interfaces:**
- Consumes: `assuntoDoPerfil` (Task 2); `negocio.nicho`.
- Produces: `instrucoesDoRamo(ramoId: string): string` → `INSTRUCOES_CRIADORA` para `criadora`, `INSTRUCOES_POST` para os outros.

- [ ] **Step 1:** Testes: `escreverPost` de criadora chama a IA com `sistema === INSTRUCOES_CRIADORA` e o conteúdo contém "Nicho do perfil: Autoestima feminina" e não contém "Ramo: Criadora"; de beleza, `INSTRUCOES_POST` e o conteúdo de antes (igual byte a byte ao de hoje num caso fixo); resposta da IA de criadora com "Agende seu horário" ou "R$ 50" é rejeitada como nos ramos `noPromo` (cai no texto de modelo ou na nova tentativa, conforme o fluxo atual).
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Escrever `INSTRUCOES_CRIADORA`: mesma estrutura e as mesmas regras de qualidade de `INSTRUCOES_POST`, mas quem escreve é uma criadora de conteúdo, quem lê é a seguidora, o objetivo é crescer o perfil (salvar, enviar, comentar, seguir), o assunto é o nicho, sem venda, sem preço, sem "agende", e nas datas comemorativas o post fala da data pelo olhar do nicho. Se "agend" não for barrado hoje em `noPromo`, acrescentar a checagem só para criadora.
- [ ] **Step 4:** Rodar → PASS; `npm test` → PASS.
- [ ] **Step 5:** Commit `feat(criadora): instruções da IA para criadora de conteúdo`.

### Task 6: A chave e o painel da criadora

**Files:**
- Modify: `supabase/functions/melhorar-posts/acoes.ts` + `index.ts` (ler `ideias_sem_ia`; pular posts com `ideia_id`), `app/src/admin/dados.js` (select + gravar a chave, mesmo caminho de `teste`), a tela do cliente no painel (chave + linha do nicho), `app/src/textos.js`
- Test: `tests/unit/melhorar-posts.test.ts`, `tests/unit/admin-*.test.js` (o arquivo onde a chave `teste` é testada)

**Interfaces:**
- Consumes: `clientes.ideias_sem_ia`, `negocios.nicho`, `ideias.nicho` (Task 1); `normalizarNicho` (Task 3).
- Produces: no painel, para cliente criadora, a linha `Nicho: <nicho> · <n> ideias ativas` (ou `Nicho: <nicho> · sem ideias` / `Nicho: não respondido`); a chave `Usar o texto das ideias como está` para todo cliente.

- [ ] **Step 1:** Testes: melhorar-posts com a chave ligada e um mês com 2 posts de ideia + 2 sem ideia → a IA é chamada só para os 2 sem ideia e os de ideia ficam com o texto de antes; com a chave desligada → os 4 vão para a IA (como hoje); painel: a chave aparece e grava `ideias_sem_ia`; a linha do nicho mostra a contagem das ideias ativas de `ramo='criadora'` e `nicho = normalizarNicho(negocio.nicho)`; cliente de outro ramo não mostra a linha do nicho.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Rodar → PASS; `npm test` → PASS.
- [ ] **Step 5:** Commit `feat(criadora): chave das ideias sem IA e nicho no painel`.

### Task 7 (controlador): no ar no pat-dev

- [ ] **Step 1:** Publicar as funções alteradas (gerar-mes, melhorar-posts, reescrever-post, trocar-post, refazer-posts) no pat-dev.
- [ ] **Step 2:** `npm run test:int` arquivo por arquivo, sem `cota-ia.test.js` → PASS.
- [ ] **Step 3:** Push do `v2-etapa3`.
- [ ] **Step 4:** Avisar a Karem: cadastrar a usuária no painel com o ramo "Criadora de conteúdo" e preencher o cadastro como cliente. Em seguida, **pedir a lista de ideias de autoestima feminina** (formato: categoria, quadro fixo, título, formato, época), que vira um plano próprio, como o do Turismo.
