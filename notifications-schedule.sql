-- Lektielyn push worker, from private Vault only.
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;
CREATE OR REPLACE FUNCTION lyn.push_tick()
RETURNS bigint LANGUAGE sql SET search_path=''
AS $f$
 SELECT net.http_post(
 url:='https://qtefjufspcqqtqtbjqsw.supabase.co/functions/v1/lektielyn-push',
 headers:=jsonb_build_object('Content-Type','application/json','x-lyn-worker',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='lektielyn_push_worker_v1')),
 body:='{}'::jsonb,
 timeout_milliseconds:=60000);
$f$;
REVOKE ALL ON FUNCTION lyn.push_tick() FROM public,anon,authenticated;
SELECT cron.schedule('lektielyn-push-v25','*/5 * * * *','SELECT lyn.push_tick();');
