alter table public.device_tokens drop constraint device_tokens_platform_check;
alter table public.device_tokens add constraint device_tokens_platform_check check(platform in ('android','ios','android-family'));
create schema if not exists emp_family_private;
revoke all on schema emp_family_private from public,anon,authenticated;
create table emp_family_private.service_updates(
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null references public.emp_service_requests(id) on delete cascade,
 estado text not null, fecha timestamptz not null default clock_timestamp(),
 delivery text not null default 'PENDING' check(delivery in ('PENDING','SENDING','SENT','NO_DEVICE','FAILED','PARTIAL')),
 sent integer not null default 0, failed integer not null default 0);
alter table emp_family_private.service_updates enable row level security;
revoke all on emp_family_private.service_updates from public,anon,authenticated;
create index on emp_family_private.service_updates(request_id,fecha);
create or replace function emp_family_private.record_service_update() returns trigger language plpgsql security definer set search_path='' as $$
declare event_id uuid; secret text;
begin
if TG_OP='UPDATE' then if NEW.estado is not distinct from OLD.estado then return NEW;end if;end if;
insert into emp_family_private.service_updates(request_id,estado) values(NEW.id,NEW.estado) returning id into event_id;
if exists(select 1 from public.emp_family_contacts c where c.owner_user_id=NEW.user_id and c.activo and c.consentimiento_titular and c.estado_vinculacion='ACEPTADA' and (c.aviso_asistencia or (c.id=NEW.family_contact_id and c.family_user_id=NEW.requested_by_family_user_id and c.puede_solicitar_asistencia))) then
begin
select decrypted_secret into secret from vault.decrypted_secrets where name='service_role_key' limit 1;
if secret is null then raise exception 'Missing server authentication';end if;
perform net.http_post(url:='https://ebrukqxnhfpatoeukaqc.supabase.co/functions/v1/emp-family-service-push',headers:=jsonb_build_object('Content-Type','application/json','apikey',secret),body:=jsonb_build_object('event_id',event_id));
exception when others then update emp_family_private.service_updates set delivery='FAILED' where id=event_id;end;
else update emp_family_private.service_updates set delivery='NO_DEVICE' where id=event_id;end if;
return NEW;end; $$;
revoke execute on function emp_family_private.record_service_update() from public,anon,authenticated;
create trigger emp_family_service_state_update after insert or update of estado on public.emp_service_requests for each row execute function emp_family_private.record_service_update();
create or replace function public.emp_family_claim_service_push(p_event uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare e emp_family_private.service_updates%rowtype; r public.emp_service_requests%rowtype; tokens jsonb;
begin
update emp_family_private.service_updates set delivery='SENDING' where id=p_event and delivery='PENDING' returning * into e;
if not found then return null;end if;
select * into strict r from public.emp_service_requests where id=e.request_id;
select coalesce(jsonb_agg(distinct d.token),'[]'::jsonb) into tokens from public.emp_family_contacts c join public.device_tokens d on d.user_id=c.family_user_id and d.platform='android-family' join auth.users u on u.id=c.family_user_id and u.email_confirmed_at is not null
where c.owner_user_id=r.user_id and c.activo and c.consentimiento_titular and c.estado_vinculacion='ACEPTADA' and (c.aviso_asistencia or (c.id=r.family_contact_id and c.family_user_id=r.requested_by_family_user_id and c.puede_solicitar_asistencia));
return jsonb_build_object('id',e.id,'request_id',r.id,'estado',e.estado,'tokens',tokens);
end; $$;
create or replace function public.emp_family_finish_service_push(p_event uuid,p_sent integer,p_failed integer,p_status text) returns boolean language plpgsql security definer set search_path='' as $$
begin
if p_sent is null or p_failed is null or p_sent<0 or p_failed<0 or p_status not in ('SENT','NO_DEVICE','FAILED','PARTIAL') then raise exception 'Invalid result';end if;
update emp_family_private.service_updates set delivery=p_status,sent=p_sent,failed=p_failed where id=p_event and delivery='SENDING';return found;
end; $$;
revoke execute on function public.emp_family_claim_service_push(uuid),public.emp_family_finish_service_push(uuid,integer,integer,text) from public,anon,authenticated;
grant execute on function public.emp_family_claim_service_push(uuid),public.emp_family_finish_service_push(uuid,integer,integer,text) to service_role;
create or replace function public.emp_family_service_timeline() returns jsonb language sql stable security definer set search_path='' as $$
select coalesce(jsonb_agg(to_jsonb(t) order by t.fecha desc),'[]'::jsonb) from (
select e.id,e.request_id,e.estado,e.fecha,r.tipo,p.nombre as socio
from emp_family_private.service_updates e join public.emp_service_requests r on r.id=e.request_id join public.profiles p on p.user_id=r.user_id and p.role='socio'
where exists(select 1 from public.emp_family_contacts c where c.owner_user_id=r.user_id and c.family_user_id=auth.uid() and c.activo and c.consentimiento_titular and c.estado_vinculacion='ACEPTADA' and e.fecha>=c.updated_at and (c.aviso_asistencia or (c.id=r.family_contact_id and c.family_user_id=r.requested_by_family_user_id and c.puede_solicitar_asistencia)))
order by e.fecha desc limit 150) t $$;
revoke execute on function public.emp_family_service_timeline() from public,anon,authenticated;
grant execute on function public.emp_family_service_timeline() to authenticated;