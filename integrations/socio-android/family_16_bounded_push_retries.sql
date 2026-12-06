alter table emp_family_private.service_updates add column if not exists attempts integer not null default 0, add column if not exists last_attempt_at timestamptz, add column if not exists retry_after timestamptz, add column if not exists retry_token_hashes text[];
-- Only explicit failed recipients may be retried after an attempted delivery.
create or replace function public.emp_family_claim_service_push(p_event uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare e emp_family_private.service_updates%rowtype; r public.emp_service_requests%rowtype; tokens jsonb;
begin
update emp_family_private.service_updates set delivery='SENDING',attempts=attempts+1,last_attempt_at=clock_timestamp(),retry_after=null
where id=p_event and attempts<3 and fecha>now()-interval '1 hour'
and (delivery='PENDING' or (delivery in ('FAILED','PARTIAL') and cardinality(retry_token_hashes)>0 and retry_after<=now())) returning * into e;
if not found then return null;end if;
select * into strict r from public.emp_service_requests where id=e.request_id;
select coalesce(jsonb_agg(distinct d.token),'[]'::jsonb) into tokens
from public.emp_family_contacts c join public.device_tokens d on d.user_id=c.family_user_id and d.platform='android-family' join auth.users u on u.id=c.family_user_id and u.email_confirmed_at is not null
where c.owner_user_id=r.user_id and c.activo and c.consentimiento_titular and c.estado_vinculacion='ACEPTADA'
and (c.aviso_asistencia or (c.id=r.family_contact_id and c.family_user_id=r.requested_by_family_user_id and c.puede_solicitar_asistencia))
and c.updated_at<=e.fecha
and (e.retry_token_hashes is null or encode(extensions.digest(d.token,'sha256'),'hex')=any(e.retry_token_hashes));
return jsonb_build_object('id',e.id,'request_id',r.id,'estado',e.estado,'tokens',tokens,'attempt',e.attempts);
end; $$;
create or replace function public.emp_family_finish_service_push_v2(p_event uuid,p_sent integer,p_failed integer,p_retry_hashes text[],p_no_device boolean) returns boolean language plpgsql security definer set search_path='' as $$
begin
if p_sent is null or p_failed is null or p_sent<0 or p_failed<0 or p_no_device is null or p_retry_hashes is null or cardinality(p_retry_hashes)>p_failed or exists(select 1 from unnest(p_retry_hashes) h where h is null or h !~ '^[0-9a-f]{64}$') then raise exception 'Invalid result';end if;
update emp_family_private.service_updates set sent=sent+p_sent,failed=p_failed,delivery=case when p_no_device and sent=0 then 'NO_DEVICE' when p_failed=0 then 'SENT' when sent+p_sent>0 then 'PARTIAL' else 'FAILED' end,
retry_token_hashes=p_retry_hashes,retry_after=case when attempts<3 and cardinality(p_retry_hashes)>0 then now()+make_interval(mins=>attempts*2) end
where id=p_event and delivery='SENDING';
return found;
end; $$;
revoke execute on function public.emp_family_claim_service_push(uuid),public.emp_family_finish_service_push_v2(uuid,integer,integer,text[],boolean) from public,anon,authenticated;
grant execute on function public.emp_family_claim_service_push(uuid),public.emp_family_finish_service_push_v2(uuid,integer,integer,text[],boolean) to service_role;
create or replace function emp_family_private.retry_service_push() returns integer language plpgsql security definer set search_path='' as $$
declare ev record; secret text; n integer:=0;
begin
-- An interrupted worker has ambiguous FCM delivery; do not blindly replay.
update emp_family_private.service_updates set delivery=case when sent>0 then 'PARTIAL' else 'FAILED' end,retry_token_hashes=array[]::text[],retry_after=null where delivery='SENDING' and last_attempt_at<now()-interval '5 minutes';
select decrypted_secret into secret from vault.decrypted_secrets where name='service_role_key' limit 1;
if secret is null then return 0;end if;
for ev in select id from emp_family_private.service_updates where attempts<3 and fecha>now()-interval '1 hour' and ((delivery='PENDING' and fecha<now()-interval '1 minute' and (retry_after is null or retry_after<=now())) or (delivery in ('FAILED','PARTIAL') and cardinality(retry_token_hashes)>0 and retry_after<=now())) order by fecha limit 20 for update skip locked loop
begin
perform net.http_post(url:='https://ebrukqxnhfpatoeukaqc.supabase.co/functions/v1/emp-family-service-push',headers:=jsonb_build_object('Content-Type','application/json','apikey',secret),body:=jsonb_build_object('event_id',ev.id));
n:=n+1;
exception when others then null;end;
end loop;
return n;
end; $$;
revoke execute on function emp_family_private.retry_service_push() from public,anon,authenticated;
select cron.schedule('emp-family-service-retry','*/2 * * * *',$job$select emp_family_private.retry_service_push();$job$);