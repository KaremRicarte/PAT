# Modelos de arte com foto, por nicho – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Post com foto sai num dos 29 modelos aprovados (filtros e cortes no canvas, sem IA), escolhido entre os de etiqueta `todos` e os do nicho do cliente, com a foto de expressão que combina com o tom do texto.

**Architecture:** Um catálogo puro (`modelos/catalogo.js`) descreve cada modelo (etiqueta, lugares, vagas de texto, fotos e expressões). Uma escolha pura (`modelos/escolha.js`) filtra por nicho, lugar, vagas e fotos e sorteia com semente. O desenho fica em arquivos por grupo (`modelos/capas*.js`, `modelos/paginas.js`) usando filtros feitos nos pixels (`modelos/filtros.js`). A foto ganha `expressao` (descrever-fotos) e o post ganha `tom` (copiado da ideia pelo gerar-mes).

**Tech Stack:** vanilla JS + canvas (app/src/artes), Supabase Postgres + Edge Functions Deno/TS, vitest (`npm test`, `npm run test:int`).

**Spec:** `docs/superpowers/specs/2026-12-04-pat-modelos-com-foto-design.md` (referência visual: https://claude.ai/artifact/3X6hLbChrbE374oLCYkpJP, fonte em `scratchpad/layouts/modelos-floresca.html`)

## Global Constraints

- Nada de IA por post. A única chamada de IA nova é a re-descrição única das fotos já enviadas (para ganhar `expressao`).
- Um cliente nunca recebe modelo nem enfeite de nicho diferente do dele. Nicho do cliente = `normalizarNicho(negocio.nicho)` no ramo `criadora`; nos outros ramos, o `ramo.id`.
- Post sem foto: a família de hoje (`familia.js`) sem mudança.
- Sem `ctx.filter` (Safari do iPhone): filtros nos pixels.
- Texto sempre legível: nada desenhado por cima do texto; contraste conferido com as cores "invertidas" (Malibu `#0056d6/#ebebeb`, Edna `#B76E79/#F6EFEA`) e com Flor de pêssego `#9E3B55/#FBEDE6`.
- Sem texto fixo inventado na arte: todo texto vem das peças do post (título, gancho, meios, itens, convite, enquete, fecho).
- Sem emojis nas artes. Regras de assinatura de hoje (`assinaturaDaArte`, `nomeNoAlto`).
- Branch `v2-etapa3`; migrations `20261204…`.

## Review Focus

1. Cliente de advocacia (ou turismo) com fotos → nenhum post usa os modelos 20, 21, 28, 32, 33, 35, nem flor/raminho.
2. Criadora com nicho "Autoestima  Feminina" (maiúsculas, espaço duplo) → recebe os modelos do nicho autoestima.
3. Cliente com 1 foto só → só modelos de 1 foto; nunca a mesma foto duas vezes numa arte.
4. Post `intimo` e só fotos sorrindo → modelos 25/31 não saem; a foto sorrindo ainda pode sair nos outros (não fica sem arte).
5. Título curto (2 palavras) ou última palavra longa → modelos de "palavra à mão" não são escolhidos; título que não cabe encolhe e nunca sai do quadro.

---

### Task 1: Catálogo, vagas de texto e escolha (puro)

**Files:**
- Create: `app/src/artes/modelos/catalogo.js`, `app/src/artes/modelos/escolha.js`, `app/src/artes/modelos/vagas.js`
- Test: `tests/unit/modelos-escolha.test.js`, `tests/unit/modelos-vagas.test.js`

**Interfaces:**
- Produces: `MODELOS` — lista congelada de `{ id: 'm1'…'m36', etiqueta: 'todos' | 'autoestima feminina', lugares: ('capa'|'interna'|'interna-lista'|'fecho'|'story'|'story-enquete'|'story-pergunta')[], vagas: string[], fotos: ('qualquer'|'sorrindo'|'seria')[] }` com os 29 da tabela do spec (ids `m1, m4, m6, m8, m9, m13…m36`).
- Produces: `nichoDoCliente(ramo, negocio): string`.
- Produces: `vagasDoPost(pecas): { titulo, palavraMao?, tituloSemPalavra?, legenda?, antes?, hoje?, itens?: string[], enquete?, pergunta? }` (regras da seção "De onde vem cada texto" do spec).
- Produces: `escolherModelos(sequencia, { nicho, fotos: { path, expressao }[] }): ({ id, fotos: string[] } | null)[]` — um por post da sequência (`post.lugar`, `post.tom`, `post.pecas`); `null` = usar a família de hoje.

- [ ] **Step 1: Testes.** (a) nicho `advocacia` → nenhum id com etiqueta de autoestima em 200 posts sorteados; (b) nicho `autoestima feminina` → aparecem modelos de nicho; (c) 1 foto → só modelos de 1 foto e nenhum `fotos` com path repetido; (d) post `intimo` com fotos só `sorrindo` → nunca m25/m31; (e) m22 só com ≥1 `sorrindo` e 4 fotos distintas; m32 só com `antes`/`hoje` e uma `seria` + uma `sorrindo`; (f) não repete os 3 anteriores e, num mês de 20 capas com 6 fotos, não repete modelo; (g) estável (mesma entrada, mesma saída); (h) sem foto → `null`. `vagasDoPost`: "Volte para você" → palavraMao `você`; título de 2 palavras → sem palavraMao; itens "1. Por ter uma opinião diferente." → "Por ter uma opinião diferente"; gancho com "Antes eu… Hoje eu…" → antes/hoje.
- [ ] **Step 2:** `npx vitest run tests/unit/modelos-escolha.test.js tests/unit/modelos-vagas.test.js` → FAIL.
- [ ] **Step 3: Implementar.** Sorteio com `sorte`/`hashTexto` de `familia.js`. Preferência de expressão: `intimo` → `seria`,`neutra`; `leve` → `sorrindo`,`neutra`; o oposto só se não houver outra.
- [ ] **Step 4:** PASS; `npm test` → PASS.
- [ ] **Step 5: Commit** `feat(artes): catálogo e escolha dos modelos com foto por nicho`.

### Task 2: Expressão das fotos

**Files:**
- Create: `supabase/migrations/20261204000001_fotos_expressao.sql` (`fotos_ia.expressao text check in ('sorrindo','seria','neutra')`, null permitido)
- Modify: `supabase/functions/_shared/ia/descrever.ts` (pedir e validar `expressao`; foto sem pessoa → `neutra`), `supabase/functions/descrever-fotos/acoes.ts` (gravar; aceitar `redescrever: true` do admin para fotos já descritas sem expressão), `app/src/cliente/negocio.js:127` (selecionar `expressao`)
- Test: `tests/unit/descrever-fotos.test.ts`

**Interfaces:**
- Produces: linhas de `fotos_ia` com `expressao`; `fotosInfo[i].expressao` no app.

- [ ] **Step 1: Testes:** resposta da IA com `expressao: 'sorrindo'` grava `sorrindo`; valor fora da lista grava `neutra`; `redescrever` só para admin e só nas fotos com `expressao is null`.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS; `npx supabase db push --remote --yes`; `npx supabase functions deploy descrever-fotos --yes`.
- [ ] **Step 5:** Rodar a re-descrição nas fotos da criadora no pat-dev e listar as expressões no relatório (para conferir com as fotos que a Karem mandou).
- [ ] **Step 6: Commit** `feat(fotos): expressão da foto na descrição`.

### Task 3: Tom das ideias e do post

**Files:**
- Modify: `supabase/ideias/criadora.json` (campo `tom` nas 100), o importador das ideias (mesmo lugar que grava `ideias`)
- Create: `supabase/migrations/20261204000002_tom.sql` (`ideias.tom text not null default 'leve' check in ('leve','intimo')`; `posts.tom text`; `criar_mes` grava `posts.tom` — copiar o corpo atual da função e só acrescentar a coluna)
- Modify: `supabase/functions/gerar-mes/` (o post leva o `tom` da ideia)
- Test: `tests/unit/gerar-ideias.test.ts`, `tests/int/gerar-mes.test.js`

- [ ] **Step 1:** Classificar as 100 ideias (`intimo` = dor, cansaço, perda, identificação; `leve` = hábitos, conquista, dicas, comunidade) e gerar uma página de conferência para a Karem (título + tom), publicada como artifact. **Não seguir para o Step 5 sem o OK dela na lista.**
- [ ] **Step 2: Testes:** post gerado de ideia `intimo` sai com `tom = 'intimo'`; post sem ideia sai `leve`.
- [ ] **Step 3:** FAIL. **Step 4:** implementar.
- [ ] **Step 5:** PASS; `db push`; reimportar as ideias no pat-dev; `functions deploy gerar-mes`; `npm run test:int -- gerar-mes` → PASS.
- [ ] **Step 6: Commit** `feat(ideias): tom da ideia vai para o post`.

### Task 4: Filtros e peças de desenho

**Files:**
- Create: `app/src/artes/modelos/filtros.js`, `app/src/artes/modelos/pecas.js`, `app/src/artes/modelos/enfeites.js`
- Test: `tests/unit/modelos-filtros.test.js`

**Interfaces:**
- Produces (`filtros.js`, sobre `ImageData`): `pretoBranco(d, contraste)`, `sepia(d, k)`, `duotone(d, escura, clara)`, `reticula(d, cor, passo)`, `quente(d)`; `desfocar(ctx, img, x, y, w, h, raio)` por redução/ampliação.
- Produces (`pecas.js`): `bordaRasgada(ctx, pontos, semente)`, `picote(ctx, x, y, w, h, d)`, `fita(ctx, x, y, w, h, ang, cor)`, `papelPautado(...)`, `letraMao(f, texto, …)`, `polaroid(...)`, `tiras(...)`, `furosDeFilme(...)`, `fotoEmForma(ctx, img, forma)` (forma: arco, círculo, oval, flor), `cobrirEm` reaproveitado.
- Produces (`enfeites.js`): `ENFEITES = { 'autoestima feminina': ['flor', 'ramo'] }`, `desenharEnfeite(ctx, nome, x, y, tam, cor)`, `enfeitesDoNicho(nicho): string[]` (`[]` para nicho sem kit).

- [ ] **Step 1: Testes:** `pretoBranco` deixa R=G=B; `duotone` leva o pixel preto à cor escura e o branco à clara; `reticula` só usa a cor dada ou transparente; `enfeitesDoNicho('advocacia')` → `[]`.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS. **Step 5: Commit** `feat(artes): filtros nos pixels e peças à mão`.

### Task 5: Os modelos de capa

**Files:**
- Create: `app/src/artes/modelos/capas.js` (m1, m4, m6, m13, m14, m15, m16, m17, m18, m19), `app/src/artes/modelos/capas2.js` (m20, m21, m22, m23, m24, m25, m28, m29, m30, m31, m32, m34)
- Modify: `app/src/artes/looks.js` (fontes `Parisienne` e `Courier Prime` carregadas com as outras)
- Test: `tests/unit/modelos-desenho.test.js` (com o `canvasFalso` de `tests/unit/artes.test.js`)

**Interfaces:**
- Consumes: Tasks 1 e 4.
- Produces: `CAPAS_COM_FOTO: Record<id, (f, vagas, fotos) => void>`, `f` = a folha de `familia.js` (exportar `folha` de lá).

- [ ] **Step 1: Testes** (para cada id, com Flor de pêssego, Malibu e Edna, feed 1080×1350 e story 1080×1920): todo texto desenhado está dentro do quadro; o título inteiro aparece (ou encolhido); nenhum `fillText` igual a texto fixo dos protótipos ("esta.", "inteira.", "dia de me escolher"); nos nichos sem kit, nenhum enfeite desenhado.
- [ ] **Step 2:** FAIL. **Step 3:** desenhar cada modelo seguindo o protótipo (mesmas proporções, em unidades `u = W/100`). Texto sobre foto ganha véu ou caixa para o contraste.
- [ ] **Step 4:** PASS; `npm test` → PASS.
- [ ] **Step 5: Commit** `feat(artes): modelos de capa com foto`.

### Task 6: Páginas de dentro, fecho e stories

**Files:**
- Create: `app/src/artes/modelos/paginas.js` (m27 interna, m33 e m35 internas de lista, m8 fecho, m9, m26, m36 stories)
- Test: `tests/unit/modelos-desenho.test.js`

- [ ] **Step 1: Testes:** m8 desenha o texto do `fecho` (siga/salve/envie) e nada fixo; m35 desenha só os itens (sem coluna da direita) e o título do post; m26 desenha a pergunta e as 2 opções da enquete do post; páginas de dentro com o número "02 / 05" certo.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS. **Step 5: Commit** `feat(artes): páginas e stories com foto`.

### Task 7: Ligar no app

**Files:**
- Modify: `app/src/artes/imagens.js` (`prepararArte`: nicho, fotos com expressão, `escolherModelos` na sequência do mês; várias fotos carregadas quando o modelo pede), `app/src/artes/desenho.js` (`desenharArte`: modelo com foto → `CAPAS_COM_FOTO`/páginas; senão `desenharDaFamilia`), `app/src/cliente/situacao.js` (fotos candidatas do post para os modelos de 2–4 fotos)
- Test: `tests/unit/artes.test.js`, `tests/unit/artes-cache.test.js`

- [ ] **Step 1: Testes:** mês de advocacia com fotos → nenhum post com modelo/enfeite de autoestima (Review Focus 1); mês da criadora autoestima → pelo menos 1 modelo de nicho; post sem foto → `desenharDaFamilia` chamado; cache das imagens solta todas as fotos carregadas.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS; `npm test`; `npm run build`.
- [ ] **Step 5:** Conferir no navegador (390 e 1280) com a conta da criadora no pat-dev: um mês gerado, 10 artes abertas, tempo de desenho de uma arte no celular (anotar no relatório). Medir; se passar de ~1,5 s, aplicar os filtros numa cópia menor da foto.
- [ ] **Step 6: Commit** `feat(artes): posts com foto usam os modelos aprovados` e push de `v2-etapa3`.

### Task 8: Banco de imagens por nicho e escolha da foto sem IA (adendo do spec)

**Files:**
- Create: `supabase/migrations/20261204000003_banco_nicho.sql` (`fotos_ia.nicho text`; fotos `origem='banco'` com `ramo='criadora'` e nicho nulo → `autoestima feminina`)
- Modify: painel admin do banco (`app/src/admin/`, o envio de fotos ao banco: campo "Nicho" quando o ramo é `criadora`), `supabase/functions/descrever-fotos/acoes.ts` (admin grava `nicho` normalizado), `supabase/functions/_shared/ia/imagens.ts` + `supabase/functions/melhorar-posts/` (criadora: banco filtrado pelo nicho; escolha por regra expressão × tom, sem a IA `escolher`; sem repetir 90 dias), `app/src/cliente/situacao.js` / `app/src/artes/imagens.js` (fotos extras dos modelos de 2–4 fotos vindas das fotos do banco já copiadas para o cliente)
- Test: `tests/unit/descrever-fotos.test.ts`, `tests/unit/ia-imagens.test.ts`, `tests/unit/melhorar-posts*.test.ts`, teste do painel

- [ ] **Step 1: Testes:** banco da criadora com fotos de `autoestima feminina` e de `outro nicho` → cliente autoestima só recebe as do seu nicho; post `intimo` recebe foto `seria`/`neutra` se houver; nenhuma chamada a `escolher` (IA) na criadora quando o banco do nicho tem foto livre; ramos ≠ criadora continuam idênticos a hoje.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS; `db push`; deploy de `descrever-fotos`, `melhorar-posts` e de toda função que importe `_shared/ia/imagens.ts`.
- [ ] **Step 5: Commit** `feat(banco): fotos do banco por nicho e escolha sem IA na criadora`.
