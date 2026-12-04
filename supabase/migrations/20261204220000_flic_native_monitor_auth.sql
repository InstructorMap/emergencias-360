create table public.socio_flic_monitors(owner uuid primary key references auth.users(id),token_hash text not null,enabled boolean not null default true,last_seen timestamptz,connected boolean not null default false);
alter table public.socio_flic_monitors enable row level security;
revoke all on public.socio_flic_monitors from public,anon,authenticated;
create function public.flic_monitor_register(p_hash text) returns boolean language plpgsql security definer set search_path='' as $$ begin
if auth.uid() is null or p_hash is null or p_hash !~ '^[0-9a-f]{64}$' or not exists(select 1 from public.profiles where user_id=auth.uid() and role='socio') then raise exception 'Unauthorized'; end if;
insert into public.socio_flic_monitors(owner,token_hash) values(auth.uid(),p_hash) on conflict(owner) do update set token_hash=excluded.token_hash,enabled=true,last_seen=null,connected=false;return true;end $$;
create function public.flic_monitor_revoke() returns boolean language plpgsql security definer set search_path='' as $$ begin if auth.uid() is null then raise exception 'Unauthorized';end if;update public.socio_flic_monitors set enabled=false,connected=false where owner=auth.uid();return true;end $$;
create function public.flic_monitor_receive(p_owner uuid,p_token text,p_connected boolean,p_event uuid default null,p_detected timestamptz default null,p_queued boolean default false) returns boolean language plpgsql security definer set search_path='' as $$ begin
if p_token is null or p_token !~ '^[0-9a-f]{64}$' or p_connected is null then raise exception 'Unauthorized';end if;
update public.socio_flic_monitors set last_seen=now(),connected=p_connected where owner=p_owner and enabled and token_hash=encode(extensions.digest(p_token,'sha256'),'hex') and exists(select 1 from public.profiles where user_id=p_owner and role='socio');
if not found then raise exception 'Unauthorized';end if;
if p_event is not null then if p_detected is null or p_detected>now()+interval '5 minutes' then raise exception 'Invalid timestamp';end if;insert into public.socio_flic_events(owner,event_id,detected_at,queued) values(p_owner,p_event,p_detected,coalesce(p_queued,false)) on conflict(owner,event_id) do nothing;end if;return true;end $$;
revoke all on function public.flic_monitor_register(text),public.flic_monitor_revoke(),public.flic_monitor_receive(uuid,text,boolean,uuid,timestamptz,boolean) from public,anon,authenticated;
grant execute on function public.flic_monitor_register(text),public.flic_monitor_revoke() to authenticated;
grant execute on function public.flic_monitor_receive(uuid,text,boolean,uuid,timestamptz,boolean) to anon,authenticated;