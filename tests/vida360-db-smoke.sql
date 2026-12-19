-- Rollback-only integration: synthetic accounts, no cron or push invoked.
begin;
insert into auth.users(id,email,email_confirmed_at) values
('93600000-0000-4000-8000-000000000001','vida360-owner-test@example.invalid',now()),
('93600000-0000-4000-8000-000000000002','vida360-family-test@example.invalid',now()),
('93600000-0000-4000-8000-000000000003','vida360-unrelated-test@example.invalid',now());
insert into public.profiles(user_id,nombre,dni,role,must_change_password) values('93600000-0000-4000-8000-000000000001','VIDA360 TEST','99999997','socio',false);
insert into public.emp_family_contacts(id,owner_user_id,family_user_id,nombre,telefono,estado_vinculacion,consentimiento_titular,activo,email,aviso_medicacion)
values('93600000-0000-4000-8000-000000000004','93600000-0000-4000-8000-000000000001','93600000-0000-4000-8000-000000000002','TEST','0000000000','ACEPTADA',true,true,'vida360-family-test@example.invalid',false);
set local role authenticated;
do $test$
declare d date:=timezone('America/Argentina/Buenos_Aires',now())::date; result jsonb; rejected boolean:=false;
begin
 perform set_config('request.jwt.claim.sub','93600000-0000-4000-8000-000000000001',true);
 if (public.vida360_config()->>'enabled')::boolean then raise exception 'Default consent wrong';end if;
 begin perform public.vida360_sync_day(d,'bien',20,50,1,2,1,2,now());exception when others then rejected:=true;end;
 if not rejected then raise exception 'Sync without consent';end if;
 perform public.vida360_configure(true,'20:00'::time);
 perform public.vida360_sync_day(d,'bien',20,50,1,2,1,2,now());
 perform set_config('request.jwt.claim.sub','93600000-0000-4000-8000-000000000002',true);
 if jsonb_array_length(public.vida360_family_reports(7))<>0 then raise exception 'Unexpected access before grant';end if;
 perform set_config('request.jwt.claim.sub','93600000-0000-4000-8000-000000000001',true);
 perform public.vida360_set_contact('93600000-0000-4000-8000-000000000004',true);
 perform set_config('request.jwt.claim.sub','93600000-0000-4000-8000-000000000002',true);
 result:=public.vida360_family_reports(7);
 if jsonb_array_length(result)<>1 or result->0->>'mood' is distinct from 'bien' or result->0->>'steps' is distinct from '20' or result->0->>'med_done' is not null then raise exception 'Authorized report mismatch';end if;
 perform set_config('request.jwt.claim.sub','93600000-0000-4000-8000-000000000003',true);
 rejected:=false;begin perform public.vida360_admin_status(null);exception when others then rejected:=true;end;if not rejected then raise exception 'Unauthorized admin operation';end if;
 if jsonb_array_length(public.vida360_family_reports(7))<>0 then raise exception 'Unrelated access';end if;
 perform set_config('request.jwt.claim.sub','93600000-0000-4000-8000-000000000001',true);
 perform public.vida360_set_contact('93600000-0000-4000-8000-000000000004',false);
 perform set_config('request.jwt.claim.sub','93600000-0000-4000-8000-000000000002',true);
 if jsonb_array_length(public.vida360_family_reports(7))<>0 then raise exception 'Revocation failed';end if;
 perform set_config('request.jwt.claim.sub','93600000-0000-4000-8000-000000000001',true);
 perform public.vida360_set_contact('93600000-0000-4000-8000-000000000004',true);
 perform public.vida360_erase();
 perform set_config('request.jwt.claim.sub','93600000-0000-4000-8000-000000000002',true);
 if jsonb_array_length(public.vida360_family_reports(7))<>0 then raise exception 'Erasure failed';end if;
end $test$;
reset role;
rollback;
select 'PASS: default off, consent, sync, authorized report, isolation, revoke, erase' as smoke_result;
