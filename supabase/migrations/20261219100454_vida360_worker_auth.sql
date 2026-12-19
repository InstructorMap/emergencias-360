-- Independent random worker credential held only in Vault. No raw secret is returned.
begin;
do $$begin if not exists(select 1 from vault.secrets where name='vida360_worker_secret') then perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'vida360_worker_secret','Vida 360 daily worker');end if;end$$;
create function emp_vida360_private.verify_worker(p_secret text) returns boolean language sql stable security definer set search_path='' as $$
 select p_secret is not null and length(p_secret)=64 and exists(select 1 from vault.decrypted_secrets s where s.name='vida360_worker_secret' and extensions.digest(s.decrypted_secret,'sha256')=extensions.digest(p_secret,'sha256'))
$$;
create function public.vida360_verify_worker(p_secret text) returns boolean language sql security invoker set search_path='' as $$select emp_vida360_private.verify_worker(p_secret)$$;
revoke execute on function emp_vida360_private.verify_worker(text),public.vida360_verify_worker(text) from public,anon,authenticated,service_role;
grant execute on function emp_vida360_private.verify_worker(text),public.vida360_verify_worker(text) to service_role;
create or replace function emp_vida360_private.schedule_reports() returns integer language plpgsql security definer set search_path='' as $$
declare local_now timestamp:=timezone('America/Argentina/Buenos_Aires',now()); secret text; n int:=0;
begin
 update emp_vida360_private.outbox set delivery='FAILED' where delivery='SENDING' and claimed_at<now()-interval '15 minutes';
 update emp_vida360_private.outbox set delivery='CANCELLED' where delivery='PENDING' and day<local_now::date;
 delete from emp_vida360_private.daily where day<local_now::date-90;
 delete from emp_vida360_private.outbox where day<local_now::date-30;
 if not exists(select 1 from emp_vida360_private.operations where id=1 and delivery_enabled) then return 0;end if;
 insert into emp_vida360_private.outbox(owner,recipient,day)
 select distinct g.owner,g.recipient,local_now::date from emp_vida360_private.grants g
 join emp_vida360_private.settings s on s.owner=g.owner and s.enabled
 join public.emp_family_contacts c on c.id=g.contact and c.owner_user_id=g.owner and c.family_user_id=g.recipient
 join auth.users u on u.id=g.recipient and u.email_confirmed_at is not null
 where g.since_day<=local_now::date and c.activo and c.consentimiento_titular and c.estado_vinculacion='ACEPTADA' and g.granted_at>=c.updated_at
 and local_now::time>=s.report_time and local_now < (local_now::date+s.report_time)+interval '2 hours'
 on conflict(owner,recipient,day) do nothing;
 get diagnostics n=row_count;
 if exists(select 1 from emp_vida360_private.outbox where delivery='PENDING' and day=local_now::date) then
 select decrypted_secret into secret from vault.decrypted_secrets where name='vida360_worker_secret' limit 1;
 if secret is not null then perform net.http_post(url:='https://ebrukqxnhfpatoeukaqc.supabase.co/functions/v1/emp-family-vida360-push',headers:=jsonb_build_object('Content-Type','application/json','x-vida360-worker-key',secret),body:='{}'::jsonb,timeout_milliseconds:=15000);end if;
 end if;
 return n;
end $$;
commit;
