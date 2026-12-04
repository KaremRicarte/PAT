-- PAT · Tom da ideia e do post: decide a foto da arte (leve = modelo sorrindo, intimo = modelo séria ou pensativa).
-- ideias.tom vem do catálogo; posts.tom é copiado da ideia na hora de gerar (null = leve para o app).
alter table public.ideias add column tom text not null default 'leve' check (tom in ('leve', 'intimo'));
alter table public.posts add column tom text check (tom in ('leve', 'intimo'));

-- criar_mes grava também posts.tom. Mesmo corpo da 20261202000001; só acrescenta a coluna.
-- (CREATE OR REPLACE: mesma assinatura, então os grants/revokes já existentes continuam; reafirmados abaixo.)
create or replace function public.criar_mes(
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
                            hashtags, horario, roteiro, produto_id, ordem, preco_de, preco_por, ocasiao, ideia_id, tom)
  select v_mes, x.data, x.rede, x.tipo, x.formato, x.pilar, x.titulo, x.legenda,
         coalesce(x.hashtags, '{}'), x.horario, x.roteiro, x.produto_id, x.ordem,
         x.preco_de, x.preco_por, x.ocasiao, x.ideia_id, x.tom
  from jsonb_to_recordset(p_posts) as x(
    data date, rede text, tipo text, formato text, pilar text, titulo text, legenda text,
    hashtags text[], horario text, roteiro text, produto_id uuid, ordem int,
    preco_de numeric, preco_por numeric, ocasiao jsonb, ideia_id text, tom text);

  return v_mes;
end
$$;
revoke execute on function public.criar_mes(uuid, text, text, text, jsonb, text[], text[]) from public, anon, authenticated;
grant execute on function public.criar_mes(uuid, text, text, text, jsonb, text[], text[]) to service_role;
