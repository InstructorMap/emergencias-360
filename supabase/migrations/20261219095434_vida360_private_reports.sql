-- Vida 360: additive, no changes to emergency tables or workflows.
begin;
create schema if not exists emp_vida360_private;
revoke all on schema emp_vida360_private from public,anon,authenticated;
grant usage on schema emp_vida360_private to authenticated,service_role;
create table emp_vida360_private.settings(
 owner uuid primary key references auth.users(id) on delete cascade,
 enabled boolean not null default false,
 report_time time not null default '20:00',
 since_day date not null default (timezone('America/Argentina/Buenos_Aires',now())::date),
 updated_at timestamptz not null default now()
);
create table emp_vida360_private.grants(
 contact uuid primary key references public.emp_family_contacts(id) on delete cascade,
 owner uuid not null references auth.users(id) on delete cascade,
 recipient uuid not null references auth.users(id) on delete cascade,
 since_day date not null,
 granted_at timestamptz not null default now()
);
create index vida_grant_owner on emp_vida360_private.grants(owner);
create index vida_grant_recipient on emp_vida360_private.grants(recipient);
create table emp_vida360_private.daily(
 owner uuid not null references auth.users(id) on delete cascade, day date not null,
 mood text check(mood in ('muy_bien','bien','regular','triste','mal')),
 steps integer check(steps between 0 and 1000000),
 step_goal integer check(step_goal between 1 and 100000),
 water_done integer check(water_done between 0 and 8),
 water_goal integer check(water_goal between 1 and 8),
 games_done integer check(games_done between 0 and 8),
 game_goal integer check(game_goal between 1 and 8),
 client_updated timestamptz not null,
 synced_at timestamptz not null default now(),
 primary key(owner,day),
 check((water_done is null and water_goal is null) or (water_done is not null and water_goal is not null and water_done<=water_goal))
);
create table emp_vida360_private.outbox(
 id uuid primary key default gen_random_uuid(),
 owner uuid not null references auth.users(id) on delete cascade,
 recipient uuid not null references auth.users(id) on delete cascade,
 day date not null, created_at timestamptz not null default now(),
 delivery text not null default 'PENDING' check(delivery in ('PENDING','SENDING','SENT','PARTIAL','FAILED','NO_DEVICE','CANCELLED')),
 claimed_at timestamptz, sent integer not null default 0, failed integer not null default 0,
 unique(owner,recipient,day)
);
create index vida_outbox_pending on emp_vida360_private.outbox(created_at) where delivery='PENDING';
alter table emp_vida360_private.settings enable row level security;
alter table emp_vida360_private.grants enable row level security;
alter table emp_vida360_private.daily enable row level security;
alter table emp_vida360_private.outbox enable row level security;
revoke all on all tables in schema emp_vida360_private from public,anon,authenticated,service_role;
-- No direct REST exposure; only explicit RPCs, internal definer functions use qualified names.
create function emp_vida360_private.is_socio(p_user uuid) returns boolean language sql stable security definer set search_path='' as $$
 select p_user is not null and exists(select 1 from public.profiles p where p.user_id=p_user and p.role='socio' and not coalesce(p.must_change_password,false))
$$;
create function emp_vida360_private.get_config() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid(); result jsonb;
begin
 if not emp_vida360_private.is_socio(me) then raise exception 'Socio requerido'; end if;
 select jsonb_build_object('enabled',s.enabled,'report_time',left(s.report_time::text,5),'since_day',s.since_day,
 'contacts',coalesce((select jsonb_agg(jsonb_build_object('id',g.contact,'since_day',g.since_day)) from emp_vida360_private.grants g join public.emp_family_contacts c on c.id=g.contact and c.owner_user_id=g.owner and c.family_user_id=g.recipient where g.owner=me and c.activo and c.consentimiento_titular and c.estado_vinculacion='ACEPTADA'),'[]'::jsonb))
 into result from emp_vida360_private.settings s where s.owner=me;
 return coalesce(result,'{"enabled":false,"report_time":"20:00","contacts":[]}'::jsonb);
end $$;
create function emp_vida360_private.configure(p_enabled boolean,p_report_time time) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); today date:=timezone('America/Argentina/Buenos_Aires',now())::date;
begin
 if not emp_vida360_private.is_socio(me) or p_enabled is null or p_report_time is null or p_report_time<'07:00'::time or p_report_time>'22:00'::time then raise exception 'Configuración inválida';end if;
 insert into emp_vida360_private.settings(owner,enabled,report_time,since_day) values(me,p_enabled,p_report_time,today)
 on conflict(owner) do update set enabled=excluded.enabled,report_time=excluded.report_time,
 since_day=case when excluded.enabled and not emp_vida360_private.settings.enabled then today else emp_vida360_private.settings.since_day end,updated_at=now();
 if not p_enabled then
 delete from emp_vida360_private.grants where owner=me;
 update emp_vida360_private.outbox set delivery='CANCELLED' where owner=me and delivery='PENDING';
 end if;
 return emp_vida360_private.get_config();
end $$;
create function emp_vida360_private.set_contact(p_contact uuid,p_enabled boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); target uuid; today date:=timezone('America/Argentina/Buenos_Aires',now())::date;
begin
 if not emp_vida360_private.is_socio(me) or p_enabled is null then raise exception 'Socio requerido';end if;
 -- Lock settings against disable in another client.
 perform 1 from emp_vida360_private.settings where owner=me and enabled for update;
 if p_enabled then
 if not found then raise exception 'Primero habilitá la sincronización';end if;
 select c.family_user_id into target from public.emp_family_contacts c join auth.users u on u.id=c.family_user_id and u.email_confirmed_at is not null
 where c.id=p_contact and c.owner_user_id=me and c.activo and c.consentimiento_titular and c.estado_vinculacion='ACEPTADA';
 if target is null then raise exception 'Vinculación no autorizada';end if;
 insert into emp_vida360_private.grants(contact,owner,recipient,since_day) values(p_contact,me,target,today)
 on conflict(contact) do update set recipient=excluded.recipient,since_day=excluded.since_day,granted_at=now()
 where emp_vida360_private.grants.owner=me and emp_vida360_private.grants.recipient is distinct from excluded.recipient;
 else
 delete from emp_vida360_private.grants where contact=p_contact and owner=me;
 end if;
 return emp_vida360_private.get_config();
end $$;
create function emp_vida360_private.sync_day(p_day date,p_mood text,p_steps integer,p_step_goal integer,p_water_done integer,p_water_goal integer,p_games_done integer,p_game_goal integer,p_client_updated timestamptz) returns boolean language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); start_day date; today date:=timezone('America/Argentina/Buenos_Aires',now())::date;
begin
 if not emp_vida360_private.is_socio(me) then raise exception 'Socio requerido';end if;
 select since_day into start_day from emp_vida360_private.settings where owner=me and enabled for share;
 if not found then raise exception 'Sin autorización de sincronización';end if;
 if p_day is null or p_day<start_day or p_day<today-30 or p_day>today or p_client_updated is null or p_client_updated>now()+interval '10 minutes' or p_client_updated<now()-interval '32 days' then raise exception 'Fecha inválida';end if;
 insert into emp_vida360_private.daily(owner,day,mood,steps,step_goal,water_done,water_goal,games_done,game_goal,client_updated,synced_at)
 values(me,p_day,p_mood,p_steps,p_step_goal,p_water_done,p_water_goal,p_games_done,p_game_goal,p_client_updated,now())
 on conflict(owner,day) do update set mood=excluded.mood,steps=excluded.steps,step_goal=excluded.step_goal,water_done=excluded.water_done,water_goal=excluded.water_goal,games_done=excluded.games_done,game_goal=excluded.game_goal,client_updated=excluded.client_updated,synced_at=now()
 where excluded.client_updated>emp_vida360_private.daily.client_updated;
 return true;
end $$;
create function emp_vida360_private.erase() returns boolean language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if not emp_vida360_private.is_socio(me) then raise exception 'Socio requerido';end if;
 perform 1 from emp_vida360_private.settings where owner=me for update;
 update emp_vida360_private.settings set enabled=false,updated_at=now() where owner=me;
 delete from emp_vida360_private.grants where owner=me;
 delete from emp_vida360_private.daily where owner=me;
 update emp_vida360_private.outbox set delivery='CANCELLED' where owner=me and delivery='PENDING';
 return true;
end $$;
create function emp_vida360_private.family_reports(p_days integer) returns jsonb language sql stable security definer set search_path='' as $$
 with allowed as (
 select distinct on(g.owner) g.owner,g.contact,p.nombre,g.since_day,c.aviso_medicacion,p.id profile_id,s.report_time
 from emp_vida360_private.grants g join emp_vida360_private.settings s on s.owner=g.owner and s.enabled
 join public.emp_family_contacts c on c.id=g.contact and c.owner_user_id=g.owner and c.family_user_id=g.recipient
 join public.profiles p on p.user_id=g.owner and p.role='socio'
 join auth.users u on u.id=g.recipient and u.email_confirmed_at is not null
 where auth.uid() is not null and g.recipient=auth.uid() and c.activo and c.consentimiento_titular and c.estado_vinculacion='ACEPTADA'
 order by g.owner,g.since_day,c.aviso_medicacion desc,g.contact
 ), range_days as (
 select a.*,d::date as report_day from allowed a cross join lateral generate_series(greatest(a.since_day,timezone('America/Argentina/Buenos_Aires',now())::date-(greatest(1,least(coalesce(p_days,7),30))-1)),timezone('America/Argentina/Buenos_Aires',now())::date,interval '1 day') d
 )
 select coalesce(jsonb_agg(jsonb_build_object('contact_id',r.contact,'nombre',r.nombre,'day',r.report_day,'mood',v.mood,'steps',v.steps,'steps_partial',v.steps is not null,'step_goal',v.step_goal,'water_done',v.water_done,'water_goal',v.water_goal,'games_done',v.games_done,'game_goal',v.game_goal,'synced_at',v.synced_at,'report_time',left(r.report_time::text,5),'med_done',case when r.aviso_medicacion and med.total>0 then med.done end,'med_goal',case when r.aviso_medicacion and med.total>0 then med.total end) order by r.nombre,r.contact,r.report_day desc),'[]'::jsonb)
 from range_days r left join emp_vida360_private.daily v on v.owner=r.owner and v.day=r.report_day
 left join lateral (select count(*)::integer total,count(*) filter(where d.taken_at is not null or lower(d.status) in ('tomada','taken','confirmada','completada'))::integer done from public.dose_logs d where r.aviso_medicacion and d.profile_id=r.profile_id and d.scheduled_at >= (r.report_day::timestamp at time zone 'America/Argentina/Buenos_Aires') and d.scheduled_at < ((r.report_day+1)::timestamp at time zone 'America/Argentina/Buenos_Aires') and lower(coalesce(d.status,''))<>'cancelada') med on true
$$;
-- Public invoker wrappers call only explicitly authorized internal routines.
create function public.vida360_config() returns jsonb language sql security invoker set search_path='' as $$ select emp_vida360_private.get_config() $$;
create function public.vida360_configure(p_enabled boolean,p_report_time time) returns jsonb language sql security invoker set search_path='' as $$ select emp_vida360_private.configure(p_enabled,p_report_time) $$;
create function public.vida360_set_contact(p_contact uuid,p_enabled boolean) returns jsonb language sql security invoker set search_path='' as $$ select emp_vida360_private.set_contact(p_contact,p_enabled) $$;
create function public.vida360_sync_day(p_day date,p_mood text,p_steps integer,p_step_goal integer,p_water_done integer,p_water_goal integer,p_games_done integer,p_game_goal integer,p_client_updated timestamptz) returns boolean language sql security invoker set search_path='' as $$ select emp_vida360_private.sync_day(p_day,p_mood,p_steps,p_step_goal,p_water_done,p_water_goal,p_games_done,p_game_goal,p_client_updated) $$;
create function public.vida360_erase() returns boolean language sql security invoker set search_path='' as $$ select emp_vida360_private.erase() $$;
create function public.vida360_family_reports(p_days integer) returns jsonb language sql security invoker set search_path='' as $$ select emp_vida360_private.family_reports(p_days) $$;
revoke execute on all functions in schema emp_vida360_private from public,anon,authenticated,service_role;
grant execute on function emp_vida360_private.get_config(),emp_vida360_private.configure(boolean,time),emp_vida360_private.set_contact(uuid,boolean),emp_vida360_private.sync_day(date,text,integer,integer,integer,integer,integer,integer,timestamptz),emp_vida360_private.erase(),emp_vida360_private.family_reports(integer) to authenticated;
revoke execute on function public.vida360_config(),public.vida360_configure(boolean,time),public.vida360_set_contact(uuid,boolean),public.vida360_sync_day(date,text,integer,integer,integer,integer,integer,integer,timestamptz),public.vida360_erase(),public.vida360_family_reports(integer) from public,anon,authenticated;
grant execute on function public.vida360_config(),public.vida360_configure(boolean,time),public.vida360_set_contact(uuid,boolean),public.vida360_sync_day(date,text,integer,integer,integer,integer,integer,integer,timestamptz),public.vida360_erase(),public.vida360_family_reports(integer) to authenticated;
-- Daily schedule, with a single event per owner/recipient/local date, no SOS integration.
create function emp_vida360_private.schedule_reports() returns integer language plpgsql security definer set search_path='' as $$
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
 where g.since_day<=local_now::date and c.activo and c.consentimiento_titular and c.estado_vinculacion='ACEPTADA'
 and local_now::time>=s.report_time and local_now < (local_now::date+s.report_time)+interval '2 hours'
 on conflict(owner,recipient,day) do nothing;
 get diagnostics n=row_count;
 if exists(select 1 from emp_vida360_private.outbox where delivery='PENDING' and day=local_now::date) then
 select decrypted_secret into secret from vault.decrypted_secrets where name='service_role_key' limit 1;
 if secret is not null then perform net.http_post(url:='https://ebrukqxnhfpatoeukaqc.supabase.co/functions/v1/emp-family-vida360-push',headers:=jsonb_build_object('Content-Type','application/json','apikey',secret),body:='{}'::jsonb,timeout_milliseconds:=15000);end if;
 end if;
 return n;
end $$;
create function emp_vida360_private.claim() returns jsonb language plpgsql security definer set search_path='' as $$
declare e emp_vida360_private.outbox%rowtype; tokens jsonb;
begin
 select * into e from emp_vida360_private.outbox where delivery='PENDING' and day=timezone('America/Argentina/Buenos_Aires',now())::date order by created_at,id limit 1 for update skip locked;
 if not found then return null;end if;
 update emp_vida360_private.outbox set delivery='SENDING',claimed_at=now() where id=e.id;
 select coalesce(jsonb_agg(distinct d.token),'[]'::jsonb) into tokens from emp_vida360_private.grants g join emp_vida360_private.settings s on s.owner=g.owner and s.enabled
 join public.emp_family_contacts c on c.id=g.contact and c.owner_user_id=g.owner and c.family_user_id=g.recipient
 join auth.users u on u.id=g.recipient and u.email_confirmed_at is not null
 join public.device_tokens d on d.user_id=g.recipient and d.platform='android-family'
 where g.owner=e.owner and g.recipient=e.recipient and g.since_day<=e.day and g.granted_at<=e.created_at and c.activo and c.consentimiento_titular and c.estado_vinculacion='ACEPTADA';
 return jsonb_build_object('id',e.id,'tokens',tokens);
end $$;
create function emp_vida360_private.finish(p_event uuid,p_sent integer,p_failed integer) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_sent is null or p_failed is null or p_sent<0 or p_failed<0 then raise exception 'Resultado inválido';end if;
 update emp_vida360_private.outbox set sent=p_sent,failed=p_failed,delivery=case when p_sent=0 and p_failed=0 then 'NO_DEVICE' when p_failed=0 then 'SENT' when p_sent>0 then 'PARTIAL' else 'FAILED' end where id=p_event and delivery='SENDING';
 return found;
end $$;
create function public.vida360_claim_push() returns jsonb language sql security invoker set search_path='' as $$select emp_vida360_private.claim()$$;
create function public.vida360_finish_push(p_event uuid,p_sent integer,p_failed integer) returns boolean language sql security invoker set search_path='' as $$select emp_vida360_private.finish(p_event,p_sent,p_failed)$$;
revoke execute on function emp_vida360_private.schedule_reports(),emp_vida360_private.claim(),emp_vida360_private.finish(uuid,integer,integer),public.vida360_claim_push(),public.vida360_finish_push(uuid,integer,integer) from public,anon,authenticated,service_role;
grant execute on function emp_vida360_private.claim(),emp_vida360_private.finish(uuid,integer,integer),public.vida360_claim_push(),public.vida360_finish_push(uuid,integer,integer) to service_role;
commit;
