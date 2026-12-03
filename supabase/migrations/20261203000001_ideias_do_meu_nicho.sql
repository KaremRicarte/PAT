-- PAT v2 · Escolha de ideias da criadora: catálogo ativo do nicho dela + quando usou cada ideia.
-- O cliente não lê public.ideias (só a administração); esta função devolve só o que a criadora precisa.

create extension if not exists unaccent with schema extensions;

create function public.ideias_do_meu_nicho()
returns table (id text, categoria text, titulo text, formato text, sazonalidade int[], ultimo_uso text)
language sql stable security definer set search_path = ''
as $$
  select i.id, i.categoria, i.titulo, i.formato, i.sazonalidade,
    (select max(m.ano_mes) from public.meses m
      join public.posts p on p.mes_id = m.id
      where m.cliente_id = c.id and p.ideia_id = i.id) as ultimo_uso
  from public.clientes c
  join public.negocios n on n.cliente_id = c.id
  join public.ideias i on i.ramo = 'criadora' and i.ativa
    -- mesma normalização de normalizarNicho: sem acento, minúsculas, espaços colapsados
    and i.nicho = btrim(regexp_replace(lower(extensions.unaccent(n.nicho)), '\s+', ' ', 'g'))
  where c.id = (select auth.uid()) and c.ramo = 'criadora'
  order by i.id;
$$;

revoke all on function public.ideias_do_meu_nicho() from public, anon;
grant execute on function public.ideias_do_meu_nicho() to authenticated;
