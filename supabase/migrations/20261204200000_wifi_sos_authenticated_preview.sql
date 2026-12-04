create or replace function public.wifi_monitor_receive(p_owner uuid,p_token text,p_connected boolean,p_event uuid default null,p_detected timestamptz default null) returns boolean language plpgsql security definer set search_path='' as $$
begin
if p_token is null or length(p_token)<>64 or p_connected is null then raise exception 'Unauthorized'; end if;
update public.socio_wifi_monitors set last_seen=now(),connected=p_connected where owner=p_owner and enabled and token_hash=encode(extensions.digest(p_token,'sha256'),'hex');
if not found then raise exception 'Unauthorized'; end if;
if p_event is not null then
if p_detected is null or p_detected>now()+interval '5 minutes' then raise exception 'Invalid timestamp'; end if;
insert into public.socio_wifi_events(owner,event_id,detected_at) values(p_owner,p_event,p_detected) on conflict(owner,event_id) do nothing;
end if;
return true;
end $$;
create or replace function public.wifi_sos_preview() returns table(event_id uuid, detected_at timestamptz, received_at timestamptz, nombre text, base_id text, has_home_location boolean) language plpgsql security definer set search_path='' as $$
begin
if auth.uid() is null or not public.is_staff() then raise exception 'Unauthorized'; end if;
return query select e.event_id,e.detected_at,e.received_at,p.nombre,p.base_id,p.home_coords is not null from public.socio_wifi_events e join public.profiles p on p.user_id=e.owner where p.role='socio' and (exists(select 1 from public.profiles a where a.user_id=auth.uid() and a.role='admin') or exists(select 1 from public.emp_staff s where s.user_id=auth.uid() and s.active and s.deleted_at is null and s.access_role in ('admin','operador') and s.base_id=p.base_id)) order by e.received_at desc limit 100;
end $$;
revoke all on function public.wifi_sos_preview() from public,anon;
grant execute on function public.wifi_sos_preview() to authenticated;