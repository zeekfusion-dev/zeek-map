-- Native Kick username search; owner to confirm remaining ambiguous names.
begin;
update public.z_viewer_awards_nominees set username=case username when 'Hello Larry' then 'HelloLarry' when 'YG blur' then 'ygblur' when 'Caden' then 'caden' when 'Lil Fint' then 'LILFIN' when 'Big John for real' then 'bigjonfr' when 'It''s Leland' then 'Itsleland' else username end where year=2026 and username in ('Hello Larry','YG blur','Caden','Lil Fint','Big John for real','It''s Leland');
commit;
