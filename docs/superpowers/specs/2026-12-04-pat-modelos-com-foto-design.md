# PAT – Modelos de arte com foto, por nicho

Data: 2026-12-04 · Status: escrito para a revisão da Karem

Referência visual (os 29 modelos aprovados, com as fotos dela):
https://claude.ai/artifact/3X6hLbChrbE374oLCYkpJP (fonte: `scratchpad/layouts/modelos-floresca.html`).

## Por quê

A Karem achou as artes do PAT repetitivas e com "cara de Canva". Em 2026-12-04 ela aprovou 29 modelos novos, todos com
foto, feitos só com filtros, cortes, textura e elementos "à mão", **sem IA de imagem** ("ótimo que não gasta com IA").
Ela quer esses modelos nos posts, **separados por nicho**, e tem receio de o PAT criar posts sem relação com o nicho.

## Objetivos

1. Post **com foto** passa a sair num dos modelos aprovados. Post **sem foto** continua com a família de hoje
   (`app/src/artes/familia.js`).
2. Cada modelo tem uma **etiqueta**: `todos` (serve para qualquer cliente) ou `nicho: <nicho>`. O PAT só escolhe entre os
   `todos` e os do nicho do cliente.
3. **Enfeites por nicho** (flores e raminho na autoestima). Um modelo `todos` puxa os enfeites do nicho do cliente; nicho
   sem enfeites = modelo sem enfeite. Nunca pega enfeite de outro nicho.
4. **A expressão da foto combina com o texto**: texto alegre → foto sorrindo; texto íntimo ou de dor → foto séria ou
   pensativa. Modelos com vaga de expressão fixa (22: a escolhida sorri; 32: "antes" séria, "hoje" sorrindo) só saem se
   houver fotos com essas expressões.
5. Sem custo novo de IA por post. A única IA é a que já existe: a descrição de cada foto, uma vez, ao enviar.
6. Testes automáticos garantem a regra do nicho (ex.: um mês de advocacia nunca usa modelo nem enfeite de autoestima).

## Não-objetivos

- Recortar a pessoa do fundo (serviço pago). O 8 usa a foto inteira dentro do círculo.
- Modelos e enfeites de outros nichos (advocacia etc.). Entram depois, quando a Karem mandar e aprovar.
- Mudar os textos dos posts ou o banco de ideias.
- Vídeo e capa de vídeo (continuam como hoje).

## Anti-objetivos

- Um post de um nicho com modelo ou enfeite de outro nicho.
- Foto que contradiz o texto (sorrindo num texto de dor; séria em "escolhi a que sorri").
- Texto ilegível (regra antiga: nada passa por cima do texto; contraste em qualquer cor de cliente).
- Arte com texto inventado que não veio do post (palavras "fixas" dos protótipos, como os itens do recibo).

## Os 29 modelos e as etiquetas

| Nº | Modelo | Etiqueta | Onde entra | Fotos |
|---|---|---|---|---|
| 1 | Capa com foto e papel rasgado | todos | capa / feed | 1 |
| 4 | Selo picotado sobre a foto | todos | capa / feed | 1 |
| 6 | Foto no arco + letra cursiva | todos (enfeite do nicho) | capa / feed | 1 |
| 8 | Última página com a foto no círculo | todos | última página do carrossel | 1 |
| 9 | Story: foto que se desfaz na cor | todos (enfeite do nicho) | stories | 1 |
| 13 | Foto tingida na cor do perfil | todos | capa / feed | 1 |
| 14 | P&B granulado + palavra à mão | todos | capa / feed | 1 |
| 15 | Colagem rasgada com fita | todos | capa / feed | 2 |
| 16 | Polaroid com legenda à mão | todos | capa / feed | 1 |
| 17 | Close de revista | todos | capa / feed | 1 |
| 18 | Foto em tiras | todos | capa / feed | 1 |
| 19 | Fotograma de filme | todos | capa / feed | 1 |
| 20 | Foto em forma de flor | nicho: autoestima feminina | capa / feed | 1 |
| 21 | Dupla exposição com folhagem | nicho: autoestima feminina | capa / feed | 2 |
| 22 | Folha de contato, a escolhida circulada | todos | capa / feed | 4 (3 + 1 sorrindo) |
| 23 | Fundo desfocado + foto nítida | todos | capa / feed | 1 |
| 24 | Retícula de gráfica | todos | capa / feed | 1 |
| 25 | Luz e sombra (vinheta) | todos | capa / feed | 1 (séria) |
| 26 | Story com rabisco e enquete | todos | stories com enquete | 1 |
| 27 | Página de dentro com foto rasgada no canto | todos | páginas de dentro do carrossel | 1 |
| 28 | Espelho oval dourado | nicho: autoestima feminina | capa / feed | 1 |
| 29 | Rasgo no papel mostrando a foto | todos | capa / feed | 1 |
| 30 | Palavra gigante preenchida com a foto | todos | capa / feed | 1 |
| 31 | Carta à mão sobre a foto | todos | capa / feed | 1 (séria) |
| 32 | Antes e hoje na diagonal | nicho: autoestima feminina | capa / feed | 2 (séria + sorrindo) |
| 33 | Espelho com post-its de afirmação | nicho: autoestima feminina | página de dentro do carrossel de lista | 1 |
| 34 | Cor só no rosto | todos | capa / feed | 1 |
| 35 | Recibo do amor-próprio com foto no clipe | nicho: autoestima feminina | página de dentro do carrossel de lista | 1 |
| 36 | Story caixinha de perguntas | todos | stories de pergunta | 1 |

Os modelos de nicho valem para o ramo `criadora` com `normalizarNicho(negocio.nicho) === 'autoestima feminina'`.
Para os outros ramos, o "nicho" é o próprio ramo (advocacia, psicologia…), sem modelos próprios por enquanto.

## De onde vem cada texto (sem IA)

Cada modelo declara as **vagas de texto** que usa, e todas são preenchidas por regra a partir das peças que o post já
tem (título, gancho, meios, convite, itens de lista). Um modelo só é escolhido se as vagas couberem:

- **Título** (todos): o título do post. A palavra em itálico/destaque é a do fim, como hoje.
- **Palavra à mão** (14, 22, 29, 36): a última palavra do título sai do título e vai para a letra cursiva (só se o título
  tiver 3+ palavras e a última tiver até 12 letras). No 29, o título se divide em duas partes ("deixa…" / "…a luz entrar").
- **Legenda à mão** (16) e **carta** (31): o gancho do post (cortado em frase inteira, até ~120 caracteres).
- **Antes / hoje** (32): só quando o post tem duas frases que comecem por "antes" e "hoje/agora" no gancho ou nos meios.
  Sem isso, o 32 não é escolhido.
- **Itens** (33 post-its: 3 itens curtos; 35 recibo: 4–6 itens): os itens da lista do carrossel ("1. …"), cada um
  cortado no primeiro sinal de pontuação. No recibo, a coluna da direita fica vazia de propósito (sem texto inventado);
  o título do recibo é o título do post.
- **Enquete** (26) e **caixinha** (36): a pergunta e as opções do story que já existem.
- **Assinatura**: as regras de hoje (o @ ou a logo; nome nunca repetido; sem emojis).

## A foto certa para o texto

- **Expressão da foto:** a descrição que a IA já faz ao enviar a foto passa a devolver também `expressao`:
  `sorrindo`, `seria` ou `neutra`. As fotos já descritas ganham a expressão numa nova descrição única (custo de uma
  descrição por foto, uma vez; a Karem tem ~17 fotos).
- **Tom do post (sem IA por post):** cada ideia do banco ganha um campo `tom` (`leve` ou `intimo`), classificado uma vez
  pelo Claude nas 100 de autoestima (ex.: "cansada de ser forte" = `intimo`; "7 hábitos de mulheres que se priorizam" =
  `leve`) e conferido pela Karem numa lista. O `gerar-mes` copia o `tom` da ideia para o post (coluna nova
  `posts.tom`), porque o app não lê a tabela de ideias. Post sem ideia = `leve`.
  `intimo` → prefere `seria`/`neutra`; `leve` → prefere `sorrindo`/`neutra`. Nunca usa o oposto se houver outra.
- Modelos com vaga de expressão fixa (22, 25, 31, 32) só entram se houver fotos com aquela expressão.
- Modelos de 2–4 fotos só entram se houver fotos diferentes suficientes; a mesma foto nunca aparece duas vezes na arte.

## Mudança numa regra antiga

A regra de 2026-11-19 diz "foto nunca vai dentro de forma (círculo, arco, moldura)". Os modelos 6, 8, 16, 20, 22, 23, 28
e 33 põem a foto em forma, e a Karem os aprovou em 2026-12-04. **Decisão do Claude:** a regra antiga continua para a
família de hoje (posts sem foto não mudam) e fica liberada só nesses modelos aprovados.

## Escolha do modelo

- Mesma ideia de `escolherArtes`: sorteio com semente (o mesmo post tem sempre a mesma arte), sem repetir os 3 anteriores
  da sequência, e agora **sem repetir o mesmo modelo no mês** enquanto houver outro que caiba.
- Candidatos = modelos com a etiqueta certa ∩ que cabem no lugar (capa, página de dentro, story) ∩ com vagas de texto
  preenchidas ∩ com fotos suficientes e de expressão certa.
- Nenhum candidato → a família de hoje (nunca um modelo de outro nicho).
- Carrossel com foto: capa num modelo de capa; páginas de dentro alternam a interna de hoje com o 27 (ou 33/35 nos de
  lista do nicho); a última página é o 8 quando houver foto, senão o fecho de hoje. O texto do 8 é o do fecho de hoje
  (`artes/fecho.js`: siga, salve, envie), nunca uma frase fixa.

## Como (técnico)

- Desenho em canvas, como hoje (`app/src/artes/`), num arquivo novo por grupo de modelos, com um catálogo
  (`id`, `etiqueta`, `lugares`, `vagas`, `fotos`) separado do desenho, para a escolha ser pura e testada.
- **Filtros sem `ctx.filter`** (o Safari do iPhone não garante): preto e branco, sépia, duotone e retícula feitos nos
  pixels (`getImageData`); desfoque pela redução e ampliação da imagem; granulado com ruído semeado (já existe `grao`).
- Fontes novas: uma cursiva e uma de máquina de escrever (Google Fonts), carregadas como as outras.
- Enfeites por nicho num registro (`nicho → [flor, ramo]`), desenhados em canvas (sem imagem externa).
- A escolha precisa do nicho do cliente e das fotos com expressão no `prepararArte` (`app/src/artes/imagens.js`).

## Decisões do Claude (a Karem pode desfazer)

- Post sem foto continua com a família de hoje.
- Etiquetas da tabela acima (ex.: 6 e 9 são `todos`, só os enfeites mudam por nicho).
- O recibo (35) não inventa a coluna da direita: fica só com os itens.
- O tom de cada ideia é classificado uma vez pelo Claude (a Karem confere a lista); não há IA por post.
- O 8 sem recorte da pessoa.

## Riscos

- **Peso no celular:** filtros nos pixels em 1080×1350 podem ficar lentos no iPhone; medir e, se preciso, aplicar o
  filtro numa cópia menor da foto.
- **Fotos insuficientes:** cliente com 1–2 fotos verá poucos modelos (os de 1 foto); é esperado.

## Adendo (2026-12-04): fotos de modelos pelo banco de imagens, por nicho

A Karem **não vai usar o próprio rosto** no perfil. As fotos dela serviram só para aprovar os modelos e não são material
de post. Ela vai enviar **fotos de modelos** pelo painel admin (banco de imagens do ramo), como fez no Turismo.

- **Banco por nicho:** o banco é separado por ramo; na criadora, os nichos se misturariam. Cada foto do banco do ramo
  `criadora` ganha um `nicho` (normalizado). O painel pede o nicho ao enviar fotos para a criadora. As fotos já enviadas
  ao banco da criadora antes disso ficam como `autoestima feminina` (único nicho com ideias).
- **Escolha da foto sem IA na criadora:** a foto de cada post sai do banco do nicho do cliente, por regra: expressão ×
  tom do post (mesma regra da seção "A foto certa para o texto"), sem repetir uma foto já usada por aquele cliente nos
  últimos 90 dias (regra de hoje do banco), e com variedade no mês. Hoje essa escolha é feita pela IA em
  `melhorar-posts` (`escolherImagemGeral`); na criadora com banco do nicho, a regra substitui a IA. Sem foto do nicho
  disponível, segue a ordem de hoje.
- **Modelos de 2–4 fotos** pegam as fotos extras do mesmo banco do nicho, com as mesmas regras (fotos diferentes,
  expressão certa).
- Nunca uma foto do banco de outro nicho.
