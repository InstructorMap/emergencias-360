alter table public.socio_wifi_monitors add column if not exists assisted_sos_enabled_at timestamptz;
alter table public.socio_wifi_events add column if not exists incident_id text references public.incidents(id);
create or replace function public.wifi_monitor_receive(p_owner uuid,p_token text,p_connected boolean,p_event uuid default null,p_detected timestamptz default null) returns boolean language plpgsql security definer set search_path='' as $$
declare enabled_at timestamptz; p public.profiles%rowtype; iid text; inserted_count integer;
begin
if p_token is null or length(p_token)<>64 or p_connected is null then raise exception 'Unauthorized'; end if;
update public.socio_wifi_monitors set last_seen=now(),connected=p_connected where owner=p_owner and enabled and token_hash=encode(extensions.digest(p_token,'sha256'),'hex') returning assisted_sos_enabled_at into enabled_at;
if not found then raise exception 'Unauthorized'; end if;
if p_event is null then return true; end if;
if p_detected is null or p_detected>now()+interval '5 minutes' then raise exception 'Invalid timestamp'; end if;
insert into public.socio_wifi_events(owner,event_id,detected_at) values(p_owner,p_event,p_detected) on conflict(owner,event_id) do nothing;
get diagnostics inserted_count=row_count;
if inserted_count=0 or enabled_at is null or p_detected<enabled_at then return true; end if;
select * into strict p from public.profiles where user_id=p_owner and role='socio';
if p.dni is null or btrim(p.dni)='' or p.base_id not in ('DOLORES','LA_COSTA') or p.base_id is null then raise exception 'Invalid member assignment'; end if;
iid:='wifi-'||p_event::text;
insert into public.incidents(id,base_id,status,profile_dni,location,manual_address,source,status_history)
values(iid,p.base_id,'RECIBIDA_SERVIDOR',p.dni,null,coalesce(p.home_address,''),'socio_wifi',jsonb_build_array(jsonb_build_object('status','RECIBIDA_SERVIDOR','ts',now(),'actor','socio_wifi','detail','SOS físico WiFi. Domicilio registrado, no GPS actual. Detección: '||p_detected::text)));
update public.socio_wifi_events set incident_id=iid where owner=p_owner and event_id=p_event;
return true;
end $$;
revoke all on function public.wifi_monitor_receive(uuid,text,boolean,uuid,timestamptz) from public;
grant execute on function public.wifi_monitor_receive(uuid,text,boolean,uuid,timestamptz) to anon,authenticated;
