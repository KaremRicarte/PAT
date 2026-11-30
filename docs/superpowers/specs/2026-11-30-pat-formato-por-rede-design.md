# PAT – Formato e medida por rede (design curto)

Data: 2026-11-30 · Aprovado pela Karem em 2026-11-30.

## Por quê
Cada dia tem um assunto só, em todas as redes (decisão mantida). Mas cada rede pede um formato de mídia; hoje o
Facebook sai com o mesmo carrossel do Instagram, e o dia parece repetido.

## Decidido
| Rede | Formato | Medida |
|---|---|---|
| Instagram feed | carrossel (vitrine/promoção em arte única) — sem mudança | 1080×1350 |
| Instagram Stories | uma tela com enquete — sem mudança | 1080×1920 |
| Facebook | **imagem única** (formato `arte`), legenda mais longa e conversada | 1080×1350 |
| WhatsApp Status | uma tela; convite próprio: "Me chama aqui que eu te passo os detalhes." | 1080×1920 |
| TikTok/Reels | vídeo como hoje (720×1280, 9:16); **capa** passa a 1080×1920 | vídeo 720×1280, capa 1080×1920 |

- Vale para meses novos, "Refazer", trocas e para a IA (instruções por rede).
- Posts de Facebook já gerados, não postados e de hoje em diante passam de carrossel para imagem única (texto e imagem mantidos).

## Abordagens
Uma só faz sentido: mudar o formato onde a pauta do dia vira posts por rede (`gerar.ts`), que todas as funções usam.
Alternativa descartada: formatos escolhidos pelo cliente/admin por rede — ninguém pediu e complica o quiz.

## Fora
Variar o desenho das artes dentro de cada formato (próximo item, com as referências da Karem).
