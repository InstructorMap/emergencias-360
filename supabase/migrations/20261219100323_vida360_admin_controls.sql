begin;
create table emp_vida360_private.operations(
 id integer primary key check(id=1),delivery_enabled boolean not null default true,
 updated_at timestamptz not null default now()
);
insert into emp_vida360_private.operations(id) values(1);
alter table emp_vida360_private.operations enable row level security;
revoke all on emp_vida360_private.operations from public,anon,authenticated,service_role;
create function emp_vida360_private.admin_status(p_delivery boolean default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare today date:=timezone('America/Argentina/Buenos_Aires',now())::date;
begin
 if auth.uid() is null or not public.is_admin() or not exists(select 1 from public.profiles p where p.user_id=auth.uid() and p.role='admin' and not coalesce(p.must_change_password,false)) then raise exception 'Administrador requerido';end if;
 if p_delivery is not null then update emp_vida360_private.operations set delivery_enabled=p_delivery,updated_at=now() where id=1;end if;
 return jsonb_build_object('delivery_enabled',(select delivery_enabled from emp_vida360_private.operations where id=1),
 'opted_in',(select count(*) from emp_vida360_private.settings where enabled),
 'records_today',(select count(*) from emp_vida360_private.daily where day=today),
 'digest_sent_today',(select count(*) from emp_vida360_private.outbox where day=today and delivery in('SENT','PARTIAL')),
 'digest_pending_today',(select count(*) from emp_vida360_private.outbox where day=today and delivery in('PENDING','SENDING')),
 'digest_failed_today',(select count(*) from emp_vida360_private.outbox where day=today and delivery in('FAILED','NO_DEVICE','PARTIAL')));
end $$;
create function public.vida360_admin_status(p_delivery boolean default null) returns jsonb language sql security invoker set search_path='' as $$select emp_vida360_private.admin_status(p_delivery)$$;
revoke execute on function emp_vida360_private.admin_status(boolean),public.vida360_admin_status(boolean) from public,anon,authenticated,service_role;
grant execute on function emp_vida360_private.admin_status(boolean),public.vida360_admin_status(boolean) to authenticated;
create or replace function emp_vida360_private.schedule_reports() returns integer language plpgsql security definer set search_path='' as $$
declare local_now timestamp:=timezone('America/Argentina/Buenos_Aires',now()); secret text; n int:=0;
begin
 update emp_vida360_private.outbox set delivery='FAILED' where delivery='SENDING' and claimed_at<now()-interval '15 minutes';
 update emp_vida360_private.outbox set delivery='CANCELLED' where delivery='PENDING' and day<local_now::date;
 delete from emp_vida360_private.daily where day<local_now::date-90;
 delete from emp_vida360_private.outbox where day<local_now::date-30;
 if not exists(select 1 from emp_vida360_private.operations where id=1 and delivery_enabled) then return 0;end if;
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
 if not exists(select 1 from emp_vida360_private.operations where id=1 and delivery_enabled) then return null;end if;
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
