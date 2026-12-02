-- PAT v2 · Perfil de criadora de conteúdo.
-- Nicho do negócio, chave das ideias (só o admin liga) e ideias por nicho.

-- 1. Nicho: sobre o que é o perfil (só a criadora responde; 2 a 60 caracteres sem contar os espaços das pontas).
alter table public.negocios
  add column nicho text check (nicho is null or char_length(btrim(nicho)) between 2 and 60);

-- 2. Chave "Usar o texto das ideias como está". Mesmo esquema da coluna teste: o cliente só tem
-- select/update na tabela e a única política de update em clientes é a do admin (clientes_admin_altera).
alter table public.clientes
  add column ideias_sem_ia boolean not null default false;

-- 3. Ideias por nicho (null = vale para o ramo todo, como o banco do Turismo).
alter table public.ideias add column nicho text;
create index ideias_ramo_nicho_ativa_idx on public.ideias (ramo, nicho, ativa);
