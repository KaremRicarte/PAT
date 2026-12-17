# PAT – Story de enquete com o adesivo do Instagram – design curto

Aprovado pela Karem em 2026-12-17 ("aprovo, pergunta só no adesivo").

## Por quê
Hoje a arte do story de enquete desenha um cartão falso de enquete (pergunta + "Faz sentido / Quero saber mais") ou escreve a pergunta grande + "Vote na enquete aqui embaixo". Ninguém vota num desenho; para a enquete funcionar o cliente precisa pôr o adesivo Enquete do Instagram, e o desenho atrapalha (ocupa o lugar e repete a pergunta).

## Objetivos
1. **Arte sem enquete e sem a pergunta.** Em todo story de enquete (Instagram, `tipo = stories`, legenda com linha `Enquete: a / b`):
   - modelo com foto m26 (`app/src/artes/modelos/paginas.js`): fica a foto P&B, o granulado e o rabisco à mão apontando para um **espaço livre** no terço de baixo; sem o cartão e sem texto da pergunta;
   - artes sem foto (família em `app/src/artes/familia.js` e looks em `app/src/artes/desenho.js` `arteUnica`): sem o título-pergunta e sem o apoio "Vote na enquete aqui embaixo"; fica o rótulo/assinatura de sempre e o mesmo rabisco apontando para o espaço livre de baixo.
   - O espaço livre: faixa horizontal centrada, cerca de 72% da largura e 22% da altura, acima da assinatura — onde o adesivo vai.
2. **Contorno só na tela.** A prévia do app mostra um retângulo de cantos arredondados, tracejado, no espaço livre, com o texto pequeno "Adesivo da enquete aqui". O arquivo baixado/enviado sai **sem** contorno. (Opção de desenho `previa: true`, passada só pelos desenhos de tela.)
3. **Quadro da enquete na tela do post** (stories de enquete): título "Enquete para colar no Instagram", a pergunta, as duas opções e o botão "Copiar pergunta" (copia só a pergunta; aviso "Pergunta copiada").
4. **Enviar para o Instagram – Story** copia a **pergunta** (não a legenda) e a dica vira: "Na lista que abrir, toque em Instagram e escolha Stories. Depois toque no ícone de adesivos ☺, escolha Enquete, cole a pergunta e digite as opções: {o1} / {o2}."

## Fora do escopo
Status do WhatsApp (não tem enquete), story de caixinha de perguntas, mudanças no texto gerado.

## Abordagens
- **Escolhida:** arte limpa + pergunta para copiar + espaço reservado (a enquete vira real e votável).
- Manter a pergunta no alto da imagem: recusada pela Karem (repete a pergunta).
- Manter o cartão desenhado: não é votável.

## Regras
- Uma função pura `enqueteDoPost(post) → { pergunta, opcoes: [a, b] } | null` (pergunta = título; opções da linha `Enquete:`), usada pela tela e pelo envio; `null` fora de story de enquete do Instagram.
- Textos todos em `app/src/textos.js`. Texto da arte sempre legível (regra das artes).
