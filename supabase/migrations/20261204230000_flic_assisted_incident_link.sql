alter table public.socio_flic_monitors add column assisted_enabled_at timestamptz;
alter table public.socio_flic_events add column incident_id text references public.incidents(id);
create or replace function public.flic_monitor_receive(p_owner uuid,p_token text,p_connected boolean,p_event uuid default null,p_detected timestamptz default null,p_queued boolean default false) returns boolean language plpgsql security definer set search_path='' as $$
declare enabled_at timestamptz; p public.profiles%rowtype; iid text; inserted_count integer;
begin
if p_token is null or p_token !~ '^[0-9a-f]{64}$' or p_connected is null then raise exception 'Unauthorized';end if;
update public.socio_flic_monitors set last_seen=now(),connected=p_connected where owner=p_owner and enabled and token_hash=encode(extensions.digest(p_token,'sha256'),'hex') and exists(select 1 from public.profiles where user_id=p_owner and role='socio') returning assisted_enabled_at into enabled_at;
if not found then raise exception 'Unauthorized';end if;
if p_event is null then return true;end if;
if p_detected is null or p_detected>now()+interval '5 minutes' then raise exception 'Invalid timestamp';end if;
insert into public.socio_flic_events(owner,event_id,detected_at,queued) values(p_owner,p_event,p_detected,coalesce(p_queued,false)) on conflict(owner,event_id) do nothing;
get diagnostics inserted_count=row_count;
if inserted_count=0 or enabled_at is null or p_detected<enabled_at then return true;end if;
select * into strict p from public.profiles where user_id=p_owner and role='socio';
if p.dni is null or btrim(p.dni)='' or p.base_id is null then raise exception 'Invalid member assignment';end if;
iid:='flic-'||p_event::text;
insert into public.incidents(id,base_id,status,profile_dni,location,manual_address,source,status_history) values(iid,p.base_id,'RECIBIDA_SERVIDOR',p.dni,null,null,'socio_flic',jsonb_build_array(jsonb_build_object('status','RECIBIDA_SERVIDOR','ts',now(),'actor','socio_flic','detail','SOS Bluetooth. Ubicación actual no disponible. Registro local: '||p_detected::text||'; recuperado: '||coalesce(p_queued,false)::text)));
update public.socio_flic_events set incident_id=iid where owner=p_owner and event_id=p_event;
return true;end $$;
revoke all on function public.flic_monitor_receive(uuid,text,boolean,uuid,timestamptz,boolean) from public;
grant execute on function public.flic_monitor_receive(uuid,text,boolean,uuid,timestamptz,boolean) to anon,authenticated;