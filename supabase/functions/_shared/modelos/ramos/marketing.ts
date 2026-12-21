// Ramo Marketing digital: agências, apps e serviços de marketing para pequenos negócios. O primeiro cliente é o
// próprio PAT (o perfil da marca, feito pelo app: docs/marca/estrategia-perfil-pat.md). Fala com o dono do negócio
// como parceiro, não como ferramenta; o banco de ideias do ramo vai para todo dia de feed (ideiasTodoDia).
import type { Ramo } from '../tipos.ts'
import { NOME_Q_PADRAO, TONS_PADRAO } from './padroes.ts'

const ramo: Ramo = {
  id: 'marketing',
  nome: "Marketing digital",
  desc: "Agências, apps e serviços de marketing",
  assunto: "marketing para pequenos negócios",
  itens: "Serviços",
  itensQ: "Quais serviços você quer divulgar este mês?",
  itemOne: "serviço",
  nomeQ: NOME_Q_PADRAO,
  quem: "o dono do negócio",
  textOnly: false,
  noPromo: false,
  // as ideias do banco (aprovadas pela administradora) vão para todo dia; os temas abaixo são a reserva
  ideiasTodoDia: true,
  cores: {"cor1":"#87F106","cor2":"#0A0A0A"},
  tags: ["#marketingdigital","#pequenosnegocios"],
  ptags: {"demo":"#napratica","need":"#dicademarketing","aprox":"#bastidores"},
  convite: {
    "proximo": "\"Quer ver como isso funciona no seu negócio? Chama no direct.\"",
    "tecnico": "\"Ficou alguma dúvida sobre como funciona? Manda no direct que a gente explica.\"",
    "promo": "\"Chama no direct e conheça as condições deste mês.\""
  },
  tons: TONS_PADRAO,
  titulo: (p) => p.titulo || `O que ${p.curto} muda no seu negócio`,
  gen: (nome: string, c: string) => ({titulo:`O que ${c} muda no seu negócio`, gancho:`Você já pensou em como ${c} pode ajudar o seu negócio?`, demo:`Mostrar ${c} na prática, com um exemplo de um pequeno negócio do começo ao resultado.`, beneficio:'Mais presença, menos improviso e mais tempo para cuidar do negócio.', dor:`O que acontece quando ${c} fica para depois`, dorG:'Seu Instagram fica parado sempre que o movimento aperta?', dorT:'Quando o marketing depende de sobrar tempo, ele nunca acontece. E o cliente esquece de quem some.', sol:`Mostrar como ${c} mantém o negócio presente mesmo nas semanas mais corridas.`}),
  lib: [
    {
      "k": "calend",
      "nome": "Calendário de posts do mês",
      "cat": "Planejamento",
      "art": "um",
      "curto": "calendário de posts",
      "titulo": "O mês inteiro planejado antes de começar",
      "gancho": "Você decide o que postar no mesmo dia em que precisa postar?",
      "demo": "Mostrar o calendário do mês aberto no celular, com um post em cada dia, e tocar em um dia para ver o post pronto.",
      "beneficio": "Com o mês planejado, você para de improvisar e o perfil não fica parado nas semanas corridas.",
      "dor": "Postar só quando sobra tempo",
      "dorG": "Seu perfil some justamente nas semanas de mais trabalho?",
      "dorT": "Sem planejamento, o post fica para depois. E o depois quase nunca chega.",
      "sol": "Mostrar o calendário pronto do mês: na semana corrida, o post do dia já está esperando."
    },
    {
      "k": "post",
      "nome": "Posts prontos com arte",
      "cat": "Conteúdo",
      "art": "os",
      "curto": "posts prontos",
      "titulo": "Texto e arte prontos: você só aprova",
      "gancho": "Quanto tempo você gasta para montar um único post?",
      "demo": "Mostrar um post pronto, com a arte nas cores da marca e a legenda completa, sendo aprovado e copiado para o Instagram.",
      "beneficio": "O post chega pronto. Sua parte é conferir, aprovar e publicar.",
      "dor": "Uma tarde inteira por um post",
      "dorG": "Já perdeu uma tarde inteira tentando montar um post?",
      "dorT": "Pensar no tema, escrever, escolher a foto e montar a arte toma o tempo que deveria ir para as vendas.",
      "sol": "Mostrar o post pronto sendo aprovado em poucos segundos."
    },
    {
      "k": "legend",
      "nome": "Legendas no tom da marca",
      "cat": "Conteúdo",
      "art": "as",
      "curto": "legendas no tom da marca",
      "titulo": "Sua marca falando do seu jeito, todo dia",
      "gancho": "Seu Instagram fala com o seu cliente do jeito que você fala no balcão?",
      "demo": "Comparar uma legenda genérica com uma legenda no tom da marca, para o mesmo post.",
      "beneficio": "O cliente reconhece a sua empresa pelo jeito de falar, não só pelo logo.",
      "dor": "Legenda genérica não vende",
      "dorG": "Sua legenda poderia ser de qualquer outra empresa?",
      "dorT": "Texto genérico não cria conexão. O cliente passa direto porque não se reconhece nele.",
      "sol": "Mostrar a mesma ideia escrita na linguagem do ramo e do cliente da empresa."
    },
    {
      "k": "reels",
      "nome": "Roteiros de reels",
      "cat": "Vídeo",
      "art": "os",
      "curto": "roteiros de reels",
      "titulo": "Reels sem travar na frente da câmera",
      "gancho": "Você trava quando liga a câmera e não sabe o que falar?",
      "demo": "Mostrar o roteiro de um reels cena por cena e, ao lado, o vídeo gravado seguindo o roteiro.",
      "beneficio": "Com o roteiro pronto, gravar vira questão de minutos, não de coragem.",
      "dor": "Gravar sem roteiro",
      "dorG": "Já gravou dez vezes o mesmo vídeo e desistiu de postar?",
      "dorT": "Sem roteiro, a gravação se arrasta, o vídeo fica longo e a mensagem se perde.",
      "sol": "Mostrar um roteiro de 4 cenas curtas, com o texto de cada uma, e o vídeo pronto em seguida."
    },
    {
      "k": "identidade",
      "nome": "Identidade visual",
      "cat": "Marca",
      "art": "a",
      "curto": "identidade visual",
      "titulo": "Por que o seu feed precisa ter a cara da sua marca",
      "gancho": "Se tirar o seu nome do post, o cliente ainda sabe que é seu?",
      "demo": "Mostrar o feed de uma empresa antes e depois de usar as mesmas cores e a mesma fonte em todos os posts.",
      "beneficio": "Cores e fontes constantes fazem a sua marca ser reconhecida de longe no feed.",
      "dor": "Feed sem padrão parece amador",
      "dorG": "Cada post do seu feed tem uma cara diferente?",
      "dorT": "Sem padrão visual, o perfil parece desorganizado, mesmo quando o serviço é ótimo.",
      "sol": "Mostrar o feed organizado com as cores da marca, lado a lado com o feed sem padrão."
    },
    {
      "k": "estrat",
      "nome": "Estratégia de conteúdo",
      "cat": "Planejamento",
      "art": "uma",
      "curto": "estratégia de conteúdo",
      "titulo": "Cada post com uma função",
      "gancho": "Você sabe para que serve cada post que publica?",
      "demo": "Mostrar uma semana de posts com a função de cada um: atrair, criar confiança e vender.",
      "beneficio": "Cada post trabalha para um objetivo, e o perfil passa a trazer resultado de verdade.",
      "dor": "Postar só para não ficar sem postar",
      "dorG": "Você posta todo dia e mesmo assim as vendas não mudam?",
      "dorT": "Post sem objetivo enche o feed, mas não leva o cliente a lugar nenhum.",
      "sol": "Mostrar o equilíbrio entre posts que atraem, que criam confiança e que convidam para comprar."
    },
    {
      "k": "gest",
      "nome": "Gestão de redes sociais",
      "cat": "Serviços",
      "art": "a",
      "curto": "gestão de redes sociais",
      "titulo": "Quem cuida do seu Instagram enquanto você trabalha?",
      "gancho": "Seu Instagram depende de você ter tempo livre?",
      "demo": "Mostrar a rotina de um dono de negócio atendendo clientes enquanto o post do dia já está pronto para sair.",
      "beneficio": "Sua presença digital continua ativa mesmo nos dias mais cheios.",
      "dor": "O perfil para quando o movimento aperta",
      "dorG": "Na semana mais corrida, quem lembra de postar?",
      "dorT": "É justamente quando o negócio está cheio que o perfil some, e o cliente novo não encontra você.",
      "sol": "Mostrar o post do dia pronto no celular, enquanto o dono atende no balcão."
    },
    {
      "k": "fundador",
      "nome": "Plano de cliente fundador",
      "cat": "Planos",
      "art": "o",
      "curto": "plano de cliente fundador",
      "titulo": "Por que existem poucas vagas de cliente fundador",
      "gancho": "Já pensou em fazer parte do começo de algo e ajudar a construir junto?",
      "demo": "Explicar como funciona o plano de cliente fundador: poucas vagas por ramo, condição especial e participação direta nas melhorias.",
      "beneficio": "Quem entra primeiro ajuda a construir a ferramenta para o seu ramo e garante uma condição que não volta.",
      "dor": "Ferramenta genérica que não entende o seu ramo",
      "dorG": "Já usou uma ferramenta de posts que parecia feita para qualquer um, menos para você?",
      "dorT": "Conteúdo genérico não fala a língua do seu cliente. Por isso cada ramo começa com poucos fundadores.",
      "sol": "Mostrar como o conteúdo muda quando é feito para um ramo só, com a participação de quem vive nele."
    }
  ],
  aprox: [
    {
      "tema": "Bastidores",
      "fmt": "Stories",
      "poll": [
        "Quero ver",
        "Me conta mais"
      ],
      "t": "Bastidores: como nasce um mês de posts",
      "f": [
        [
          "Gancho",
          "\"Quer ver de onde saem os posts deste perfil?\""
        ],
        [
          "Conteúdo",
          "Mostrar a tela com o calendário do mês sendo montado, dia por dia, sem roteiro decorado."
        ],
        [
          "Conexão",
          "\"Tudo o que você vê aqui foi feito do mesmo jeito que fazemos para os nossos clientes.\""
        ],
        [
          "Convite",
          "Enquete: \"Quer ver o passo a passo completo?\" Quero ver / Me conta mais"
        ]
      ]
    },
    {
      "tema": "Dica de marketing",
      "fmt": "Reels",
      "t": "Dica rápida: o primeiro segundo do seu post",
      "pollQ": "Seus posts fazem as pessoas pararem de rolar o feed?",
      "poll": ["Fazem","Não sei"],
      "f": [
        [
          "Gancho",
          "\"Você tem um segundo para fazer alguém parar de rolar o feed.\""
        ],
        [
          "Conteúdo",
          "Mostrar dois começos de post para o mesmo assunto: um genérico e um com uma pergunta que o cliente reconhece."
        ],
        [
          "Conexão",
          "\"A primeira frase decide se o resto vai ser lido.\""
        ],
        [
          "Convite",
          "\"Salva para lembrar na hora de escrever o próximo post.\""
        ]
      ]
    },
    {
      "tema": "Pergunta aos seguidores",
      "fmt": "Stories",
      "poll": [
        "Falta de tempo",
        "Não sei o que postar"
      ],
      "t": "Enquete: o que mais atrapalha o seu Instagram?",
      "f": [
        [
          "Gancho",
          "\"Seja sincero...\""
        ],
        [
          "Conteúdo",
          "Enquete com duas opções: falta de tempo ou não saber o que postar."
        ],
        [
          "Conexão",
          "As respostas viram os próximos conteúdos do perfil."
        ],
        [
          "Convite",
          "\"Responde aí que amanhã tem dica sobre isso.\""
        ]
      ]
    },
    {
      "tema": "Antes e depois",
      "fmt": "Carrossel",
      "t": "Antes e depois: o mesmo negócio, dois perfis",
      "pollQ": "Seu perfil mostra o quanto o seu serviço é bom?",
      "poll": ["Mostra","Ainda não"],
      "f": [
        [
          "Gancho",
          "\"O serviço é o mesmo. Veja o que muda no perfil.\""
        ],
        [
          "Conteúdo",
          "Página com um feed sem padrão e posts soltos; página seguinte com o mesmo negócio, cores da marca e post todo dia."
        ],
        [
          "Conexão",
          "O cliente julga a empresa pelo perfil antes mesmo de falar com ela."
        ],
        [
          "Convite",
          "\"Envia para quem está precisando organizar o Instagram.\""
        ]
      ]
    },
    {
      "tema": "Mito ou verdade",
      "fmt": "Post",
      "t": "Mito ou verdade: preciso postar todo dia para vender?",
      "f": [
        [
          "Gancho",
          "\"Postar todo dia é obrigatório?\""
        ],
        [
          "Conteúdo",
          "Explicar que constância importa mais do que quantidade: melhor um ritmo que se mantém do que uma semana cheia e um mês parado."
        ],
        [
          "Conexão",
          "\"O cliente lembra de quem aparece com frequência.\""
        ],
        [
          "Convite",
          "\"Comenta aqui: qual ritmo de posts você consegue manter hoje?\""
        ]
      ]
    },
    {
      "tema": "Na prática",
      "fmt": "Reels",
      "t": "Na prática: um post do zero em menos de um minuto",
      "pollQ": "Quer ver um post ficar pronto em menos de um minuto?",
      "poll": ["Quero ver","Já vi"],
      "f": [
        [
          "Gancho",
          "\"Cronômetro ligado: vamos montar um post.\""
        ],
        [
          "Conteúdo",
          "Gravar a tela abrindo o dia no calendário, conferindo o texto e a arte, aprovando e copiando a legenda."
        ],
        [
          "Conexão",
          "\"O tempo que sobra vai para o que faz o negócio crescer.\""
        ],
        [
          "Convite",
          "\"Quer ver isso com o seu negócio? Chama no direct.\""
        ]
      ]
    },
    {
      "tema": "Caixinha de perguntas",
      "fmt": "Stories",
      "poll": [
        "Tenho dúvida",
        "Quero dica"
      ],
      "t": "Caixinha: pergunte sobre o Instagram do seu negócio",
      "pollQ": "Tem alguma dúvida sobre o Instagram do seu negócio?",
      "f": [
        [
          "Gancho",
          "\"Dúvida sobre o Instagram do seu negócio? Pergunta aqui.\""
        ],
        [
          "Conteúdo",
          "Caixinha de perguntas aberta o dia todo. As respostas saem nos stories à noite."
        ],
        [
          "Conexão",
          "Mostra quem está por trás do perfil como quem ajuda, não só como quem vende."
        ],
        [
          "Convite",
          "\"Manda sua pergunta, até a mais básica.\""
        ]
      ]
    },
    {
      "tema": "Quem faz",
      "fmt": "Post",
      "t": "Quem está por trás deste perfil",
      "pollQ": "Quer conhecer quem está por trás deste perfil?",
      "poll": ["Quero","Já conheço"],
      "f": [
        [
          "Gancho",
          "\"Esse é o rosto por trás deste perfil.\""
        ],
        [
          "Conteúdo",
          "Foto da fundadora com o celular na mão e uma frase sobre por que criou o negócio."
        ],
        [
          "Conexão",
          "Pessoas confiam em pessoas: mostrar quem faz aproxima o cliente."
        ],
        [
          "Convite",
          "\"Conta aqui nos comentários: o que você mais quer ver neste perfil?\""
        ]
      ]
    }
  ],
}

export default ramo
