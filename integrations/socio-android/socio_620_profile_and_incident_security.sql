create or replace function public.is_admin() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.profiles where user_id=auth.uid() and role='admin') $$;
create or replace function public.emp_guard_profile_self_update() returns trigger language plpgsql set search_path='' as $$
begin
if current_user not in ('authenticated','anon') or public.is_admin() then return new;end if;
if auth.uid() is null or old.user_id is distinct from auth.uid() then raise exception 'Unauthorized profile update';end if;
if (to_jsonb(new)-array['nombre','telefono','cuil','grupo_sanguineo','alergias','patologias','contacto','home_address','home_coords','family_group','must_change_password','on_duty','updated_at']) is distinct from (to_jsonb(old)-array['nombre','telefono','cuil','grupo_sanguineo','alergias','patologias','contacto','home_address','home_coords','family_group','must_change_password','on_duty','updated_at']) then raise exception 'Protected profile fields';end if;
if new.on_duty is distinct from old.on_duty and old.role not in ('guardia','operador','personal') and not public.is_staff() then raise exception 'Unauthorized duty change';end if;
return new;end $$;
drop trigger if exists emp_guard_profile_self_update on public.profiles;
create trigger emp_guard_profile_self_update before update on public.profiles for each row execute function public.emp_guard_profile_self_update();
revoke execute on function public.emp_guard_profile_self_update() from public,anon,authenticated;
revoke insert,update,delete,truncate,trigger,references on public.profiles from anon;
revoke truncate,trigger,references on public.profiles from authenticated;
create or replace function public.emp_public_carnet_lookup(p_token uuid) returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object('nombre',p.nombre,'dni',p.dni,'plan',p.plan,'carnet_status',p.carnet_status,'carnet_valid_until',p.carnet_valid_until) from public.profiles p where p.carnet_token=p_token and p.role='socio' limit 1 $$;
create or replace function public.emp_public_pulsera_lookup(p_token uuid) returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object('nombre',p.nombre,'dni',p.dni,'plan',p.plan,'telefono',p.telefono,'grupo_sanguineo',p.grupo_sanguineo,'alergias',p.alergias,'patologias',p.patologias,'contacto',p.contacto,'pulsera_status',p.pulsera_status,'home_address',p.home_address,'family_group',p.family_group) from public.profiles p where p.pulsera_token=p_token and p.role='socio' and p.pulsera_status='activo' limit 1 $$;
revoke execute on function public.emp_public_carnet_lookup(uuid),public.emp_public_pulsera_lookup(uuid) from public,anon,authenticated;
grant execute on function public.emp_public_carnet_lookup(uuid),public.emp_public_pulsera_lookup(uuid) to anon,authenticated;
drop policy if exists profiles_public_carnet_pulsera on public.profiles;
revoke select on public.profiles from anon;
drop policy if exists incidents_insert on public.incidents;
create policy incidents_insert on public.incidents for insert to authenticated with check(public.is_staff() or (status='RECIBIDA_SERVIDOR' and assigned_unit_id is null and priority is null and source='socio_app' and exists(select 1 from public.profiles p where p.user_id=auth.uid() and p.role='socio' and p.dni=profile_dni)));
revoke insert,update,delete,truncate,trigger,references on public.incidents from anon;
revoke truncate,trigger,references on public.incidents from authenticated;
