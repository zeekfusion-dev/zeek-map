begin;
create or replace function public.z_viewer_awards_submit(p_year integer,p_user bigint,p_answers jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
declare accepting boolean; saved bigint; cleaned jsonb;
begin
 if p_user is null or p_user<=0 then return jsonb_build_object('error','invalid_user'); end if;
 select voting_open into accepting from public.z_viewer_awards_config where year=p_year for share;
 if accepting is distinct from true then return jsonb_build_object('error','closed'); end if;
 if p_answers is null or jsonb_typeof(p_answers)<>'object' or octet_length(p_answers::text)>8192 then return jsonb_build_object('error','invalid'); end if;
 if exists(select 1 from jsonb_each(p_answers) a left join public.z_viewer_awards_questions q on q.year=p_year and q.question_id=a.key where q.question_id is null or jsonb_typeof(a.value)<>'string' or (a.value#>>'{}'<>'__skip' and not ((q.kind='yesno' and a.value#>>'{}' in ('Yes','No')) or (q.kind='writein' and length(btrim(a.value#>>'{}')) between 1 and 80 and a.value#>>'{}' !~ '[[:cntrl:]]') or (q.kind='nominee' and (exists(select 1 from public.z_viewer_awards_nominees n where n.year=p_year and n.username=a.value#>>'{}') or (left(a.value#>>'{}',10)='__writein:' and length(substr(a.value#>>'{}',11)) between 2 and 40 and substr(a.value#>>'{}',11) ~ '^[A-Za-z0-9_ -]+$' and substr(a.value#>>'{}',11) ~ '[A-Za-z0-9]' and btrim(substr(a.value#>>'{}',11))=substr(a.value#>>'{}',11))))))) then return jsonb_build_object('error','invalid'); end if;
 select jsonb_object_agg(a.key,case when q.kind='writein' then to_jsonb(btrim(a.value#>>'{}')) when q.kind='nominee' and left(a.value#>>'{}',10)='__writein:' then to_jsonb(coalesce((select n.username from public.z_viewer_awards_nominees n where n.year=p_year and lower(n.username)=lower(regexp_replace(btrim(substr(a.value#>>'{}',11)),' +',' ','g')) limit 1),'__writein:'||lower(regexp_replace(btrim(substr(a.value#>>'{}',11)),' +',' ','g')))) else a.value end) into cleaned from jsonb_each(p_answers) a join public.z_viewer_awards_questions q on q.year=p_year and q.question_id=a.key where a.value#>>'{}'<>'__skip';
 if cleaned is null then return jsonb_build_object('error','invalid'); end if;
 insert into public.z_viewer_awards_ballots(year,kick_user_id,answers) values(p_year,p_user,cleaned) on conflict(year,kick_user_id) do nothing returning kick_user_id into saved;
 if saved is null then return jsonb_build_object('error','duplicate'); end if;
 return jsonb_build_object('submitted',true);
end; $$;
create or replace function public.z_viewer_awards_results(p_year integer) returns jsonb language sql stable security invoker set search_path='' as $$
select jsonb_build_object('ballots',(select count(*) from public.z_viewer_awards_ballots b where b.year=p_year),'counts',coalesce((select jsonb_agg(to_jsonb(x) order by x.question_id,x.votes desc,x.nominee) from (select a.key question_id,case when a.key='collab' then lower(btrim(a.value)) when q.kind='nominee' and left(a.value,10)='__writein:' then coalesce(n.username,substr(a.value,11)) else a.value end nominee, (q.kind='nominee' and left(a.value,10)='__writein:' and n.username is null) as writein,count(*) votes from public.z_viewer_awards_ballots b cross join lateral jsonb_each_text(b.answers)a join public.z_viewer_awards_questions q on q.year=b.year and q.question_id=a.key left join public.z_viewer_awards_nominees n on n.year=p_year and q.kind='nominee' and left(a.value,10)='__writein:' and lower(n.username)=lower(substr(a.value,11)) where b.year=p_year group by 1,2,3)x),'[]'::jsonb));
$$;
revoke all on function public.z_viewer_awards_submit(integer,bigint,jsonb),public.z_viewer_awards_results(integer) from public,anon,authenticated;
grant execute on function public.z_viewer_awards_submit(integer,bigint,jsonb),public.z_viewer_awards_results(integer) to service_role;
-- Owner supplied ten additional display names; Gamer278 verified, remaining spellings provisional.
update public.z_viewer_awards_nominees set sort_order=73 where year=2026 and username='231Tyler' and sort_order=63;
insert into public.z_viewer_awards_nominees(year,username,sort_order) values
(2026,'Hello Larry',63),
(2026,'YG blur',64),
(2026,'Aldrick',65),
(2026,'Lil Fint',66),
(2026,'Big John for real',67),
(2026,'Caden',68),
(2026,'Gamer278',69),
(2026,'It''s Leland',70),
(2026,'Sauce Nate',71),
(2026,'Jaywayho',72);
commit;
