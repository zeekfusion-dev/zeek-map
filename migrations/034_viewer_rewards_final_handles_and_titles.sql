-- Owner-confirmed spelling and wording corrections.
begin;
do $$ begin
 if (select voting_open from public.z_viewer_awards_config where year=2026 for update) is distinct from false or exists(select 1 from public.z_viewer_awards_ballots where year=2026) then raise exception 'Ballot no longer closed and empty'; end if;
 update public.z_viewer_awards_nominees set username=case sort_order when 65 then 'Aldricc' when 70 then 'ItzLeland' when 71 then 'SosNate' when 72 then 'JayWayh0e' end where year=2026 and sort_order in (65,70,71,72);
 update public.z_viewer_awards_questions set title=case question_id when 'president' then 'Most Likely to Become a Dictator' when 'up-and-coming' then 'Biggest Chat Athlete' end where year=2026 and question_id in ('president','up-and-coming');
end $$;
commit;
