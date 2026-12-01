-- A IA parada conta também os posts da primeira leva, que desistiram um pouco antes da 1ª falha registrada.
create or replace function public.ia_parada() returns table (desde timestamptz, credito boolean, posts int)
language sql stable security definer
set search_path = ''
as $$
  with ultimas as (
    select criado_em, falha from public.uso_ia
    where tipo <> 'gerada'
    order by criado_em desc, id desc
    limit 5
  ),
  corte as (
    select coalesce(max(criado_em), '-infinity') as ate
    from public.uso_ia where tipo <> 'gerada' and falha is null
  ),
  seq as (
    select u.criado_em, u.falha from public.uso_ia u, corte
    where u.tipo <> 'gerada' and u.falha is not null and u.criado_em > corte.ate
  )
  select s.desde, s.credito,
    (select count(*)::int from public.posts p
     where p.ia_estado = 'desistiu' and p.origem = 'modelo' and p.ia_em >= s.desde - interval '5 minutes')
  from (select min(criado_em) as desde, bool_or(falha = 'credito') as credito from seq) s
  where public.is_admin()
    and (select count(*) from ultimas) = 5
    and (select count(*) from ultimas where falha is not null) = 5
$$;
revoke execute on function public.ia_parada() from public, anon;
grant execute on function public.ia_parada() to authenticated;
