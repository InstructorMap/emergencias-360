-- Automatic activation is opt-in by the new native protocol, not by replaying old events.
create or replace function public.wifi_monitor_receive_auto(p_owner uuid,p_token text,p_connected boolean,p_event uuid default null,p_detected timestamptz default null) returns boolean language plpgsql security definer set search_path='' as $$
begin
if p_token is null or p_token !~ '^[0-9a-f]{64}$' or not exists(select 1 from public.profiles where user_id=p_owner and role='socio' and nullif(btrim(dni),'') is not null and base_id in ('DOLORES','LA_COSTA')) then raise exception 'Unauthorized';end if;
perform public.wifi_monitor_receive(p_owner,p_token,p_connected,p_event,p_detected);
if p_event is null and p_connected is true then
update public.socio_wifi_monitors set assisted_sos_enabled_at=coalesce(assisted_sos_enabled_at,now()) where owner=p_owner and enabled and token_hash=encode(extensions.digest(p_token,'sha256'),'hex');
end if;
return true;
end $$;
create or replace function public.flic_monitor_receive_auto(p_owner uuid,p_token text,p_connected boolean,p_event uuid default null,p_detected timestamptz default null,p_queued boolean default false) returns boolean language plpgsql security definer set search_path='' as $$
begin
if p_token is null or p_token !~ '^[0-9a-f]{64}$' or not exists(select 1 from public.profiles where user_id=p_owner and role='socio' and nullif(btrim(dni),'') is not null and base_id in ('DOLORES','LA_COSTA')) then raise exception 'Unauthorized';end if;
perform public.flic_monitor_receive(p_owner,p_token,p_connected,p_event,p_detected,p_queued);
if p_event is null and p_connected is true then
update public.socio_flic_monitors set assisted_enabled_at=coalesce(assisted_enabled_at,now()) where owner=p_owner and enabled and token_hash=encode(extensions.digest(p_token,'sha256'),'hex');
end if;
return true;
end $$;
revoke execute on function public.wifi_monitor_receive_auto(uuid,text,boolean,uuid,timestamptz),public.flic_monitor_receive_auto(uuid,text,boolean,uuid,timestamptz,boolean) from public,anon,authenticated;
grant execute on function public.wifi_monitor_receive_auto(uuid,text,boolean,uuid,timestamptz),public.flic_monitor_receive_auto(uuid,text,boolean,uuid,timestamptz,boolean) to anon,authenticated;
revoke execute on function public.socio_sos_install_request(text),public.emp_sos_install_preview(uuid),public.emp_sos_install_approve(uuid) from public,anon,authenticated;
-- Retired approval codes cannot authorize new SOS installations.
update emp_sos_install.requests set expires_at=least(expires_at,now()) where approved_at is null;
-- Explicit missing address, never invent GPS.
do $migration$
declare def text;
begin
select pg_get_functiondef('public.wifi_monitor_receive(uuid,text,boolean,uuid,timestamptz)'::regprocedure) into def;
if strpos(def,'SOS físico WiFi. Domicilio registrado, no GPS actual. Detección: ') = 0 then raise exception 'Unexpected WiFi incident definition';end if;
def:=replace(def,'''SOS físico WiFi. Domicilio registrado, no GPS actual. Detección: ''','(case when nullif(btrim(p.home_address),'''') is null then ''SOS físico WiFi. Sin domicilio registrado; confirmar ubicación con el socio. Detección: '' else ''SOS físico WiFi. Domicilio registrado, no GPS actual. Detección: '' end)');
execute def;
end $migration$;