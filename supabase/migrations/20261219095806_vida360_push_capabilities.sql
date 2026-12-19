-- Only new Red Familiar APKs can receive Vida 360 push; never route to older SOS UI.
begin;
create table emp_vida360_private.capable_devices(
 recipient uuid not null references auth.users(id) on delete cascade,
 token_hash text not null check(token_hash ~ '^[0-9a-f]{64}$'),
 last_seen timestamptz not null default now(), primary key(recipient,token_hash)
);
alter table emp_vida360_private.capable_devices enable row level security;
revoke all on emp_vida360_private.capable_devices from public,anon,authenticated,service_role;
create function emp_vida360_private.register_device(p_token text) returns boolean language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null or p_token is null or length(p_token)>4096 or not exists(select 1 from public.device_tokens d where d.user_id=me and d.token=p_token and d.platform='android-family') then return false;end if;
 insert into emp_vida360_private.capable_devices(recipient,token_hash) values(me,encode(extensions.digest(p_token,'sha256'),'hex'))
 on conflict(recipient,token_hash) do update set last_seen=now();
 return true;
end $$;
create function public.vida360_register_device(p_token text) returns boolean language sql security invoker set search_path='' as $$select emp_vida360_private.register_device(p_token)$$;
revoke execute on function public.vida360_register_device(text),emp_vida360_private.register_device(text) from public,anon,authenticated,service_role;
grant execute on function public.vida360_register_device(text),emp_vida360_private.register_device(text) to authenticated;
create or replace function emp_vida360_private.get_config() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid(); result jsonb;
begin
 if not emp_vida360_private.is_socio(me) then raise exception 'Socio requerido'; end if;
 select jsonb_build_object('enabled',s.enabled,'report_time',left(s.report_time::text,5),'since_day',s.since_day,
 'contacts',coalesce((select jsonb_agg(jsonb_build_object('id',g.contact,'since_day',g.since_day)) from emp_vida360_private.grants g join public.emp_family_contacts c on c.id=g.contact and c.owner_user_id=g.owner and c.family_user_id=g.recipient where g.owner=me and c.activo and c.consentimiento_titular and c.estado_vinculacion='ACEPTADA' and g.granted_at>=c.updated_at),'[]'::jsonb))
 into result from emp_vida360_private.settings s where s.owner=me;
 return coalesce(result,'{"enabled":false,"report_time":"20:00","contacts":[]}'::jsonb);
end $$;
create or replace function emp_vida360_private.set_contact(p_contact uuid,p_enabled boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); target uuid; contact_updated timestamptz; today date:=timezone('America/Argentina/Buenos_Aires',now())::date;
begin
 if not emp_vida360_private.is_socio(me) or p_enabled is null then raise exception 'Socio requerido';end if;
 -- Lock settings against disable in another client.
 perform 1 from emp_vida360_private.settings where owner=me and enabled for update;
 if p_enabled then
 if not found then raise exception 'Primero habilitá la sincronización';end if;
 select c.family_user_id,c.updated_at into target,contact_updated from public.emp_family_contacts c join auth.users u on u.id=c.family_user_id and u.email_confirmed_at is not null
 where c.id=p_contact and c.owner_user_id=me and c.activo and c.consentimiento_titular and c.estado_vinculacion='ACEPTADA';
 if target is null then raise exception 'Vinculación no autorizada';end if;
 insert into emp_vida360_private.grants(contact,owner,recipient,since_day) values(p_contact,me,target,today)
 on conflict(contact) do update set recipient=excluded.recipient,since_day=excluded.since_day,granted_at=now()
 where emp_vida360_private.grants.owner=me and (emp_vida360_private.grants.recipient is distinct from excluded.recipient or emp_vida360_private.grants.granted_at<contact_updated);
 else
 delete from emp_vida360_private.grants where contact=p_contact and owner=me;
 end if;
 return emp_vida360_private.get_config();
end $$;
create or replace function emp_vida360_private.family_reports(p_days integer) returns jsonb language sql stable security definer set search_path='' as $$
 with allowed as (
 select distinct on(g.owner) g.owner,g.contact,p.nombre,g.since_day,c.aviso_medicacion,p.id profile_id,s.report_time
 from emp_vida360_private.grants g join emp_vida360_private.settings s on s.owner=g.owner and s.enabled
 join public.emp_family_contacts c on c.id=g.contact and c.owner_user_id=g.owner and c.family_user_id=g.recipient
 join public.profiles p on p.user_id=g.owner and p.role='socio'
 join auth.users u on u.id=g.recipient and u.email_confirmed_at is not null
 where auth.uid() is not null and g.recipient=auth.uid() and c.activo and c.consentimiento_titular and c.estado_vinculacion='ACEPTADA' and g.granted_at>=c.updated_at
 order by g.owner,g.since_day,c.aviso_medicacion desc,g.contact
 ), range_days as (
 select a.*,d::date as report_day from allowed a cross join lateral generate_series(greatest(a.since_day,timezone('America/Argentina/Buenos_Aires',now())::date-(greatest(1,least(coalesce(p_days,7),30))-1)),timezone('America/Argentina/Buenos_Aires',now())::date,interval '1 day') d
 )
 select coalesce(jsonb_agg(jsonb_build_object('contact_id',r.contact,'nombre',r.nombre,'day',r.report_day,'mood',v.mood,'steps',v.steps,'steps_partial',v.steps is not null,'step_goal',v.step_goal,'water_done',v.water_done,'water_goal',v.water_goal,'games_done',v.games_done,'game_goal',v.game_goal,'synced_at',v.synced_at,'report_time',left(r.report_time::text,5),'med_done',case when r.aviso_medicacion and med.total>0 then med.done end,'med_goal',case when r.aviso_medicacion and med.total>0 then med.total end) order by r.nombre,r.contact,r.report_day desc),'[]'::jsonb)
 from range_days r left join emp_vida360_private.daily v on v.owner=r.owner and v.day=r.report_day
 left join lateral (select count(*)::integer total,count(*) filter(where d.taken_at is not null or lower(d.status) in ('tomada','taken','confirmada','completada'))::integer done from public.dose_logs d where r.aviso_medicacion and d.profile_id=r.profile_id and d.scheduled_at >= (r.report_day::timestamp at time zone 'America/Argentina/Buenos_Aires') and d.scheduled_at < ((r.report_day+1)::timestamp at time zone 'America/Argentina/Buenos_Aires') and lower(coalesce(d.status,''))<>'cancelada') med on true
$$;
create or replace function emp_vida360_private.schedule_reports() returns integer language plpgsql security definer set search_path='' as $$
declare local_now timestamp:=timezone('America/Argentina/Buenos_Aires',now()); secret text; n int:=0;
begin
 update emp_vida360_private.outbox set delivery='FAILED' where delivery='SENDING' and claimed_at<now()-interval '15 minutes';
 update emp_vida360_private.outbox set delivery='CANCELLED' where delivery='PENDING' and day<local_now::date;
 delete from emp_vida360_private.daily where day<local_now::date-90;
 delete from emp_vida360_private.outbox where day<local_now::date-30;
 insert into emp_vida360_private.outbox(owner,recipient,day)
 select distinct g.owner,g.recipient,local_now::date from emp_vida360_private.grants g
 join emp_vida360_private.settings s on s.owner=g.owner and s.enabled
 join public.emp_family_contacts c on c.id=g.contact and c.owner_user_id=g.owner and c.family_user_id=g.recipient
 join auth.users u on u.id=g.recipient and u.email_confirmed_at is not null
 where g.since_day<=local_now::date and c.activo and c.consentimiento_titular and c.estado_vinculacion='ACEPTADA' and g.granted_at>=c.updated_at
 and local_now::time>=s.report_time and local_now < (local_now::date+s.report_time)+interval '2 hours'
 on conflict(owner,recipient,day) do nothing;
 get diagnostics n=row_count;
 if exists(select 1 from emp_vida360_private.outbox where delivery='PENDING' and day=local_now::date) then
 select decrypted_secret into secret from vault.decrypted_secrets where name='service_role_key' limit 1;
 if secret is not null then perform net.http_post(url:='https://ebrukqxnhfpatoeukaqc.supabase.co/functions/v1/emp-family-vida360-push',headers:=jsonb_build_object('Content-Type','application/json','apikey',secret),body:='{}'::jsonb,timeout_milliseconds:=15000);end if;
 end if;
 return n;
end $$;
create or replace function emp_vida360_private.claim() returns jsonb language plpgsql security definer set search_path='' as $$
declare e emp_vida360_private.outbox%rowtype; tokens jsonb;
begin
 select * into e from emp_vida360_private.outbox where delivery='PENDING' and day=timezone('America/Argentina/Buenos_Aires',now())::date order by created_at,id limit 1 for update skip locked;
 if not found then return null;end if;
 update emp_vida360_private.outbox set delivery='SENDING',claimed_at=now() where id=e.id;
 select coalesce(jsonb_agg(distinct d.token),'[]'::jsonb) into tokens from emp_vida360_private.grants g join emp_vida360_private.settings s on s.owner=g.owner and s.enabled
 join public.emp_family_contacts c on c.id=g.contact and c.owner_user_id=g.owner and c.family_user_id=g.recipient
 join auth.users u on u.id=g.recipient and u.email_confirmed_at is not null
 join public.device_tokens d on d.user_id=g.recipient and d.platform='android-family'
 join emp_vida360_private.capable_devices cap on cap.recipient=g.recipient and cap.token_hash=encode(extensions.digest(d.token,'sha256'),'hex') and cap.last_seen>now()-interval '30 days'
 where g.owner=e.owner and g.recipient=e.recipient and g.since_day<=e.day and g.granted_at<=e.created_at and c.activo and c.consentimiento_titular and c.estado_vinculacion='ACEPTADA' and g.granted_at>=c.updated_at;
 return jsonb_build_object('id',e.id,'tokens',tokens);
end $$;
commit;
