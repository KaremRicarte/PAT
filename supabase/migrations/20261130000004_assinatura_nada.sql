-- PAT v2 · Assinatura "Sem assinatura": o cliente pode pedir que as artes não levem nem logo nem @ (nem o nome).
alter table public.negocios drop constraint negocios_assinatura_check;
alter table public.negocios add constraint negocios_assinatura_check check (assinatura in ('logo', 'insta', 'ambos', 'nada'));
