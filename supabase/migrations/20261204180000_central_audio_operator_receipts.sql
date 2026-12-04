create table public.central_audio_receipts(media_id uuid not null references public.incident_media(id) on delete cascade,operator_id uuid not null references auth.users(id),heard_at timestamptz not null default now(),primary key(media_id,operator_id));
alter table public.central_audio_receipts enable row level security;
revoke all on public.central_audio_receipts from public,anon,authenticated;
grant select,insert on public.central_audio_receipts to authenticated;
create policy audio_receipts_read on public.central_audio_receipts for select to authenticated using(operator_id=auth.uid() and public.is_staff());
create policy audio_receipts_insert on public.central_audio_receipts for insert to authenticated with check(operator_id=auth.uid() and public.is_staff() and exists(select 1 from public.incident_media m where m.id=media_id and m.type='audio') and heard_at between now()-interval '5 seconds' and now()+interval '5 seconds');