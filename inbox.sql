-- Lektielyn 2.6. Personlig indbakke, uafhængig af push og enhed.
create table if not exists lyn.inbox_read (
 player uuid not null references lyn.players(id) on delete cascade,
 event_key text not null check(length(event_key)<=180),
 read_at timestamptz not null default now(), primary key(player,event_key)
);
alter table lyn.inbox_read enable row level security;
revoke all on lyn.inbox_read from public,anon,authenticated;
create or replace function lyn.inbox(u uuid, action text, args jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare today date:=(now() at time zone 'Europe/Copenhagen')::date; fp jsonb; st jsonb; fam uuid; items jsonb; received jsonb; keys jsonb;
begin
 select family into fam from lyn.players where id=u;
 if fam is null then raise exception 'Log ind igen.';end if;
 st:=lyn.snapshot(u);fp:=st->'familyProgress';
 with claps as (
  select c.sender,c.day,c.push_created,p.name from lyn.cheers c join lyn.players p on p.id=c.sender and p.family=fam where c.recipient=u
 ) select jsonb_build_object('today',count(*) filter(where day=today),'week',count(*) filter(where day>=date_trunc('week',today::timestamp)::date),'total',count(*),
  'todayNames',coalesce(jsonb_agg(name order by name) filter(where day=today),'[]'::jsonb),
  'recentNames',coalesce(jsonb_agg(name order by name) filter(where day=(select max(day) from claps)),'[]'::jsonb),
  'lastDay',max(day)) into received from claps;
 with events as (
  select 'clap:'||c.sender||':'||c.day event_key,'clap' kind,'👏 Du har fået et klap!' title,p.name||' hepper på dig.' body,'family' page,
   coalesce(c.push_created,c.day::timestamp at time zone 'Europe/Copenhagen') at_time,c.day, c.push_created is not null exact_time
  from lyn.cheers c join lyn.players p on p.id=c.sender and p.family=fam where c.recipient=u and c.day>=today-60
  union all
  select 'duel-invite:'||g.duel,'duel','⚔️ Ny familieduel',p.name||' har udfordret dig.','duels',coalesce(a.push_created,g.created),a.day,a.push_created is not null
  from lyn.games g join lyn.players p on p.id=g.player and p.family=fam join lyn.answers a on a.game=g.id and a.idx=4
  where g.rival=u and g.duel is not null and a.day>=today-60
  and not exists(select 1 from lyn.games own join lyn.answers done on done.game=own.id and done.idx=4 where own.player=u and own.duel=g.duel)
  union all
  select 'duel-result:'||g.duel,'duel','⚔️ Din duel er afgjort',p.name||' og du har gennemført jeres duel.','duels',greatest(coalesce(a.push_created,g.created),coalesce(b.push_created,other.created)),greatest(a.day,b.day),a.push_created is not null and b.push_created is not null
  from lyn.games g join lyn.games other on other.duel=g.duel and other.player=g.rival join lyn.players p on p.id=other.player and p.family=fam
  join lyn.answers a on a.game=g.id and a.idx=4 join lyn.answers b on b.game=other.id and b.idx=4 where g.player=u and g.duel is not null and greatest(a.day,b.day)>=today-60
  union all
  select 'family-goal:'||h.key,'goal','🎉 Fælles familiemål opnået!','Alle deltagere nåede 10 aktive minutter.','family',h.key::date::timestamp at time zone 'Europe/Copenhagen',h.key::date,false
  from jsonb_each(coalesce(fp->'history','{}')) h where (fp->>'total')::int>=2 and (h.value->>'goal')::int=(fp->>'total')::int
  union all
  select 'goal-done:'||h.key,'goal','🎯 Dit dagsmål er opnået','Du har trænet i mindst 10 minutter. Godt gået!','home',h.key::date::timestamp at time zone 'Europe/Copenhagen',h.key::date,false
  from jsonb_each_text(coalesce(st->'history','{}')) h where h.value::numeric>=600
  union all
  select distinct on (d.event_key) d.event_key,d.kind,d.title,d.body,d.page,d.created,(d.created at time zone 'Europe/Copenhagen')::date,true
  from lyn.push_deliveries d join lyn.push_devices dv on dv.id=d.device where dv.player=u and d.status='sent' and d.kind not in ('test','social','family_goal') and d.created>=now()-interval '60 days'
 ), dedup as (select distinct on(event_key) * from events order by event_key,at_time desc), recent as (select * from dedup order by day desc,at_time desc,event_key limit 100)
 select coalesce(jsonb_agg(jsonb_build_object('id',r.event_key,'kind',r.kind,'title',r.title,'body',r.body,'page',r.page,'at',r.at_time,'day',r.day,'exact',r.exact_time,'read',s.event_key is not null) order by r.day desc,r.at_time desc,r.event_key),'[]'::jsonb)
 into items from recent r left join lyn.inbox_read s on s.player=u and s.event_key=r.event_key;
 if action='inbox_read' then
  keys:=args->'keys';if jsonb_typeof(keys) is distinct from 'array' or jsonb_array_length(keys)>100 then raise exception 'Ugyldige beskeder.';end if;
  insert into lyn.inbox_read(player,event_key) select u,i->>'id' from jsonb_array_elements(items) i where keys ? (i->>'id') on conflict do nothing;
  select coalesce(jsonb_agg(case when keys ? (i->>'id') then i||'{"read":true}'::jsonb else i end order by ord),'[]'::jsonb) into items from jsonb_array_elements(items) with ordinality t(i,ord);
 end if;
 return jsonb_build_object('inbox',jsonb_build_object('items',items,'recognition',received,'unread',(select count(*) from jsonb_array_elements(items) i where not (i->>'read')::boolean)));
end$$;
revoke all on function lyn.inbox(uuid,text,jsonb) from public,anon,authenticated;
-- Existing verified session and player identity before inbox is reached.
do $$declare d text:=pg_get_functiondef('public.lektielyn(text,jsonb)'::regprocedure); marker text:=' elsif action in (''push_state'',''push_subscribe'',''push_save'',''push_unsubscribe'',''push_test'') then';begin
 if strpos(d,'return lyn.inbox(u,action,args)')=0 then
  if (length(d)-length(replace(d,marker,'')))/length(marker)<>1 then raise exception 'RPC ændret';end if;
  execute replace(d,marker,' elsif action in (''inbox'',''inbox_read'') then return lyn.inbox(u,action,args);'||chr(10)||marker);
 end if;
end$$;
-- Include the actual sender's name in future Web Push; keep existing preferences and event key.
do $$declare d text:=pg_get_functiondef('lyn.push_prepare()'::regprocedure); old_body text:=$s$'En i familien hepper på dig.'$s$; new_body text:=$s$coalesce((select p.name from lyn.players p where p.id=h.sender and p.family=c.family),'En i familien')||' hepper på dig.'$s$;begin
 if strpos(d,old_body)>0 then execute replace(d,old_body,new_body);end if;
end$$;
