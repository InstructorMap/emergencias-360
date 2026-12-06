alter table public.emp_family_contacts add column if not exists puede_solicitar_asistencia boolean not null default false;
alter table public.emp_service_requests add column if not exists family_contact_id uuid references public.emp_family_contacts(id) on delete set null;
alter table public.emp_service_requests add column if not exists requested_by_family_user_id uuid references auth.users(id) on delete set null;
drop policy if exists emp_req_insert_own on public.emp_service_requests;
create policy emp_req_insert_own on public.emp_service_requests for insert to authenticated with check(user_id=(select auth.uid()) and estado='RECIBIDA' and operador_id is null and observaciones_central is null and incident_id is null and family_contact_id is null and requested_by_family_user_id is null);
create or replace function public.emp_family_set_request_permission(p_contact uuid,p_enabled boolean) returns boolean language plpgsql security definer set search_path='' as $$
begin
if auth.uid() is null or p_enabled is null then raise exception 'No autorizado';end if;
update public.emp_family_contacts set puede_solicitar_asistencia=p_enabled where id=p_contact and owner_user_id=auth.uid() and activo and consentimiento_titular and estado_vinculacion in ('PENDIENTE','ACEPTADA') and exists(select 1 from public.profiles where user_id=auth.uid() and role='socio');
if not found then raise exception 'Contacto no autorizado';end if;return true;
end; $$;
create or replace function public.emp_family_request_links() returns jsonb language sql stable security definer set search_path='' as $$
select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'nombre',p.nombre,'puede_solicitar',c.puede_solicitar_asistencia) order by p.nombre),'[]'::jsonb)
from public.emp_family_contacts c join public.profiles p on p.user_id=c.owner_user_id and p.role='socio' join auth.users u on u.id=c.family_user_id and u.email_confirmed_at is not null
where c.family_user_id=auth.uid() and c.activo and c.consentimiento_titular and c.estado_vinculacion='ACEPTADA' $$;
create or replace function public.emp_family_create_service_request(p_contact uuid,p_request_id uuid,p_tipo text,p_datos jsonb,p_fecha timestamptz default null) returns uuid language plpgsql security definer set search_path='' as $$
declare c public.emp_family_contacts%rowtype; p public.profiles%rowtype; clean jsonb; priority text; k text; v text; maxlen integer; existing public.emp_service_requests%rowtype;
begin
if auth.uid() is null or p_request_id is null or p_tipo is null or p_tipo not in ('consulta','domicilio','traslado') or p_datos is null or jsonb_typeof(p_datos)<>'object' or octet_length(p_datos::text)>6000 then raise exception 'Solicitud inválida';end if;
select * into c from public.emp_family_contacts where id=p_contact and family_user_id=auth.uid() and activo and consentimiento_titular and estado_vinculacion='ACEPTADA' and puede_solicitar_asistencia for share;
if not found or not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null) then raise exception 'No autorizado para solicitar asistencia';end if;
select * into strict p from public.profiles where user_id=c.owner_user_id and role='socio';
if nullif(btrim(p.dni),'') is null or p.base_id is null or p.base_id not in ('DOLORES','LA_COSTA') then raise exception 'Socio sin asignación válida';end if;
select * into existing from public.emp_service_requests where id=p_request_id;
if found then
 if existing.requested_by_family_user_id=auth.uid() and existing.family_contact_id=c.id and existing.user_id=c.owner_user_id and existing.tipo=p_tipo then return existing.id;else raise exception 'Identificador no disponible';end if;
end if;
clean:=jsonb_build_object('paciente',p.nombre,'origen_solicitud','Red Familiar EMP','solicitante',c.nombre,'vinculo',c.relacion,'dni_socio',p.dni,'base',p.base_id);
if p_tipo='traslado' then
 if p_fecha is null or p_fecha<now()+interval '24 hours' then raise exception 'Traslado requiere 24 horas de anticipación';end if;
 foreach k in array array['origen','destino','motivo','movilidad','contacto','requerimientos'] loop
 v:=btrim(coalesce(p_datos->>k,''));maxlen:=case when k='requerimientos' then 500 when k='contacto' then 30 else 200 end;
 if (k<>'requerimientos' and v='') or length(v)>maxlen then raise exception 'Datos de traslado incompletos o inválidos';end if;
 clean:=clean||jsonb_build_object(k,v);
 end loop;
 if (clean->>'movilidad') not in ('Deambula','Silla de ruedas','Camilla') or length(clean->>'contacto')<6 then raise exception 'Datos de traslado inválidos';end if;
else
 if p_fecha is not null then raise exception 'Fecha no aplicable';end if;
 foreach k in array array['motivo','detalle','inicio','empeora','alarma','telefono','direccion'] loop
 v:=btrim(coalesce(p_datos->>k,''));maxlen:=case when k='detalle' then 450 when k='telefono' then 30 else 200 end;
 if (k not in ('detalle','direccion') and v='') or length(v)>maxlen then raise exception 'Datos de consulta incompletos o inválidos';end if;
 clean:=clean||jsonb_build_object(k,v);
 end loop;
 if (clean->>'alarma')<>'No' then raise exception 'Posible emergencia: llamá a EMP o 107';end if;
 if (clean->>'empeora') not in ('Sí','No','No estoy seguro/a') or (clean->>'inicio') not in ('Hoy','Hace 1 a 3 días','Hace más de 3 días','Sin síntomas, solicito un control') or length(clean->>'telefono')<6 then raise exception 'Datos de evaluación inválidos';end if;
 if p_tipo='domicilio' and nullif(clean->>'direccion','') is null then raise exception 'Ingresá la dirección de la visita';end if;
 priority:=case when (clean->>'empeora')<>'No' or (clean->>'inicio')='Hoy' then 'AMARILLO' else 'VERDE' end;
end if;
insert into public.emp_service_requests(id,user_id,tipo,datos,prioridad,fecha_traslado,family_contact_id,requested_by_family_user_id)
values(p_request_id,c.owner_user_id,p_tipo,clean,priority,p_fecha,c.id,auth.uid()) on conflict(id) do nothing;
if not found then
 select * into existing from public.emp_service_requests where id=p_request_id;
 if existing.requested_by_family_user_id is distinct from auth.uid() or existing.family_contact_id is distinct from c.id or existing.user_id is distinct from c.owner_user_id or existing.tipo is distinct from p_tipo then raise exception 'Identificador no disponible';end if;
end if;
return p_request_id;
end; $$;
create or replace function public.emp_family_my_service_requests() returns jsonb language sql stable security definer set search_path='' as $$
select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc),'[]'::jsonb) from (
select s.id,s.tipo,s.estado,s.created_at,s.fecha_traslado,p.nombre as socio
from public.emp_service_requests s join public.emp_family_contacts c on c.id=s.family_contact_id and c.owner_user_id=s.user_id join public.profiles p on p.user_id=s.user_id and p.role='socio'
where s.requested_by_family_user_id=auth.uid() and c.family_user_id=auth.uid() and c.activo and c.consentimiento_titular and c.estado_vinculacion='ACEPTADA' and c.puede_solicitar_asistencia
order by s.created_at desc limit 100) r $$;
revoke execute on function public.emp_family_set_request_permission(uuid,boolean),public.emp_family_request_links(),public.emp_family_create_service_request(uuid,uuid,text,jsonb,timestamptz),public.emp_family_my_service_requests() from public,anon,authenticated;
grant execute on function public.emp_family_set_request_permission(uuid,boolean),public.emp_family_request_links(),public.emp_family_create_service_request(uuid,uuid,text,jsonb,timestamptz),public.emp_family_my_service_requests() to authenticated;
do $m$ declare d text; begin
select pg_get_functiondef('public.emp_family_feed()'::regprocedure) into d;
if strpos(d,'i.source=''socio_app''')=0 then raise exception 'Unexpected family feed';end if;
d:=replace(d,'i.source=''socio_app''','i.source in (''socio_app'',''socio_wifi'',''socio_flic'')');execute d;
select pg_get_functiondef('public.emp_promote_service_request(uuid)'::regprocedure) into d;
if strpos(d,'else coalesce(prof.home_address,'''') end')=0 then raise exception 'Unexpected promotion address';end if;
d:=replace(d,'else coalesce(prof.home_address,'''') end','when req.tipo=''domicilio'' and req.requested_by_family_user_id is not null then coalesce(nullif(req.datos->>''direccion'',''''),prof.home_address,'''') else coalesce(prof.home_address,'''') end');execute d;
end; $m$;