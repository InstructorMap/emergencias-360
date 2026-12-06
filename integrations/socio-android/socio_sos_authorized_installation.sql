create schema if not exists emp_sos_install;
revoke all on schema emp_sos_install from public,anon,authenticated;
create table emp_sos_install.authorizers(user_id uuid primary key references auth.users(id) on delete cascade);
create table emp_sos_install.requests(id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users(id) on delete cascade,device text not null check(device in ('wifi','flic')),token_hash text not null,created_at timestamptz not null default now(),expires_at timestamptz not null default (now()+interval '15 minutes'),approved_at timestamptz,approved_by uuid references auth.users(id));
alter table emp_sos_install.authorizers enable row level security;
alter table emp_sos_install.requests enable row level security;
revoke all on all tables in schema emp_sos_install from public,anon,authenticated;
insert into emp_sos_install.authorizers(user_id) select distinct p.user_id from public.profiles p join auth.users u on u.id=p.user_id where p.role='admin' on conflict do nothing;
create or replace function public.socio_sos_install_request(p_device text) returns uuid language plpgsql security definer set search_path='' as $$
declare h text; rid uuid; u uuid:=auth.uid();
begin
if u is null or p_device is null or p_device not in ('wifi','flic') or not exists(select 1 from public.profiles where user_id=u and role='socio' and nullif(btrim(dni),'') is not null and base_id in ('DOLORES','LA_COSTA')) then raise exception 'Unauthorized'; end if;
if p_device='wifi' then
if not exists(select 1 from public.profiles where user_id=u and nullif(btrim(home_address),'') is not null) then raise exception 'Registered address required';end if;
select token_hash into h from public.socio_wifi_monitors where owner=u and enabled and connected and last_seen>now()-interval '30 seconds' and assisted_sos_enabled_at is null;
else select token_hash into h from public.socio_flic_monitors where owner=u and enabled and connected and last_seen>now()-interval '30 seconds' and assisted_enabled_at is null;end if;
if h is null then raise exception 'Monitor not ready or already enabled';end if;
select id into rid from emp_sos_install.requests where owner=u and device=p_device and token_hash=h and expires_at>now() and approved_at is null order by created_at desc limit 1;
if rid is null then insert into emp_sos_install.requests(owner,device,token_hash) values(u,p_device,h) returning id into rid;end if;return rid;
end $$;
create or replace function public.emp_sos_install_preview(p_request uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare r emp_sos_install.requests%rowtype; p public.profiles%rowtype;
begin
if auth.uid() is null or not exists(select 1 from emp_sos_install.authorizers where user_id=auth.uid()) then raise exception 'Unauthorized';end if;
select * into r from emp_sos_install.requests where id=p_request and expires_at>now() and approved_at is null;
if not found then raise exception 'Invalid or expired request';end if;
select * into strict p from public.profiles where user_id=r.owner and role='socio';
return jsonb_build_object('device',r.device,'name',p.nombre,'base',p.base_id,'address',case when r.device='wifi' then p.home_address else null end);
end $$;
create or replace function public.emp_sos_install_approve(p_request uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare r emp_sos_install.requests%rowtype; p public.profiles%rowtype;
begin
if auth.uid() is null or not exists(select 1 from emp_sos_install.authorizers where user_id=auth.uid()) then raise exception 'Unauthorized';end if;
select * into r from emp_sos_install.requests where id=p_request and expires_at>now() and approved_at is null for update;
if not found then raise exception 'Invalid or expired request';end if;
select * into strict p from public.profiles where user_id=r.owner and role='socio';
if nullif(btrim(p.dni),'') is null or p.base_id is null or p.base_id not in ('DOLORES','LA_COSTA') then raise exception 'Invalid member assignment';end if;
if r.device='wifi' then
if nullif(btrim(p.home_address),'') is null then raise exception 'Registered address required';end if;
update public.socio_wifi_monitors set assisted_sos_enabled_at=now() where owner=r.owner and token_hash=r.token_hash and enabled and connected and last_seen>now()-interval '30 seconds' and assisted_sos_enabled_at is null;
else
update public.socio_flic_monitors set assisted_enabled_at=now() where owner=r.owner and token_hash=r.token_hash and enabled and connected and last_seen>now()-interval '30 seconds' and assisted_enabled_at is null;
end if;
if not found then raise exception 'Monitor not ready or already enabled';end if;
update emp_sos_install.requests set approved_at=now(),approved_by=auth.uid() where id=r.id;
return true;end $$;
create or replace function public.wifi_assisted_enable(p_enabled boolean) returns boolean language plpgsql security definer set search_path='' as $$
begin
if auth.uid() is null or p_enabled is distinct from false then raise exception 'EMP installation authorization required';end if;
update public.socio_wifi_monitors set assisted_sos_enabled_at=null where owner=auth.uid();
if not found then raise exception 'Monitor not ready';end if;
update emp_sos_install.requests set expires_at=now() where owner=auth.uid() and device='wifi' and approved_at is null and expires_at>now();return true;end $$;
create or replace function public.flic_assisted_enable(p_enabled boolean) returns boolean language plpgsql security definer set search_path='' as $$
begin
if auth.uid() is null or p_enabled is distinct from false then raise exception 'EMP installation authorization required';end if;
update public.socio_flic_monitors set assisted_enabled_at=null where owner=auth.uid();
if not found then raise exception 'Monitor not ready';end if;
update emp_sos_install.requests set expires_at=now() where owner=auth.uid() and device='flic' and approved_at is null and expires_at>now();return true;end $$;
create or replace function public.wifi_monitor_register(p_hash text) returns void language plpgsql security definer set search_path='' as $$
begin if auth.uid() is null or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or not exists(select 1 from public.profiles where user_id=auth.uid() and role='socio') then raise exception 'Unauthorized';end if;
insert into public.socio_wifi_monitors(owner,token_hash) values(auth.uid(),p_hash) on conflict(owner) do update set assisted_sos_enabled_at=case when public.socio_wifi_monitors.token_hash=excluded.token_hash and public.socio_wifi_monitors.enabled then public.socio_wifi_monitors.assisted_sos_enabled_at else null end,token_hash=excluded.token_hash,enabled=true,last_seen=null,connected=false;
end $$;
create or replace function public.flic_monitor_register(p_hash text) returns boolean language plpgsql security definer set search_path='' as $$
begin if auth.uid() is null or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or not exists(select 1 from public.profiles where user_id=auth.uid() and role='socio') then raise exception 'Unauthorized';end if;
insert into public.socio_flic_monitors(owner,token_hash) values(auth.uid(),p_hash) on conflict(owner) do update set assisted_enabled_at=case when public.socio_flic_monitors.token_hash=excluded.token_hash and public.socio_flic_monitors.enabled then public.socio_flic_monitors.assisted_enabled_at else null end,token_hash=excluded.token_hash,enabled=true,last_seen=null,connected=false;return true;end $$;
revoke execute on function public.socio_sos_install_request(text),public.emp_sos_install_preview(uuid),public.emp_sos_install_approve(uuid),public.wifi_assisted_enable(boolean),public.flic_assisted_enable(boolean),public.wifi_monitor_register(text),public.flic_monitor_register(text) from public,anon,authenticated;
grant execute on function public.socio_sos_install_request(text),public.emp_sos_install_preview(uuid),public.emp_sos_install_approve(uuid),public.wifi_assisted_enable(boolean),public.flic_assisted_enable(boolean),public.wifi_monitor_register(text),public.flic_monitor_register(text) to authenticated;