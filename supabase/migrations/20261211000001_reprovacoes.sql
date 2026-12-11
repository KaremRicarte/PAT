-- PAT v2 · Motivo da reprovação.
-- Quando o cliente reprova um post, registra por quê e o que fez em seguida.
-- O cliente só insere e lê as próprias; a administração lê todas. Ninguém altera pelo app.

create table public.reprovacoes (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null default auth.uid() references public.clientes (id) on delete cascade,
  post_id uuid references public.posts (id) on delete set null,
  motivo text not null check (motivo in ('incompleta', 'imagem', 'nicho', 'outro')),
  detalhe text check (detalhe is null or char_length(detalhe) <= 300),
  acao text not null check (acao in ('gerar', 'imagem', 'descartar')),
  -- retrato do post no momento da reprovação (o post pode mudar ou sumir depois)
  ramo text,
  nicho text,
  rede text,
  tipo text,
  formato text,
  pilar text,
  origem text,
  ideia_id text,
  titulo text,
  legenda text,
  foto_path text,
  produto_id uuid,
  criado_em timestamptz not null default now()
);
create index reprovacoes_cliente_criado_idx on public.reprovacoes (cliente_id, criado_em);
create index reprovacoes_motivo_idx on public.reprovacoes (motivo);

alter table public.reprovacoes enable row level security;
revoke all on public.reprovacoes from anon, authenticated;
grant select, insert on public.reprovacoes to authenticated;
create policy reprovacoes_cria on public.reprovacoes for insert to authenticated
  with check (
    cliente_id = (select auth.uid())
    and (post_id is null or exists (
      select 1 from public.posts p join public.meses m on m.id = p.mes_id
      where p.id = post_id and m.cliente_id = (select auth.uid())))
  );
create policy reprovacoes_ler on public.reprovacoes for select to authenticated
  using (cliente_id = (select auth.uid()) or (select public.is_admin()));
