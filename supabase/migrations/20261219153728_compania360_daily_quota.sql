-- Quota only; no content, no profile attributes, no chat transcript.
create schema compania360_private;
revoke all on schema compania360_private from public, anon, authenticated;
grant usage on schema compania360_private to authenticated;
create table compania360_private.user_quota(
  owner uuid primary key references auth.users(id) on delete cascade,
  day date not null, used integer not null check(used between 0 and 20)
);
create table compania360_private.global_quota(
  singleton boolean primary key check(singleton), day date not null,
  used integer not null check(used between 0 and 200)
);
alter table compania360_private.user_quota enable row level security;
alter table compania360_private.global_quota enable row level security;
revoke all on all tables in schema compania360_private from public, anon, authenticated;
create function compania360_private.reserve() returns boolean
language plpgsql security definer set search_path='' as $$
declare
  uid uuid:=auth.uid(); today date:=(now() at time zone 'America/Argentina/Buenos_Aires')::date;
  total integer; personal integer;
begin
  if uid is null or not exists(select 1 from public.profiles p where p.user_id=uid and p.role='socio' and not coalesce(p.must_change_password,false)) then return false; end if;
  insert into compania360_private.global_quota(singleton,day,used) values(true,today,0) on conflict(singleton) do nothing;
  select case when day=today then used else 0 end into total from compania360_private.global_quota where singleton for update;
  if total>=200 then return false; end if;
  insert into compania360_private.user_quota(owner,day,used) values(uid,today,0) on conflict(owner) do nothing;
  select case when day=today then used else 0 end into personal from compania360_private.user_quota where owner=uid for update;
  if personal>=20 then return false; end if;
  update compania360_private.user_quota set day=today,used=personal+1 where owner=uid;
  update compania360_private.global_quota set day=today,used=total+1 where singleton;
  return true;
end;$$;
revoke all on function compania360_private.reserve() from public, anon, authenticated;
grant execute on function compania360_private.reserve() to authenticated;
create function public.compania360_reserve() returns boolean
language sql security invoker set search_path='' as $$select compania360_private.reserve()$$;
revoke all on function public.compania360_reserve() from public, anon, authenticated;
grant execute on function public.compania360_reserve() to authenticated;
