# Cota de IA por cliente, avisos e crédito da IA – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cada cliente tem uma cota de IA em R$ por mês, conferida no servidor. O painel mostra o gasto em US$ e R$, o aviso "IA parada" e o quadro "Crédito da IA". O cliente recebe um aviso tranquilo quando a cota acaba.

**Architecture:**
- **Banco:**
  - Uma tabela de cotações (PTAX diária) e uma configuração única (`config_ia`).
  - A cota fica numa tabela só do admin (`cotas_ia`), para que o cliente nunca leia o valor.
  - Um gatilho em `uso_ia` congela o `custo_brl` na hora do registro.
- **Servidor:** troca o contador de usos (`uso_ia_no_mes`) por `ia_restante_brl`, que devolve o restante da cota em R$ ou `null` quando não há limite. `comLimiteEUso` e as funções que hoje recebem `contarNoMes`/`geradasNoMes` passam a receber `restanteNoMes`.
- **Falhas:** as falhas "da conta" (HTTP 4xx da Anthropic, menos 429) ficam marcadas em `uso_ia.falha`. RPCs do admin montam a faixa "IA parada" e o botão "Recolocar na fila".
- **Painel:** os números são calculados por funções puras em JS, testadas.

**Tech Stack:**
- Supabase: Postgres, pg_cron e pg_net, Edge Functions em Deno/TS.
- App em JS puro + Vite.
- Vitest: `npm test` e `npm run test:int`.

**Spec:** `docs/superpowers/specs/2026-12-01-pat-cota-de-ia-design.md`

## Global Constraints

- **Ambiente:**
  - Branch `v2-etapa3`; projeto Supabase `pat-dev`.
  - Os comandos do CLI que alteram o projeto precisam de `--yes` (modo agente).
  - `test:int` roda arquivo por arquivo (limite de login).
- **Valores fixos:**
  - Cota padrão R$ 25,00 (`cota_padrao_brl = 25`).
  - Acréscimo do cartão 6% (`acrescimo_cartao_pct = 6`).
  - "IA parada" = as últimas **5** chamadas à Anthropic (`tipo <> 'gerada'`) com `falha` não nula.
- **Fórmula do custo em R$:** `custo_usd × cotação × (1 + acréscimo/100)`, congelado no registro. Sem cotação nenhuma no banco, usar `COTACAO_RESERVA = 6.00` só para conferir a cota, nunca para gravar.
- **Mês:** o mês da cota é o mês do calendário em São Paulo, como os contadores atuais. O uso antes de `clientes.teste_fim` não conta.
- **Sem limite:** conta de teste não tem limite (`ia_restante_brl` = `null`).
- **O cliente nunca lê valores** (cota, gasto, US$/R$). Ele só recebe "esgotada: sim/não".
- **O cliente nunca vê a faixa "IA parada".**
- **Sem cota ou sem IA, os posts sempre saem com os modelos.** Esse caminho já existe e não pode ser quebrado.
- **Fora desta mudança:**
  - O limite de trocas por post continua como está.
  - As funções antigas `uso_ia_no_mes` e `uso_ia_geradas_no_mes` continuam no banco, sem uso (limpar depois).
- **Textos:** textos novos em PT e ES em `app/src/textos.js`; o texto do aviso ao cliente é o da spec, palavra por palavra.
- **Visual:**
  - Tema atual de `estilo.css`, fonte Quicksand.
  - Verde (`--pri`) só em pílula ou sublinhado grosso, nunca como cor de letra.
  - Menta só como fundo.
- **Link "Quero mais IA":** `linkWhatsApp(CONTATO_ADMIN.whatsapp, 'Oi! Quero mais IA no meu plano do PAT.')`.

## Review Focus

- Duas chamadas em paralelo com R$ 0,10 restante → no máximo uma passa; a cota pode estourar em centavos, nunca em reais (teste na Task 2).
- Cliente que desligou a conta de teste no meio do mês → só o uso depois de `teste_fim` conta na cota (teste na Task 1).
- PTAX sem cotação no dia (fim de semana ou feriado), ou com o BCB fora do ar → vale a última cotação guardada, e nada quebra (testes nas Tasks 1 e 3).
- Cliente comum chamando as RPCs do admin (`ia_parada`, `recolocar_na_fila`, `gasto_anthropic_desde`) ou lendo `cotas_ia`/`config_ia` → recusado ou vazio (teste na Task 1).
- Saldo nunca informado (`saldo_informado_usd` nulo) → o quadro mostra "Informe o saldo" em vez de números falsos (teste na Task 6).

---

### Task 1: Banco – cotações, configuração, cotas, custo em R$ e RPCs

**Files:**
- Create: `supabase/migrations/20261201000001_cota_de_ia.sql`
- Test: `tests/int/cota-ia.test.js`

**Interfaces:**
- Produces (SQL):
  - `public.cotacoes(dia date pk, usd_brl numeric(10,4) not null, buscada_em timestamptz not null default now())`. Select só do admin; escrita só do service_role.
  - `public.config_ia(id int pk check (id = 1), acrescimo_cartao_pct numeric(5,2) not null default 6, cota_padrao_brl numeric(10,2) not null default 25, saldo_informado_usd numeric(12,2), saldo_informado_em timestamptz)`, com uma linha inserida. Select e update só do admin.
  - `public.cotas_ia(cliente_id uuid pk references clientes on delete cascade, cota_brl numeric(10,2) not null)`. Select e update só do admin.
    - Um gatilho `after insert on clientes` cria a linha com `config_ia.cota_padrao_brl`.
    - A migração cria a linha (R$ 25) para todos os clientes existentes.
  - `clientes.aviso_cota_visto text` (ano-mês `'YYYY-MM'`, nulo).
  - `uso_ia`: colunas novas `cotacao numeric(10,4)`, `custo_brl numeric(10,4)`, `falha text check (falha in ('credito','conta'))`. O check de `tipo` passa a aceitar também `'gerada'`, se ainda não aceita.
  - Gatilho `before insert on uso_ia`: preenche `cotacao` com a última `cotacoes.usd_brl` de `dia <= hoje (SP)` e `custo_brl` com a fórmula; sem cotação, os dois ficam nulos.
  - `public.preencher_custo_brl() returns int`: preenche as linhas de `uso_ia` com `custo_brl` nulo usando a cotação mais recente; devolve quantas preencheu. Só service_role.
  - `public.ia_restante_brl(p_cliente uuid) returns numeric`:
    - conta de teste → `null`;
    - senão → `cota_brl − Σ coalesce(custo_brl, custo_usd × (última cotação ou 6.00) × fator)` do mês em SP, todos os tipos, depois de `teste_fim`;
    - sem linha em `cotas_ia` → usa `config_ia.cota_padrao_brl`.
    - Só service_role.
  - `public.ia_do_mes_esgotada() returns boolean`: `security definer`, usa `auth.uid()`; `true` quando `ia_restante_brl(auth.uid()) <= 0`. Para `authenticated`.
  - `public.marcar_aviso_cota_visto() returns void`: `security definer`; grava `clientes.aviso_cota_visto = ano-mês SP atual` em `auth.uid()`. Para `authenticated`.
  - `public.ia_parada() returns table(desde timestamptz, credito boolean, posts int)`, só admin (`is_admin()`; senão, zero linhas):
    - devolve uma linha quando as 5 linhas mais recentes de `uso_ia` com `tipo <> 'gerada'` têm `falha` não nula;
    - `desde` = `criado_em` da primeira falha da sequência atual (a mais antiga depois do último uso sem falha);
    - `credito` = alguma linha da sequência tem `falha = 'credito'`;
    - `posts` = posts com `ia_estado = 'desistiu'`, `origem = 'modelo'` e `ia_em >= desde`.
  - `public.recolocar_na_fila() returns int`, só admin: `update posts set ia_estado = 'fila' where ia_estado = 'desistiu' and origem = 'modelo' and estado in ('gerado','reprovado') and postado_em is null and data >= hoje (SP)`; devolve o número de linhas.
  - `public.gasto_anthropic_desde(p_desde timestamptz) returns numeric`, só admin: `Σ custo_usd` de `uso_ia` com `tipo <> 'gerada'` e `criado_em >= p_desde`.
  - `cron.schedule('cotacao-dolar', '30 16 * * *', …)`: `net.http_post` para `vault 'cotacao_url'`, com o cabeçalho `x-melhorar-secret` vindo de `vault 'melhorar_posts_secret'` (mesmo padrão de `melhorar-posts`).

- [ ] **Step 1: Escrever os testes de integração em `tests/int/cota-ia.test.js`** (usar os ajudantes de `tests/int/ajuda.js`; inserir `cotacoes` e `uso_ia` pelo `servico()`):
  - `'uso registrado recebe cotacao e custo_brl com o acréscimo'`:
    - com `cotacoes(dia = hoje, 5.00)` e acréscimo 6, inserir `uso_ia(custo_usd 1)`;
    - esperar `cotacao = 5`, `custo_brl = 5.30`.
  - `'ia_restante_brl: cota 25 menos o gasto do mês'`: 2 usos de R$ 5,30 → `14.40`.
  - `'ia_restante_brl: conta de teste é null'`.
  - `'ia_restante_brl: uso antes de teste_fim não conta'`.
  - `'ia_restante_brl: uso sem custo_brl usa a última cotação'`: inserir com `custo_brl` nulo pelo service_role, depois do gatilho, via update.
  - `'cliente novo ganha cotas_ia com a cota padrão'`.
  - `'ia_do_mes_esgotada: true com gasto >= cota, false antes'`: entrar como o cliente.
  - `'marcar_aviso_cota_visto grava o ano-mês atual'`.
  - `'cliente não lê cotas_ia, config_ia nem cotacoes, e as RPCs do admin não devolvem nada para ele'`: os selects voltam `[]`; `ia_parada` volta `[]`; `recolocar_na_fila` e `gasto_anthropic_desde` voltam erro ou 0/null.
  - `'ia_parada: 5 falhas seguidas devolvem desde e credito; um sucesso depois some'`.
  - `'recolocar_na_fila põe de volta só os desistiu de modelo, não postados, de hoje em diante'`.
  - `'preencher_custo_brl preenche os nulos'`.

  Cuidado: `ia_parada` olha `uso_ia` inteiro. Nos testes, inserir as linhas com `criado_em` no futuro próximo (agora + 1 min) para elas serem as mais recentes, e apagá-las no `afterEach`.

- [ ] **Step 2: Rodar e ver falhar**
  Run: `npx vitest run --config vitest.int.config.js tests/int/cota-ia.test.js`
  Expected: FAIL (as tabelas e funções não existem).

- [ ] **Step 3: Escrever a migração `20261201000001_cota_de_ia.sql`** com tudo o que está em "Produces".
  - Funções com `set search_path = ''`.
  - `revoke execute … from public, anon, authenticated` e grant só para quem está listado acima.
  - RLS ligada nas tabelas novas.

- [ ] **Step 4: Aplicar no pat-dev**
  Run: `npx supabase db push --remote --yes`
  Expected: a migração é aplicada sem erro. Nesta fase, a autorização da Karem cobre o pat-dev. Se o modo automático bloquear numa subagente, a sessão principal roda o comando.

- [ ] **Step 5: Rodar os testes e ver passar**
  Run: `npx vitest run --config vitest.int.config.js tests/int/cota-ia.test.js`
  Expected: PASS.

- [ ] **Step 6: Commit**
  ```bash
  git add supabase/migrations/20261201000001_cota_de_ia.sql tests/int/cota-ia.test.js
  git commit -m "feat(banco): cota de IA em R$, cotações, custo em R$ congelado e RPCs do painel"
  ```

---

### Task 2: Servidor – a cota em R$ no lugar do limite de usos

**Files:**
- Modify:
  - `supabase/functions/_shared/ia/uso.ts`
  - `supabase/functions/_shared/ia/adaptadores.ts:167-179` (`registrarUso` e `contarUsoNoMes`)
  - `supabase/functions/_shared/ia/imagens.ts` (`DepsImagens.geradasNoMes`, ~linha 114)
  - `supabase/functions/_shared/ia/naHora.ts` (`DepsNaHora.contarNoMes`)
  - `supabase/functions/melhorar-posts/acoes.ts` (~linha 185, e as deps)
  - `supabase/functions/melhorar-posts/index.ts`
  - `supabase/functions/descrever-fotos/acoes.ts` e `index.ts`
  - `supabase/functions/reescrever-post/index.ts`
  - `supabase/functions/trocar-post/index.ts`
- Test:
  - `tests/unit/ia-uso.test.ts`
  - `tests/unit/ia-imagens.test.ts`
  - `tests/unit/melhorar-posts.test.ts`
  - `tests/unit/descrever-fotos.test.ts`
  - `tests/unit/reescrever-post.test.ts`
  - `tests/unit/trocar-post.test.ts`
  - `tests/unit/ia-entrada-ilustrativa.test.ts`
  - `tests/int/conta-teste.test.js`
  - `tests/int/ia-banco.test.js`

**Interfaces:**
- Consumes: `ia_restante_brl(p_cliente)` (Task 1).
- Produces:
  - `uso.ts`:
    - `export const CUSTO_RESERVA_BRL = 0.30` (o custo estimado de uma chamada em andamento);
    - `LIMITE_MENSAL` e `LIMITE_GERADAS` saem.
  - `comLimiteEUso(chamar, { clienteId, tipo, registrar, restanteNoMes: (clienteId: string) => Promise<number | null>, limite? removido })`:
    - bloqueia (`motivo: 'limite'`, sem chamar e sem registrar) quando `restante !== null && restante - emAndamento × CUSTO_RESERVA_BRL <= 0`;
    - erro ao consultar → `motivo: 'erro'` (como hoje).
  - `adaptadores.ts`: `export const restanteNoMes = (db) => async (clienteId) => number | null`, via RPC `ia_restante_brl`; Postgres `numeric` chega como texto, então converter com `Number`; `null` continua `null`.
  - Os tipos de deps trocam `contarNoMes`/`geradasNoMes` por `restanteNoMes: (clienteId: string) => Promise<number | null>`.

- [ ] **Step 1: Reescrever os testes de `tests/unit/ia-uso.test.ts`**. O `montar(respostas, restanteInicial: number | null)` passa a dar `restanteNoMes = async () => restanteInicial`.
  - `'sem limite (restante null): chama a IA e registra'`.
  - `'restante <= 0: recusa sem chamar a IA e sem registrar'`, com `0` e com `-0.01`.
  - `'restante 0,10 e uma chamada em andamento: a segunda em paralelo é recusada'`:
    - duas chamadas disparadas juntas, com `chamar` que só resolve depois;
    - esperar uma `ok` e uma `{ ok:false, motivo:'limite' }`.
  - `'erro ao consultar o restante: motivo erro, sem chamar'`.
  - Manter os testes de registro de tokens e custo.
  - Trocar o teste `'o limite é 400 chamadas por mês'` por `expect(CUSTO_RESERVA_BRL).toBe(0.30)`.

- [ ] **Step 2: Ajustar os testes que montam deps:**
  - Nos arquivos de teste listados, trocar `contarNoMes`/`geradasNoMes` por `restanteNoMes`.
  - Em `ia-imagens.test.ts`, trocar o caso "limite de geradas" por `'restante <= 0: não gera imagem'`.
  - Em `melhorar-posts.test.ts`, trocar o caso "limite estourado desiste" por `'restante <= 0: desiste sem procurar imagem'`.

- [ ] **Step 3: Rodar e ver falhar**
  Run: `npx vitest run tests/unit/ia-uso.test.ts tests/unit/ia-imagens.test.ts tests/unit/melhorar-posts.test.ts`
  Expected: FAIL.

- [ ] **Step 4: Implementar:**
  - `comLimiteEUso` e `restanteNoMes` com as assinaturas acima;
  - em `imagens.ts`: sem gerar quando `restante !== null && restante <= 0`, e erro na consulta → não gera;
  - em `melhorar-posts/acoes.ts` ~185: `const r = await deps.restanteNoMes(clienteId); if (r !== null && r <= 0) return desistir()`;
  - ligar `restanteNoMes(db)` nos 4 `index.ts`.

- [ ] **Step 5: Ajustar `tests/int/conta-teste.test.js` e `tests/int/ia-banco.test.js`.** Onde chamavam `uso_ia_no_mes`/`uso_ia_geradas_no_mes`, chamar `ia_restante_brl` (teste → `null`).

- [ ] **Step 6: Rodar tudo**
  Run: `npm test`, depois `npx vitest run --config vitest.int.config.js tests/int/conta-teste.test.js` e `… tests/int/ia-banco.test.js`
  Expected: tudo passa.

- [ ] **Step 7: Commit**
  ```bash
  git add supabase/functions tests
  git commit -m "feat(ia): cota em R$ por cliente no lugar dos limites de 400 usos e 20 imagens"
  ```

---

### Task 3: Função `cotacao-dolar` (PTAX diária) e marcação das falhas da conta

**Files:**
- Create:
  - `supabase/functions/cotacao-dolar/index.ts`
  - `supabase/functions/_shared/ia/ptax.ts`
- Modify:
  - `supabase/functions/_shared/ia/escrever.ts:16-24` (`RespostaIA`)
  - `supabase/functions/_shared/ia/adaptadores.ts` (`criarChamarIA`, `registrarUso`)
  - `supabase/functions/_shared/ia/uso.ts` (`RegistroUso`)
  - `supabase/config.toml`: `[functions.cotacao-dolar] verify_jwt = false`, como as outras chamadas pelo cron
- Test:
  - `tests/unit/ptax.test.ts`
  - `tests/unit/ia-uso.test.ts`
  - `tests/unit/ia-escrever.test.ts` (se `motivoDoErroHttp` mudar)

**Interfaces:**
- Produces:
  - `ptax.ts`:
    - `urlPtax(hoje: string /* 'YYYY-MM-DD' */): string`: endpoint `https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarPeriodo(dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)?@dataInicial='MM-DD-YYYY'&@dataFinalCotacao='MM-DD-YYYY'&$format=json`, cobrindo os 7 dias até `hoje`;
    - `lerPtax(json: unknown): { dia: string, usd_brl: number }[]`: um item por dia (o último `dataHoraCotacao` do dia), usando `cotacaoVenda`; JSON inválido → `[]`.
  - `RespostaIA` (falha) ganha `falhaDaConta?: 'credito' | 'conta'`:
    - `criarChamarIA` preenche quando `e instanceof Anthropic.APIError` com status 4xx diferente de 429;
    - `'credito'` se `/credit|balance|billing/i.test(e.message)`, senão `'conta'`;
    - o `motivo` continua `'erro'`.
  - `RegistroUso` ganha `falha: 'credito' | 'conta' | null`. `comLimiteEUso` copia de `r.falhaDaConta ?? null`, e `registrarUso` grava em `uso_ia.falha`.
  - A função `cotacao-dolar`:
    - aceita só `POST` com `x-melhorar-secret` igual a `MELHORAR_POSTS_SECRET` (senão 401);
    - busca `urlPtax(hoje SP)`, faz upsert em `cotacoes` e chama `rpc('preencher_custo_brl')`;
    - responde `{ dias: n, preenchidos: m }`;
    - BCB fora do ar ou lista vazia → 200 com `{ dias: 0 }`, sem apagar nada.

- [ ] **Step 1: Testes em `tests/unit/ptax.test.ts`:**
  - `'urlPtax cobre 7 dias até hoje, datas MM-DD-YYYY'`: `urlPtax('2026-12-01')` contém `@dataInicial='11-24-2026'` e `@dataFinalCotacao='12-01-2026'`.
  - `'lerPtax pega a venda do último boletim de cada dia'`:
    - `{ value: [{ cotacaoVenda: 5.81, dataHoraCotacao: '2026-11-30 13:05:00.000' }, { cotacaoVenda: 5.83, dataHoraCotacao: '2026-12-01 13:09:00.000' }] }`
    - → `[{ dia: '2026-11-30', usd_brl: 5.81 }, { dia: '2026-12-01', usd_brl: 5.83 }]`.
  - `'lerPtax com lixo devolve []'`: entradas `null`, `{}` e `{ value: 'x' }`.

- [ ] **Step 2: Testes em `tests/unit/ia-uso.test.ts`:**
  - `'falha da conta é registrada: credito'`: resposta `{ ok:false, motivo:'erro', falhaDaConta:'credito' }` → registro com `falha: 'credito'`.
  - `'sucesso e falha passageira registram falha null'`: casos `ok:true` e `motivo:'ocupado'`.

- [ ] **Step 3: Rodar e ver falhar**
  Run: `npx vitest run tests/unit/ptax.test.ts tests/unit/ia-uso.test.ts`
  Expected: FAIL.

- [ ] **Step 4: Implementar** `ptax.ts`, os campos novos e a função `cotacao-dolar` (mesmo padrão de cabeçalho/segredo de `melhorar-posts/index.ts`).

- [ ] **Step 5: Rodar**
  Run: `npm test`
  Expected: PASS.

- [ ] **Step 6: Commit**
  ```bash
  git add supabase/functions supabase/config.toml tests/unit
  git commit -m "feat(ia): cotação PTAX diária e falhas de conta/crédito marcadas no uso"
  ```

---

### Task 4: Painel – cota, gasto em US$ e R$, barra e selos por cliente

**Files:**
- Modify:
  - `app/src/admin/uso.js`
  - `app/src/admin/dados.js` (`carregarUsoDoMes`, `listarClientes`; nova `definirCota`)
  - `app/src/admin/telas.js` (linha ~274, coluna "IA no mês")
  - `app/src/textos.js`
  - `app/src/estilo.css`
- Test: `tests/unit/admin-uso.test.js`

**Interfaces:**
- Consumes: `cotas_ia`, `config_ia` e `cotacoes` (Task 1).
- Produces:
  - `dados.js`:
    - `carregarUsoDoMes` seleciona `cliente_id, custo_usd, custo_brl, tipo`;
    - `listarClientes` junta `cota_brl` (de `cotas_ia`) em cada cliente;
    - `carregarConfigIA(): Promise<{ acrescimo: number, cotaPadrao: number, saldoUsd: number | null, saldoEm: string | null, cotacao: number | null, cotacaoDia: string | null }>`;
    - `definirCota(id: string, cota: number): Promise<{ erro?: string }>`.
  - `uso.js`:
    - `fatorBrl(cotacao: number | null, acrescimo: number): number`: `cotacao × (1 + acrescimo/100)`; sem cotação, usa 6.00;
    - `resumoDoUso(linhas, clientes, fator)`: cada total vira `{ usos, usd, brl }`, e `brl` soma `custo_brl ?? custo_usd × fator`;
    - `textoDoUso({ usd, brl })` → `'US$ 1,84 · R$ 10,72'`;
    - `situacaoDaCota(brl: number, cota: number, teste: boolean): { pct: number, selo: null | 'alerta' | 'esgotada' | 'teste' }`:
      - `teste` → `'teste'`;
      - `pct ≥ 100` → `'esgotada'`;
      - `pct ≥ 80` → `'alerta'`;
      - `pct` arredondado e limitado a 100 na barra.

- [ ] **Step 1: Testes em `tests/unit/admin-uso.test.js`:**
  - `'fatorBrl: 5 com 6% = 5.3; sem cotação usa 6'`: `fatorBrl(5, 6) === 5.3`; `fatorBrl(null, 6)` ≈ `6.36`.
  - `'resumoDoUso soma custo_brl e, sem ele, converte custo_usd'`: linhas `{ custo_usd: '1', custo_brl: '5.3' }` e `{ custo_usd: '1', custo_brl: null }` com fator 5.3 → `brl 10.6`, `usd 2`.
  - `'textoDoUso: US$ 1,84 · R$ 10,72'`.
  - `'situacaoDaCota: 79% sem selo, 80% alerta, 100% esgotada, teste sem limite'`.
  - Atualizar os testes antigos de `textoDoUso` (o formato de usos sai).

- [ ] **Step 2: Rodar e ver falhar**
  Run: `npx vitest run tests/unit/admin-uso.test.js`
  Expected: FAIL.

- [ ] **Step 3: Implementar.**
  - **Coluna "IA no mês":** o texto, a barra (`<progress>` ou div com largura em %) e o selo.
  - **Selos:**
    - `alerta`: "80% da cota", amarelo;
    - `esgotada`: "Cota esgotada", vermelho;
    - `teste`: "TESTE · sem limite".
  - **Campo de cota:** `input type=number step=0.01 min=0` com "Cota de IA (R$ por mês)". Ao mudar, chama `definirCota`, com confirmação; em erro, volta ao valor antigo, no mesmo padrão de `definirTeste`.
  - **Totais do alto:** passam a mostrar US$ · R$.

- [ ] **Step 4: Rodar**
  Run: `npm test`
  Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add app/src tests/unit/admin-uso.test.js
  git commit -m "feat(painel): cota de IA por cliente com gasto em US$ e R$, barra e selos"
  ```

---

### Task 5: App do cliente – aviso "Você usou toda a IA do mês" e selo no Este mês

**Files:**
- Create: `app/src/cliente/avisoCota.js`
- Modify:
  - `app/src/cliente/main.js` (select de `clientes` + `aviso_cota_visto`; consulta `ia_do_mes_esgotada`)
  - `app/src/cliente/telas.js` ou `calendario.js` (abrir o aviso na tela `'mes'`)
  - `app/src/cliente/esteMes.js` (selo)
  - `app/src/textos.js`
  - `app/src/estilo.css`
- Test: `tests/unit/avisoCota.test.js`, `tests/unit/esteMes.test.js`

**Interfaces:**
- Consumes: as RPCs `ia_do_mes_esgotada()` e `marcar_aviso_cota_visto()` (Task 1); `CONTATO_ADMIN` e `linkWhatsApp` de `app/src/contato.js`; `nomeDoRamo`, ou o rótulo do ramo usado no app.
- Produces:
  - `avisoCota.js`:
    - `deveAvisar({ esgotada: boolean, visto: string | null, anoMes: string }): boolean`, verdadeiro com `esgotada && visto !== anoMes`;
    - `ultimoDiaDoMes(anoMes: string): string`, no formato `'31/12'`;
    - `janelaAvisoCota({ nicho: string, aoFechar: () => void }): HTMLElement`, com o texto exato da spec e o link "Quero mais IA no meu plano" (`target=_blank`, `rel=noopener`).
  - `ctx.iaEsgotada: boolean`, posto pelo `main.js`. Se a RPC falhar, vale `false`: o app segue sem aviso.
  - `cartaoEsteMes(ctx, mes)` mostra a pílula menta "Modelos do PAT até {ultimoDiaDoMes}" quando `ctx.iaEsgotada` e `mes.ano_mes` é o mês atual (SP).

- [ ] **Step 1: Testes:**
  - `'deveAvisar: esgotada e não visto neste mês'`, mais os 3 casos falsos.
  - `'ultimoDiaDoMes: 2026-12 → 31/12; 2027-02 → 28/02'`.
  - `'janela tem o texto da spec com o nicho e o link do WhatsApp'`:
    - contém `'Você usou toda a IA do mês.'`, `'feitos sob medida para Turismo.'` e `'No dia 1º, a IA volta com tudo.'`;
    - o `href` começa com `'https://wa.me/5561981270063?text='`.
  - `'cartão Este mês mostra o selo só quando esgotada e no mês atual'`, em `esteMes.test.js`.

- [ ] **Step 2: Rodar e ver falhar**
  Run: `npx vitest run tests/unit/avisoCota.test.js tests/unit/esteMes.test.js`
  Expected: FAIL.

- [ ] **Step 3: Implementar.**
  - **Quando abrir:** o aviso abre uma vez, ao desenhar a tela `'mes'`, quando `deveAvisar`.
  - **"Entendi":** chama `marcar_aviso_cota_visto` e fecha. Se a chamada falhar, fecha assim mesmo; o aviso volta na próxima abertura.
  - **Visual:**
    - pílula verde "IA do mês";
    - título com sublinhado grosso verde;
    - botão preto com letra verde.

- [ ] **Step 4: Rodar**
  Run: `npm test`
  Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add app/src tests/unit
  git commit -m "feat(app): aviso de IA do mês esgotada com link para mais IA"
  ```

---

### Task 6: Painel – faixa "IA parada", quadro "Crédito da IA" e configurações

**Files:**
- Create: `app/src/admin/credito.js`
- Modify:
  - `app/src/admin/dados.js` (`iaParada`, `recolocarNaFila`, `gastoAnthropicDesde`, `salvarConfigIA`, `informarSaldo`)
  - `app/src/admin/telas.js` (faixa no topo, quadro acima da tabela, bloco "Configurações da IA")
  - `app/src/textos.js`
  - `app/src/estilo.css`
- Test: `tests/unit/admin-credito.test.js`

**Interfaces:**
- Consumes:
  - as RPCs `ia_parada()`, `recolocar_na_fila()` e `gasto_anthropic_desde(p_desde)` (Task 1);
  - `carregarConfigIA`, `fatorBrl`, `resumoDoUso` e `cota_brl` nos clientes (Task 4).
- Produces:
  - `credito.js`, `resumoDoCredito({ clientes, porCliente, gastoMesUsd, gastoTestesEBancoUsd, fator, saldoUsd, gastoDesdeSaldoUsd, diaDoMes, diasNoMes })`, que devolve `{ cotasBrl, cotasUsd, gastoMesUsd, aindaPodemUsd, reservaUsd, saldoEstimadoUsd: number | null, faltaUsd: number | null }`, com:
    - `cotasBrl` = Σ `cota_brl` dos clientes `situacao === 'ativo'` e `!teste`; `cotasUsd = cotasBrl / fator`;
    - `aindaPodemUsd` = Σ max(0, `cota_brl` − `brl` gasto do cliente) / `fator`, só ativos e não teste;
    - `reservaUsd = gastoTestesEBancoUsd / diaDoMes × (diasNoMes − diaDoMes)`;
    - `saldoEstimadoUsd = saldoUsd − gastoDesdeSaldoUsd`, ou `null` sem saldo;
    - `faltaUsd = max(0, aindaPodemUsd + reservaUsd − saldoEstimadoUsd)`, ou `null` sem saldo.
  - `dados.js`:
    - `iaParada(): Promise<{ desde: string, credito: boolean, posts: number } | null>`;
    - `recolocarNaFila(): Promise<number>`;
    - `gastoAnthropicDesde(desde: string): Promise<number>`;
    - `salvarConfigIA({ acrescimo, cotaPadrao }): Promise<{ erro?: string }>`;
    - `informarSaldo(usd: number): Promise<{ erro?: string }>`, que grava `saldo_informado_em = now()`.

- [ ] **Step 1: Testes em `tests/unit/admin-credito.test.js`:**
  - `'cotas: só ativos e não teste'`: 3 clientes de R$ 25 (um pausado, um teste) com fator 5 → `cotasBrl 25`, `cotasUsd 5`.
  - `'ainda podem gastar desconta o já gasto e não fica negativo'`: um cliente gastou R$ 30 de R$ 25 → contribui com 0.
  - `'reserva projeta o gasto de testes e banco até o fim do mês'`: US$ 2 no dia 10 de 31 → `4.2`.
  - `'falta = ainda podem + reserva − saldo estimado; com saldo de sobra, 0'`.
  - `'sem saldo informado: saldoEstimadoUsd e faltaUsd null'`.

- [ ] **Step 2: Rodar e ver falhar**
  Run: `npx vitest run tests/unit/admin-credito.test.js`
  Expected: FAIL.

- [ ] **Step 3: Implementar a tela:**
  - **Faixa "IA parada"**, quando `iaParada()` não é nulo:
    - texto: "A IA parou em {dd/mm hh:mm}. {N} posts ficaram com os modelos desde então.";
    - mais "Confira os créditos da Anthropic." (com `credito`) ou "Confira a chave e a conta da Anthropic." (sem);
    - botão "Recolocar na fila", que confirma, chama `recolocarNaFila` e mostra "{n} posts voltaram para a fila.".
  - **Quadro "Crédito da IA"**, com as linhas do mock da spec;
    - sem saldo informado, mostrar "Informe o saldo da Anthropic para ver se ele cobre as cotas.";
    - botão "Informar novo saldo" (US$).
  - **"Configurações da IA":**
    - acréscimo do cartão (%) e cota padrão (R$), editáveis;
    - "Cotação de hoje: R$ 5,83 (PTAX de 01/12)", só leitura.

- [ ] **Step 4: Rodar**
  Run: `npm test`
  Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add app/src tests/unit/admin-credito.test.js
  git commit -m "feat(painel): faixa IA parada com recolocar na fila, quadro de crédito e configurações da IA"
  ```

---

### Task 7: Publicar no pat-dev (sessão principal)

**Files:** nenhum arquivo novo; só operações remotas. A autorização da Karem cobre o pat-dev e o push do `v2-etapa3`.

- [ ] **Step 1: Criar o segredo `cotacao_url` no Vault.** Rodar `select vault.create_secret('https://bvliykfmrgbrqimmdria.supabase.co/functions/v1/cotacao-dolar', 'cotacao_url');` pela Management API (`/database/query`).
  Expected: a consulta devolve 201.

- [ ] **Step 2: Publicar as funções** `cotacao-dolar`, `melhorar-posts`, `descrever-fotos`, `reescrever-post`, `trocar-post`, `refazer-posts` e `gerar-mes`, com `npx supabase functions deploy <nome> --project-ref bvliykfmrgbrqimmdria --use-api --yes`.
  Expected: `functions list` mostra todas com `updated_at` novo.

- [ ] **Step 3: Rodar a cotação uma vez à mão.** Fazer um POST para a função com `x-melhorar-secret`.
  Expected: `{ dias: n > 0, preenchidos: m }`; depois disso, `select count(*) from uso_ia where custo_brl is null` dá 0.

- [ ] **Step 4: Conferir ao vivo:**
  - `select ia_restante_brl(id) from clientes`: os clientes reais têm número e os de teste, `null`;
  - abrir o painel e ver a coluna, o quadro e as configurações.

- [ ] **Step 5: Push**
  Run: `git -c http.sslBackend=schannel push`
  Expected: o branch sobe, e o Cloudflare publica o app.

- [ ] **Step 6: Atualizar a memória** (`pat-projeto.md`) com o que ficou no ar.
