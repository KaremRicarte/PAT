# PAT – Motivo da reprovação (Parte 1 do aprendizado) – design curto

Aprovado pela Karem em 2026-12-11.

## Por quê
Posts do Floresça por Você (11/12) saíram sem sentido completo: a arte "Você não precisa merecer o DESCANSO" não diz o porquê, e o stories "Esse assunto faz sentido para você?" não diz qual assunto. A Karem quer saber por que cada post é reprovado, corrigir na hora conforme o motivo e guardar os dados para o PAT aprender (Parte 2: preferências por cliente; Parte 3: relatório no painel admin — fora deste escopo).

## Objetivos
1. Reprovar abre primeiro "Por que este post não serve?" com 4 motivos, **obrigatório** (um toque):
   - `incompleta` — Mensagem incompleta ou confusa
   - `imagem` — A imagem não combina com a mensagem
   - `nicho` — Assunto fora do meu nicho
   - `outro` — Outro motivo (campo de texto opcional, até 300 caracteres)
2. Depois do motivo, as ações:
   - incompleta → "Gerar outro" (a IA recebe o motivo e o título/legenda anterior para corrigir) + "Só descartar"
   - imagem → "Trocar imagem" (abre a janela de troca de foto existente) + "Só descartar"; se o post não tem foto para trocar, mostra "Gerar outro"
   - nicho → "Gerar outro" (tema diferente; o motivo vai para a IA) + "Só descartar"
   - outro → "Gerar outro" (o texto do cliente vai para a IA) + "Só descartar"
3. Grava cada reprovação numa tabela nova `reprovacoes` com uma **cópia do post** no momento (título, legenda, rede, tipo, formato, pilar, origem, ideia_id, foto_path, produto_id), motivo, detalhe, a ação escolhida e o ramo/nicho. Necessário porque "Gerar outro" sobrescreve o texto.
4. Regra "mensagem completa" no prompt da IA: a frase de destaque sempre traz a afirmação e o motivo; a pergunta do stories nomeia o tema.
5. Correções nos posts sem IA:
   - arte de ideia estática: leva também a frase que completa (o `gancho`/primeiro parágrafo da `conexao` da ideia), não só o título;
   - a reserva genérica do stories "Esse assunto faz sentido para você?" vira uma pergunta que nomeia o tema.

## Fora do escopo
Aprender com aprovados/reprovados (Parte 2), relatório no admin (Parte 3), novos motivos.

## Abordagens consideradas
- **Motivo antes das ações, obrigatório (escolhida):** dados completos, ação certa para cada motivo.
- Motivo opcional depois da ação: menos atrito, mas dados fracos e sem adaptar a correção.
- Só guardar o estado "reprovado" no post: perde o texto reprovado ao gerar outro.

## Restrições
- RLS: o cliente só insere/lê reprovações dos próprios posts; admin lê todas.
- A troca de imagem não consome troca de texto (segue a regra atual).
- Conta de teste continua sem limite.
- Textos em `app/src/textos.js`; acessível (rádios com rótulo, foco, leitor de tela).

## Decisões deixadas ao construtor
Nomes exatos de colunas; se a gravação da reprovação acontece no cliente (insert com RLS) ou na função trocar-post (preferir: cliente grava ao confirmar o motivo, trocar-post recebe `motivo`/`detalhe` opcionais para o prompt).
