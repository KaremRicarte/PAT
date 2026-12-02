# PAT – Perfil de criadora de conteúdo (nicho digitado)

Data: 2026-12-02 · Status: rascunho para aprovação da Karem

## Por quê

A Karem quer usar o PAT como usuária de verdade. Ela vai se cadastrar como cliente, pelo mesmo caminho dos outros
clientes, e gerar e aprovar os posts de um perfil próprio de criadora de conteúdo. O primeiro perfil é sobre
autoestima feminina. Assim ela ganha um "olhar clínico" sobre o app: vê o que funciona e acha os bugs pelos olhos de
quem usa, além de medir se o PAT faz um perfil crescer.

Ela **não vai vender o PAT para criadores de conteúdo**. Esse perfil é uma ferramenta dela. Mesmo assim, ela tem de
passar pelo fluxo normal, sem atalhos, para o teste valer.

## Objetivos

1. Um tipo novo de cliente, **Criadora de conteúdo**, que o admin escolhe no painel ao cadastrar ou editar o
   cliente.
2. Na criadora, o **nicho é digitado** pela própria usuária no cadastro do negócio (ex.: "autoestima feminina").
   Ele não depende de um nicho que já exista no código.
3. O PAT gera o mês da criadora como gera o dos outros clientes, com posts para **crescer o perfil**: sem preço,
   sem promoção, sem "agende", e com convites para seguir, salvar, enviar e comentar.
4. A **foto e o vídeo são opcionais**, como em Psicologia. A Karem decide post a post se aparece ou não, com
   "Trocar imagem" (fotos dela, uma foto nova ou "sem foto").
5. **Banco de ideias por nicho digitado.** A lista que a Karem mandar para "autoestima feminina" vira o banco
   desse nicho, pelo mesmo processo do Turismo: catalogar, escrever o texto completo, página de revisão e ativar.
6. **A chave "Usar o texto das ideias como está"**, por cliente e só no painel. Ligada, os posts que vêm do banco
   de ideias não passam pela IA na geração do mês (economia na conta paga da Anthropic). Desligada, como hoje: a IA
   personaliza.

## Não-objetivos

- Nicho digitado para clientes negócio. Eles continuam com os nichos do código.
- A IA montando um "perfil de nicho" completo (temas, hashtags, cores) para cada nicho digitado. Esse é o
  "Caminho 2", que fica para quando ela quiser lançar para criadoras.
- Painel de métricas de crescimento do perfil.

## Anti-objetivos (seria um fracasso mesmo funcionando)

- **Nada do perfil da Karem fixo no código:** nem o nome "Floresça por Você", nem o @floresca.voce, nem as cores
  violeta e lavanda, nem "autoestima feminina". Tudo isso ela digita no app, como qualquer cliente.
- O cliente negócio não pode ver nenhuma mudança: nem o tipo "Criadora", nem a pergunta do nicho, nem a chave.
- A criadora não pode receber textos de venda, como "agende", preço, promoção ou "fale com nossa equipe".
- Um atalho só para a criadora que pule o fluxo normal (cadastro, gerar, aprovar, trocar, refazer). Se ela não
  passar pelo mesmo caminho dos clientes, o teste não vale.

## Restrições

- O **tipo do cliente é escolhido pelo admin** no painel, no mesmo lugar onde hoje ele escolhe o ramo. O cliente
  não escolhe nem muda o próprio tipo.
- Os nichos atuais (Turismo, Beleza, Psicologia, Advocacia, Ferramentas) e o banco de ideias do Turismo ficam
  idênticos.
- Os textos da IA hoje são escritos para pequenos negócios que vendem. A IA usa as instruções em
  `supabase/functions/_shared/ia/instrucoes.ts`: "Você escreve posts... para pequenos negócios... Quem lê é o
  cliente desse negócio". A criadora precisa de instruções próprias, com o mesmo cuidado e as mesmas regras de
  qualidade. Nelas, quem lê é a seguidora, o objetivo é crescer o perfil e o assunto é o nicho digitado.
- **Quando a cota de IA acaba, o mês da criadora continua saindo**, com os textos de modelo da criadora e as ideias
  do banco.
- Conta de teste, cota de IA e "Recomeçar o mês" funcionam na criadora como em qualquer cliente.

## Abordagens consideradas

1. **Um modelo "Criadora" no código, com o nicho digitado (escolhido).** Um ramo novo, `criadora`, com textos de
   criadora de conteúdo. O nicho digitado entra nos textos e na IA. A especificidade vem da lista de ideias da
   Karem. Esforço: 3 a 4 sessões, mais a chave.
2. **A IA monta um perfil completo para cada nicho digitado** (temas, convites, hashtags, cores), guardado no banco
   e revisado no painel. Sai mais específico mesmo sem lista e sem cota, mas custa 5 a 7 sessões. É muita máquina
   para um perfil só. Fica para um futuro lançamento, e pode entrar por cima da abordagem 1.
3. **Um nicho fixo "Autoestima feminina" no código.** A Karem recusou: o perfil dela não pode ficar fixo no código.

## Como (decidido)

### Tipo e nicho
- **Criadora é um ramo do registro** (`ramos/criadora.ts`, id `criadora`, nome "Criadora de conteúdo"). Assim ele
  aparece sozinho na lista de ramos do painel e passa por `ramoValido`. *(Decisão do Claude: é o lugar onde o
  admin já escolhe o "tipo" do cliente, e não pede coluna nova.)*
- O ramo criadora é `textOnly: true` e `noPromo: true`. Tem textos de modelo de criadora: os temas de conteúdo
  (`aprox`), os textos de necessidade e de demonstração e os convites. São escritos para qualquer nicho, com o
  nicho digitado entrando onde faz sentido.
- **O nicho digitado** é uma pergunta nova no cadastro do negócio, que só aparece quando o ramo é criadora: "Sobre
  o que é o seu perfil?". A resposta é texto livre, obrigatório e curto, e fica guardada no negócio. Ela pode
  mudar em "Meu negócio".
- **No lugar de "Serviços", "Temas".** Os itens da criadora são os temas que ela quer abordar no mês (ex.:
  Autoconfiança, Autocuidado, Corpo real), sem preço e com foto opcional. O cadastro continua exigindo pelo menos
  um item, como hoje.
  O modelo de itens já aceita item sem preço e com foto opcional: Psicologia funciona assim hoje
  (`textOnly`/`noPromo`). Na criadora, só mudam os rótulos (`itens`, `itensQ`, `itemOne`).
- **Quem escolhe o ramo é sempre o admin.** O cliente não escolhe ramo: sem ramo, gerar-mes responde "Seu ramo
  ainda não foi definido. Fale com a administração." Por isso o ramo criadora no registro não aparece para
  nenhum cliente.
- **Cores:** o ramo criadora tem uma cor neutra de partida, como os outros ramos. A Karem digita violeta e lavanda
  no cadastro.

### Estratégia do mês
- A criadora só tem a estratégia **"Crescer o perfil"**. As outras falam de vender, por isso o quiz do mês não as
  mostra na criadora. *(Decisão do Claude: "vender" sem preço nem promoção não tem sentido num perfil de
  conteúdo.)*

### Banco de ideias por nicho digitado
- As ideias da criadora ficam na mesma tabela `ideias`, com `ramo = 'criadora'` e o **nicho** num campo novo. O
  mês da criadora usa as ideias ativas cujo nicho bate com o nicho do negócio, comparando sem acento, em
  minúsculas e com espaços simples. Sem ideias para o nicho, o mês sai com os temas do ramo criadora.
- O nicho de cada ideia vem do arquivo de ideias (`supabase/ideias/<arquivo>.json`), escrito uma vez, com uma
  grafia só. As ideias do Turismo ficam com o nicho vazio e continuam valendo por `ramo = 'turismo'`.
- Os textos das ideias da criadora são **completos**, como no Turismo: gancho, conteúdo, conexão e convite. A lista
  da Karem traz o catálogo (categoria, quadro, título, formato, época), e o texto completo é escrito por nós e
  revisado por ela antes de valer. Por isso, com a chave ligada, o post da ideia sai pronto.
- Se ela mudar o nicho em "Meu negócio", o mês seguinte usa as ideias do nicho novo. A regra dos 6 meses continua
  pelo `ideia_id`. *(Decisão do Claude.)*
- Para o Turismo e os outros ramos, nada muda.
- O painel mostra, no cliente criadora, se o nicho digitado tem ideias ativas (ex.: "Autoestima feminina: 120
  ideias"). Assim, um erro de digitação não passa em silêncio.
- A regra de não repetir a ideia em 6 meses, as ideias de época e as de Stories funcionam como no Turismo.

### A chave "Usar o texto das ideias como está"
- É uma coluna nova por cliente, só o admin escreve (mesmo caminho de "Conta de teste"). Padrão: desligada.
- **Ligada:** na geração do mês (melhorar-posts), os posts com `ideia_id` não vão para a IA e ficam com o texto da
  ideia. Os posts sem ideia continuam indo para a IA, se houver cota. "Reescrever", "Gerar outro" e "Refazer"
  continuam usando a IA, porque é a usuária quem pede.
- Vale para qualquer cliente, não só para a criadora. Para os outros, fica desligada.

### Textos com a IA
- Instruções próprias para a criadora: quem lê é a seguidora, o objetivo é crescer o perfil (salvar, enviar,
  comentar, seguir) e o assunto é o nicho digitado. Sem venda. Mesmo cuidado com clichês, mesmo tamanho e as mesmas
  validações.
- Nas datas comemorativas, a criadora recebe posts do nicho dela, como "Dia da Mulher" para autoestima, nunca
  promoção.

### Artes
- Sem preço e sem cartão de pacote. A assinatura usa o @ ou a logo, como já funciona. O fecho do carrossel (Siga,
  Salve, Envie) já serve.

### Pedido da lista de ideias
- Quando o nicho estiver funcionando, o Claude pede a lista de ideias de "autoestima feminina" à Karem, no mesmo
  formato do Turismo: categoria, quadro fixo, título, formato e época. A Karem avisou que a lista de criadora será
  bem maior que a de vendedor.

## Fica para quem construir

- Os textos de modelo do ramo criadora (temas, convites, hashtags gerais). Eles têm de servir para qualquer nicho e
  soar como criadora, não como loja.
- Onde guardar o nicho digitado (coluna no negócio) e o nome exato das colunas.
- Como a geração escolhe os dias de "demonstração" quando os itens são temas: o texto de demonstração tem de falar
  do tema, sem "mostrar o serviço passo a passo".
- Os detalhes da tela da pergunta do nicho, seguindo as regras de usabilidade do app (§3.0 da Etapa 3).
- Hashtags: as do nicho digitado podem vir da IA quando houver cota. Sem cota, ficam só as gerais da criadora.
