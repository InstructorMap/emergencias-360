create or replace function public.wifi_assisted_enable(p_enabled boolean) returns boolean language plpgsql security definer set search_path='' as $$
begin
if auth.uid() is null or p_enabled is null or not exists(select 1 from public.profiles where user_id=auth.uid() and role='socio' and nullif(btrim(dni),'') is not null and base_id in ('DOLORES','LA_COSTA')) then raise exception 'Unauthorized'; end if;
update public.socio_wifi_monitors set assisted_sos_enabled_at=case when p_enabled then coalesce(assisted_sos_enabled_at,now()) else null end where owner=auth.uid() and (not p_enabled or (enabled and connected and last_seen>now()-interval '30 seconds'));
if not found then raise exception 'Monitor not ready'; end if; return true;
end $$;
revoke all on function public.wifi_assisted_enable(boolean) from public,anon,authenticated;
grant execute on function public.wifi_assisted_enable(boolean) to authenticated;
create or replace function public.wifi_monitor_revoke() returns void language sql security definer set search_path='' as $$ update public.socio_wifi_monitors set enabled=false,connected=false,assisted_sos_enabled_at=null where owner=auth.uid() $$;
create or replace function public.socio_physical_monitor_status() returns jsonb language plpgsql security definer set search_path='' as $$
begin
if auth.uid() is null or not exists(select 1 from public.profiles where user_id=auth.uid() and role='socio') then raise exception 'Unauthorized';end if;
return jsonb_build_object('wifi',coalesce((select jsonb_build_object('enabled',enabled,'ready',enabled and connected and coalesce(last_seen>now()-interval '30 seconds',false),'armed',assisted_sos_enabled_at is not null) from public.socio_wifi_monitors where owner=auth.uid()),'{}'::jsonb),'flic',coalesce((select jsonb_build_object('enabled',enabled,'ready',enabled and connected and coalesce(last_seen>now()-interval '30 seconds',false),'armed',assisted_enabled_at is not null) from public.socio_flic_monitors where owner=auth.uid()),'{}'::jsonb));
end $$;
revoke all on function public.socio_physical_monitor_status() from public,anon,authenticated;
grant execute on function public.socio_physical_monitor_status() to authenticated;