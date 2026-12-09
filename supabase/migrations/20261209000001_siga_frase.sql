-- PAT v2 · Frase própria do fechamento da criadora: "Siga @perfil. <frase>" no lugar de
-- "Siga @perfil para mais conteúdo sobre <nicho>". O nicho continua escolhendo as fotos e as ideias.
alter table public.negocios
  add column if not exists siga_frase text check (siga_frase is null or char_length(btrim(siga_frase)) between 2 and 120);
