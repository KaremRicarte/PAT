# Banco de ideias por nicho – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Os dias de "tema de conteúdo" do mês passam a usar ideias guardadas numa tabela por nicho, com texto completo, sem repetir a mesma ideia para o cliente em 6 meses; Turismo recebe as 80 ideias da Karem.

**Architecture:** Um módulo puro (`modelos/ideias.ts`) escolhe as ideias do mês (época, destino, histórico, estratégia) e as converte no formato de tema (`Aprox`). `gerarMes` recebe a lista pronta em `Pacote.ideias` (opcional: sem ela, nada muda). O banco guarda a tabela `ideias`, `meses.ideias` (lista escolhida, para "Gerar outro"/"Refazer" continuarem determinísticos) e `posts.ideia_id` (histórico). Os textos das 80 ideias ficam num JSON versionado e são carregados no banco por script, desligados até a Karem aprovar.

**Tech Stack:** Supabase Postgres (migrações SQL), Deno edge functions (TypeScript), Vitest (`npm test`; integração `npm run test:int -- <arquivo>`).

**Spec:** `docs/superpowers/specs/2026-12-01-pat-banco-de-ideias-design.md`

## Global Constraints

- Sem `Pacote.ideias` (ou lista vazia), `gerarMes` devolve exatamente o mesmo de hoje: as impressões `ETAPA2` em `tests/unit/troca.test.ts` não mudam, e posts sem ideia **não ganham a chave** `ideia_id` (nem com `undefined`/`null`).
- Janela de repetição: **6 meses** contados por `ano_mes` (mês sendo gerado excluído do histórico, os 6 anteriores incluídos).
- `{loja}` vira o nome do negócio **sem artigo** ("Na Mala com {loja}"). Nenhum texto guardado contém "Malibu".
- Título com quadro: `"<quadro> · <título>"` se couber em 90 caracteres; senão o título fica só com o título e o quadro vai para a 1ª linha da legenda.
- Ideias de Stories (`formato` começando por `stories`) entram só nos Stories de dias de pilar `demo`, no máximo **1 por semana** (segunda a domingo).
- Ideia com `destino` só entra se algum produto do cliente tiver o destino no nome ou na descrição (sem acento, sem maiúsculas).
- `sazonalidade` nula = permanente; senão lista de meses (1–12), comparada ao mês do `anoMes`.
- `meses.ideias` guarda no máximo **30** ids, na ordem de uso.
- Textos de ideia não têm preço, "R$", promoção, desconto, "off" nem "black friday" (mesma regra de `tests/unit/turismo-temas.test.ts`) — posts de tema saem sem preço.
- Ideias que pedem material real (fotos de clientes, depoimentos) dizem no Conteúdo para usar o material real do cliente, com autorização; nunca inventam depoimento.
- Ideias entram com `ativa = false`; só a Karem decide ativar.
- `trocar-estrategia` fica como está (fora do escopo).
- Deploys/migrações no pat-dev estão autorizados (`--yes`); push no `v2-etapa3` autorizado; nada em produção/main.

## Review Focus

1. Cliente de Turismo com poucas ideias inéditas (catálogo pequeno ou todas usadas) → o mês completa com as menos recentes e depois com `ramo.aprox`; nunca quebra nem sai com tema vazio. (Teste na Task 1 e Task 2.)
2. "Gerar outro" num post de ideia → nova ideia da lista do mês, `ideia_id` atualizado, nunca a mesma legenda. (Teste na Task 4.)
3. Nome do negócio longo + quadro longo → título não passa de 90 e o quadro aparece na legenda. (Teste na Task 2.)
4. Mês de dezembro vs. julho → ideia de Natal só em dezembro; férias escolares em dez/jan/jul. (Teste na Task 1.)
5. Ideia que um cliente "recebeu" mas trocou → volta a ser elegível (só `posts.ideia_id` existente conta). (Teste de integração na Task 3.)

---

### Task 1: Módulo puro de ideias (`modelos/ideias.ts`)

**Files:**
- Create: `supabase/functions/_shared/modelos/ideias.ts`
- Modify: `supabase/functions/_shared/modelos/tipos.ts` (só se precisar exportar algo de `Aprox`)
- Test: `tests/unit/ideias.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type FormatoIdeia = 'carrossel' | 'reels' | 'estatico' | 'stories' | 'stories_enquete' | 'stories_quiz' | 'stories_perguntas'
  export type Ideia = {
    id: string, ramo: string, categoria: string, titulo: string, formato: FormatoIdeia,
    sazonalidade: number[] | null, quadro: string | null, destino: string | null,
    gancho: string, conteudo: string, conexao: string, convite: string,
    enquete: [string, string] | null, pede_material: boolean,
  }
  export const CATEGORIAS = ['Inspiração e desejo', 'Dicas e informação', 'Vendas e ofertas', 'Engajamento', 'Autoridade e confiança'] as const
  export const LIMITE_IDEIAS_DO_MES = 30
  export const MESES_SEM_REPETIR = 6
  export const ehDeStories = (i: Pick<Ideia, 'formato'>) => i.formato.startsWith('stories')
  export function lerIdeia(linha: unknown): Ideia | null          // linha do banco ou do JSON; inválida → null
  export function escolherIdeias(a: {
    ideias: Ideia[], estrategia: Estrategia, anoMes: string,
    produtos: { nome: string, descricao: string | null }[],
    recentes: { ideia_id: string, ano_mes: string }[],             // posts do cliente nos 6 meses anteriores
  }): string[]                                                     // ids na ordem de uso, até LIMITE_IDEIAS_DO_MES
  export type AproxDeIdeia = Aprox & { id: string, quadro: string | null, estatico: boolean }
  export function ideiaParaAprox(i: Ideia): AproxDeIdeia          // f = [['Gancho',gancho],['Conteúdo',conteudo],['Conexão',conexao],['Convite',convite]], poll = enquete
  ```
- Ordem de `escolherIdeias`: (1) filtra época e destino; (2) separa inéditas (não estão em `recentes`) das recentes; (3) inéditas ordenadas intercalando categorias, começando pela categoria preferida da estratégia — `vender`→Vendas e ofertas, `crescer`→Engajamento, depois Inspiração, `credibilidade`→Autoridade e confiança, `tempo`→Dicas e informação; demais categorias na ordem de `CATEGORIAS`; dentro da categoria, ordem estável por `id`; (4) depois as recentes, da mais antiga (`ano_mes` menor) para a mais nova; (5) corta em 30. Ideias de Stories entram na mesma lista (o gerador separa).

- [ ] **Step 1: Write the failing tests** em `tests/unit/ideias.test.ts`, com uma fábrica `ideia(extra)` de ideias válidas:
  - `lerIdeia` aceita uma linha completa e devolve `null` sem `gancho`, com `formato` desconhecido, com `sazonalidade` fora de 1–12 ou com `enquete` de 1 opção.
  - `escolherIdeias` com `anoMes: '2026-07'` não traz ideia `sazonalidade: [12]` e traz `[12, 1, 7]`; com `'2026-12'` traz `[12]`.
  - ideia `destino: 'Gramado'` entra com produto `{ nome: 'Pacote Gramado no Natal' }`, com descrição `'3 noites em gramado'`, e com `'GRAMADO'`; não entra sem produto de Gramado; `'São Paulo'` casa com produto `'Pacote Sao Paulo'`.
  - ideia em `recentes` vem depois de todas as inéditas; entre recentes, `ano_mes` mais antigo primeiro.
  - `estrategia: 'vender'` → primeiro id é de Vendas e ofertas; `'credibilidade'` → Autoridade e confiança; categorias se alternam (dois primeiros ids de categorias diferentes quando há mais de uma).
  - 45 ideias elegíveis → 30 ids; mesma entrada → mesma saída (determinístico).
  - `ideiaParaAprox` monta `t` = título (sem quadro: o quadro vai em `quadro`), `f` com os 4 rótulos acima, `poll` = enquete, `estatico` = `formato === 'estatico'`.

- [ ] **Step 2: Run** `npx vitest run tests/unit/ideias.test.ts` → FAIL (módulo não existe).
- [ ] **Step 3: Implement** `ideias.ts` com as assinaturas acima (puro, sem Deno; normalização de acento com `normalize('NFD').replace(/\p{Diacritic}/gu, '')`).
- [ ] **Step 4: Run** `npx vitest run tests/unit/ideias.test.ts` → PASS.
- [ ] **Step 5: Commit** `feat(ideias): escolha e conversão das ideias do mês`

### Task 2: `gerarMes` usa as ideias

**Files:**
- Modify: `supabase/functions/_shared/modelos/gerar.ts`, `supabase/functions/_shared/modelos/refazer.ts` (bônus de ideia em `refazerUmPost`)
- Test: `tests/unit/gerar-ideias.test.ts`, `tests/unit/troca.test.ts` (só rodar; hashes não mudam)

**Interfaces:**
- Consumes: `Ideia`, `ideiaParaAprox`, `ehDeStories` (Task 1).
- Produces:
  - `Pacote.ideias?: Ideia[]` — lista **já escolhida e ordenada** (o gerador não filtra nem consulta histórico).
  - `PostGerado.ideia_id?: string` — presente só nos posts que vêm de ideia (todos os posts do dia de uma ideia de feed; o story que recebeu uma ideia de Stories).
  - `refazerUmPost`: `PostAtual` ganha `ideia_id?: string | null`; pontuação ganha `+8` quando `x.ideia_id` existe e é igual ao do post.
- Comportamento:
  - Com `ideias` não vazias: `aproxFeed` = ideias de feed (não Stories) convertidas, seguidas de `ramo.aprox` como reserva, giradas por `deslocamento`; o filtro `TEMAS_CONFIANCA` de `credibilidade` só vale sem ideias.
  - Título do dia de ideia: `limitar(\`${quadro} · ${título}\`)` com `{loja}` trocado se o texto inteiro couber em 90; senão título sozinho e a legenda (Instagram, Facebook, lista) começa com o quadro (`{loja}` trocado) numa linha própria.
  - Ideia `estatico` → feed do Instagram em `formato: 'arte'` (Facebook já é arte).
  - Ideias de Stories: em ordem, uma por semana (segunda a domingo), no primeiro dia de pilar `demo` sem preço/oferta daquela semana; o story usa `gancho` como pergunta (ou o título se o gancho não terminar em `?`), as opções da `enquete` (ou `['Quero', 'Agora não']` se nula), o `conteudo` no roteiro, e leva `ideia_id`.

- [ ] **Step 1: Write the failing tests** em `tests/unit/gerar-ideias.test.ts` (pacote de Turismo com 2 produtos, `anoMes: '2026-12'`, fábrica de ideias como na Task 1):
  - sem `ideias` e com `ideias: []` → `toEqual(gerarMes(semIdeias))` e nenhum post tem a chave `ideia_id` (`'ideia_id' in p === false`).
  - com 10 ideias de feed → todo post de pilar `aprox` do feed IG tem `ideia_id` de uma delas, na ordem da lista; posts do mesmo dia (IG, FB, stories, status, vídeo, lista) têm o mesmo `ideia_id`.
  - quadro `'Na Mala com {loja}'`, negócio `'Sol Viagens'` → título `'Na Mala com Sol Viagens · <título>'`; nenhum texto do mês contém `{loja}`.
  - negócio com 60 caracteres + título de 50 → título é só o título (≤ 90) e a legenda do IG começa com `'Na Mala com <nome>'`.
  - ideia `estatico` → post do feed IG em `'arte'`.
  - 6 ideias de Stories num mês → no máximo 1 story com `ideia_id` de Stories por semana; esses stories caem em dias de pilar `demo`.
  - só 1 ideia de feed → os outros dias de tema usam `ramo.aprox` (títulos de `RAMOS.turismo.aprox`).
  - `deslocamento: 1` com ideias → primeiro dia de tema muda de ideia (determinístico: duas chamadas iguais dão o mesmo).
  - todos os posts do mês com ideias passam em `validarPost(p, RAMOS.turismo, doCliente)`.
  - `refazerUmPost` de um post com `ideia_id: 'x'` devolve post com `ideia_id: 'x'` quando a ideia está no pacote.
- [ ] **Step 2: Run** `npx vitest run tests/unit/gerar-ideias.test.ts` → FAIL.
- [ ] **Step 3: Implement** em `gerar.ts`/`refazer.ts` conforme acima.
- [ ] **Step 4: Run** `npx vitest run tests/unit/gerar-ideias.test.ts tests/unit/troca.test.ts tests/unit/gerar.test.ts tests/unit/turismo-temas.test.ts` → PASS (hashes `ETAPA2` intactos).
- [ ] **Step 5: Commit** `feat(ideias): o mês usa as ideias do pacote`

### Task 3: Banco + função gerar-mes

**Files:**
- Create: `supabase/migrations/20261202000001_banco_de_ideias.sql`
- Modify: `supabase/functions/gerar-mes/acoes.ts`, `supabase/functions/gerar-mes/index.ts`
- Test: `tests/unit/gerar-mes.test.ts`, `tests/int/ideias.test.js` (novo)

**Interfaces:**
- Consumes: `lerIdeia`, `escolherIdeias`, `MESES_SEM_REPETIR` (Task 1); `Pacote.ideias`, `PostGerado.ideia_id` (Task 2).
- Produces:
  - Tabela `public.ideias` com colunas: `id text pk`, `ramo text not null`, `categoria`, `subcategoria`, `tema`, `titulo`, `formato` (check nos 7 valores de `FormatoIdeia`), `objetivo`, `etapa_funil`, `publico`, `sazonalidade int[]` (null = permanente), `quadro`, `destino`, `gancho`, `conteudo`, `conexao`, `convite` (todos `text not null` exceto os anuláveis da spec), `enquete text[]`, `pede_material boolean default false`, `ativa boolean default false`, `criada_em timestamptz default now()`; índice `(ramo, ativa)`. RLS: `select/insert/update/delete` só `public.is_admin()` (padrão de `cotas_ia`); chave de serviço lê.
  - `posts.ideia_id text references public.ideias(id) on delete set null`; `meses.ideias text[] not null default '{}'`.
  - `criar_mes(p_cliente, p_ano_mes, p_estrategia, p_origem, p_posts, p_redes, p_ideias text[] default '{}')`: grava `meses.ideias = p_ideias` e `ideia_id` de cada post. A assinatura antiga (6 args) é removida (`drop function`) e os grants refeitos para a nova (só `service_role`).
  - `DepsMes` ganha `ideias: (ramo: string) => Promise<unknown[]>` (só `ativa = true`) e `ideiasRecentes: (desde: string, ate: string) => Promise<{ ideia_id: string, ano_mes: string }[]>` (posts do cliente com `ideia_id` não nulo, `ano_mes` em `[desde, ate)`); `salvar` ganha 5º parâmetro `ideias: string[]`.
  - `gerarMesDoCliente`: lê ideias (`lerIdeia`, descarta nulas), calcula `desde` = `anoMes` alvo menos 6 meses, chama `escolherIdeias`, monta `Pacote.ideias` na ordem dos ids e grava os ids em `salvar`.

- [ ] **Step 1: Write the failing unit tests** em `tests/unit/gerar-mes.test.ts`: deps falsos com 3 ideias ativas → `salvar` recebe os 3 ids e posts com `ideia_id`; `ideiasRecentes` recebe `('2026-06', '2026-12')` para alvo `'2026-12'`; ideia recente fica depois das inéditas; sem ideias → `salvar` recebe `[]` e o mês é igual ao de hoje; linha inválida de ideia é ignorada.
- [ ] **Step 2: Run** `npx vitest run tests/unit/gerar-mes.test.ts` → FAIL.
- [ ] **Step 3: Implement** a migração e as mudanças em `acoes.ts`/`index.ts` (consulta do histórico: `posts.select('ideia_id, meses!inner(ano_mes, cliente_id)')` filtrando cliente, `ideia_id` não nulo e o intervalo de `ano_mes`).
- [ ] **Step 4: Run** `npx vitest run tests/unit/gerar-mes.test.ts` → PASS; aplicar a migração: `npx supabase db push --remote --yes`.
- [ ] **Step 5: Integração** `tests/int/ideias.test.js`: cria cliente de teste de Turismo, insere 2 ideias ativas de teste (ids `teste-ideia-1/2`), chama `criar_mes` com `p_ideias` e posts com `ideia_id` → `meses.ideias` e `posts.ideia_id` gravados; cliente comum (`authenticated` não admin) não lê `ideias`; apagar a ideia deixa `posts.ideia_id` nulo. Limpa tudo no fim. Run `npm run test:int -- tests/int/ideias.test.js` → PASS.
- [ ] **Step 6: Deploy** `npx supabase functions deploy gerar-mes --project-ref $SUPABASE_PROJECT_REF --use-api --yes`.
- [ ] **Step 7: Commit** `feat(ideias): tabela de ideias e gerar-mes escolhe as ideias do mês`

### Task 4: "Gerar outro", "Refazer" e a IA mantêm a ideia

**Files:**
- Modify: `supabase/functions/trocar-post/acoes.ts`, `supabase/functions/trocar-post/index.ts`, `supabase/functions/refazer-posts/acoes.ts`, `supabase/functions/refazer-posts/index.ts`, `supabase/functions/_shared/ia/escrever.ts` (ou onde o resultado da IA é montado), `supabase/functions/melhorar-posts/index.ts` (select do `ideia_id`/título)
- Test: `tests/unit/trocar-post.test.ts`, `tests/unit/refazer-posts.test.ts`, `tests/unit/ia-escrever.test.ts`

**Interfaces:**
- Consumes: `lerIdeia` (Task 1); `Pacote.ideias`, `PostGerado.ideia_id`, `PostAtual.ideia_id` (Task 2); `meses.ideias`, `posts.ideia_id` (Task 3).
- Produces:
  - `DepsTroca.ideiasDoMes: (mesId: string) => Promise<unknown[]>` e `DepsRefazer.ideiasDoMes` iguais: as linhas de `ideias` cujos ids estão em `meses.ideias`, **na ordem de `meses.ideias`**, ativas ou não.
  - `CamposTroca` e `CamposRefeitos` ganham `ideia_id: string | null` (sempre gravado: `novo.ideia_id ?? null`).
  - `PostQueFalta` ganha `ideia_id?: string | null` (vai para `refazerUmPost`).
  - `manterQuadro(tituloAntes: string, tituloIA: string): string` (exportada de onde o resultado da IA é aplicado): se `tituloAntes` tem `' · '` e o post tem `ideia_id`, e `tituloIA` não começa pelo mesmo prefixo, devolve `` `${prefixo} · ${tituloIA}` `` se couber em 90, senão `tituloIA`.

- [ ] **Step 1: Write the failing tests**: troca de post de ideia → `gravar` recebe `ideia_id` de outra ideia da lista do mês e legenda diferente; troca de post sem ideia → `ideia_id: null`; refazer mantém o `ideia_id` do post quando a ideia está em `meses.ideias`; `manterQuadro('Na Mala com Sol · 7 erros', '7 erros ao fazer a mala')` → `'Na Mala com Sol · 7 erros ao fazer a mala'`; com o prefixo já presente devolve igual; estourando 90 devolve o da IA.
- [ ] **Step 2: Run** os 3 arquivos de teste → FAIL.
- [ ] **Step 3: Implement** (as funções montam `Pacote.ideias` com `lerIdeia` sobre `ideiasDoMes`; `melhorar-posts` aplica `manterQuadro` antes de gravar o título).
- [ ] **Step 4: Run** `npm test` → tudo PASS.
- [ ] **Step 5: Deploy** `trocar-post`, `refazer-posts`, `melhorar-posts`, `reescrever-post` (se tocado) com `--use-api --yes`.
- [ ] **Step 6: Commit** `feat(ideias): troca, refazer e IA respeitam a ideia do post`

### Task 5: Textos das ideias 01–43 (Inspiração e Dicas)

**Files:**
- Create: `supabase/ideias/turismo.json` (array de linhas no formato de `Ideia` + `subcategoria`, `tema`, `objetivo`, `etapa_funil`, `publico`)
- Create: `tests/unit/ideias-turismo.test.ts`

**Conteúdo (lista da Karem, com "Malibu" → `{loja}` e sem artigo):** ids `turismo-001`…`turismo-043`, títulos e formatos da lista original (Carrossel → `carrossel`, Reels → `reels`, Post estático → `estatico`). Quadros: Embarque com {loja} · {loja} Experience · Além do Óbvio (Inspiração); Passaporte de Dicas · Na Mala com {loja} · Quanto Custa Viajar? · Minuto do Viajante · Viajar sem Perrengue (Dicas) — atribuir pelo assunto (bagagem → Na Mala; custos → Quanto Custa Viajar?; perrengue/extravio → Viajar sem Perrengue; curiosidades → Minuto do Viajante; pouco explorados → Além do Óbvio). Sazonalidade: Natal `[11,12]`, Réveillon `[11,12]`, férias escolares `[12,1,6,7]`, "Comece o ano" `[12,1]`, mala de verão `[11,12,1,2]`, calendário de feriados `[12,1]`; demais `null`. Destino: Porto Seguro (08, 34, 35), Portugal (09, 10, 36), Caldas Novas (11, 37), Gramado (31, 32, 33). "Quanto custa viajar para determinado destino?" (43) usa `{prod}` no lugar do destino.

**Regras de escrita:** tom dos temas de `ramos/turismo.ts` (próximo, simples, frases curtas); `conteudo` descreve slide a slide (ou cena a cena para `reels`); fatos de destino só os estáveis e verdadeiros (nada de preço, horário, "mais barato", "o melhor"); "Quanto custa" lista **do que** o custo é feito (passagem, hospedagem, alimentação, passeios, época) sem valores; `convite` com a CTA da catalogação quando houver ("Salve este post para sua próxima viagem"); sem palavras de promoção (Global Constraints).

- [ ] **Step 1: Write the failing test** `tests/unit/ideias-turismo.test.ts`: o JSON tem os ids esperados sem repetição; toda linha passa em `lerIdeia`; nenhum texto contém `/malibu/i`, `R$`, promoção (regex de `turismo-temas.test.ts`) nem `undefined`; títulos e formatos batem com a lista (tabela no teste com id → título); ideias com destino têm `destino` preenchido; `gerarMes` de Turismo com todas as ideias (todas as estratégias, `anoMes` `'2026-12'` e `'2027-07'`, produtos cobrindo os destinos) produz posts que passam em `validarPost`.
- [ ] **Step 2: Run** → FAIL. **Step 3:** escrever as 43 ideias. **Step 4: Run** `npx vitest run tests/unit/ideias-turismo.test.ts` → PASS.
- [ ] **Step 5: Commit** `feat(ideias): textos das ideias de Turismo 01–43`

### Task 6: Textos das ideias 44–80 (Vendas, Engajamento, Autoridade)

**Files:**
- Modify: `supabase/ideias/turismo.json`, `tests/unit/ideias-turismo.test.ts` (estende a tabela de ids/títulos até 80)

**Conteúdo:** mesmas regras da Task 5. Quadros: Seu Próximo Destino (Vendas), {loja} pelo Mundo (Autoridade). Formatos de Stories: 51 e 58 → `stories`; 59, 62, 69, 70 → `stories_enquete` (enquete com as 2 opções do título: "Praia"/"Montanha", "Maldivas"/"Caribe", "Romântica"/"Aventura"; 69 com 2 experiências); 60 → `stories_quiz`; 68 → `stories_perguntas`; 63, 67 → `stories`. Títulos de venda sem palavra de promoção (44 "Divulgação de pacotes promocionais" → "Pacotes da semana: escolha o seu"; 58 "Ofertas e oportunidades da semana" pode manter "oportunidades", sem "promoção"). Vendas usam `{prod}` (pacote do cliente) onde falam de "um pacote". `pede_material: true` em 71, 75, 77, 78, com o Conteúdo pedindo fotos/depoimentos reais com autorização. Sazonalidade: 52 Natal `[11,12]`, 53 Réveillon `[11,12]`, 54 férias escolares `[12,1,6,7]`, 48 feriados `null`, 67 metas do próximo ano `[12,1]`.

- [ ] **Step 1:** estender o teste (ids 001–080, títulos, `pede_material` nos 4 ids, formatos de Stories com `enquete` não nula em `stories_enquete`) → FAIL.
- [ ] **Step 2:** escrever as 37 ideias. **Step 3: Run** `npx vitest run tests/unit/ideias-turismo.test.ts` → PASS.
- [ ] **Step 4: Commit** `feat(ideias): textos das ideias de Turismo 44–80`

### Task 7: Carregar no banco (desligadas) e página de revisão

**Files:**
- Create: `scripts/carregar-ideias.mjs` (lê `supabase/ideias/<ramo>.json`, valida com as mesmas regras e faz upsert via Management API — mesmo jeito do helper de SQL usado no projeto — **sem mexer em `ativa`** de linhas existentes; linhas novas entram `ativa = false`)
- Create: `scripts/ativar-ideias.mjs <ramo>` (põe `ativa = true` em todas as do ramo; só roda depois do OK da Karem)

- [ ] **Step 1:** `node scripts/carregar-ideias.mjs turismo` → "80 ideias carregadas (0 ativas)"; conferir por SQL `select count(*), count(*) filter (where ativa) from ideias where ramo='turismo'` → `80 | 0`.
- [ ] **Step 2:** `npm test` → tudo PASS; push `git -c http.sslBackend=schannel push`.
- [ ] **Step 3 (controller):** publicar uma página de revisão para a Karem com as 80 ideias (categoria, quadro, título, gancho, conteúdo, conexão, convite, época, destino), legível no celular.
- [ ] **Step 4 (depois do OK da Karem):** `node scripts/ativar-ideias.mjs turismo` e conferir `80 | 80`.
- [ ] **Step 5: Commit** `feat(ideias): carga das ideias de Turismo`
