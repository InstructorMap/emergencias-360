-- Identidad de una toma e idempotencia entre dos instalaciones del socio.
create unique index if not exists dose_logs_medication_slot_idx
  on public.dose_logs (medication_id,scheduled_at);

-- Solo el programador y la función de medicación pueden validar esta credencial.
do $$ begin
  if not exists(select from vault.secrets where name='emp_medication_worker') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),
      'emp_medication_worker','EMP · avisos familiares de tomas sin confirmar');
  end if;
end $$;
create or replace function emp_family_private.verify_medication_worker(p_secret text)
returns boolean language sql stable security definer set search_path='' as $$
  select p_secret is not null and length(p_secret)=64 and exists(
    select from vault.decrypted_secrets where name='emp_medication_worker'
    and extensions.digest(decrypted_secret,'sha256')=extensions.digest(p_secret,'sha256'))
$$;
create or replace function public.emp_medication_verify_worker(p_secret text)
returns boolean language sql stable security invoker set search_path='' as $$
  select emp_family_private.verify_medication_worker(p_secret)
$$;
revoke all on function emp_family_private.verify_medication_worker(text),
  public.emp_medication_verify_worker(text) from public,anon,authenticated;
grant usage on schema emp_family_private to service_role;
grant execute on function emp_family_private.verify_medication_worker(text),
  public.emp_medication_verify_worker(text) to service_role;

create or replace function emp_family_private.medication_pending(p_med uuid,p_when timestamptz) returns boolean language sql stable set search_path='' as $$
select exists(select 1 from public.medications m where m.id=p_med and m.activo and m.created_at<=p_when and exists(select 1 from jsonb_array_elements_text(case when jsonb_typeof(m.horarios)='array' then m.horarios else '[]'::jsonb end) t(hora) where case when t.hora ~ '^([01]?[0-9]|2[0-3]):[0-5][0-9]$' then t.hora::time=(p_when at time zone 'America/Argentina/Buenos_Aires')::time else false end) and not exists(select 1 from public.dose_logs d where d.medication_id=m.id and d.profile_id=m.profile_id and d.scheduled_at=p_when and (d.taken_at is not null or lower(coalesce(d.status,'')) in ('tomada','taken','confirmada','completada','cancelada'))))
$$;
revoke execute on function emp_family_private.medication_pending(uuid,timestamptz) from public,anon,authenticated;
create or replace function emp_family_private.scan_medication_push() returns integer language plpgsql security definer set search_path='' as $$
declare ev record; secret text; n int:=0;
begin
insert into emp_family_private.medication_updates(contact_id,medication_id,scheduled_at)
select distinct c.id,m.id,s.at from public.emp_family_contacts c join public.profiles p on p.user_id=c.owner_user_id and p.role='socio' join public.medications m on m.profile_id=p.id and m.activo
join auth.users u on u.id=c.family_user_id and u.email_confirmed_at is not null
cross join lateral jsonb_array_elements_text(case when jsonb_typeof(m.horarios)='array' then m.horarios else '[]'::jsonb end) t(hora)
cross join lateral generate_series((now() at time zone 'America/Argentina/Buenos_Aires')::date-1,(now() at time zone 'America/Argentina/Buenos_Aires')::date,interval '1 day') d(day)
cross join lateral (select case when t.hora ~ '^([01]?[0-9]|2[0-3]):[0-5][0-9]$' then (d.day::timestamp+t.hora::time) at time zone 'America/Argentina/Buenos_Aires' end at) s
where c.activo and c.consentimiento_titular and c.estado_vinculacion='ACEPTADA' and c.aviso_medicacion
and s.at>=c.updated_at and s.at>=m.created_at and s.at+interval '30 minutes'>=(select start_at from emp_family_private.medication_push_settings)
and s.at between now()-interval '90 minutes' and now()-interval '30 minutes'
and emp_family_private.medication_pending(m.id,s.at)
and not exists(select 1 from public.emp_family_acknowledgements a where a.contact_id=c.id and a.family_user_id=c.family_user_id and a.event_key='medicacion:programada:'||m.id::text||':'||to_char(s.at at time zone 'UTC','YYYYMMDDHH24MI'))
on conflict(contact_id,medication_id,scheduled_at) do nothing;
-- Al vencer la ventana se conserva el registro y se impide todo reenvío tardío.
update emp_family_private.medication_updates set delivery='CANCELLED',retry_after=null
  where delivery='PENDING' and scheduled_at<=now()-interval '90 minutes';
update emp_family_private.medication_updates set delivery='FAILED',retry_token_hashes=array[]::text[],retry_after=null where delivery='SENDING' and last_attempt_at<now()-interval '5 minutes';
select decrypted_secret into secret from vault.decrypted_secrets where name='emp_medication_worker' limit 1;if secret is null then return 0;end if;
for ev in select id from emp_family_private.medication_updates where attempts<3 and scheduled_at>now()-interval '90 minutes' and (delivery='PENDING' or (delivery in ('FAILED','PARTIAL') and cardinality(retry_token_hashes)>0 and retry_after<=now())) order by scheduled_at limit 30 for update skip locked loop
begin
perform net.http_post(url:='https://ebrukqxnhfpatoeukaqc.supabase.co/functions/v1/emp-family-medication-push',headers:=jsonb_build_object('Content-Type','application/json','x-emp-medication-worker',secret),body:=jsonb_build_object('event_id',ev.id),timeout_milliseconds:=15000);n:=n+1;
exception when others then raise warning 'EMP medication worker enqueue failed (%)', SQLSTATE;end;
end loop;return n;
end; $$;
revoke execute on function emp_family_private.scan_medication_push() from public,anon,authenticated;
