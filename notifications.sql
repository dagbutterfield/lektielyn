-- Lektielyn 2.5. Alle data ligger i lyn; eksisterende login og resultater bevares.
CREATE TABLE IF NOT EXISTS lyn.push_config (
 singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
 vapid_public text,
 last_tick timestamptz,
 last_claim_count int NOT NULL DEFAULT 0
);
INSERT INTO lyn.push_config(singleton) VALUES(true) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS lyn.push_devices (
 id uuid PRIMARY KEY,
 player uuid NOT NULL REFERENCES lyn.players(id) ON DELETE CASCADE,
 session_hash bytea NOT NULL REFERENCES lyn.sessions(token_hash) ON DELETE CASCADE,
 endpoint text NOT NULL UNIQUE,
 p256dh text NOT NULL,
 auth_key text NOT NULL,
 prefs jsonb NOT NULL,
 registered timestamptz NOT NULL DEFAULT now(),
 updated timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS push_devices_player_idx ON lyn.push_devices(player);
CREATE INDEX IF NOT EXISTS push_devices_session_idx ON lyn.push_devices(session_hash);
CREATE TABLE IF NOT EXISTS lyn.push_deliveries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 device uuid NOT NULL REFERENCES lyn.push_devices(id) ON DELETE CASCADE,
 event_key text NOT NULL,
 kind text NOT NULL,
 title text NOT NULL,
 body text NOT NULL,
 page text NOT NULL CHECK (page IN ('home','family','duels')),
 created timestamptz NOT NULL DEFAULT now(),
 expires timestamptz NOT NULL,
 next_attempt timestamptz NOT NULL DEFAULT now(),
 claimed timestamptz,
 attempts int NOT NULL DEFAULT 0,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','sending','sent','failed')),
 UNIQUE(device,event_key)
);
CREATE INDEX IF NOT EXISTS push_deliveries_pending_idx ON lyn.push_deliveries(status,next_attempt);
ALTER TABLE lyn.push_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE lyn.push_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE lyn.push_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON lyn.push_config,lyn.push_devices,lyn.push_deliveries FROM public,anon,authenticated;
-- Kun nye besvarelser/klap får tidspunkt; tidligere historik forbliver uændret.
ALTER TABLE lyn.answers ADD COLUMN IF NOT EXISTS push_created timestamptz;
ALTER TABLE lyn.answers ALTER COLUMN push_created SET DEFAULT now();
ALTER TABLE lyn.cheers ADD COLUMN IF NOT EXISTS push_created timestamptz;
ALTER TABLE lyn.cheers ALTER COLUMN push_created SET DEFAULT now();
CREATE INDEX IF NOT EXISTS answers_push_created_idx ON lyn.answers(push_created) WHERE push_created IS NOT NULL;
CREATE INDEX IF NOT EXISTS cheers_push_created_idx ON lyn.cheers(push_created) WHERE push_created IS NOT NULL;
DO $secret$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name='lektielyn_push_worker_v1') THEN
  PERFORM vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'lektielyn_push_worker_v1','Lektielyn scheduled Web Push authentication');
 END IF;
END $secret$;
CREATE OR REPLACE FUNCTION lyn.push_preferences(input jsonb, required boolean)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=''
AS $f$
 SELECT jsonb_build_object(
 'streak',case when jsonb_typeof(input->'streak')='boolean' then (input->>'streak')::boolean else true end,
 'goal',case when jsonb_typeof(input->'goal')='boolean' then (input->>'goal')::boolean else true end,
 'family',case when jsonb_typeof(input->'family')='boolean' then (input->>'family')::boolean else required end,
 'social',case when jsonb_typeof(input->'social')='boolean' then (input->>'social')::boolean else true end,
 'weekly',case when jsonb_typeof(input->'weekly')='boolean' then (input->>'weekly')::boolean else true end,
 'streakAt',case when input->>'streakAt' ~ '^(0[8-9]|1[0-9]|20):[0-5][0-9]$' then input->>'streakAt' else '18:00' end,
 'goalAt',case when input->>'goalAt' ~ '^(0[8-9]|1[0-9]|20):[0-5][0-9]$' then input->>'goalAt' else '19:00' end);
$f$;
REVOKE ALL ON FUNCTION lyn.push_preferences(jsonb,boolean) FROM public,anon,authenticated;
CREATE OR REPLACE FUNCTION lyn.push_player(u uuid, action text, args jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path=''
AS $f$
DECLARE
 dev uuid; ep text; pk text; authkey text; prefs jsonb; member_required boolean; session_key bytea;
 existing lyn.push_devices; pubkey text;
BEGIN
 IF coalesce(args->>'device','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RAISE EXCEPTION 'Ugyldig enhed.'; END IF;
 dev:=(args->>'device')::uuid;
 session_key:=extensions.digest(args->>'token','sha256');
 IF NOT EXISTS(SELECT 1 FROM lyn.sessions WHERE token_hash=session_key AND account=u AND expires>now()) THEN RAISE EXCEPTION 'Log ind igen.'; END IF;
 SELECT family_goal_required INTO member_required FROM lyn.players WHERE id=u;
 SELECT vapid_public INTO pubkey FROM lyn.push_config WHERE singleton;
 SELECT * INTO existing FROM lyn.push_devices WHERE id=dev AND player=u AND session_hash=session_key;
 IF action='push_subscribe' THEN
  IF pubkey IS NULL THEN RAISE EXCEPTION 'Notifikationsserveren er ikke klar endnu.'; END IF;
  ep:=args->'subscription'->>'endpoint'; pk:=args->'subscription'->'keys'->>'p256dh'; authkey:=args->'subscription'->'keys'->>'auth';
  IF ep IS NULL OR length(ep)>2048 OR ep !~ '^https://([a-z0-9-]+[.])*push[.]apple[.]com/[^[:space:]]+$|^https://fcm[.]googleapis[.]com/[^[:space:]]+$|^https://updates[.]push[.]services[.]mozilla[.]com/[^[:space:]]+$|^https://([a-z0-9-]+[.])*notify[.]windows[.]com/[^[:space:]]+$' OR pk IS NULL OR pk !~ '^[A-Za-z0-9_-]{87}$' OR authkey IS NULL OR authkey !~ '^[A-Za-z0-9_-]{22}$' THEN
   RAISE EXCEPTION 'Denne push-tjeneste eller nøgle understøttes ikke.';
  END IF;
  prefs:=lyn.push_preferences(args->'prefs',member_required);
  -- Samme installation må skifte profil; gammel kø fjernes, aldrig øvrige enheder.
  DELETE FROM lyn.push_devices WHERE id=dev AND player<>u AND endpoint=ep;
  INSERT INTO lyn.push_devices(id,player,session_hash,endpoint,p256dh,auth_key,prefs)
   VALUES(dev,u,session_key,ep,pk,authkey,prefs)
   ON CONFLICT(id) DO UPDATE SET session_hash=excluded.session_hash,endpoint=excluded.endpoint,p256dh=excluded.p256dh,auth_key=excluded.auth_key,prefs=excluded.prefs,updated=now()
    WHERE lyn.push_devices.player=u;
  IF NOT FOUND THEN RAISE EXCEPTION 'Enheden er knyttet til en anden profil.'; END IF;
 ELSIF action='push_save' THEN
  UPDATE lyn.push_devices SET prefs=lyn.push_preferences(args->'prefs',member_required),updated=now()
   WHERE id=dev AND player=u AND session_hash=session_key;
  IF NOT FOUND THEN RAISE EXCEPTION 'Aktivér notifikationer på denne enhed først.'; END IF;
 ELSIF action='push_unsubscribe' THEN
  DELETE FROM lyn.push_devices WHERE id=dev AND player=u AND session_hash=session_key;
 ELSIF action='push_test' THEN
  IF existing.id IS NULL THEN RAISE EXCEPTION 'Aktivér notifikationer på denne enhed først.'; END IF;
  INSERT INTO lyn.push_deliveries(device,event_key,kind,title,body,page,expires)
   VALUES(dev,'test:'||date_trunc('minute',now())::text,'test','🦊 Lektielyn','Notifikationer virker! God fornøjelse med din træning.','home',now()+interval '10 minutes')
   ON CONFLICT(device,event_key) DO NOTHING;
  IF FOUND AND to_regprocedure('lyn.push_tick()') IS NOT NULL THEN PERFORM lyn.push_tick(); END IF;
 ELSIF action<>'push_state' THEN RAISE EXCEPTION 'Ukendt notifikationshandling.';
 END IF;
 SELECT * INTO existing FROM lyn.push_devices WHERE id=dev AND player=u AND session_hash=session_key;
 RETURN jsonb_build_object('push',jsonb_build_object('key',pubkey,'enabled',existing.id IS NOT NULL,'prefs',coalesce(existing.prefs,lyn.push_preferences('{}',member_required)),'ready',pubkey IS NOT NULL));
END $f$;
REVOKE ALL ON FUNCTION lyn.push_player(uuid,text,jsonb) FROM public,anon,authenticated;

-- Udvid KUN den eksisterende sessionsbeskyttede RPC; ingen ny klientadgang til lyn.
DO $migration$
DECLARE definition text:=pg_get_functiondef('public.lektielyn(text,jsonb)'::regprocedure);
 marker text:=$marker$ elsif action='family_goal_member' then$marker$;
 addition text:=$addition$ elsif action in ('push_state','push_subscribe','push_save','push_unsubscribe','push_test') then
  return lyn.push_player(u,action,args);
$addition$;
BEGIN
 IF strpos(definition,'return lyn.push_player(u,action,args)')=0 THEN
  IF (length(definition)-length(replace(definition,marker,'')))/length(marker)<>1 THEN RAISE EXCEPTION 'Lektielyn RPC er ændret'; END IF;
  EXECUTE replace(definition,marker,addition||marker);
 END IF;
END $migration$;

-- Beregn aktuelle hændelser. Dagsgrænse og tidspunkter er altid danske.
CREATE OR REPLACE FUNCTION lyn.push_prepare()
RETURNS integer LANGUAGE plpgsql SET search_path=''
AS $f$
DECLARE inserted int;
BEGIN
 WITH clock AS (
  SELECT now() instant,(now() AT TIME ZONE 'Europe/Copenhagen') local_now,
   (now() AT TIME ZONE 'Europe/Copenhagen')::date today
 ), live_devices AS (
  SELECT d.*,p.family,p.family_goal_required,f.owner_id
  FROM lyn.push_devices d JOIN lyn.sessions s ON s.token_hash=d.session_hash AND s.account=d.player AND s.expires>now()
   JOIN lyn.players p ON p.id=d.player JOIN lyn.families f ON f.id=p.family
 ), states AS MATERIALIZED (
  SELECT player,lyn.snapshot(player) s FROM (SELECT DISTINCT player FROM live_devices) q
 ), context AS MATERIALIZED (
  SELECT d.*,s.s, s.s->'familyProgress' fp, c.today,c.local_now,c.instant,
   coalesce((s.s->>'seconds')::numeric,0) secs,
   coalesce((s.s->'familyProgress'->>'total')::int,0) total,
   coalesce((s.s->'familyProgress'->>'goalCount')::int,0) goal_count,
   coalesce((s.s->'familyProgress'->>'streakCount')::int,0) streak_count
  FROM live_devices d JOIN states s USING(player) CROSS JOIN clock c
 ), events AS (
  SELECT id device,'streak:'||today event_key,'streak' kind,'🔥 Husk din streak' title,'Nå 2 aktive minutter i Lektielyn i dag.' body,'home' page,instant+interval '10 minutes' expires
   FROM context WHERE (prefs->>'streak')::boolean AND secs<120 AND local_now::time >= (prefs->>'streakAt')::time AND local_now::time<'21:30'::time
  UNION ALL
  SELECT id,'goal:'||today,'goal','🎯 Dagens mål venter','Du har endnu ikke nået 10 aktive minutter. Du kan stadig nå det!','home',instant+interval '10 minutes'
   FROM context WHERE (prefs->>'goal')::boolean AND secs<600 AND local_now::time >= (prefs->>'goalAt')::time AND local_now::time<'21:30'::time
  UNION ALL
  SELECT id,'family-near:'||today,'family_near','🦊 Familien er tæt på målet',goal_count||' af '||total||' deltagere har nået dagens mål. Se familiens fremskridt.','family',instant+interval '10 minutes'
   FROM context WHERE (prefs->>'family')::boolean AND family_goal_required AND player=owner_id AND total>=2 AND goal_count BETWEEN 1 AND total-1 AND local_now::time >= (prefs->>'goalAt')::time AND local_now::time<'21:30'::time
  UNION ALL
  SELECT id,'family-goal:'||today,'family_goal','🎉 Fælles familiemål opnået!', 'Alle '||total||' deltagere har trænet i 10 minutter. Fantastisk teamwork!','family',instant+interval '2 hours'
   FROM context WHERE (prefs->>'family')::boolean AND total>=2 AND goal_count=total AND local_now::time BETWEEN '08:00'::time AND '21:30'::time
  UNION ALL
  SELECT c.id,'family-medal:'||v.code,'family_medal','🏅 Ny familiemedalje!',v.label,'family',c.instant+interval '2 hours'
   FROM context c CROSS JOIN LATERAL (VALUES
    ('streak7','7 dages fælles streak!',c.streak_count=c.total AND (c.fp->>'streak')::int=7),
    ('streak30','30 dages fælles streak!',c.streak_count=c.total AND (c.fp->>'streak')::int=30),
    ('goal7','7 fælles måldage i træk!',c.goal_count=c.total AND (c.fp->>'goalStreak')::int=7),
    ('goal30','30 fælles måldage i alt!',c.goal_count=c.total AND (c.fp->>'goalDays')::int=30)
   ) v(code,label,earned)
   WHERE (c.prefs->>'family')::boolean AND c.total>=2 AND v.earned AND c.local_now::time BETWEEN '08:00'::time AND '21:30'::time
  UNION ALL
  SELECT c.id,'weekly:'||date_trunc('week',c.today::timestamp)::date,'weekly','📅 Din Lektielyn-uge',
   'Du nåede dagsmålet '||(SELECT count(*) FROM jsonb_each_text(c.s->'history') h WHERE h.key::date>=c.today-6 AND h.key::date<=c.today AND h.value::numeric>=600)||' af 7 dage.'||CASE WHEN (c.prefs->>'family')::boolean AND c.total>=2 THEN
    ' Familien: '||(SELECT count(*) FROM jsonb_each(c.fp->'history') h WHERE h.key::date>=c.today-6 AND h.key::date<=c.today AND (h.value->>'goal')::int=c.total)||' fælles måldage.' ELSE '' END||' Se mere i Familie.','family',c.instant+interval '2 hours'
   FROM context c WHERE (c.prefs->>'weekly')::boolean AND extract(isodow from c.today)=7 AND c.local_now::time BETWEEN '19:30'::time AND '21:30'::time
  UNION ALL
  SELECT c.id,'clap:'||h.sender||':'||h.day,'social','👏 Du har fået et klap!','En i familien hepper på dig.','family',c.instant+interval '2 hours'
   FROM context c JOIN lyn.cheers h ON h.recipient=c.player AND h.push_created>=greatest(c.registered,c.instant-interval '36 hours')
   WHERE (c.prefs->>'social')::boolean AND c.local_now::time BETWEEN '08:00'::time AND '21:30'::time
  UNION ALL
  SELECT c.id,'duel-invite:'||g.duel,'social','⚔️ Ny familieduel!','En i familien har udfordret dig. Spil din runde i Dueller.','duels',c.instant+interval '2 hours'
   FROM context c JOIN lyn.games g ON g.rival=c.player AND g.duel IS NOT NULL JOIN lyn.answers a ON a.game=g.id AND a.idx=4 AND a.push_created>=greatest(c.registered,c.instant-interval '36 hours')
   WHERE (c.prefs->>'social')::boolean AND c.local_now::time BETWEEN '08:00'::time AND '21:30'::time AND NOT EXISTS(SELECT 1 FROM lyn.games own JOIN lyn.answers own_a ON own_a.game=own.id AND own_a.idx=4 WHERE own.duel=g.duel AND own.player=c.player)
  UNION ALL
  SELECT c.id,'duel-result:'||first.duel,'social','⚔️ Din duel er besvaret!','Se resultatet af familieduellen.','duels',c.instant+interval '2 hours'
   FROM context c JOIN lyn.games first ON first.player=c.player AND first.rival IS NOT NULL AND first.duel IS NOT NULL
    JOIN lyn.games other ON other.duel=first.duel AND other.player=first.rival JOIN lyn.answers a ON a.game=other.id AND a.idx=4 AND a.push_created>=greatest(c.registered,c.instant-interval '36 hours')
   WHERE (c.prefs->>'social')::boolean AND c.local_now::time BETWEEN '08:00'::time AND '21:30'::time
 )
 INSERT INTO lyn.push_deliveries(device,event_key,kind,title,body,page,expires)
 SELECT device,event_key,kind,title,body,page,expires FROM events
 ON CONFLICT(device,event_key) DO NOTHING;
 GET DIAGNOSTICS inserted=ROW_COUNT;
 RETURN inserted;
END $f$;
REVOKE ALL ON FUNCTION lyn.push_prepare() FROM public,anon,authenticated;
-- Edge Function er den eneste eksterne worker. Service-role + særskilt Vault-hemmelighed.
CREATE OR REPLACE FUNCTION public.lektielyn_push_worker(action text,args jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $f$
DECLARE worker_secret text; pubkey text; private_key text; claim_count int; result jsonb; item uuid; outcome text; device_id uuid;
BEGIN
 SELECT decrypted_secret INTO worker_secret FROM vault.decrypted_secrets WHERE name='lektielyn_push_worker_v1';
 IF worker_secret IS NULL OR args->>'secret' IS NULL OR extensions.digest(args->>'secret','sha256')<>extensions.digest(worker_secret,'sha256') THEN RETURN '{"ok":false}'::jsonb; END IF;
 SELECT vapid_public INTO pubkey FROM lyn.push_config WHERE singleton;
 IF action='bootstrap' THEN
  SELECT decrypted_secret INTO private_key FROM vault.decrypted_secrets WHERE name='lektielyn_vapid_v1';
  RETURN jsonb_build_object('ok',true,'publicKey',pubkey,'privateKey',private_key);
 ELSIF action='initialize' THEN
  PERFORM pg_advisory_xact_lock(hashtextextended('lyn.push.vapid',0));
  SELECT vapid_public INTO pubkey FROM lyn.push_config WHERE singleton;
  IF pubkey IS NULL THEN
   IF args->>'publicKey' IS NULL OR args->>'publicKey' !~ '^[A-Za-z0-9_-]{87}$' OR args->>'privateKey' IS NULL OR length(args->>'privateKey')>1024 THEN RAISE EXCEPTION 'Invalid VAPID key'; END IF;
   PERFORM vault.create_secret(args->>'privateKey','lektielyn_vapid_v1','Lektielyn Web Push private key');
   UPDATE lyn.push_config SET vapid_public=args->>'publicKey' WHERE singleton RETURNING vapid_public INTO pubkey;
  END IF;
  SELECT decrypted_secret INTO private_key FROM vault.decrypted_secrets WHERE name='lektielyn_vapid_v1';
  RETURN jsonb_build_object('ok',true,'publicKey',pubkey,'privateKey',private_key);
 ELSIF action='claim' THEN
  -- Kun én aktiv claim-proces; beskeder, der er gået tabt efter claim, retries højst tre gange.
  PERFORM pg_advisory_xact_lock(hashtextextended('lyn.push.claim',0));
  PERFORM lyn.push_prepare();
  UPDATE lyn.push_deliveries SET status='failed' WHERE status IN ('pending','sending') AND (expires<now() OR attempts>=3 AND claimed<now()-interval '5 minutes');
  WITH selected AS (
   SELECT m.id FROM lyn.push_deliveries m JOIN lyn.push_devices d ON d.id=m.device
     JOIN lyn.sessions s ON s.token_hash=d.session_hash AND s.account=d.player AND s.expires>now()
     JOIN lyn.players p ON p.id=d.player
   WHERE (m.status='pending' OR (m.status='sending' AND m.claimed<now()-interval '5 minutes')) AND m.next_attempt<=now() AND m.expires>now() AND m.attempts<3
    AND (m.kind='test'
     OR (m.kind='streak' AND (d.prefs->>'streak')::boolean AND (SELECT coalesce(sum(a.seconds),0) FROM lyn.games g JOIN lyn.answers a ON a.game=g.id WHERE g.player=d.player AND a.day=(now() AT TIME ZONE 'Europe/Copenhagen')::date)<120)
     OR (m.kind='goal' AND (d.prefs->>'goal')::boolean AND (SELECT coalesce(sum(a.seconds),0) FROM lyn.games g JOIN lyn.answers a ON a.game=g.id WHERE g.player=d.player AND a.day=(now() AT TIME ZONE 'Europe/Copenhagen')::date)<600)
     OR (m.kind='family_near' AND (d.prefs->>'family')::boolean AND p.family_goal_required AND EXISTS(SELECT 1 FROM lyn.players x WHERE x.family=p.family AND x.family_goal_required AND (SELECT coalesce(sum(a.seconds),0) FROM lyn.games g JOIN lyn.answers a ON a.game=g.id WHERE g.player=x.id AND a.day=(now() AT TIME ZONE 'Europe/Copenhagen')::date)<600))
     OR (m.kind IN ('family_goal','family_medal') AND (d.prefs->>'family')::boolean)
     OR (m.kind='social' AND (d.prefs->>'social')::boolean)
     OR (m.kind='weekly' AND (d.prefs->>'weekly')::boolean))
   ORDER BY m.created LIMIT 50 FOR UPDATE OF m SKIP LOCKED
  ), claims AS (
   UPDATE lyn.push_deliveries m SET status='sending',claimed=now(),attempts=m.attempts+1 FROM selected x WHERE m.id=x.id
   RETURNING m.id,m.device,m.title,m.body,m.page,m.event_key,m.kind
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',c.id,'device',c.device,'title',c.title,'body',c.body,'page',c.page,'eventKey',c.event_key,'kind',c.kind,'endpoint',d.endpoint,'p256dh',d.p256dh,'auth',d.auth_key)), '[]'::jsonb)
   INTO result FROM claims c JOIN lyn.push_devices d ON d.id=c.device;
  claim_count:=jsonb_array_length(result);
  UPDATE lyn.push_config SET last_tick=now(),last_claim_count=claim_count WHERE singleton;
  -- Bevar medalje-dedup; andre nøgler er dato-/hændelsesspecifikke og kan ryddes efter 45 dage.
  DELETE FROM lyn.push_deliveries WHERE created<now()-interval '45 days' AND kind<>'family_medal';
  RETURN jsonb_build_object('ok',true,'messages',result);
 ELSIF action='finish' THEN
  item:=(args->>'id')::uuid;outcome:=args->>'outcome';
  SELECT device INTO device_id FROM lyn.push_deliveries WHERE id=item AND status='sending';
  IF device_id IS NOT NULL THEN
   IF outcome='gone' THEN DELETE FROM lyn.push_devices WHERE id=device_id;
   ELSIF outcome='sent' THEN UPDATE lyn.push_deliveries SET status='sent' WHERE id=item;
   ELSIF outcome='retry' THEN UPDATE lyn.push_deliveries SET status=case when attempts>=3 then 'failed' else 'pending' end,next_attempt=now()+interval '5 minutes' WHERE id=item;
   ELSE UPDATE lyn.push_deliveries SET status='failed' WHERE id=item;
   END IF;
  END IF;
  RETURN '{"ok":true}'::jsonb;
 END IF;
 RETURN '{"ok":false}'::jsonb;
END $f$;
REVOKE ALL ON FUNCTION public.lektielyn_push_worker(text,jsonb) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.lektielyn_push_worker(text,jsonb) TO service_role;
