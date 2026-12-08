// Ramo Criadora de conteúdo: um perfil que fala com quem a segue sobre o nicho que ela digitou no cadastro
// ("Sobre o que é o seu perfil?", em negocios.nicho). Os textos servem para qualquer nicho: o "item" é um tema
// do mês, e o objetivo é crescer o perfil (salvar, enviar, comentar, seguir). Nunca texto de loja nem de venda.
import type { Ramo } from '../tipos.ts'

const ramo: Ramo = {
  id: 'criadora',
  nome: "Criadora de conteúdo",
  desc: "Perfis que ensinam e inspiram sobre um tema",
  // reserva: o assunto de verdade é o nicho digitado (assuntoDoPerfil, em ramos/index.ts)
  assunto: "este assunto",
  itens: "Temas",
  itensQ: "Sobre quais temas você quer falar este mês?",
  itemOne: "tema",
  nomeQ: "Qual é o nome do seu perfil?",
  quem: "quem te segue",
  textOnly: true,
  noPromo: true,
  // o texto das ideias (roteiros da administradora) sai sem a IA: quanto mais dias com ideia, menos gasto
  ideiasTodoDia: true,
  // ela não mostra o rosto: o vídeo sai montado com as fotos das modelos (pode trocar para "Eu gravo")
  videoMontado: true,
  // "Rotina de treinos" não vira o tema geral "Rotina e hábitos": só a sugestão do quiz, pelo nome inteiro
  libExata: true,
  conviteStatus: "Responde aqui o que você achou.",
  enqueteDemo: { pergunta: (tema) => `Você já pensou sobre ${tema}?`, opcoes: ["Sempre penso nisso", "Quero saber mais"] },
  cores: {"cor1":"#3F4A5A","cor2":"#F4F1EC"},
  tags: ["#conteudodevalor","#dicasdodia"],
  ptags: {"demo":"#napratica","need":"#duvidas","aprox":"#bastidores"},
  convite: {
    "proximo": "\"Salva para ver de novo e manda para quem precisa ler isso.\"",
    "tecnico": "\"Ficou com alguma dúvida? Comenta aqui que eu respondo.\"",
    "promo": "\"Segue o perfil para não perder os próximos conteúdos.\""
  },
  tons: [
    [
      "proximo",
      "Leve e próximo",
      "Como uma amiga"
    ],
    [
      "tecnico",
      "Explicando tudo",
      "Didático e cuidadoso"
    ],
    [
      "promo",
      "Direto ao ponto",
      "Convite claro para seguir"
    ]
  ],
  titulo: (p) => p.titulo || `Vamos falar sobre ${p.curto}?`,
  gen: (nome: string, c: string) => ({titulo:`Vamos falar sobre ${c}?`, gancho:`O que você já sabe sobre ${c}?`, demo:`Explicar ${c} na prática, com um exemplo do dia a dia.`, beneficio:`Um jeito simples de levar ${c} para a sua rotina.`, dor:`Dúvidas sobre ${c}`, dorG:`Você já ficou sem saber por onde começar com ${c}?`, dorT:'Muita informação ao mesmo tempo confunde. Dá para começar pelo simples, um passo de cada vez.', sol:`Mostrar um primeiro passo simples sobre ${c}, para quem está começando.`}),
  // Temas gerais que servem para qualquer nicho (achados pelo começo de uma palavra do tema digitado).
  lib: [
    {
      "k": "mitos",
      "nome": "Mitos e verdades",
      "cat": "Mitos",
      "curto": "mitos e verdades",
      "titulo": "Mito ou verdade? Vamos tirar a dúvida",
      "gancho": "Você ainda acredita nisso que todo mundo repete?",
      "demo": "Explicar na prática um mito comum do tema, com um exemplo do dia a dia, e o que é verdade no lugar dele.",
      "beneficio": "Informação clara para você decidir com mais segurança.",
      "dor": "Informação errada que todo mundo repete",
      "dorG": "Já ouviu tanta coisa diferente que nem sabe mais no que acreditar?",
      "dorT": "Quando a mesma ideia errada circula por toda parte, ela começa a parecer verdade.",
      "sol": "Separar o mito da verdade, um de cada vez, com explicações simples."
    },
    {
      "k": "erros",
      "nome": "Erros comuns",
      "cat": "Erros comuns",
      "curto": "erros comuns",
      "titulo": "Erros comuns que quase todo mundo comete",
      "gancho": "Você pode estar cometendo esse erro sem perceber.",
      "demo": "Explicar na prática um erro comum do tema, com um exemplo do dia a dia, e como fazer diferente.",
      "beneficio": "Perceber o erro é o primeiro passo para mudar.",
      "dor": "Repetir o mesmo erro sem saber",
      "dorG": "Você se esforça e mesmo assim parece que nada muda?",
      "dorT": "Às vezes o que trava não é falta de esforço, é um detalhe que ninguém explicou.",
      "sol": "Mostrar os erros mais comuns e o que fazer no lugar de cada um."
    },
    {
      "k": "dicas",
      "nome": "Dicas práticas",
      "cat": "Dicas",
      "curto": "dicas práticas",
      "titulo": "Dicas práticas para começar hoje",
      "gancho": "Uma dica simples que você pode usar ainda hoje.",
      "demo": "Explicar na prática uma dica do tema, com um exemplo do dia a dia, passo a passo.",
      "beneficio": "Pequenas mudanças que cabem na sua rotina.",
      "dor": "Saber o que fazer, mas não conseguir colocar em prática",
      "dorG": "Você lê muita coisa, mas na hora de fazer não sai do lugar?",
      "dorT": "Teoria demais e prática de menos deixa a gente parada no mesmo ponto.",
      "sol": "Trazer uma dica curta, fácil de testar no dia a dia."
    },
    {
      "k": "comec",
      "nome": "Para quem está começando",
      "cat": "Primeiros passos",
      "curto": "primeiros passos",
      "titulo": "Por onde começar?",
      "gancho": "Quer começar, mas não sabe por onde?",
      "demo": "Explicar na prática o primeiro passo do tema, com um exemplo do dia a dia.",
      "beneficio": "Um começo simples, sem precisar saber tudo antes.",
      "dor": "Não saber por onde começar",
      "dorG": "Já desistiu antes de começar porque parecia complicado demais?",
      "dorT": "Quando tudo parece grande demais, a gente adia. E o adiamento vira um nunca.",
      "sol": "Mostrar o menor primeiro passo possível para quem está começando."
    },
    {
      "k": "rotina",
      "nome": "Rotina e hábitos",
      "cat": "Rotina",
      "curto": "rotina",
      "titulo": "Como levar isso para a rotina",
      "gancho": "E se desse para encaixar isso no seu dia sem complicar?",
      "demo": "Explicar na prática como levar o tema para a rotina, com um exemplo do dia a dia.",
      "beneficio": "Constância vale mais do que perfeição.",
      "dor": "Começar e não manter",
      "dorG": "Você começa com tudo e na segunda semana já parou?",
      "dorT": "Mudanças grandes demais cansam. O que fica é o que cabe no dia a dia.",
      "sol": "Mostrar um hábito pequeno para repetir todos os dias."
    },
    {
      "k": "historia",
      "nome": "Minha história",
      "cat": "Minha história",
      "curto": "minha história",
      "titulo": "Por que eu falo sobre isso",
      "gancho": "Nem sempre foi assim para mim.",
      "demo": "Contar uma parte da sua história com o tema, com um momento real do dia a dia.",
      "beneficio": "Saber que alguém já passou por isso dá coragem para seguir.",
      "dor": "Achar que só você passa por isso",
      "dorG": "Você já sentiu que era a única pessoa passando por isso?",
      "dorT": "Quando ninguém fala do assunto, a gente acha que o problema é só nosso.",
      "sol": "Contar o que mudou na sua história e o que você aprendeu no caminho."
    },
    {
      "k": "perguntas",
      "nome": "Perguntas frequentes",
      "cat": "Perguntas",
      "curto": "perguntas frequentes",
      "titulo": "As perguntas que mais recebo",
      "gancho": "Essa é a pergunta que mais chega aqui.",
      "demo": "Responder na prática uma pergunta frequente sobre o tema, com um exemplo do dia a dia.",
      "beneficio": "Respostas diretas para as dúvidas de quem acompanha o perfil.",
      "dor": "Ficar com a dúvida e não perguntar",
      "dorG": "Tem uma dúvida que você nunca teve coragem de perguntar?",
      "dorT": "Muita gente fica com a mesma dúvida e acha que é a única.",
      "sol": "Responder as perguntas mais comuns, uma por vez, de um jeito simples."
    },
    {
      "k": "habitos",
      "nome": "Pequenos hábitos",
      "cat": "Hábitos",
      "curto": "pequenos hábitos",
      "titulo": "Um pequeno hábito que muda muita coisa",
      "gancho": "Um minuto por dia pode fazer diferença.",
      "demo": "Explicar na prática um pequeno hábito do tema, com um exemplo do dia a dia.",
      "beneficio": "Resultados que aparecem com o tempo, sem pressão.",
      "dor": "Esperar a hora certa para mudar",
      "dorG": "Está esperando segunda-feira para começar?",
      "dorT": "A hora perfeita quase nunca chega. Um passo pequeno hoje vale mais.",
      "sol": "Sugerir um hábito pequeno para testar por uma semana."
    }
  ],
  aprox: [
    {
      "tema": "Bastidores",
      "fmt": "Stories",
      "poll": [
        "Quero ver mais",
        "Conta tudo"
      ],
      "t": "Bastidores: como nasce um conteúdo aqui",
      "f": [
        [
          "Gancho",
          "\"Vem ver como eu preparo os conteúdos daqui.\""
        ],
        [
          "Conteúdo",
          "Mostrar o momento de criar: as anotações, a pesquisa e o rascunho antes de virar post."
        ],
        [
          "Conexão",
          "\"Cada conteúdo é pensado para quem me acompanha.\""
        ],
        [
          "Convite",
          "Enquete: \"Quer ver mais bastidores?\" Quero ver mais / Conta tudo"
        ]
      ]
    },
    {
      "tema": "Pergunta aos seguidores",
      "fmt": "Stories",
      "poll": [
        "Dicas práticas",
        "Histórias reais"
      ],
      "t": "Enquete: o que você quer ver aqui?",
      "f": [
        [
          "Gancho",
          "\"Quero saber de você...\""
        ],
        [
          "Conteúdo",
          "Enquete com dois caminhos para os próximos posts: dicas práticas ou histórias reais."
        ],
        [
          "Conexão",
          "O mais votado vira o próximo conteúdo."
        ],
        [
          "Convite",
          "\"Vota que o próximo post sai do jeito que você escolher.\""
        ]
      ]
    },
    {
      "tema": "Caixinha de perguntas",
      "fmt": "Stories",
      "poll": [
        "Escreva sua pergunta…"
      ],
      "t": "Caixinha: pode perguntar",
      "f": [
        [
          "Gancho",
          "\"Tem alguma dúvida sobre o que eu falo aqui?\""
        ],
        [
          "Conteúdo",
          "Caixinha aberta o dia todo. As respostas saem nos Stories à noite, sem identificar ninguém."
        ],
        [
          "Conexão",
          "Aproxima quem acompanha o perfil e mostra o que as pessoas querem saber."
        ],
        [
          "Convite",
          "\"Pode perguntar, eu respondo todas que der.\""
        ]
      ]
    },
    {
      "tema": "Dica rápida",
      "fmt": "Reels",
      "t": "Uma dica para colocar em prática hoje",
      "f": [
        [
          "Gancho",
          "\"Se você só puder guardar uma coisa hoje, guarda essa.\""
        ],
        [
          "Conteúdo",
          "Uma dica curta e prática, mostrada em poucos segundos, com um exemplo do dia a dia."
        ],
        [
          "Conexão",
          "\"Simples assim, e faz diferença.\""
        ],
        [
          "Convite",
          "\"Salva para testar ainda hoje.\""
        ]
      ]
    },
    {
      "tema": "Mitos e verdades",
      "fmt": "Carrossel",
      "t": "Mitos que todo mundo repete",
      "f": [
        [
          "Gancho",
          "\"Você ainda acredita nisso?\""
        ],
        [
          "Conteúdo",
          "Um slide por mito, com a explicação do que é verdade em cada um."
        ],
        [
          "Conexão",
          "\"Informação boa ajuda a decidir melhor.\""
        ],
        [
          "Convite",
          "\"Manda para alguém que ainda acredita em algum desses.\""
        ]
      ]
    },
    {
      "tema": "Reflexão",
      "fmt": "Post",
      "t": "Uma frase para pensar hoje",
      "f": [
        [
          "Gancho",
          "\"Ninguém começa pronto.\""
        ],
        [
          "Conteúdo",
          "Uma frase curta para pensar, com uma explicação breve na legenda."
        ],
        [
          "Conexão",
          "Gera identificação com quem está do outro lado da tela."
        ],
        [
          "Convite",
          "\"Comenta aqui: essa frase faz sentido para você hoje?\""
        ]
      ]
    },
    {
      "tema": "Minha trajetória",
      "fmt": "Carrossel",
      "t": "Por que eu comecei este perfil",
      "f": [
        [
          "Gancho",
          "\"Sempre me perguntam por que eu comecei a falar sobre isso.\""
        ],
        [
          "Conteúdo",
          "O começo, o que mudou no caminho e o que move os conteúdos daqui."
        ],
        [
          "Conexão",
          "Mostra quem está por trás do perfil."
        ],
        [
          "Convite",
          "\"E você, como chegou até aqui? Conta nos comentários.\""
        ]
      ]
    },
    {
      "tema": "Desafio da semana",
      "fmt": "Reels",
      "t": "Desafio de 7 dias: topa?",
      "f": [
        [
          "Gancho",
          "\"Topa um desafio pequeno esta semana?\""
        ],
        [
          "Conteúdo",
          "Propor uma ação simples para repetir por 7 dias e mostrar o primeiro dia fazendo junto."
        ],
        [
          "Conexão",
          "\"Em boa companhia, fica mais leve.\""
        ],
        [
          "Convite",
          "\"Comenta EU TOPO e chama alguém para fazer com você.\""
        ]
      ]
    }
  ],
}

export default ramo
