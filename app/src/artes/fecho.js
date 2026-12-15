// Frases da última página do carrossel, uma por ação: Siga (o @ do cliente), Salve e Envie. Cada frase fala só da
// sua ação; Salve e Envie falam do assunto do post (mala, documentos, cabelo...), sem chamar a IA. O assunto sai do
// título e do começo da legenda; a forma da frase varia de post para post (pelo título), para não ficar igual em todos.

const sem = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// Por ramo: [palavras do assunto, para que salvar, para quem enviar]. A primeira que bater no texto vale.
const ASSUNTOS = {
  turismo: [
    [/\b(mala|malas|bagage|franquia|despach)/, 'arrumar a mala sem surpresa no aeroporto', 'quem vai embarcar com você'],
    [/\b(passaporte|documento|visto|identidade|rg)\b/, 'não esquecer nenhum documento na hora de embarcar', 'quem vai viajar com você'],
    [/\b(seguro|cancela|imprevist)/, 'viajar com mais tranquilidade', 'quem está planejando uma viagem'],
    [/\b(econom|barat|parcel|preco|gastar|orcamento)/, 'planejar a próxima viagem gastando menos', 'quem sonha em viajar'],
    [/\b(crianca|filhos|familia)/, 'planejar a viagem em família', 'quem vai levar a família junto'],
    [/\b(aeroporto|voo|embarque|check-in|conexao)/, 'chegar ao aeroporto sem correria', 'quem vai embarcar com você'],
    [/\b(praia|destino|conhecer|roteiro|passeio|serra|natal|reveillon)/, 'lembrar deste destino na hora de planejar', 'quem você levaria nessa viagem'],
  ],
  beleza: [
    [/\b(cabelo|fios|escova|hidrata|corte|progressiva|mechas|coloracao)/, 'cuidar dos fios no dia a dia', 'aquela amiga que vive falando do cabelo'],
    [/\b(unha|unhas|esmalte|manicure|alongamento)/, 'deixar as unhas bonitas por mais tempo', 'a amiga que ama unha feita'],
    [/\b(pele|skincare|limpeza|acne|manchas|protetor)/, 'cuidar da pele com mais atenção', 'quem também quer uma pele mais bonita'],
    [/\b(sobrancelha|cilios|maquiagem|make)/, 'acertar no visual da próxima vez', 'a amiga que não sai sem make'],
    [/\b(noiva|festa|casamento|formatura)/, 'se preparar com calma para o grande dia', 'quem tem festa chegando'],
  ],
}

// Quando nenhum assunto bate: uma frase do ramo; os ramos sem frase própria usam a geral.
const PADRAO = {
  turismo: ['consultar antes da próxima viagem', 'quem vai viajar com você'],
  beleza: ['lembrar no seu próximo cuidado', 'uma amiga que vai gostar'],
  advocacia: ['ter à mão quando precisar', 'quem pode estar passando por isso'],
  psicologia: ['reler com calma quando precisar', 'alguém que pode se identificar'],
  ferramentas: ['ter à mão na próxima obra', 'quem vive fazendo reparo em casa'],
  marketing: ['usar no próximo post do seu negócio', 'quem tem um negócio e precisa ver isso'],
}
const GERAL = ['ver de novo quando precisar', 'quem precisa saber disso']

// O que a pessoa encontra no perfil, por ramo (a frase do Siga).
const SIGA = {
  turismo: 'dicas de viagem',
  beleza: 'dicas de beleza',
  advocacia: 'informação sobre os seus direitos',
  psicologia: 'conteúdos sobre saúde emocional',
  ferramentas: 'dicas de obra e reparo',
  marketing: 'dicas de marketing para o seu negócio',
}
const SIGA_GERAL = 'conteúdos como este'

// formas de cada frase (a escolha é pelo título)
const SALVE = [(para) => `Salve para ${para}.`, (para) => `Salve este post para ${para}.`]
const ENVIE = [(quem) => `Envie para ${quem}.`, (quem) => `Envie este post para ${quem}.`]

function hash(s) {
  let h = 2166136261
  for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619)
  return h >>> 0
}

// Assunto do Siga da criadora de conteúdo: "mais conteúdo sobre <nicho>". O nicho vai como foi digitado, só com a
// primeira letra minúscula (siglas como "TDAH" ficam iguais) e sem espaços sobrando.
function sigaDoNicho(nicho) {
  const n = String(nicho ?? '').trim().replace(/\s+/g, ' ')
  if (!n) return null
  const sigla = /^\p{Lu}{2}/u.test(n)
  return `conteúdo sobre ${sigla ? n : n.charAt(0).toLowerCase() + n.slice(1)}`
}

// post: { titulo, legenda, pilar }; ramoId: 'turismo', 'beleza'...; insta: o @ do cliente (com ou sem arroba);
// nicho: sobre o que é o perfil (só a criadora de conteúdo usa); fraseSiga: a frase própria do fechamento da criadora
// (negocios.siga_frase), que fica no lugar de "para mais conteúdo sobre <nicho>".
// Devolve { siga, salve, envie }; siga = null quando o cliente não tem Instagram.
export function fraseDoFecho(post, ramoId, insta, nicho, fraseSiga) {
  const titulo = sem(post?.titulo)
  const comeco = sem(String(post?.legenda ?? '').split(/\n\s*\n/).slice(0, 2).join(' '))
  const lista = ASSUNTOS[ramoId] ?? []
  // o título manda; só sem assunto no título é que o começo da legenda decide
  const achado = lista.find(([re]) => re.test(titulo)) ?? lista.find(([re]) => re.test(comeco))
  const [para, quem] = achado ? achado.slice(1) : (PADRAO[ramoId] ?? GERAL)
  const h = hash(post?.titulo ?? '')
  const arroba = String(insta ?? '').trim().replace(/^@+/, '')
  return {
    siga: arroba && fraseSiga?.trim() ? `Siga @${arroba}. ${/[.!?…]$/.test(fraseSiga.trim()) ? fraseSiga.trim() : `${fraseSiga.trim()}.`}`
      : arroba ? `Siga @${arroba} para mais ${(ramoId === 'criadora' && sigaDoNicho(nicho)) || SIGA[ramoId] || SIGA_GERAL}.` : null,
    salve: SALVE[h % SALVE.length](para),
    envie: ENVIE[(h >>> 3) % ENVIE.length](quem),
  }
}
