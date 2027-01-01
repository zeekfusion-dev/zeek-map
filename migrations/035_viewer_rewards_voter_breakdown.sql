-- Owner-only ballot breakdown; compatible with the already-live submit RPC.
begin;
set local lock_timeout = '2s';
alter table public.z_viewer_awards_ballots add column if not exists voter_username text;
create or replace function public.z_viewer_awards_capture_voter() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if new.voter_username is null then
  select s.username into new.voter_username from public.z_sessions s
  where s.kick_user_id=new.kick_user_id and s.expires_at>now()
  order by s.expires_at desc limit 1;
 end if;
 if new.voter_username is null then
  select u.username into new.voter_username from public.z_users u where u.kick_user_id=new.kick_user_id limit 1;
 end if;
 return new;
end; $$;
revoke all on function public.z_viewer_awards_capture_voter() from public,anon,authenticated;
grant execute on function public.z_viewer_awards_capture_voter() to service_role;
create trigger z_viewer_awards_capture_voter before insert on public.z_viewer_awards_ballots
for each row execute function public.z_viewer_awards_capture_voter();
-- Existing ballots retain their exact answers and ID. Resolve only a known same-account name.
update public.z_viewer_awards_ballots b set voter_username=coalesce(
 (select s.username from public.z_sessions s where s.kick_user_id=b.kick_user_id order by s.expires_at desc limit 1),
 (select u.username from public.z_users u where u.kick_user_id=b.kick_user_id limit 1)
) where b.voter_username is null;
create or replace function public.z_viewer_awards_ballot_details(p_year integer) returns jsonb
language sql stable security invoker set search_path='' as $$
select coalesce(jsonb_agg(jsonb_build_object(
 'account',b.kick_user_id::text,'username',coalesce(b.voter_username,
 (select s.username from public.z_sessions s where s.kick_user_id=b.kick_user_id order by s.expires_at desc limit 1),
 (select u.username from public.z_users u where u.kick_user_id=b.kick_user_id limit 1)),
 'submitted_at',b.submitted_at,'answers',b.answers
) order by b.submitted_at desc,b.kick_user_id),'[]'::jsonb)
from public.z_viewer_awards_ballots b where b.year=p_year;
$$;
revoke all on function public.z_viewer_awards_ballot_details(integer) from public,anon,authenticated;
grant execute on function public.z_viewer_awards_ballot_details(integer) to service_role;
commit;
