# PAT – Escolha das ideias do mês (perfil de criadora)

Data: 2026-12-03 · Status: desenho aprovado pela Karem em 2026-12-02 ("aprovo, pode começar pelos textos das ideias")

## Por quê

A Karem usa o perfil de criadora (nicho "autoestima feminina") e quer decidir quais das suas ideias saem em cada mês,
em vez de deixar o PAT escolher sozinho. Ela pensou nisso olhando a tela "Sobre quais temas você quer falar este
mês?" do quiz do mês: é ali que ela quer marcar as ideias.

## Objetivos

1. Na tela dos temas do quiz do mês, **só no ramo criadora e só quando o nicho tem ideias ativas**, aparecem as ideias
   do nicho dela, separadas pelas categorias da lista, cada categoria recolhível (cabe no iPhone). Cada ideia mostra o
   título e o formato.
2. **O que ela marcar sai no mês primeiro**, com o texto da ideia. O resto das vagas o PAT completa com o banco, como
   hoje. Sem nada marcado, o PAT escolhe sozinho, como hoje.
3. A ideia que já saiu nos últimos 6 meses aparece com "saiu em <mês>". Ela pode marcar mesmo assim.
4. "+ Adicionar outro tema" continua, para assuntos fora da lista.
5. As sugestões genéricas da criadora ("Mitos e verdades"…) somem quando o nicho tem ideias.
6. Nicho sem ideias: a tela fica como hoje.

## Não-objetivos

- Escolha de ideias para clientes negócio (Turismo e os outros). Eles não veem nada novo.
- Mudar as ideias de um mês já gerado (isso é "Gerar outro" e "Refazer", que continuam como estão).
- Enquete de 4 opções nos Stories (ponto em aberto, separado).

## Anti-objetivos

- O cliente negócio ver qualquer mudança.
- A cliente conseguir ler ideias de outro ramo ou o texto completo das ideias pelo app (ela vê só título, categoria e
  formato; o texto vai para os posts).
- Marcar uma ideia e ela não sair no mês sem aviso.

## Restrições encontradas no código

- A tabela `ideias` só pode ser lida pelo admin (RLS). A lista da tela precisa de um caminho próprio e seguro.
- O mês de "Crescer o perfil" usa cerca de 45% dos dias de feed para ideias (uns 10 num mês de segunda a sexta) e
  1 story de ideia por semana. Ideias marcadas além das vagas não sairiam. Por isso a tela mostra quantas cabem e não
  deixa marcar mais do que isso, separando feed e stories.
- O cálculo do mês precisa de pelo menos um tema (item). Os temas do cadastro já cumprem isso.

## Decisões do Claude (a Karem pode desfazer)

- **Pelo menos um tema continua obrigatório.** No desenho aprovado estava "basta marcar uma ideia ou escrever um
  tema", mas os dias de demonstração e de necessidade do mês saem dos temas; sem tema, o mês não fecha. Como o
  cadastro já pede tema, na prática ela não precisa fazer nada a mais.
- **O limite de marcação é o número de vagas do mês** (feed e stories contados separados), calculado com a mesma
  regra que gera o mês.
- **As escolhidas entram na ordem em que ela marcou.**
- **A ideia de época fora do mês** (sazonalidade) não aparece na lista. As 100 de autoestima não têm época.
- **"Gerar outro" e "Refazer"** usam a lista de ideias gravada no mês, como hoje; as escolhidas já estão nela.

## Como

- Uma função no banco devolve, para a criadora que está logada, as ideias ativas do nicho dela (id, categoria,
  título, formato, época) e o último mês em que cada uma saiu para ela. Para quem não é criadora, devolve vazio.
- O `gerar-mes` aceita a lista de ideias escolhidas (só na criadora); as que não forem ideias ativas do nicho são
  ignoradas. As escolhidas vão na frente da escolha automática.
- A tela usa a mesma regra do servidor para contar as vagas do mês.
