# PAT – Cota de IA por cliente, avisos e crédito da IA

Data: 2026-12-01 · Conversado com a Karem em 2026-12-01 (aguardando a aprovação do documento).

## Por quê
O cliente paga um plano mensal, e a IA (Anthropic, cobrada em dólar no cartão da Karem) é o maior custo variável do PAT.
A Karem precisa:
1. limitar quanto de IA cada cliente pode gastar por mês, para que o preço do plano cubra esse gasto;
2. ver o gasto de cada cliente em dólar e em reais;
3. saber quanto crédito pré-pago precisa ter na Anthropic para cobrir as cotas de todos os clientes ativos
   (ex.: 100 clientes × US$ 10 = US$ 1.000);
4. ser avisada quando a IA parar, seja pela cota de um cliente, seja por falta de crédito, como aconteceu em 30/11
   (a IA parou às 17h04, 12 posts ficaram só com modelos e ninguém soube);
5. avisar o cliente, de forma tranquila e profissional, quando a cota dele acabar, e vender IA extra.

Hoje existe um limite único e fixo no código: `LIMITE_MENSAL = 400` chamadas e `LIMITE_GERADAS = 20` imagens geradas por mês
(supabase/functions/_shared/ia/uso.ts). Quando um limite estoura ou a IA falha, os posts ficam com os modelos do ramo
em silêncio (`ia_estado = 'desistiu'`).

Custo medido (registros de 30/11 e 01/12, Claude Opus 5.5): texto de um post ≈ US$ 0,013; escolha de imagem ≈ US$ 0,005.
Cada formato de cada rede é uma chamada separada. Um cliente com posts todos os dias (31 dias × 4 formatos) gasta
≈ US$ 2 a 4 por mês.

## Objetivos
- **Cota por cliente, em reais por mês**, definida pela Karem no painel. Padrão para cliente novo: R$ 25,00.
- **Uma cota só para todo o uso de IA do cliente**: textos, trocas, escolha de imagem, descrição de fotos e imagens geradas.
  Ela substitui `LIMITE_MENSAL` e `LIMITE_GERADAS`. O limite de trocas por post continua como está.
- **Gasto em reais congelado no dia do uso**: cada uso guarda o custo em US$ e em R$, com a cotação do dia mais o acréscimo
  do cartão. O valor de um mês fechado nunca muda.
- **Cotação automática, 1× por dia**: dólar PTAX do Banco Central. Se a busca falhar, ou num fim de semana ou feriado,
  vale a última cotação guardada.
- **Acréscimo do cartão (%)**: configuração única no painel, para cobrir o IOF e o spread do banco. Padrão: 6%.
- **Painel, por cliente**: gasto do mês em US$ e R$, cota em R$, barra com %, e selos de 80% e de 100% (cota esgotada).
- **Aviso ao cliente quando a cota acaba** (texto abaixo), mostrado uma vez por mês, mais um selo no cartão "Este mês"
  até o fim do mês. Inclui o link "Quero mais IA no meu plano", que abre o WhatsApp da Karem.
- **Aviso "IA parada" no painel**, quando as últimas chamadas à Anthropic falham seguidas. Mostra desde quando, quantos
  posts ficaram sem IA desde então, e tem o botão "Recolocar na fila" (refaz o que hoje é feito à mão por SQL).
- **Quadro "Crédito da IA" no painel**: soma das cotas dos clientes ativos, gasto do mês, quanto as cotas ainda podem gastar,
  saldo estimado na Anthropic e se esse saldo cobre o mês.

## Não-objetivos
- Ler o saldo de créditos direto da Anthropic: a API não oferece isso. A Karem informa o saldo e o app desconta os usos.
- Cobrar o excedente ou vender IA extra dentro do app: a venda é feita pelo WhatsApp, e a Karem aumenta a cota no painel.
- Avisos por push ou e-mail para a Karem: nesta etapa, os avisos ficam só no painel.
- Economizar juntando os formatos do dia numa só chamada (item separado, combinado para depois).
- Banco de ideias de conteúdo por nicho (item separado).

## Anti-objetivos (seria um fracasso mesmo funcionando)
- O cliente ver valores em dólar ou reais, ou a cota em números. Ele só sabe que a "IA do mês" acabou.
- O cliente ver aviso de IA parada por falta de crédito da Karem. Esse problema é dela; o cliente não vê nada.
- Posts deixarem de sair: sem cota ou sem IA, os posts sempre saem com os modelos do ramo.
- A conta de teste ser bloqueada pela cota (ela continua sem limite, como hoje).
- O valor em reais de um mês passado mudar porque o dólar mudou.

## Abordagens consideradas
- **A) Cada uso guarda o próprio valor em reais (escolhida pela Karem).** Cotação diária guardada; `uso_ia` ganha o custo
  em R$ congelado; a cota é conferida em R$ antes de cada uso. É um pouco mais de trabalho, mas os números ficam estáveis.
- B) Guardar só em US$ e converter na hora de mostrar: o mês fechado muda com o dólar, e a cota "anda" sozinha
  (o cliente poderia estourar sem usar nada).
- C) Cota em US$ por dentro, digitada em R$: o valor salvo não bate mais com o painel quando o dólar muda.
- Quanto à unidade da cota, ela foi escolhida em R$, porque o plano é cobrado em R$, e não em número de usos, porque um uso
  custa de US$ 0,004 a US$ 0,045 conforme o tipo.

## Como (decidido)

### Dados
- Tabela `cotacoes (dia date primary key, usd_brl numeric not null, buscada_em timestamptz)`, preenchida por um cron diário
  (função nova `cotacao-dolar`, via pg_cron, no mesmo padrão dos lembretes). Fonte: API PTAX do Banco Central
  (olinda.bcb.gov.br, `CotacaoDolarDia`, cotação de venda). Sem cotação no dia, vale a do último dia guardado.
- Configuração única da administração (tabela `config_ia`, uma linha): `acrescimo_cartao_pct` (padrão 6),
  `saldo_informado_usd`, `saldo_informado_em timestamptz`, e `cota_padrao_brl` (padrão 25).
- `clientes.cota_brl numeric(10,2) not null default 25`, alterada só pelo admin, como `teste`, `frequencia` e `redes`.
- `uso_ia` ganha `custo_brl numeric(10,4)`, `cotacao numeric` e `falhou boolean not null default false`.
  O `custo_brl` é calculado no momento do registro: `custo_usd × cotação do dia × (1 + acréscimo/100)`.
  Os usos já registrados recebem `custo_brl` com a cotação buscada no Banco Central na hora de publicar (uma busca manual,
  antes do primeiro cron), também com o acréscimo do cartão. Enquanto um uso não tiver `custo_brl`, a cota usa
  `custo_usd × última cotação × acréscimo`, para o gasto nunca aparecer zerado.
- `uso_ia_no_mes` passa a devolver o gasto do mês em R$ (`sum(custo_brl)`, incluindo imagens geradas). Conta de teste
  continua devolvendo 0.

### Cota no servidor
- `comLimiteEUso` (uso.ts) passa a comparar o **gasto do mês em R$** com `clientes.cota_brl`: com gasto ≥ cota, devolve
  `motivo: 'limite'` sem chamar a IA. A checagem extra em melhorar-posts/acoes.ts (linha ~185) e o `LIMITE_GERADAS` em
  imagens.ts passam a usar a mesma regra.
- A proteção atual contra chamadas em paralelo (`emAndamento`) continua, agora somando o custo estimado de um uso.
- A cota pode passar por alguns centavos (uma chamada em andamento). Isso é aceito.
- Quando a cota acaba, os posts na fila daquele cliente seguem o caminho de hoje (modelos do ramo).

### Aviso ao cliente (app)
Aparece uma vez por mês, ao abrir o app, quando a cota do mês está esgotada. O "já visto" fica gravado no servidor
(`clientes.aviso_cota_visto` = ano-mês), para não reaparecer em outro aparelho. O app só recebe um sim/não
("cota esgotada neste mês"), por uma RPC que não expõe valores.

Texto (visual do PAT: pílula verde, sublinhado grosso, botão preto com letra verde):

> **( IA do mês )**
> **Você usou toda a IA do mês.**
> **Bom sinal: seus posts estão a mil.**
>
> A inteligência artificial que escreve seus textos é cobrada em dólar, e o seu plano inclui uma quantidade por mês.
> Neste mês, ela chegou ao fim.
>
> Pode ficar tranquilo: nada para. Seus posts continuam saindo todo dia, agora escritos pelos modelos do PAT feitos
> sob medida para {nicho}.
>
> No dia 1º, a IA volta com tudo.
>
> [ Entendi ]
> Quero mais IA no meu plano →

- `{nicho}` é o nome do ramo do cliente (ex.: "Turismo").
- O link abre `linkWhatsApp(CONTATO_ADMIN.whatsapp, 'Oi! Quero mais IA no meu plano do PAT.')`.
- No cartão "Este mês", até o fim do mês: pílula menta "Modelos do PAT até {último dia}".

### Painel da administração
- **Lista de clientes**: na coluna "IA no mês", "US$ 1,84 · R$ 10,72", a barra com % da cota e os selos
  "80%" (amarelo) e "Cota esgotada" (vermelho). Contas de teste mostram "TESTE · sem limite".
- **Editar cliente**: campo "Cota de IA (R$ por mês)".
- **Faixa "IA parada"** no topo do painel, quando as **últimas 5 chamadas à Anthropic** (todas as contas, sem contar as
  imagens geradas) têm `falhou = true`. Contam como falha só os erros da API que não são tentados de novo (motivo `erro`
  vindo de resposta HTTP 4xx, exceto 429). Não contam: sobrecarga (429/529/5xx, que a fila já tenta de novo), tempo
  esgotado, recusa do modelo e resposta fora do formato. Assim a faixa não dá alarme falso quando o crédito está ok.
  Se a mensagem de erro da API falar de crédito/saldo ("credit balance"), a faixa diz "Confira os créditos da Anthropic";
  senão, "Confira a chave e a conta da Anthropic". Mostra: "A IA parou em {data hora}. {N} posts ficaram com os modelos desde então.
  Confira os créditos da Anthropic." e o botão **"Recolocar na fila"**, que põe de volta na fila os posts `desistiu`,
  `origem = 'modelo'`, `estado in ('gerado','reprovado')`, não postados e de hoje em diante. A faixa some quando uma
  chamada dá certo.
- **Quadro "Crédito da IA"** (mês corrente):
  - Cotas dos clientes ativos: soma de `cota_brl` dos clientes `situacao = 'ativo'` e não teste, em R$ e convertida em US$
    pela cotação de hoje com o acréscimo.
  - Já gasto no mês: todos os usos (clientes, testes e banco de imagens), em US$.
  - Ainda podem gastar: Σ max(0, cota − gasto do mês) dos clientes ativos e não teste, em US$.
  - Saldo estimado: `saldo_informado_usd − Σ custo_usd dos usos da Anthropic desde saldo_informado_em`
    (as imagens geradas ficam de fora, porque o fal.ai é outra conta).
  - Reserva para testes e banco de imagens: o que eles já gastaram no mês, repetido até o fim do mês
    (gasto ÷ dias passados × dias que faltam). Eles não têm cota, mas usam o mesmo crédito.
  - Situação: compara o saldo estimado com **"ainda podem gastar" + reserva** (o gasto já feito no mês já saiu do saldo,
    então não entra de novo). "✓ O saldo cobre as cotas do mês" ou "⚠ Faltam US$ X: recarregue para cobrir as cotas",
    com X = (ainda podem gastar + reserva) − saldo estimado.
  - Botão "Informar novo saldo" (valor em US$; grava a data e a hora de agora).
- **Configurações**: acréscimo do cartão (%), cota padrão para cliente novo, e a cotação de hoje (só leitura,
  com a data da última busca).

## Decisões do Claude (a Karem pode mudar)
- Cota padrão de R$ 25 para cliente novo; clientes existentes começam com R$ 25.
- Acréscimo do cartão de 6%.
- "IA parada" = 5 falhas seguidas.
- Avisos para a Karem só no painel (sem push ou e-mail).
- O "já visto" do aviso fica no servidor.
- O saldo estimado não conta o fal.ai.
- "IA parada" só com erros da API que não se resolvem sozinhos (sem alarme falso por sobrecarga ou demora).
- O quadro de crédito compara o saldo com o que ainda pode ser gasto no mês, mais uma reserva para testes e banco de imagens.
- Os usos antigos recebem o valor em R$ pela cotação do dia da publicação, com o acréscimo.

## Fica para quem construir
- Formato exato da RPC do cliente ("cota esgotada?") e das consultas do painel (views ou RPCs só do admin).
- Como marcar `falhou` em `comLimiteEUso` (hoje a falha é registrada com 0 tokens; o novo campo deixa isso explícito).
- Horário do cron da cotação (sugestão: 13h30 de Brasília, depois da PTAX do dia).
- Detalhes visuais dentro do tema atual (estilo.css, Quicksand, `--pri #0AF700`, menta só como fundo).

## Observações
- `CONTATO_ADMIN` (app/src/contato.js) ainda tem o número fictício (11) 90000-0000; o link "Quero mais IA" depende do
  número real.
- A recarga automática de créditos no painel de cobrança da Anthropic reduz o risco de a IA parar; é configuração da Karem,
  fora do app.
