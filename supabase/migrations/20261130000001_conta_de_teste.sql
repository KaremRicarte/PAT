-- PAT v2 · Conta de teste (spec 2026-11-30-pat-conta-de-teste-design.md).
-- Só o admin liga (a política clientes_admin_altera é a única de update em clientes).
-- Ligada: os contadores da IA devolvem 0 (sem limite) — o uso continua registrado em uso_ia — e a conta pode
-- recomeçar um mês (recomecar_mes).
alter table public.clientes
  add column teste boolean not null default false;

-- chamadas de IA no mês (limite de 400): as imagens geradas ficam de fora; conta de teste não tem limite
create or replace function public.uso_ia_no_mes(p_cliente uuid) returns int
language sql stable
set search_path = ''
as $$
  select case when coalesce((select c.teste from public.clientes c where c.id = p_cliente), false) then 0 else (
    select count(*)::int from public.uso_ia
    where cliente_id = p_cliente
      and tipo <> 'gerada'
      and (criado_em at time zone 'America/Sao_Paulo') >= date_trunc('month', now() at time zone 'America/Sao_Paulo')
  ) end
$$;
revoke execute on function public.uso_ia_no_mes(uuid) from public, anon, authenticated;
grant execute on function public.uso_ia_no_mes(uuid) to service_role;

-- imagens geradas no mês do calendário (São Paulo); conta de teste não tem limite
create or replace function public.uso_ia_geradas_no_mes(p_cliente uuid) returns int
language sql stable
set search_path = ''
as $$
  select case when coalesce((select c.teste from public.clientes c where c.id = p_cliente), false) then 0 else (
    select count(*)::int from public.uso_ia
    where cliente_id = p_cliente
      and tipo = 'gerada'
      and (criado_em at time zone 'America/Sao_Paulo') >= date_trunc('month', now() at time zone 'America/Sao_Paulo')
  ) end
$$;
revoke execute on function public.uso_ia_geradas_no_mes(uuid) from public, anon, authenticated;
grant execute on function public.uso_ia_geradas_no_mes(uuid) to service_role;

-- Conta de teste apaga um mês dela (os posts vão junto, em cascata) para gerar de novo.
-- Confere no servidor: só a própria conta, de teste e ativa. true = apagou.
create function public.recomecar_mes(p_ano_mes text) returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  delete from public.meses m
  where m.cliente_id = auth.uid()
    and m.ano_mes = p_ano_mes
    and exists (select 1 from public.clientes c where c.id = auth.uid() and c.teste and c.situacao = 'ativo');
  return found;
end
$$;
revoke execute on function public.recomecar_mes(text) from public, anon;
grant execute on function public.recomecar_mes(text) to authenticated;
