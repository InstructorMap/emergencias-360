create or replace function public.flic_assisted_enable(p_enabled boolean) returns boolean language plpgsql security definer set search_path='' as $$
begin
if auth.uid() is null or p_enabled is null or not exists(select 1 from public.profiles where user_id=auth.uid() and role='socio' and nullif(btrim(dni),'') is not null and base_id is not null) then raise exception 'Unauthorized';end if;
update public.socio_flic_monitors set assisted_enabled_at=case when p_enabled then coalesce(assisted_enabled_at,now()) else null end where owner=auth.uid() and enabled and (not p_enabled or (connected and last_seen>now()-interval '30 seconds'));
if not found then raise exception 'Monitor not ready';end if;return true;end $$;
create or replace function public.flic_monitor_revoke() returns boolean language plpgsql security definer set search_path='' as $$ begin if auth.uid() is null then raise exception 'Unauthorized';end if;update public.socio_flic_monitors set enabled=false,connected=false,assisted_enabled_at=null where owner=auth.uid();return true;end $$;
revoke all on function public.flic_assisted_enable(boolean) from public,anon,authenticated;
grant execute on function public.flic_assisted_enable(boolean) to authenticated;