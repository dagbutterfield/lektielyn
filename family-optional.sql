-- Tilføjer familiedeltagelse uden at ændre eksisterende spillerdata.
ALTER TABLE lyn.players ADD COLUMN IF NOT EXISTS family_goal_required boolean NOT NULL DEFAULT true;

CREATE OR REPLACE FUNCTION lyn.snapshot(u uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
with me as (select * from lyn.players where id=u),
 played as (select a.*,g.level,g.created,g.quiz->a.idx->>'skill' skill,g.exam from lyn.answers a join lyn.games g on g.id=a.game where g.player=u),
 recent as (select * from played where level=(select level from me) and skill is not null order by created desc,idx desc limit 60),
 skills as (select skill,topic,count(*) tries,sum(correct) score from (select *,row_number() over(partition by skill,topic order by created desc,idx desc) rn from recent) sub where rn<=5 group by skill,topic),
 daily as (select day,sum(seconds) secs,count(*) n,
 count(*) filter(where topic=extract(day from day)::int%3 and correct=1) focused,
 array[count(*)::int,count(*) filter(where topic=0 and correct=1)::int,count(*) filter(where topic=1 and correct=1)::int,count(*) filter(where topic=2 and correct=1)::int] counters
 from played group by day),
 active as (select day,lead(day) over(order by day) nxt from daily where secs>=120),
 protection as (select min(day+1) saved from active where coalesce(nxt,(now() at time zone 'Europe/Copenhagen')::date)=day+2
 group by date_trunc('month',(day+1)::timestamp)),
 valid as (select day,1 played from active union all select saved,0 from protection),
 goals as (select day,played,day-(row_number() over(order by day))::int grp from valid),
 runs as (select max(day) last_day,sum(played) n from goals group by grp),
 summary as (select game,sum(correct) score from played where exam=0 group by game having count(*)=5),
 matches as (
 select g.duel id,g.created,g.subject,other.name friend,other.level,g.player=u started,
 case when g.player=u then firstgame.score else secondgame.score end mine,
 case when g.player=u then secondgame.score else firstgame.score end theirs
 from lyn.games g
 join lyn.players other on other.id=case when g.player=u then g.rival else g.player end
 cross join lateral (select case when count(*)=5 then sum(correct) end score from lyn.answers where game=g.id) firstgame
 cross join lateral (select case when count(*)=5 then sum(a.correct) end score from lyn.answers a join lyn.games b on b.id=a.game where b.duel=g.duel and b.id<>g.id) secondgame
 where g.rival is not null and (g.player=u or (g.rival=u and firstgame.score is not null))
 ),
 dateinfo as (select (now() at time zone 'Europe/Copenhagen')::date today),
 family_members as (
  select p.id,p.name,p.avatar,p.level,p.fox,p.diplomas,p.family_goal_required,
    (a.created at time zone 'Europe/Copenhagen')::date joined
  from lyn.players p join me m on p.family=m.family join lyn.accounts a on a.id=p.id
 ),
 family_daily as (
  select g.player id,a.day,sum(a.seconds) secs
  from family_members p join lyn.games g on g.player=p.id join lyn.answers a on a.game=g.id
  group by g.player,a.day
 ),
 family_active as (
  select id,day,lead(day) over(partition by id order by day) nxt
  from family_daily where secs>=120
 ),
 family_protection as (
  select id,min(day+1) saved from family_active cross join dateinfo
  where coalesce(nxt,today)=day+2
  group by id,date_trunc('month',(day+1)::timestamp)
 ),
 family_valid as (
  select id,day,1 played from family_active union all select id,saved,0 from family_protection
 ),
 family_runs as (
  select id,max(day) last_day,sum(played) n from (
    select id,day,played,day-(row_number() over(partition by id order by day))::int grp
    from family_valid
  ) t group by id,grp
 ),
 family_subjects as (
  select g.player id,a.topic,count(*) attempts,sum(a.correct) correct,sum(a.seconds) secs
  from family_members p join lyn.games g on g.player=p.id join lyn.answers a on a.game=g.id
  cross join dateinfo where a.day between today-29 and today
  group by g.player,a.topic
 ),
 family_roster as (
  select count(*) filter(where family_goal_required) total,count(*) member_total,
   max(joined) filter(where family_goal_required) since from family_members
 ),
 family_days as (
  select d.day,count(*) filter(where d.secs>=120) streak_count,
    count(*) filter(where d.secs>=600) goal_count
  from family_daily d join family_members p on p.id=d.id cross join family_roster r cross join dateinfo
  where p.family_goal_required and d.day between r.since and today
  group by d.day
 ),
 family_group_runs as (
  select kind,max(day) last_day,count(*) n from (
   select day,kind,day-(row_number() over(partition by kind order by day))::int grp
   from (
     select day,'streak' kind from family_days cross join family_roster where total>=2 and streak_count=total
     union all select day,'goal' kind from family_days cross join family_roster where total>=2 and goal_count=total
   ) unused
  ) unused2 group by kind,grp
 )

 select jsonb_build_object(
 'me',jsonb_build_object('name',m.name,'avatar',m.avatar,'level',m.level),
 'family',(select jsonb_agg(jsonb_build_object('name',p.name,'avatar',p.avatar,'level',p.level,'fox',p.fox,'wearing',p.wearing,'grade',jsonb_array_length(p.diplomas)) order by p.name) from lyn.players p where p.family=m.family),

 'familyProgress',(
  select jsonb_build_object(
   'total',r.total,'memberTotal',r.member_total,'since',r.since,'today',today,'canManage',f.owner_id=u,
   'streakCount',coalesce((select streak_count from family_days where day=today),0),
   'goalCount',coalesce((select goal_count from family_days where day=today),0),
   'streak',coalesce((select n from family_group_runs where kind='streak' and last_day>=today-1 order by last_day desc limit 1),0),
   'goalStreak',coalesce((select n from family_group_runs where kind='goal' and last_day>=today-1 order by last_day desc limit 1),0),
   'bestStreak',coalesce((select max(n) from family_group_runs where kind='streak'),0),
   'bestGoalStreak',coalesce((select max(n) from family_group_runs where kind='goal'),0),
   'goalDays',coalesce((select count(*) from family_days where goal_count=r.total and r.total>=2),0),
   'history',coalesce((select jsonb_object_agg(day,jsonb_build_object('streak',streak_count,'goal',goal_count)) from family_days where day>=today-29),'{}'::jsonb),
   'members',coalesce((select jsonb_agg(jsonb_build_object(
    'name',p.name,'avatar',p.avatar,'level',p.level,'fox',p.fox,'joined',p.joined,
    'required',p.family_goal_required,
    'activeDays14',(select count(*) from family_daily where id=p.id and secs>0 and day between today-13 and today),
    'seconds',coalesce((select secs from family_daily where id=p.id and day=today),0),
    'streak',coalesce((select n from family_runs where id=p.id and last_day>=today-1 order by last_day desc limit 1),0),
    'best',coalesce((select max(n) from family_runs where id=p.id),0),
    'goalDays',(select count(*) from family_daily where id=p.id and secs>=600),
    'history',coalesce((select jsonb_object_agg(day,secs) from family_daily where id=p.id and day>=today-29 and day<=today),'{}'::jsonb),
    'shield',coalesce((select jsonb_agg(saved order by saved) from family_protection where id=p.id and saved>=today-29 and saved<=today),'[]'::jsonb),
    'subjects',coalesce((select jsonb_agg(jsonb_build_object('topic',topic,'attempts',attempts,'correct',correct,'seconds',secs) order by secs desc,topic) from family_subjects where id=p.id),'[]'::jsonb),
    'diplomas',jsonb_array_length(p.diplomas),
    'clapped',exists(select 1 from lyn.cheers where sender=u and recipient=p.id and day=today)
   ) order by p.name) from family_members p),'[]'::jsonb)
  ) from family_roster r
 ),
 'address',(select dest.slug from lyn.addresses dest where dest.family=m.family and dest.preferred),
 'invite',case when f.owner_id=u then f.invite end,
 'familyCode',case when f.owner_id=u then lyn.invite_code(f.invite) end,
 'focus',(select jsonb_build_object('skill',skill,'topic',topic,'score',score,'tries',tries) from skills where score<tries order by tries-score desc,score,skill limit 1),
 'mastered',(select count(*) from skills where score>=4),
 'bonus',coalesce((select sum((n>=5)::int*5+(focused>=3)::int*10+(secs>=120)::int*5+(n>=5 and focused>=3 and secs>=120)::int*10) from daily),0),
 'daily',coalesce((select counters from daily where day=today),array[0,0,0,0]),
 'shield',(select max(saved) from protection where saved>=date_trunc('month',today::timestamp)::date),
 'history',coalesce((select jsonb_object_agg(day,secs) from daily where day>=today-31),'{}'::jsonb),
 'trail',coalesce((select max((g.quiz->0->>'trail')::int+1) from summary x join lyn.games g on g.id=x.game where g.quiz->0 ? 'trail' and x.score>=case when (g.quiz->0->>'trail')::int%3=2 then 4 else 3 end),0),
 'league',lyn.league(u),
 'day',today,'seconds',coalesce((select secs from daily where day=today),0),
 'rounds',(select count(*) from summary),'perfect',(select count(*) from summary where score=5),
 'xp',coalesce((select sum(2+8*correct) from played),0),
 'days',(select count(*) from daily where secs>=600),'best',coalesce((select max(n) from runs),0),
 'streak',coalesce((select n from runs where last_day>=today-1 order by last_day desc limit 1),0),
 'wins',(select count(*) from matches where mine>=theirs),
 'subjects',(select jsonb_agg((select count(*) from played where topic=t and correct=1) order by t) from generate_series(0,5) t),
 'duels',coalesce((select jsonb_agg(to_jsonb(d)-'created' order by d.created desc) from matches d),'[]'::jsonb),
 'diplomas',m.diplomas,'fox',m.fox,'owned',m.owned,'wearing',m.wearing,'spent',m.spent)
 from me m join lyn.families f on m.family=f.id cross join dateinfo;
$function$
;

-- Udvider den eksisterende, sessionsbeskyttede RPC med et ejerstyret valg.
DO $migration$
DECLARE
  definition text := pg_get_functiondef('public.lektielyn(text,jsonb)'::regprocedure);
  marker text := $marker$ elsif action='clap' then$marker$;
  addition text := $addition$ elsif action='family_goal_member' then
  if not exists(select 1 from lyn.families where id=p.family and owner_id=u) then raise exception 'Kun familieejeren kan ændre fælles mål.';end if;
  if jsonb_typeof(args->'required') is distinct from 'boolean' then raise exception 'Vælg om spilleren skal tælle med.';end if;
  update lyn.players set family_goal_required=(args->>'required')::boolean
   where family=p.family and name=args->>'friend';
  if not found then raise exception 'Vælg en spiller fra din familie.';end if;
$addition$;
BEGIN
  IF strpos(definition, 'elsif action=''family_goal_member'' then') = 0 THEN
    IF (length(definition)-length(replace(definition,marker,'')))/length(marker) <> 1 THEN
      RAISE EXCEPTION 'Lektielyn RPC er ændret; kontrollér migrationspunkt.';
    END IF;
    EXECUTE replace(definition,marker,addition||marker);
  END IF;
END $migration$;

