create table public.socio_flic_events(owner uuid not null references auth.users(id),event_id uuid not null,detected_at timestamptz not null,received_at timestamptz not null default now(),queued boolean not null default false,primary key(owner,event_id));
alter table public.socio_flic_events enable row level security;
revoke all on public.socio_flic_events from anon,authenticated;
grant select,insert on public.socio_flic_events to authenticated;
create policy flic_owner_read on public.socio_flic_events for select to authenticated using(owner=(select auth.uid()));
create policy flic_owner_insert on public.socio_flic_events for insert to authenticated with check(owner=(select auth.uid()) and detected_at<=now()+interval '5 minutes' and received_at between now()-interval '5 seconds' and now()+interval '5 seconds' and exists(select 1 from public.profiles p where p.user_id=(select auth.uid()) and p.role='socio'));
create policy flic_staff_read on public.socio_flic_events for select to authenticated using(public.is_staff() and exists(select 1 from public.profiles p join public.profiles me on me.user_id=(select auth.uid()) where p.user_id=owner and (me.role='admin' or me.base_id=p.base_id)));
create index socio_flic_events_received_idx on public.socio_flic_events(received_at desc);