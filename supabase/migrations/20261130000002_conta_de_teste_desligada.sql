-- PAT v2 · Conta de teste desligada = cliente real (spec 2026-11-30-pat-conta-de-teste-design.md).
-- Ao desligar a chave, o uso feito durante o teste deixa de contar no limite: os contadores só olham o uso
-- depois de teste_fim (gravado pelo gatilho quando a chave passa de ligada para desligada).
alter table public.clientes
  add column teste_fim timestamptz;

create function public.marcar_fim_do_teste() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.teste and not new.teste then new.teste_fim := now(); end if;
  return new;
end
$$;

create trigger clientes_fim_do_teste before update of teste on public.clientes
  for each row execute function public.marcar_fim_do_teste();

create or replace function public.uso_ia_no_mes(p_cliente uuid) returns int
language sql stable
set search_path = ''
as $$
  select case when c.teste then 0 else (
    select count(*)::int from public.uso_ia u
    where u.cliente_id = p_cliente
      and u.tipo <> 'gerada'
      and (u.criado_em at time zone 'America/Sao_Paulo') >= date_trunc('month', now() at time zone 'America/Sao_Paulo')
      and u.criado_em >= coalesce(c.teste_fim, '-infinity')
  ) end
  from (select coalesce((select teste from public.clientes where id = p_cliente), false) as teste,
               (select teste_fim from public.clientes where id = p_cliente) as teste_fim) c
$$;
revoke execute on function public.uso_ia_no_mes(uuid) from public, anon, authenticated;
grant execute on function public.uso_ia_no_mes(uuid) to service_role;

create or replace function public.uso_ia_geradas_no_mes(p_cliente uuid) returns int
language sql stable
set search_path = ''
as $$
  select case when c.teste then 0 else (
    select count(*)::int from public.uso_ia u
    where u.cliente_id = p_cliente
      and u.tipo = 'gerada'
      and (u.criado_em at time zone 'America/Sao_Paulo') >= date_trunc('month', now() at time zone 'America/Sao_Paulo')
      and u.criado_em >= coalesce(c.teste_fim, '-infinity')
  ) end
  from (select coalesce((select teste from public.clientes where id = p_cliente), false) as teste,
               (select teste_fim from public.clientes where id = p_cliente) as teste_fim) c
$$;
revoke execute on function public.uso_ia_geradas_no_mes(uuid) from public, anon, authenticated;
grant execute on function public.uso_ia_geradas_no_mes(uuid) to service_role;
