-- PAT v2 · Banco de ideias (spec 2026-12-01-pat-banco-de-ideias-design.md).
-- Ideias de conteúdo por ramo; cada post guarda de que ideia veio e o mês guarda a lista escolhida.

-- 1. Ideias. Só a administração lê/escreve pelo app; as funções leem com a chave de serviço.
create table public.ideias (
  id text primary key,
  ramo text not null,
  categoria text not null,
  subcategoria text not null,
  tema text not null,
  titulo text not null,
  formato text not null check (formato in
    ('carrossel', 'reels', 'estatico', 'stories', 'stories_enquete', 'stories_quiz', 'stories_perguntas')),
  objetivo text not null,
  etapa_funil text not null,
  publico text not null,
  sazonalidade int[] check (sazonalidade is null or sazonalidade <@ '{1,2,3,4,5,6,7,8,9,10,11,12}'::int[]), -- null = permanente
  quadro text,   -- com {loja} no lugar do nome da empresa
  destino text,  -- só entra para quem tem produto com esse destino
  gancho text not null,
  conteudo text not null,
  conexao text not null,
  convite text not null,
  enquete text[] check (enquete is null or cardinality(enquete) = 2),
  pede_material boolean not null default false,
  ativa boolean not null default false,  -- só a Karem ativa
  criada_em timestamptz not null default now()
);
create index ideias_ramo_ativa_idx on public.ideias (ramo, ativa);

alter table public.ideias enable row level security;
revoke all on public.ideias from anon, authenticated;
grant select, insert, update, delete on public.ideias to authenticated;
create policy ideias_ler on public.ideias for select to authenticated
  using ((select public.is_admin()));
create policy ideias_cria on public.ideias for insert to authenticated
  with check ((select public.is_admin()));
create policy ideias_altera on public.ideias for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy ideias_apaga on public.ideias for delete to authenticated
  using ((select public.is_admin()));

-- 2. Histórico: de que ideia veio cada post e as ideias escolhidas para o mês (na ordem de uso).
-- O cliente não altera estas colunas (os grants de update do cliente são só por colunas).
alter table public.posts add column ideia_id text references public.ideias (id) on delete set null;
create index posts_ideia_idx on public.posts (ideia_id) where ideia_id is not null;
alter table public.meses add column ideias text[] not null default '{}';

-- 3. criar_mes grava as ideias do mês e o ideia_id de cada post. Mesmo corpo da 20261119000001.
drop function public.criar_mes(uuid, text, text, text, jsonb, text[]);
create function public.criar_mes(
  p_cliente uuid, p_ano_mes text, p_estrategia text, p_origem text, p_posts jsonb,
  p_redes text[] default '{instagram,facebook,tiktok,whatsapp}',
  p_ideias text[] default '{}'
) returns uuid
language plpgsql
set search_path = ''
as $$
declare v_mes uuid;
begin
  insert into public.meses (cliente_id, ano_mes, estrategia, origem, redes, ideias)
  values (p_cliente, p_ano_mes, p_estrategia, p_origem, p_redes, coalesce(p_ideias, '{}'))
  returning id into v_mes;

  insert into public.posts (mes_id, data, rede, tipo, formato, pilar, titulo, legenda,
                            hashtags, horario, roteiro, produto_id, ordem, preco_de, preco_por, ocasiao, ideia_id)
  select v_mes, x.data, x.rede, x.tipo, x.formato, x.pilar, x.titulo, x.legenda,
         coalesce(x.hashtags, '{}'), x.horario, x.roteiro, x.produto_id, x.ordem,
         x.preco_de, x.preco_por, x.ocasiao, x.ideia_id
  from jsonb_to_recordset(p_posts) as x(
    data date, rede text, tipo text, formato text, pilar text, titulo text, legenda text,
    hashtags text[], horario text, roteiro text, produto_id uuid, ordem int,
    preco_de numeric, preco_por numeric, ocasiao jsonb, ideia_id text);

  return v_mes;
end
$$;
revoke execute on function public.criar_mes(uuid, text, text, text, jsonb, text[], text[]) from public, anon, authenticated;
grant execute on function public.criar_mes(uuid, text, text, text, jsonb, text[], text[]) to service_role;
