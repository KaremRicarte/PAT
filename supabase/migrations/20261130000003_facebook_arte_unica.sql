-- PAT v2 · Facebook em imagem única (spec 2026-11-30-pat-formato-por-rede-design.md).
-- Os posts de Facebook já gerados, ainda não postados e de hoje em diante deixam de ser carrossel.
-- Texto e imagem ficam como estão.
update public.posts
set formato = 'arte'
where rede = 'facebook' and tipo = 'feed' and formato = 'carrossel'
  and postado_em is null
  and data >= (now() at time zone 'America/Sao_Paulo')::date;
