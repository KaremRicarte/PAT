-- PAT · Banco de imagens por nicho. O banco do ramo criadora mistura nichos; cada foto dele ganha o nicho
-- (normalizado: sem acento, minúsculas), e a criadora só recebe fotos do nicho dela.
-- Nas cópias de banco do cliente (origem 'banco' com cliente_id) o nicho vem junto, para o app escolher fotos extras.
alter table public.fotos_ia add column if not exists nicho text;

-- Fotos enviadas ao banco da criadora antes desta coluna: o único nicho com ideias é este.
update public.fotos_ia
   set nicho = 'autoestima feminina'
 where origem = 'banco' and ramo = 'criadora' and cliente_id is null and nicho is null;
