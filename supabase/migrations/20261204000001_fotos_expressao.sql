-- Expressão da pessoa na foto, para combinar com o tom do texto da arte. Null = ainda não descrita (tratada como neutra).
alter table public.fotos_ia
  add column if not exists expressao text check (expressao in ('sorrindo', 'seria', 'neutra'));
