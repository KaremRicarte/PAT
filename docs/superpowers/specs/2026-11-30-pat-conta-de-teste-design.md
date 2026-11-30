# PAT – Conta de teste (design curto)

Data: 2026-11-30 · Aprovado pela Karem em 2026-11-30.

## Por quê
A Karem testa cada ramo com uma conta própria (thiago.malibu@gmail.com = Turismo, edna.lucia@gmail.com = Beleza).
Ela refaz muito e estoura o limite da IA (404/400 em novembro), e aí a IA desiste em silêncio e o mês sai só com
modelos e arte tipográfica. Ela também precisa, quando quiser, ver o app exatamente como um cliente real.

## Objetivos
- Chave "Conta de teste" por cliente, só no painel do admin.
- Ligada: sem limite de IA (LIMITE_MENSAL 400, LIMITE_GERADAS 20 e o limite de trocas por post).
- Ligada: botão "Recomeçar o mês" no cartão "Este mês" do app (com confirmação). Apaga o mês (posts em cascata) e o app
  volta para a tela de gerar. Fotos, itens e Meu negócio ficam.
- Desligada: comportamento idêntico ao de um cliente real.
- Painel: coluna com o uso da IA do mês por cliente (nº de usos e US$) e totais no alto separados em clientes reais × testes.
  (Decisão do Claude; hoje o painel não mostra gasto.)

## Não-objetivos
- Segundo ambiente/projeto Supabase só para testes.
- Mudar os limites dos clientes reais.
- Aviso de "a IA não trabalhou" (fica para depois, já combinado como item separado).

## Anti-objetivos
- Cliente real nunca vê a chave nem o botão "Recomeçar o mês", e não consegue ligar a chave sozinho (só o admin escreve).
- "Recomeçar o mês" nunca pode apagar mês de conta que não é de teste (checar no servidor, não só esconder o botão).

## Abordagens consideradas
1. **Chave "Conta de teste" (escolhida):** liga/desliga por conta; teste livre e simulação real na mesma conta.
2. Só um botão "Zerar o contador da IA": mais simples, mas ela teria de zerar toda hora.
3. Ambiente separado: dobra o trabalho de publicar; não compensa agora.

## Como (decidido)
- Coluna `clientes.teste boolean not null default false`, alterada só pelo admin (mesmo caminho da frequência/redes).
- O limite é ignorado onde ele é checado no servidor (comLimiteEUso / geradasNoMes / trocas), quando o cliente é de teste.
  O uso continua sendo registrado em `uso_ia`.
- "Recomeçar o mês" passa por uma função/RPC do servidor que confere `teste = true` antes de apagar.

## Fica para quem construir
- Onde exatamente ler o `teste` em cada função (contexto já carregado ou consulta própria).
- Formato da coluna de uso no painel e da etiqueta TESTE, seguindo o visual atual (tema claro, verde em pílula).
- Textos em PT e ES no textos.js.

## Depois de publicar (pat-dev)
Ligar a chave em thiago.malibu e edna.lucia e re-enfileirar os posts de dezembro do Thiago que estão em `desistiu`
(origem modelo, estado gerado/reprovado, não postados, data ≥ hoje).
