create table emp_family_private.medication_updates(
id uuid primary key default gen_random_uuid(),
contact_id uuid not null references public.emp_family_contacts(id) on delete cascade,
medication_id uuid not null references public.medications(id) on delete cascade,
scheduled_at timestamptz not null,
created_at timestamptz not null default now(),
delivery text not null default 'PENDING' check(delivery in ('PENDING','SENDING','SENT','NO_DEVICE','FAILED','PARTIAL','CANCELLED')),
attempts int not null default 0,last_attempt_at timestamptz,retry_after timestamptz,retry_token_hashes text[],sent int not null default 0,failed int not null default 0,
unique(contact_id,medication_id,scheduled_at));
alter table emp_family_private.medication_updates enable row level security;
revoke all on emp_family_private.medication_updates from public,anon,authenticated;
create table emp_family_private.medication_push_settings(singleton boolean primary key default true check(singleton),start_at timestamptz not null);
insert into emp_family_private.medication_push_settings(start_at) values(now());
alter table emp_family_private.medication_push_settings enable row level security;
revoke all on emp_family_private.medication_push_settings from public,anon,authenticated;
create or replace function emp_family_private.medication_pending(p_med uuid,p_when timestamptz) returns boolean language sql stable set search_path='' as $$
select exists(select 1 from public.medications m where m.id=p_med and m.activo and m.created_at<=p_when and exists(select 1 from jsonb_array_elements_text(case when jsonb_typeof(m.horarios)='array' then m.horarios else '[]'::jsonb end) t(hora) where case when t.hora ~ '^([01]?[0-9]|2[0-3]):[0-5][0-9]$' then t.hora::time=(p_when at time zone 'America/Argentina/Buenos_Aires')::time else false end) and not exists(select 1 from public.dose_logs d where d.medication_id=m.id and d.scheduled_at between p_when-interval '2 minutes' and p_when+interval '2 minutes' and (d.taken_at is not null or lower(coalesce(d.status,'')) in ('tomada','taken','confirmada','completada','cancelada'))))
$$;
revoke execute on function emp_family_private.medication_pending(uuid,timestamptz) from public,anon,authenticated;
create or replace function emp_family_private.scan_medication_push() returns integer language plpgsql security definer set search_path='' as $$
declare ev record; secret text; n int:=0;
begin
insert into emp_family_private.medication_updates(contact_id,medication_id,scheduled_at)
select distinct c.id,m.id,s.at from public.emp_family_contacts c join public.profiles p on p.user_id=c.owner_user_id and p.role='socio' join public.medications m on m.profile_id=p.id and m.activo
join auth.users u on u.id=c.family_user_id and u.email_confirmed_at is not null
cross join lateral jsonb_array_elements_text(case when jsonb_typeof(m.horarios)='array' then m.horarios else '[]'::jsonb end) t(hora)
cross join lateral generate_series((now() at time zone 'America/Argentina/Buenos_Aires')::date-1,(now() at time zone 'America/Argentina/Buenos_Aires')::date,interval '1 day') d(day)
cross join lateral (select case when t.hora ~ '^([01]?[0-9]|2[0-3]):[0-5][0-9]$' then (d.day::timestamp+t.hora::time) at time zone 'America/Argentina/Buenos_Aires' end at) s
where c.activo and c.consentimiento_titular and c.estado_vinculacion='ACEPTADA' and c.aviso_medicacion
and s.at>=c.updated_at and s.at>=m.created_at and s.at+interval '30 minutes'>=(select start_at from emp_family_private.medication_push_settings)
and s.at between now()-interval '90 minutes' and now()-interval '30 minutes'
and emp_family_private.medication_pending(m.id,s.at)
and not exists(select 1 from public.emp_family_acknowledgements a where a.contact_id=c.id and a.family_user_id=c.family_user_id and a.event_key='medicacion:programada:'||m.id::text||':'||to_char(s.at at time zone 'UTC','YYYYMMDDHH24MI'))
on conflict(contact_id,medication_id,scheduled_at) do nothing;
update emp_family_private.medication_updates set delivery='FAILED',retry_token_hashes=array[]::text[],retry_after=null where delivery='SENDING' and last_attempt_at<now()-interval '5 minutes';
select decrypted_secret into secret from vault.decrypted_secrets where name='service_role_key' limit 1;if secret is null then return 0;end if;
for ev in select id from emp_family_private.medication_updates where attempts<3 and scheduled_at>now()-interval '90 minutes' and (delivery='PENDING' or (delivery in ('FAILED','PARTIAL') and cardinality(retry_token_hashes)>0 and retry_after<=now())) order by scheduled_at limit 30 for update skip locked loop
begin
perform net.http_post(url:='https://ebrukqxnhfpatoeukaqc.supabase.co/functions/v1/emp-family-medication-push',headers:=jsonb_build_object('Content-Type','application/json','apikey',secret),body:=jsonb_build_object('event_id',ev.id));n:=n+1;
exception when others then null;end;
end loop;return n;
end; $$;
revoke execute on function emp_family_private.scan_medication_push() from public,anon,authenticated;
create or replace function public.emp_family_claim_medication_push(p_event uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare e emp_family_private.medication_updates%rowtype; tokens jsonb;
begin
update emp_family_private.medication_updates set delivery='SENDING',attempts=attempts+1,last_attempt_at=clock_timestamp(),retry_after=null where id=p_event and attempts<3 and scheduled_at between now()-interval '90 minutes' and now()-interval '30 minutes' and (delivery='PENDING' or (delivery in ('FAILED','PARTIAL') and cardinality(retry_token_hashes)>0 and retry_after<=now())) returning * into e;
if not found then return null;end if;
if not emp_family_private.medication_pending(e.medication_id,e.scheduled_at) or not exists(select 1 from public.emp_family_contacts c join public.profiles p on p.user_id=c.owner_user_id and p.role='socio' join public.medications m on m.id=e.medication_id and m.profile_id=p.id join auth.users u on u.id=c.family_user_id and u.email_confirmed_at is not null where c.id=e.contact_id and c.activo and c.consentimiento_titular and c.estado_vinculacion='ACEPTADA' and c.aviso_medicacion and c.updated_at<=e.scheduled_at and not exists(select 1 from public.emp_family_acknowledgements a where a.contact_id=c.id and a.family_user_id=c.family_user_id and a.event_key='medicacion:programada:'||e.medication_id::text||':'||to_char(e.scheduled_at at time zone 'UTC','YYYYMMDDHH24MI'))) then
update emp_family_private.medication_updates set delivery='CANCELLED' where id=e.id;return null;end if;
select coalesce(jsonb_agg(distinct d.token),'[]'::jsonb) into tokens from public.emp_family_contacts c join public.device_tokens d on d.user_id=c.family_user_id and d.platform='android-family' where c.id=e.contact_id and (e.retry_token_hashes is null or encode(extensions.digest(d.token,'sha256'),'hex')=any(e.retry_token_hashes));
return jsonb_build_object('id',e.id,'tokens',tokens,'attempt',e.attempts);
end; $$;
create or replace function public.emp_family_finish_medication_push(p_event uuid,p_sent integer,p_failed integer,p_retry_hashes text[],p_no_device boolean) returns boolean language plpgsql security definer set search_path='' as $$
begin
if p_sent is null or p_failed is null or p_sent<0 or p_failed<0 or p_no_device is null or p_retry_hashes is null or cardinality(p_retry_hashes)>p_failed or exists(select 1 from unnest(p_retry_hashes) h where h is null or h !~ '^[0-9a-f]{64}$') then raise exception 'Invalid result';end if;
update emp_family_private.medication_updates set sent=sent+p_sent,failed=p_failed,delivery=case when p_no_device and sent=0 then 'NO_DEVICE' when p_failed=0 then 'SENT' when sent+p_sent>0 then 'PARTIAL' else 'FAILED' end,retry_token_hashes=p_retry_hashes,retry_after=case when attempts<3 and cardinality(p_retry_hashes)>0 then now()+make_interval(mins=>attempts*2) end where id=p_event and delivery='SENDING';return found;
end; $$;
revoke execute on function public.emp_family_claim_medication_push(uuid),public.emp_family_finish_medication_push(uuid,integer,integer,text[],boolean) from public,anon,authenticated;
grant execute on function public.emp_family_claim_medication_push(uuid),public.emp_family_finish_medication_push(uuid,integer,integer,text[],boolean) to service_role;