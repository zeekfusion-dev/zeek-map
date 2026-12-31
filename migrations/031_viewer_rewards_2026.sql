begin;
create table public.z_viewer_awards_config(year integer primary key, voting_open boolean not null default false);
create table public.z_viewer_awards_nominees(year integer not null references public.z_viewer_awards_config(year), username text not null, sort_order integer not null check(sort_order>0), primary key(year,username), unique(year,sort_order));
create table public.z_viewer_awards_questions(year integer not null references public.z_viewer_awards_config(year), question_id text not null, title text not null, sort_order integer not null check(sort_order>0), kind text not null check(kind in ('nominee','writein','yesno')), primary key(year,question_id), unique(year,sort_order));
create table public.z_viewer_awards_ballots(year integer not null references public.z_viewer_awards_config(year), kick_user_id bigint not null check(kick_user_id>0), answers jsonb not null check(jsonb_typeof(answers)='object'), submitted_at timestamptz not null default now(),primary key(year,kick_user_id));
alter table public.z_viewer_awards_config enable row level security;
alter table public.z_viewer_awards_nominees enable row level security;
alter table public.z_viewer_awards_questions enable row level security;
alter table public.z_viewer_awards_ballots enable row level security;
revoke all on public.z_viewer_awards_config,public.z_viewer_awards_nominees,public.z_viewer_awards_questions,public.z_viewer_awards_ballots from public,anon,authenticated;
grant select,insert,update on public.z_viewer_awards_config,public.z_viewer_awards_nominees,public.z_viewer_awards_questions to service_role;
grant select,insert on public.z_viewer_awards_ballots to service_role;
insert into public.z_viewer_awards_config(year,voting_open) values (2026,false);
insert into public.z_viewer_awards_questions(year,question_id,title,sort_order,kind) values
(2026,'troll','Biggest Chat Troll',1,'nominee'),
(2026,'wholesome','Most Wholesome Viewer',2,'nominee'),
(2026,'toxic','Most Toxic Chatter',3,'nominee'),
(2026,'reliable','Most Reliable Viewer (Who Shows Up the Most)',4,'nominee'),
(2026,'trustworthy','Most Trustworthy Viewer',5,'nominee'),
(2026,'funniest','Funniest Chatter',6,'nominee'),
(2026,'model','Most Likely to Be a Model IRL',7,'nominee'),
(2026,'president','Most Likely to Become President',8,'nominee'),
(2026,'missed','Most Missed Chatter',9,'nominee'),
(2026,'mod','Most Likely to Get Mod Next',10,'nominee'),
(2026,'favorite','Zeek’s Obvious and Offensively Blatantly Favorite Viewer',11,'nominee'),
(2026,'side-character','Zeek’s Best IRL Side Character',12,'nominee'),
(2026,'money','Mr. Money Bags',13,'nominee'),
(2026,'crashout','Biggest Crashout',14,'nominee'),
(2026,'double-life','Most Likely to Have a Secret Double Life',15,'nominee'),
(2026,'smartest','Smartest Chatter',16,'nominee'),
(2026,'dumbest','Dumbest Chatter',17,'nominee'),
(2026,'up-and-coming','Biggest Up-and-Coming Chat Athlete',18,'nominee'),
(2026,'emote','Top Emote Spammer',19,'nominee'),
(2026,'collab','Favorite ZeekFusion Collab',20,'writein'),
(2026,'stream','Will Zeek Actually Do a Viewer Awards Stream?',21,'yesno');
insert into public.z_viewer_awards_nominees(year,username,sort_order) values
(2026,'Slippyvanfusion',1),
(2026,'Shvy3dollachapstickfusion',2),
(2026,'kenzie57',3),
(2026,'NoStreamFusion',4),
(2026,'Bamboletta',5),
(2026,'kingrockkid',6),
(2026,'glocksonmi',7),
(2026,'itdoesntmatterwho',8),
(2026,'ZRT_219',9),
(2026,'LuckNLoad',10),
(2026,'NutteryButtery',11),
(2026,'SRTMarcus',12),
(2026,'squeeze',13),
(2026,'412Klein',14),
(2026,'oskarisaw',15),
(2026,'ayeabed',16),
(2026,'DKNG_777',17),
(2026,'bigXeasy',18),
(2026,'Russian_Snow_Man',19),
(2026,'razzgo',20),
(2026,'GabeIsGiant',21),
(2026,'fredsgotwhatuneed',22),
(2026,'waiv3e',23),
(2026,'SoyberOugh',24),
(2026,'blackfrogi',25),
(2026,'BlakeBlade',26),
(2026,'Bred_Lord',27),
(2026,'I3eatCode',28),
(2026,'Jacob93',29),
(2026,'BurntToast_69',30),
(2026,'catslovecandy',31),
(2026,'ChatsFault',32),
(2026,'CRASHOUTCOURTNEY',33),
(2026,'qayful',34),
(2026,'Dado187',35),
(2026,'dario_petrovic',36),
(2026,'EyeTalian',37),
(2026,'FreezyAT',38),
(2026,'IgotKCIPloser',39),
(2026,'Jskidmore',40),
(2026,'KADOBELL',41),
(2026,'lucasbignose',42),
(2026,'ZeelFusion',43),
(2026,'n0srep',44),
(2026,'Nulty',45),
(2026,'Oshawnoffical',46),
(2026,'PassDayayo',47),
(2026,'PatrickKeller',48),
(2026,'Prizimz',49),
(2026,'qujc',50),
(2026,'Rocboys',51),
(2026,'SkittleLive',52),
(2026,'symbolys',53),
(2026,'0chill',54),
(2026,'ChaoticDisorder',55),
(2026,'SaulGoody',56),
(2026,'JoeTube',57),
(2026,'AustinCx',58),
(2026,'neonutsy',59),
(2026,'deeds1',60),
(2026,'krakadd1ct',61),
(2026,'Brett420420',62),
(2026,'231Tyler',63);
create function public.z_viewer_awards_submit(p_year integer,p_user bigint,p_answers jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
declare accepting boolean; saved bigint; cleaned jsonb;
begin
 if p_user is null or p_user<=0 then return jsonb_build_object('error','invalid_user'); end if;
 select voting_open into accepting from public.z_viewer_awards_config where year=p_year for share;
 if accepting is distinct from true then return jsonb_build_object('error','closed'); end if;
 if p_answers is null or jsonb_typeof(p_answers)<>'object' or octet_length(p_answers::text)>8192 then return jsonb_build_object('error','invalid'); end if;
 if exists(select 1 from jsonb_each(p_answers) a left join public.z_viewer_awards_questions q on q.year=p_year and q.question_id=a.key where q.question_id is null or jsonb_typeof(a.value)<>'string' or (a.value#>>'{}'<>'__skip' and not ((q.kind='yesno' and a.value#>>'{}' in ('Yes','No')) or (q.kind='writein' and length(btrim(a.value#>>'{}')) between 1 and 80 and a.value#>>'{}' !~ '[[:cntrl:]]') or (q.kind='nominee' and exists(select 1 from public.z_viewer_awards_nominees n where n.year=p_year and n.username=a.value#>>'{}'))))) then return jsonb_build_object('error','invalid'); end if;
 select jsonb_object_agg(a.key,case when q.kind='writein' then to_jsonb(btrim(a.value#>>'{}')) else a.value end) into cleaned from jsonb_each(p_answers) a join public.z_viewer_awards_questions q on q.year=p_year and q.question_id=a.key where a.value#>>'{}'<>'__skip';
 if cleaned is null then return jsonb_build_object('error','invalid'); end if;
 insert into public.z_viewer_awards_ballots(year,kick_user_id,answers) values(p_year,p_user,cleaned) on conflict(year,kick_user_id) do nothing returning kick_user_id into saved;
 if saved is null then return jsonb_build_object('error','duplicate'); end if;
 return jsonb_build_object('submitted',true);
end; $$;
revoke all on function public.z_viewer_awards_submit(integer,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.z_viewer_awards_submit(integer,bigint,jsonb) to service_role;
create function public.z_viewer_awards_results(p_year integer) returns jsonb language sql stable security invoker set search_path='' as $$
select jsonb_build_object('ballots',(select count(*) from public.z_viewer_awards_ballots b where b.year=p_year),'counts',coalesce((select jsonb_agg(to_jsonb(x) order by x.question_id,x.votes desc,x.nominee) from (select a.key question_id,case when a.key='collab' then lower(btrim(a.value)) else a.value end nominee,count(*) votes from public.z_viewer_awards_ballots b cross join lateral jsonb_each_text(b.answers)a where b.year=p_year group by 1,2)x),'[]'::jsonb));
$$;
revoke all on function public.z_viewer_awards_results(integer) from public,anon,authenticated;
grant execute on function public.z_viewer_awards_results(integer) to service_role;
commit;
