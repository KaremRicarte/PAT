# PAT – Banco de ideias por nicho (começando pelo Turismo)

Data: 2026-12-01 · Status: rascunho para aprovação da Karem

## Por quê

Hoje o modelo de Turismo tem 20 temas de conteúdo escritos no código (`ramos/turismo.ts`, lista `aprox`).
Um cliente que posta todo dia vê os mesmos temas voltarem em pouco tempo. A Karem tem 80 ideias de conteúdo
de Turismo, organizadas em categorias e quadros fixos, e quer que o PAT use essas ideias sem repetir a mesma
ideia perto demais para o mesmo cliente.

O texto completo de cada ideia é escrito uma vez só (opção A, escolhida pela Karem) e fica guardado. Assim:
- não gasta a cota de IA do cliente para inventar o texto;
- funciona também quando a cota acabou (os "modelos do PAT");
- serve para todas as agências de Turismo;
- quando há cota, a IA (melhorar-posts) só personaliza o texto, como já faz hoje.

## Objetivos

1. Uma tabela no banco com as ideias de conteúdo por nicho (ramo), com os campos de catalogação da Karem
   e o texto completo de cada uma.
2. As 80 ideias de Turismo cadastradas, com texto completo escrito por nós e revisado pela Karem antes de valer.
3. Na geração do mês, os dias de "tema de conteúdo" usam ideias do banco.
4. A mesma ideia não volta para o mesmo cliente em menos de **6 meses**.
5. Ideias de época só entram no mês certo.
6. Onde a ideia ou o quadro fixo diz "Malibu", entra o nome da empresa do cliente.

## Fora do escopo (agora)

- Tela no painel para a Karem cadastrar/editar ideias (fica para depois; a tabela já nasce pronta para isso).
- Ideias para outros nichos (a estrutura serve; o conteúdo vem quando a Karem mandar).
- Mudar a parte dos posts de produto/pacote (pilar `demo`) e de dor (pilar `need`).

## Anti-objetivos (seria fracasso mesmo funcionando)

- Post que sai com "Malibu" ou com o nome de outra empresa.
- Ideia de Natal em julho; "Comece o ano" em setembro.
- Uma agência que não vende Gramado recebendo "Roteiro de 5 dias em Gramado" como se fosse oferta dela.
- Post vazio ou só com título quando a cota de IA acabou.
- Mudar sem querer o mês gerado para clientes de ramos que ainda não têm ideias no banco
  (a impressão digital `ETAPA2` em `tests/unit/troca.test.ts` deve continuar igual).
- "Gerar outro" e "Refazer" deixarem de achar o post, ou passarem a repetir textos.

## Como é hoje (o que o builder precisa saber)

- `gerarMes(p: Pacote)` (`supabase/functions/_shared/modelos/gerar.ts`) é puro e determinístico. Os dias do pilar
  `aprox` usam `ramo.aprox` (tipo `Aprox`: `tema`, `fmt`, `t`, `f` = [Gancho, Conteúdo, Conexão, Convite], `poll?`),
  girados por `deslocamento`. `{loja}` e `{prod}` são trocados no texto.
- `gerarTroca` ("Gerar outro") e `refazerPosts`/`refazerUmPost` regeram o mês com o mesmo pacote e outro
  deslocamento: **dependem de o mesmo pacote produzir o mesmo mês.**
- Um conteúdo por dia em todas as redes; cada rede tem o seu formato (feed arte/carrossel, stories com enquete,
  TikTok montagem/gravar, status, lista do WhatsApp).
- `gerar-mes/acoes.ts` monta o pacote a partir do banco e grava via `criar_mes`.

## Abordagens consideradas

1. **Tabela de ideias no banco (escolhida pela Karem).** Ideias e textos numa tabela; cada post guarda de que
   ideia veio; o mês guarda a lista de ideias escolhidas. Mais trabalho agora, mas a Karem poderá cadastrar ideias
   sem depender de código e a regra dos 6 meses usa o histórico real.
2. Ideias no código, como os 20 temas de hoje. Mais rápido, mas toda ideia nova passaria por código e a regra dos
   6 meses precisaria de tabela do mesmo jeito.

## Desenho

### Tabela `ideias`

Uma linha por ideia. Campos (catalogação da Karem + o que o gerador precisa):

| Campo | Exemplo |
|---|---|
| `id` | chave estável legível, ex. `turismo-021` |
| `ramo` | `turismo` (mesmo id de `ramos/index.ts`) |
| `categoria` | Inspiração e desejo · Dicas e informação · Vendas e ofertas · Engajamento · Autoridade e confiança |
| `subcategoria`, `tema` | Bagagem · Erros ao preparar a mala |
| `titulo` | 7 erros que você deve evitar ao montar sua mala |
| `formato` | carrossel · reels · estatico · stories_enquete · stories_quiz · stories_perguntas · stories |
| `objetivo`, `etapa_funil`, `publico` | Salvamentos e compartilhamentos · topo · Viajantes em geral |
| `sazonalidade` | `permanente` ou lista de meses (ex. `{12}` Natal, `{12,1}` Réveillon, `{1}` começo de ano, `{12,1,7}` férias escolares) |
| `quadro` | nome do quadro fixo, com `{loja}` no lugar de "Malibu" (ex. `Na Mala com {loja}`) ou nulo |
| `destino` | destino específico (Gramado, Porto Seguro, Portugal, Caldas Novas) ou nulo |
| `gancho`, `conteudo`, `conexao`, `convite` | o texto completo (mesmos 4 campos de `Aprox.f`) |
| `enquete` | 2 opções, quando a ideia é enquete |
| `pede_material` | o cliente precisa mandar fotos/depoimento (ideias 71, 75, 77, 78) |
| `ativa` | só ideias ativas entram nos meses |

Acesso: só a administração lê/escreve pelo app; as funções leem com a chave de serviço. Clientes não leem a tabela.

### Histórico e repetição

- `posts.ideia_id` (nulo para posts que não vêm de ideia) — de onde veio cada post.
- `meses.ideias` — a lista ordenada de ids escolhidos para o mês. "Gerar outro" e "Refazer" carregam essa
  mesma lista, então o mês continua determinístico.
- Escolha do mês: ideias ativas do ramo, da época certa, que o cliente **não recebeu nos últimos 6 meses**
  (pelo `posts.ideia_id` dos meses anteriores). Se faltarem ideias inéditas, completa com as menos recentes
  e, por último, com os temas do código (`ramo.aprox`).
- A ordem varia por estratégia: `vender` puxa Vendas e ofertas; `crescer` puxa Engajamento e Inspiração;
  `credibilidade` puxa Autoridade e confiança; `tempo` puxa Dicas e informação. As outras categorias entram
  em seguida, para o mês não ficar monótono.
- Ramo sem ideias no banco: o mês sai exatamente como hoje.

### Encaixe nos formatos (chamada nossa)

- Continua um conteúdo por dia em todas as redes. O formato sugerido pela Karem é preferência:
  `estatico` → feed em arte única; `carrossel` → carrossel; `reels` → carrossel no feed, e o vídeo do TikTok
  desse dia usa a ideia como roteiro.
- Ideias de Stories (enquete, quiz, caixa de perguntas, bingo, metas) não ocupam um dia de tema:
  viram a interação dos Stories de outros dias, no lugar das enquetes genéricas (ex. "Você já conhece X?").
  Quiz e caixa de perguntas saem como pergunta + instrução de figurinha no roteiro.

### Nome da empresa e quadros fixos

- `{loja}` vira o nome do negócio, **sem artigo**: "Na Mala com Sol Viagens", "Embarque com Sol Viagens",
  "Sol Viagens pelo Mundo" (o artigo "a/o" erraria o gênero de alguns nomes).
- O quadro aparece antes do título: "Passaporte de Dicas · 7 erros ao montar sua mala". Se passar do limite do
  título, o quadro vai para a primeira linha da legenda.
- Validação: nenhum post pode sair com "Malibu" (teste e verificação no gerador).

### Ideias de destino específico (chamada nossa)

- Ideias com `destino` só entram para o cliente que tem um pacote/passeio cadastrado com aquele destino no nome.
- "Quanto custa viajar para determinado destino?" (43) e "Seu próximo destino" (57) usam `{prod}`: o pacote do cliente.

### Ideias que pedem material do cliente

- Saem normalmente, com o roteiro pedindo: "Use fotos reais dos seus clientes (com autorização)" /
  "Coloque aqui o depoimento de um cliente". Nada é inventado como se fosse depoimento real.

### Texto das 80 ideias

- Escrevemos o texto completo de cada ideia (gancho, conteúdo slide a slide, conexão, convite e, quando couber,
  enquete), no tom dos temas atuais, sem prometer preço que o cliente não deu, respeitando a validação do ramo.
- Antes de ativar, a Karem recebe uma página com todas as 80 ideias para revisar. As ideias entram com
  `ativa = false` e são ativadas depois do OK dela.
- Os 20 temas atuais continuam no código, como reserva.

### Regras de detalhe (chamadas nossas, depois da leitura do revisor)

1. **Ligar só quando houver ideias.** `Pacote.ideias` é opcional. Sem ideias (outros ramos, ou Turismo sem
   nenhuma ideia ativa), o mês sai idêntico ao de hoje, bit a bit; o primeiro mês de um cliente não espera ideias.
2. **"Recebeu" = está num post do cliente.** A janela de 6 meses conta pelo `ano_mes` dos meses anteriores ao mês
   sendo gerado (mês parcial conta como mês). Conta o `ideia_id` dos posts que existem; ideia trocada por
   "Gerar outro" sai do post e não conta. O próprio mês sendo gerado/regerado não se exclui.
3. **Reservas para "Gerar outro".** `meses.ideias` guarda as ideias usadas no mês **e** uma reserva do mesmo
   tamanho (mesmas regras de escolha). A troca gira dentro dessa lista: continua determinística e oferece ideias
   novas. Quando a troca põe outra ideia num post, `posts.ideia_id` passa a ser a nova.
4. **Trocar estratégia no meio do mês: fora deste projeto.** O app não oferece essa troca (a função
   `trocar-estrategia` existe no servidor, sem tela, e está na lista de limpeza). Ela continua como está, sem ideias;
   se um dia virar botão, as ideias entram nesse momento (decisão da Karem, 2026-12-01).
5. **Ideias de Stories**: entram nos Stories dos dias de produto (onde hoje vai "Você já conhece X?"), no máximo
   uma por semana. Ficam em `meses.ideias` e no `posts.ideia_id` daquele story, e contam para os 6 meses.
6. **Uma ideia, vários posts.** Todos os posts do dia que vêm da mesma ideia (feed IG/FB, stories, vídeo, status)
   levam o mesmo `ideia_id`. "Refazer" dá preferência a manter a mesma ideia.
7. **Destino**: comparação sem acento e sem maiúsculas, no nome e na descrição dos produtos ativos do cliente.
   Sem produto daquele destino, a ideia não entra.
8. **Época**: vale o mês da data do post.
9. **Quadro no título**: usa o mesmo limite de título dos temas de hoje (`limitar`, 90). Se não couber, vai para a primeira
   linha da legenda; o pedido para a IA (melhorar-posts) diz para manter essa linha.

## Fica a critério do builder

- Nome exato das colunas e da migração; usar `text[]`/`jsonb`; como passar as ideias ao `Pacote`
  (sugestão: um campo opcional `ideias?: Aprox[]` estendido com `id`, `quadro`, `destino`, `formato`).
- O algoritmo exato de intercalar categorias e a ordem de desempate.
- Como a função de troca e de refazer carregam `meses.ideias` (consulta extra no `index.ts` de cada uma).
