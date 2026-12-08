-- Vídeo da criadora: ela escolhe se o PAT monta (montagem) ou se ela grava (gravar).
-- O cliente passa a poder mudar posts.formato, mas só entre 'montagem' e 'gravar', e só em post de vídeo.
grant update (formato) on public.posts to authenticated;

create or replace function public.posts_cliente_regras() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.role() = 'authenticated' then
    if new.estado is distinct from old.estado and new.estado not in ('gerado', 'aprovado', 'reprovado') then
      raise exception 'Situação não permitida.' using errcode = '42501';
    end if;
    if new.foto_path is distinct from old.foto_path
      and new.foto_path is not null and new.foto_path not like auth.uid()::text || '/%' then
      raise exception 'Foto fora da sua pasta.' using errcode = '42501';
    end if;
    if new.sem_foto and new.sem_foto is distinct from old.sem_foto
      and not exists (
        select 1 from public.clientes c
        where c.id = auth.uid() and c.ramo in ('advocacia', 'psicologia', 'criadora')
      ) then
      raise exception 'Sem foto só vale nos ramos só de texto.' using errcode = '42501';
    end if;
    if new.formato is distinct from old.formato
      and not (old.tipo = 'video' and old.formato in ('montagem', 'gravar') and new.formato in ('montagem', 'gravar')) then
      raise exception 'Só o vídeo troca entre montar e gravar.' using errcode = '42501';
    end if;
    -- a hora do "postado" é sempre a do servidor
    new.postado_em := case
      when new.postado_em is null then null
      when old.postado_em is not null then old.postado_em
      else pg_catalog.now()
    end;
  end if;
  return new;
end
$$;
