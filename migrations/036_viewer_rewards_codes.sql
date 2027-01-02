-- Reviewed additive migration; code voting disabled by default. Existing ballots preserved. Owner explicitly approved publishing implementation code to existing public GitHub repository, Jan. 1, 2027, 7:57 PM ET. No private ballot data, real voting codes, or credentials in this commit.
begin;
-- Disabled by default. Existing Kick ballot submission remains unchanged.
alter table public.z_viewer_awards_config add column codes_enabled boolean not null default false;
create table public.z_viewer_awards_codes (
 year integer not null references public.z_viewer_awards_config(year),
 code text not null check(code ~ '^[A-F0-9]{10}$'),
 secret_hash text not null check(secret_hash ~ '^[a-f0-9]{64}$'),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '24 hours',
 approved_at timestamptz,
 is_test boolean not null default false,
 identity_hash text,
 verified_kick_user_id bigint check(verified_kick_user_id>0),
 consumed_at timestamptz,
 answers jsonb check(jsonb_typeof(answers)='object'),
 primary key(year,code),
 unique(year,secret_hash),
 unique(year,identity_hash),
 unique(year,verified_kick_user_id)
);
alter table public.z_viewer_awards_codes enable row level security;
revoke all on public.z_viewer_awards_codes from public,anon,authenticated;
grant select,insert,update on public.z_viewer_awards_codes to service_role;

create function public.z_viewer_awards_clean_answers(p_year integer,p_answers jsonb)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare cleaned jsonb;
begin
 if p_answers is null or jsonb_typeof(p_answers)<>'object' or octet_length(p_answers::text)>8192 then return null; end if;
 if exists(select 1 from jsonb_each(p_answers) a left join public.z_viewer_awards_questions q on q.year=p_year and q.question_id=a.key where q.question_id is null or jsonb_typeof(a.value)<>'string' or (a.value#>>'{}'<>'__skip' and not ((q.kind='yesno' and a.value#>>'{}' in ('Yes','No')) or (q.kind='writein' and length(btrim(a.value#>>'{}')) between 1 and 80 and a.value#>>'{}' !~ '[[:cntrl:]]') or (q.kind='nominee' and (exists(select 1 from public.z_viewer_awards_nominees n where n.year=p_year and n.username=a.value#>>'{}') or (left(a.value#>>'{}',10)='__writein:' and length(substr(a.value#>>'{}',11)) between 2 and 40 and substr(a.value#>>'{}',11) ~ '^[A-Za-z0-9_ -]+$' and substr(a.value#>>'{}',11) ~ '[A-Za-z0-9]' and btrim(substr(a.value#>>'{}',11))=substr(a.value#>>'{}',11))))))) then return null; end if;
 select jsonb_object_agg(a.key,case when q.kind='writein' then to_jsonb(btrim(a.value#>>'{}')) when q.kind='nominee' and left(a.value#>>'{}',10)='__writein:' then to_jsonb(coalesce((select n.username from public.z_viewer_awards_nominees n where n.year=p_year and lower(n.username)=lower(regexp_replace(btrim(substr(a.value#>>'{}',11)),' +',' ','g')) limit 1),'__writein:'||lower(regexp_replace(btrim(substr(a.value#>>'{}',11)),' +',' ','g')))) else a.value end) into cleaned from jsonb_each(p_answers) a join public.z_viewer_awards_questions q on q.year=p_year and q.question_id=a.key where a.value#>>'{}'<>'__skip';
 if cleaned is null then return null; end if;

 return cleaned;
end; $$;

create function public.z_viewer_awards_request_code(p_year integer,p_code text,p_hash text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare accepting boolean; item public.z_viewer_awards_codes;
begin
 select voting_open and codes_enabled into accepting from public.z_viewer_awards_config where year=p_year for share;
 if accepting is distinct from true then return jsonb_build_object('error','closed'); end if;
 -- A fresh browser token can request once. Collision fails closed; application retries only a collision.
 insert into public.z_viewer_awards_codes(year,code,secret_hash) values(p_year,p_code,p_hash)
 on conflict do nothing returning * into item;
 if item.code is null then return jsonb_build_object('error','collision'); end if;
 return jsonb_build_object('code',item.code,'state','pending','expiresAt',item.expires_at);
end; $$;

create function public.z_viewer_awards_code_status(p_year integer,p_hash text)
returns jsonb language sql stable security invoker set search_path='' as $$
select coalesce((select jsonb_build_object('code',case when consumed_at is null and expires_at>now() then code else null end,
 'state',case when consumed_at is not null then 'used' when expires_at<=now() then 'expired' when approved_at is not null then 'approved' else 'pending' end,
 'expiresAt',expires_at,'test',is_test) from public.z_viewer_awards_codes where year=p_year and secret_hash=p_hash),'{"state":"none"}'::jsonb)
$$;

create function public.z_viewer_awards_approve_code(p_year integer,p_code text,p_identity text,p_kick bigint,p_test boolean default false)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare item public.z_viewer_awards_codes; accepting boolean;
begin
 select voting_open and codes_enabled into accepting from public.z_viewer_awards_config where year=p_year for share;
 if accepting is distinct from true then return jsonb_build_object('error','closed'); end if;
 if p_identity is null or p_identity !~ '^[a-f0-9]{64}$' then return jsonb_build_object('error','invalid'); end if;
 select * into item from public.z_viewer_awards_codes where year=p_year and code=p_code for update;
 if item.code is null or item.expires_at<=now() or item.consumed_at is not null or item.approved_at is not null then return jsonb_build_object('error','unavailable'); end if;
 if p_test is null or (p_test and p_kick is not null) then return jsonb_build_object('error','invalid'); end if;
 if p_kick is not null and exists(select 1 from public.z_viewer_awards_ballots where year=p_year and kick_user_id=p_kick) then return jsonb_build_object('error','duplicate'); end if;
 begin
 update public.z_viewer_awards_codes set approved_at=now(),is_test=p_test,identity_hash=p_identity,verified_kick_user_id=p_kick,expires_at=now()+interval '72 hours'
 where year=p_year and code=p_code;
 exception when unique_violation then return jsonb_build_object('error','duplicate'); end;
 return jsonb_build_object('approved',true);
end; $$;

create function public.z_viewer_awards_submit_code(p_year integer,p_hash text,p_answers jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare item public.z_viewer_awards_codes; accepting boolean; cleaned jsonb; result jsonb;
begin
 select voting_open and codes_enabled into accepting from public.z_viewer_awards_config where year=p_year for share;
 if accepting is distinct from true then return jsonb_build_object('error','closed'); end if;
 select * into item from public.z_viewer_awards_codes where year=p_year and secret_hash=p_hash for update;
 if item.code is null or item.consumed_at is not null or item.expires_at<=now() or item.approved_at is null then return jsonb_build_object('error','unavailable'); end if;
 if item.is_test then
  cleaned:=public.z_viewer_awards_clean_answers(p_year,p_answers);
  if cleaned is null then return jsonb_build_object('error','invalid'); end if;
  update public.z_viewer_awards_codes set consumed_at=now() where year=p_year and code=item.code;
  return jsonb_build_object('submitted',true,'test',true);
 end if;
 if item.verified_kick_user_id is not null then
  result:=public.z_viewer_awards_submit(p_year,item.verified_kick_user_id,p_answers);
  if result->>'submitted' is distinct from 'true' then return result; end if;
  update public.z_viewer_awards_codes set consumed_at=now() where year=p_year and code=item.code;
 else
  cleaned:=public.z_viewer_awards_clean_answers(p_year,p_answers);
  if cleaned is null then return jsonb_build_object('error','invalid'); end if;
  update public.z_viewer_awards_codes set consumed_at=now(),answers=cleaned where year=p_year and code=item.code;
 end if;
 return jsonb_build_object('submitted',true);
end; $$;

create or replace function public.z_viewer_awards_results(p_year integer) returns jsonb language sql stable security invoker set search_path='' as $$
with all_ballots as (select year,answers from public.z_viewer_awards_ballots union all select year,answers from public.z_viewer_awards_codes where consumed_at is not null and answers is not null) select jsonb_build_object('ballots',(select count(*) from all_ballots b where b.year=p_year),'counts',coalesce((select jsonb_agg(to_jsonb(x) order by x.question_id,x.votes desc,x.nominee) from (select a.key question_id,case when a.key='collab' then lower(btrim(a.value)) when q.kind='nominee' and left(a.value,10)='__writein:' then coalesce(n.username,substr(a.value,11)) else a.value end nominee, (q.kind='nominee' and left(a.value,10)='__writein:' and n.username is null) as writein,count(*) votes from all_ballots b cross join lateral jsonb_each_text(b.answers)a join public.z_viewer_awards_questions q on q.year=b.year and q.question_id=a.key left join public.z_viewer_awards_nominees n on n.year=p_year and q.kind='nominee' and left(a.value,10)='__writein:' and lower(n.username)=lower(substr(a.value,11)) where b.year=p_year group by 1,2,3)x),'[]'::jsonb));
$$;
create or replace function public.z_viewer_awards_ballot_details(p_year integer) returns jsonb
language sql stable security invoker set search_path='' as $$
with records as (select jsonb_build_object(
 'account',b.kick_user_id::text,'username',coalesce(b.voter_username,
 (select s.username from public.z_sessions s where s.kick_user_id=b.kick_user_id order by s.expires_at desc limit 1),
 (select u.username from public.z_users u where u.kick_user_id=b.kick_user_id limit 1)),
 'submitted_at',b.submitted_at,'answers',b.answers
) as entry,b.submitted_at from public.z_viewer_awards_ballots b where b.year=p_year union all select jsonb_build_object('account','code-'||left(identity_hash,12),'username',null,'submitted_at',consumed_at,'answers',answers),consumed_at from public.z_viewer_awards_codes where year=p_year and consumed_at is not null and answers is not null) select coalesce(jsonb_agg(entry order by submitted_at desc),'[]'::jsonb) from records;
$$;
revoke all on function public.z_viewer_awards_clean_answers(integer,jsonb) from public,anon,authenticated;
grant execute on function public.z_viewer_awards_clean_answers(integer,jsonb) to service_role;
revoke all on function public.z_viewer_awards_request_code(integer,text,text) from public,anon,authenticated;
grant execute on function public.z_viewer_awards_request_code(integer,text,text) to service_role;
revoke all on function public.z_viewer_awards_code_status(integer,text) from public,anon,authenticated;
grant execute on function public.z_viewer_awards_code_status(integer,text) to service_role;
revoke all on function public.z_viewer_awards_approve_code(integer,text,text,bigint,boolean) from public,anon,authenticated;
grant execute on function public.z_viewer_awards_approve_code(integer,text,text,bigint,boolean) to service_role;
revoke all on function public.z_viewer_awards_submit_code(integer,text,jsonb) from public,anon,authenticated;
grant execute on function public.z_viewer_awards_submit_code(integer,text,jsonb) to service_role;
revoke all on function public.z_viewer_awards_results(integer) from public,anon,authenticated;
grant execute on function public.z_viewer_awards_results(integer) to service_role;
revoke all on function public.z_viewer_awards_ballot_details(integer) from public,anon,authenticated;
grant execute on function public.z_viewer_awards_ballot_details(integer) to service_role;
commit;
