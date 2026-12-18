-- PAT v2 · Pergunta própria da enquete de cada ideia (a que vai desenhada na arte do story).
-- Só a criadora usa por enquanto; nas outras ideias fica null e o story usa a pergunta de sempre.
alter table public.ideias
  add column enquete_pergunta text check (enquete_pergunta is null or (char_length(enquete_pergunta) <= 80 and enquete_pergunta like '%?'));
