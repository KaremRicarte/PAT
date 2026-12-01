-- PAT v2 · Cota de IA por cliente em R$ (spec 2026-12-01-pat-cota-de-ia-design.md).
-- Cotação do dólar, configuração, cota por cliente, custo em R$ congelado em cada uso e RPCs do painel.

-- 1. Cotação do dólar (uma por dia). Só o admin lê; só o service_role escreve.
create table public.cotacoes (
  dia date primary key,
  usd_brl numeric(10, 4) not null,
  buscada_em timestamptz not null default now()
);
alter table public.cotacoes enable row level security;
revoke all on public.cotacoes from anon, authenticated;
grant select on public.cotacoes to authenticated;
create policy cotacoes_ler on public.cotacoes for select to authenticated
  using ((select public.is_admin()));

-- 2. Configuração (linha única)
create table public.config_ia (
  id int primary key check (id = 1),
  acrescimo_cartao_pct numeric(5, 2) not null default 6,
  cota_padrao_brl numeric(10, 2) not null default 25,
  saldo_informado_usd numeric(12, 2),
  saldo_informado_em timestamptz
);
insert into public.config_ia (id) values (1);
alter table public.config_ia enable row level security;
revoke all on public.config_ia from anon, authenticated;
grant select, update on public.config_ia to authenticated;
create policy config_ia_ler on public.config_ia for select to authenticated
  using ((select public.is_admin()));
create policy config_ia_altera on public.config_ia for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- 3. Cota mensal por cliente
create table public.cotas_ia (
  cliente_id uuid primary key references public.clientes on delete cascade,
  cota_brl numeric(10, 2) not null
);
alter table public.cotas_ia enable row level security;
revoke all on public.cotas_ia from anon, authenticated;
grant select, update on public.cotas_ia to authenticated;
create policy cotas_ia_ler on public.cotas_ia for select to authenticated
  using ((select public.is_admin()));
create policy cotas_ia_altera on public.cotas_ia for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

insert into public.cotas_ia (cliente_id, cota_brl)
select id, (select cota_padrao_brl from public.config_ia where id = 1) from public.clientes;

create function public.cotas_ia_novo_cliente() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.cotas_ia (cliente_id, cota_brl)
  values (new.id, (select cota_padrao_brl from public.config_ia where id = 1))
  on conflict do nothing;
  return new;
end
$$;
revoke execute on function public.cotas_ia_novo_cliente() from public, anon, authenticated;
create trigger clientes_cota_ia after insert on public.clientes
  for each row execute function public.cotas_ia_novo_cliente();

-- 4. Aviso de cota visto (ano-mês). O cliente só grava pela RPC; a coluna não entra em grant de update.
alter table public.clientes add column aviso_cota_visto text;

-- 5. uso_ia: cotação, custo em R$ e falha. O check de tipo já aceita 'gerada' (20261118000005).
alter table public.uso_ia
  add column cotacao numeric(10, 4),
  add column custo_brl numeric(10, 4),
  add column falha text check (falha in ('credito', 'conta'));

create function public.uso_ia_custo_brl() returns trigger
language plpgsql
set search_path = ''
as $$
declare v_cot numeric;
begin
  select usd_brl into v_cot from public.cotacoes
  where dia <= (now() at time zone 'America/Sao_Paulo')::date
  order by dia desc limit 1;
  if v_cot is not null then
    new.cotacao := v_cot;
    new.custo_brl := coalesce(new.custo_usd, 0) * v_cot
      * (1 + (select acrescimo_cartao_pct from public.config_ia where id = 1) / 100);
  else
    new.cotacao := null;
    new.custo_brl := null;
  end if;
  return new;
end
$$;
create trigger uso_ia_custo_brl before insert on public.uso_ia
  for each row execute function public.uso_ia_custo_brl();

create function public.preencher_custo_brl() returns int
language plpgsql
set search_path = ''
as $$
declare v_cot numeric; v_n int;
begin
  select usd_brl into v_cot from public.cotacoes order by dia desc limit 1;
  if v_cot is null then return 0; end if;
  update public.uso_ia
  set cotacao = v_cot,
      custo_brl = coalesce(custo_usd, 0) * v_cot
        * (1 + (select acrescimo_cartao_pct from public.config_ia where id = 1) / 100)
  where custo_brl is null;
  get diagnostics v_n = row_count;
  return v_n;
end
$$;
revoke execute on function public.preencher_custo_brl() from public, anon, authenticated;
grant execute on function public.preencher_custo_brl() to service_role;

-- 6. Quanto ainda resta da cota do mês (SP). Conta de teste: null.
create function public.ia_restante_brl(p_cliente uuid) returns numeric
language sql stable
set search_path = ''
as $$
  select case when coalesce(c.teste, false) then null else
    coalesce((select cota_brl from public.cotas_ia where cliente_id = p_cliente),
             (select cota_padrao_brl from public.config_ia where id = 1))
    - coalesce((
      select sum(coalesce(u.custo_brl,
        u.custo_usd
          * coalesce((select usd_brl from public.cotacoes order by dia desc limit 1), 6.00)
          * (1 + (select acrescimo_cartao_pct from public.config_ia where id = 1) / 100)))
      from public.uso_ia u
      where u.cliente_id = p_cliente
        and (u.criado_em at time zone 'America/Sao_Paulo') >= date_trunc('month', now() at time zone 'America/Sao_Paulo')
        and u.criado_em >= coalesce(c.teste_fim, '-infinity')
    ), 0)
  end
  from (select (select teste from public.clientes where id = p_cliente) as teste,
               (select teste_fim from public.clientes where id = p_cliente) as teste_fim) c
$$;
revoke execute on function public.ia_restante_brl(uuid) from public, anon, authenticated;
grant execute on function public.ia_restante_brl(uuid) to service_role;

create function public.ia_do_mes_esgotada() returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(public.ia_restante_brl(auth.uid()) <= 0, false)
$$;
revoke execute on function public.ia_do_mes_esgotada() from public, anon;
grant execute on function public.ia_do_mes_esgotada() to authenticated;

create function public.marcar_aviso_cota_visto() returns void
language sql security definer
set search_path = ''
as $$
  update public.clientes
  set aviso_cota_visto = to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM')
  where id = auth.uid()
$$;
revoke execute on function public.marcar_aviso_cota_visto() from public, anon;
grant execute on function public.marcar_aviso_cota_visto() to authenticated;

-- 7. RPCs do painel (só admin; para os outros, nada)
create function public.ia_parada() returns table (desde timestamptz, credito boolean, posts int)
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
     where p.ia_estado = 'desistiu' and p.origem = 'modelo' and p.ia_em >= s.desde)
  from (select min(criado_em) as desde, bool_or(falha = 'credito') as credito from seq) s
  where public.is_admin()
    and (select count(*) from ultimas) = 5
    and (select count(*) from ultimas where falha is not null) = 5
$$;
revoke execute on function public.ia_parada() from public, anon;
grant execute on function public.ia_parada() to authenticated;

create function public.recolocar_na_fila() returns int
language plpgsql security definer
set search_path = ''
as $$
declare v_n int;
begin
  if not public.is_admin() then return 0; end if;
  update public.posts set ia_estado = 'fila'
  where ia_estado = 'desistiu' and origem = 'modelo'
    and estado in ('gerado', 'reprovado') and postado_em is null
    and data >= (now() at time zone 'America/Sao_Paulo')::date;
  get diagnostics v_n = row_count;
  return v_n;
end
$$;
revoke execute on function public.recolocar_na_fila() from public, anon;
grant execute on function public.recolocar_na_fila() to authenticated;

create function public.gasto_anthropic_desde(p_desde timestamptz) returns numeric
language sql stable security definer
set search_path = ''
as $$
  select case when public.is_admin() then
    coalesce((select sum(custo_usd) from public.uso_ia where tipo <> 'gerada' and criado_em >= p_desde), 0)
  end
$$;
revoke execute on function public.gasto_anthropic_desde(timestamptz) from public, anon;
grant execute on function public.gasto_anthropic_desde(timestamptz) to authenticated;

-- 8. Agenda: busca a cotação do dólar todo dia (13h30 em SP). Mesmo padrão do melhorar-posts.
-- No Vault, uma vez por projeto: select vault.create_secret('https://<ref>.supabase.co/functions/v1/cotacao-dolar', 'cotacao_url');
-- Enquanto não existir (ou a função não estiver publicada), a chamada falha sem efeito.
select cron.schedule('cotacao-dolar', '30 16 * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'cotacao_url'),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-melhorar-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'melhorar_posts_secret')
    ),
    body := '{}'::jsonb
  )
$$);
