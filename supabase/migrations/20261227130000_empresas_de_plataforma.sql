-- ============================================================================
-- F06·B1 · Empresas de plataforma y soporte autorizado (T34)  ·  MIGRACIÓN 25
--
-- Una empresa es de `consultoria` (Summit lleva su expediente: todo sigue igual) o
-- de `plataforma` (lo lleva ella). En la segunda nadie de Summit ve el expediente
-- sin un soporte vigente: para UNA persona, de sólo lectura, siete días, y lo
-- autoriza el administrador de esa empresa.
--
-- ⚠️ El filtro vive en `mis_organizaciones()` (leer) y `puedo_editar_org()`
-- (escribir). Una política nueva que permita ESCRIBIR nunca se apoya en
-- `mis_organizaciones()`, ni sumándole `es_socio()`: con soporte devuelve la empresa.
-- Una tabla nueva de cuestionarios se lee con `cuest_organizaciones()`, y un bucket
-- nuevo, con `organizaciones_de_storage()`.
--
-- La prueba: `supabase/pruebas/f06_b1/correr.sh`.
-- ============================================================================


-- ═══════════════════════════════════════════ A · Tipo de empresa ══

alter table public.organizaciones
  add column tipo_servicio text not null default 'consultoria'
    constraint organizaciones_tipo_servicio_check
    check (tipo_servicio in ('consultoria','plataforma'));

comment on column public.organizaciones.tipo_servicio is
  '`consultoria`: Summit lleva el expediente. `plataforma`: lo lleva la empresa y Summit sólo entra con soporte autorizado. No regresa desde la app. [F06·B1]';

-- INTERNA. ¿Es una migración o alguien en la consola SQL? Lo contrario es la app:
-- PostgREST (también con `service_role`), Auth o Storage.
create or replace function public.es_conexion_directa()
returns boolean
language sql stable set search_path = public
as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') = ''
     and session_user not in ('authenticator', 'supabase_auth_admin', 'supabase_storage_admin')
$$;

create or replace function public.proteger_tipo_de_empresa()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.tipo_servicio = (case when tg_op = 'UPDATE' then old.tipo_servicio else 'consultoria' end)
     or public.es_conexion_directa() then
    return new;
  end if;

  if new.tipo_servicio = 'consultoria' then
    raise exception 'Una empresa de plataforma no regresa a consultoría desde la aplicación'
      using errcode = '42501';
  end if;

  if not public.es_socio() then
    raise exception 'Sólo un socio decide que una empresa sea de plataforma' using errcode = '42501';
  end if;

  return new;
end
$$;

create trigger organizaciones_tipo
  before insert or update on public.organizaciones
  for each row execute function public.proteger_tipo_de_empresa();


-- ═══════════════════════════════════════ B · Soporte autorizado ══

create table public.soportes_autorizados (
  id              uuid primary key default gen_random_uuid(),
  -- `restrict`: un borrado en cascada se saltaría el candado de «no se borra».
  org_id          uuid not null references public.organizaciones(id) on delete restrict,
  persona_id      uuid not null references public.usuarios(id),
  -- Quién es cada quien al pedirlo. El correo es el de ACCESO (`auth.users`): el nombre y
  -- `usuarios.correo` los edita cada persona.
  persona_nombre     text not null,
  persona_correo     text not null,
  motivo          text not null check (length(btrim(motivo)) between 1 and 1000),
  estado          text not null default 'pendiente'
                    check (estado in ('pendiente','autorizado','rechazado','revocado')),
  solicitado_por  uuid not null references public.usuarios(id),
  solicitante_nombre text not null,
  solicitante_correo text not null,
  solicitado_en   timestamptz not null default now(),
  respondido_por  uuid references public.usuarios(id),
  respondido_en   timestamptz,
  vence_en        timestamptz,
  revocado_por    uuid references public.usuarios(id),
  revocado_en     timestamptz,
  -- Un `revocado` sin respuesta es una solicitud que se cerró al quedarse la empresa sin
  -- administrador: nunca llegó a abrir nada.
  check ((respondido_por is null) = (respondido_en is null)),
  check (case estado when 'pendiente' then respondido_en is null
                     when 'revocado'  then true
                     else respondido_en is not null end),
  check ((vence_en is not null) = (estado = 'autorizado' or (estado = 'revocado' and respondido_en is not null))),
  check ((estado = 'revocado') = (revocado_en is not null))
);

comment on table public.soportes_autorizados is
  'Permisos de soporte de una empresa de plataforma. Se escribe sólo por soporte_solicitar(), cliente_responder_soporte() y cliente_revocar_soporte(). [F06·B1]';
comment on column public.soportes_autorizados.persona_correo is
  'Correo de acceso al pedirlo, de `auth.users`; no de `usuarios.correo`, que es editable. Si cambia antes de responder, no se autoriza.';
comment on column public.soportes_autorizados.revocado_por is
  'Vacío si lo cerró una baja (de la persona o del último administrador) hecha con service_role.';

create unique index soportes_autorizados_una_pendiente_idx
  on public.soportes_autorizados (org_id, persona_id) where estado = 'pendiente';
create index soportes_autorizados_vigente_idx
  on public.soportes_autorizados (persona_id, org_id, vence_en) where estado = 'autorizado';
create index soportes_autorizados_org_idx
  on public.soportes_autorizados (org_id, solicitado_en desc);

-- Los sellos y los pasos permitidos, para cualquiera que escriba la tabla. El plazo
-- se fija aquí y en ningún otro sitio.
create or replace function public.sellar_soporte()
returns trigger
language plpgsql set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Un soporte no se borra: es el registro de quién entró' using errcode = '42501';
  end if;

  if tg_op = 'INSERT' then
    new.estado         := 'pendiente';
    new.solicitado_en  := now();
    new.respondido_por := null;
    new.respondido_en  := null;
    new.vence_en       := null;
    new.revocado_por   := null;
    new.revocado_en    := null;

    select u.nombre, a.email into new.persona_nombre, new.persona_correo
      from public.usuarios u join auth.users a on a.id = u.id where u.id = new.persona_id;
    select u.nombre, a.email into new.solicitante_nombre, new.solicitante_correo
      from public.usuarios u join auth.users a on a.id = u.id where u.id = new.solicitado_por;
    if coalesce(new.persona_correo, '') = '' or coalesce(new.solicitante_correo, '') = '' then
      raise exception 'Falta el correo de acceso de esa persona o de quien pide' using errcode = '23514';
    end if;
    return new;
  end if;

  if old.estado = 'pendiente' and new.estado in ('autorizado','rechazado') then
    old.estado         := new.estado;
    old.respondido_por := auth.uid();
    old.respondido_en  := now();
    old.vence_en       := case when new.estado = 'autorizado' then now() + interval '7 days' end;
  elsif old.estado in ('pendiente','autorizado') and new.estado = 'revocado' then
    old.estado       := 'revocado';
    old.revocado_por := auth.uid();
    old.revocado_en  := now();
  else
    raise exception 'Un soporte % no se cambia: se pide otro', old.estado using errcode = '42501';
  end if;

  -- Se devuelve la fila de antes con sólo esos sellos: nada más se puede cambiar.
  return old;
end
$$;

create trigger soportes_autorizados_sellar
  before insert or update or delete on public.soportes_autorizados
  for each row execute function public.sellar_soporte();

create trigger soportes_autorizados_bitacora
  after insert or update or delete on public.soportes_autorizados
  for each row execute function public.registrar_bitacora();

-- La baja termina el soporte de verdad: si la cuenta se reactiva, no revive.
create or replace function public.revocar_soporte_por_baja()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  update public.soportes_autorizados
     set estado = 'revocado'
   where persona_id = new.id and estado = 'autorizado' and vence_en > now();
  return null;
end
$$;

create trigger usuarios_revocar_soporte
  after update on public.usuarios
  for each row
  when ((old.activo and not new.activo)
        or (new.rol = 'cliente' and old.rol <> 'cliente')
        or new.es_dev <> old.es_dev)
  execute function public.revocar_soporte_por_baja();

-- INTERNA. ¿Le queda a la empresa quien pueda responder y revocar? Las mismas
-- condiciones que `acceso_de_cliente()`, sin la sesión.
create or replace function public.tiene_administrador_activo(p_org uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
      from public.usuarios_organizaciones uo
      join public.usuarios u       on u.id = uo.usuario_id
      join public.organizaciones o on o.id = uo.org_id
     where uo.org_id = p_org
       and uo.rol_cliente = 'administrador'
       and u.activo and u.rol = 'cliente' and u.es_dev = o.es_demo
  )
$$;

-- Sin administrador no hay soporte: nadie podría revocarlo. Cierra también lo pendiente.
create or replace function public.revocar_soporte_sin_administrador()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_orgs uuid[];
  v_org  uuid;
begin
  if tg_table_name = 'usuarios' then
    select array_agg(uo.org_id) into v_orgs
      from public.usuarios_organizaciones uo
     where uo.usuario_id = new.id and uo.rol_cliente = 'administrador';
  else
    v_orgs := array[old.org_id];
  end if;

  -- ⚠️ El bloqueo pone en fila la baja simultánea de dos administradores: sin él, cada
  -- una ve activo al otro y ninguna revoca.
  for v_org in
    select o.id from public.organizaciones o
     where o.id = any (v_orgs) and o.tipo_servicio = 'plataforma'
     order by o.id for no key update
  loop
    if not public.tiene_administrador_activo(v_org) then
      update public.soportes_autorizados
         set estado = 'revocado'
       where org_id = v_org
         and (estado = 'pendiente' or (estado = 'autorizado' and vence_en > now()));
    end if;
  end loop;
  return null;
end
$$;

create trigger usuarios_sin_administrador
  after update on public.usuarios
  for each row
  when (old.rol = 'cliente' and ((old.activo and not new.activo) or new.rol <> old.rol or new.es_dev <> old.es_dev))
  execute function public.revocar_soporte_sin_administrador();

create trigger usuarios_organizaciones_sin_administrador
  after update or delete on public.usuarios_organizaciones
  for each row
  when (old.rol_cliente = 'administrador')
  execute function public.revocar_soporte_sin_administrador();

-- INTERNA. ¿Tiene segundo factor verificado, registrado a más tardar en ese momento?
create or replace function public.tiene_segundo_factor(p_persona uuid, p_hasta timestamptz)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from auth.mfa_factors f
     where f.user_id = p_persona and f.status = 'verified' and f.created_at <= p_hasta
  )
$$;

-- INTERNA. ¿Tiene quien consulta un soporte vigente en esa empresa?
--   · `aal2`: una contraseña cambiada por otro no basta para entrar en su nombre.
--   · El factor, anterior a la autorización: si después se lo quitan, quien registre
--     uno nuevo con esa contraseña no hereda el soporte.
create or replace function public.tengo_soporte(p_org uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal', '') = 'aal2'
     and exists (
       select 1
         from public.soportes_autorizados s
        where s.persona_id = auth.uid()
          and s.org_id     = p_org
          and s.estado     = 'autorizado'
          and s.vence_en   > now()
          and public.tiene_segundo_factor(s.persona_id, s.respondido_en)
     )
$$;

alter table public.soportes_autorizados enable row level security;

-- El socio, las de su partición; los demás, las que son para ellos. El cliente no
-- lee la tabla: tiene `cliente_soportes()`.
create policy soportes_autorizados_select on public.soportes_autorizados for select to authenticated
  using (
    (select public.soy_interno())
    and (persona_id = auth.uid()
         or ((select public.es_socio())
             and org_id in (select o.id from public.organizaciones o where o.es_demo = public.soy_dev())))
  );


-- ═══════════════════════════════════════════ C · Quién ve y quién escribe ══

create or replace function public.mis_organizaciones()
returns setof uuid
language sql stable security definer set search_path = public
as $$
  select o.id
    from public.organizaciones o
   where public.soy_interno()
     and o.es_demo = public.soy_dev()
     and case o.tipo_servicio
           when 'consultoria' then
             public.es_socio()
             or exists (
               select 1
                 from public.usuarios_organizaciones uo
                where uo.usuario_id = auth.uid()
                  and uo.org_id     = o.id
             )
           when 'plataforma' then public.tengo_soporte(o.id)
           else false
         end
$$;

create or replace function public.puedo_editar_org(p_org uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.soy_interno()
     and exists (
           select 1
             from public.organizaciones o
            where o.id      = p_org
              and o.es_demo = public.soy_dev()
              -- El soporte es de sólo lectura.
              and o.tipo_servicio = 'consultoria'
         )
     and (
           public.es_socio()
           or exists (
             select 1
               from public.usuarios_organizaciones
              where usuario_id = auth.uid()
                and org_id     = p_org
                and papel     <> 'lectura'
           )
         )
$$;

create or replace function public.puedo_borrar_org(p_org uuid)
returns boolean
language sql
stable security definer
set search_path = public
as $$
  select public.es_socio()
     and exists (select 1 from public.organizaciones o
                  where o.id = p_org and o.es_demo = public.soy_dev()
                    and o.tipo_servicio = 'consultoria')
     and not exists (select 1 from public.documentos    where org_id = p_org)
     and not exists (select 1 from public.auditorias    where org_id = p_org)
     and not exists (select 1 from public.hallazgos     where org_id = p_org)
     and not exists (select 1 from public.acciones      where org_id = p_org)
     and not exists (select 1 from public.quejas        where org_id = p_org)
     and not exists (select 1 from public.obligaciones  where org_id = p_org
                                                          and estado_cumplimiento <> 'sin_evaluar')
     and not exists (select 1 from public.vencimientos  where org_id = p_org)
     and not exists (select 1 from public.sesiones      where org_id = p_org
                                                          and estado = 'impartida')
$$;

create or replace function public.puedo_borrar_proyecto(p_proyecto uuid)
returns boolean
language sql
stable security definer
set search_path = public
as $$
  select public.es_socio()
     and exists (
       select 1
         from public.proyectos p
         join public.organizaciones o on o.id = p.org_id
        where p.id      = p_proyecto
          and o.es_demo = public.soy_dev()
          and o.tipo_servicio = 'consultoria'
     )
     and not exists (select 1 from public.documentos where proyecto_id = p_proyecto)
     and not exists (select 1 from public.auditorias where proyecto_id = p_proyecto)
$$;

-- ─── C.1 · Escribían con `es_socio()` y `mis_organizaciones()` ─────────────
drop policy adjuntos_delete on public.adjuntos;
create policy adjuntos_delete on public.adjuntos for delete to authenticated
  using (public.es_socio() and public.puedo_editar_org(org_id));

drop policy usuarios_organizaciones_insert on public.usuarios_organizaciones;
create policy usuarios_organizaciones_insert on public.usuarios_organizaciones for insert to authenticated
  with check (public.es_socio() and public.puedo_editar_org(org_id));

drop policy usuarios_organizaciones_update on public.usuarios_organizaciones;
create policy usuarios_organizaciones_update on public.usuarios_organizaciones for update to authenticated
  using      (public.es_socio() and public.puedo_editar_org(org_id))
  with check (public.es_socio() and public.puedo_editar_org(org_id));

drop policy usuarios_organizaciones_delete on public.usuarios_organizaciones;
create policy usuarios_organizaciones_delete on public.usuarios_organizaciones for delete to authenticated
  using (public.es_socio() and public.puedo_editar_org(org_id));

drop policy documentos_borrar on storage.objects;
create policy documentos_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'documentos' and public.es_socio()
         and public.puedo_editar_org(public.org_de_la_ruta(name)));

drop policy evidencias_borrar on storage.objects;
create policy evidencias_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'evidencias' and public.es_socio()
         and public.puedo_editar_org(public.org_de_la_ruta(name)));

-- Leer archivos con soporte: sólo la descarga con sesión. Quien puede leer puede firmar
-- una liga con la vigencia que quiera, y Storage ya no vuelve a preguntar.
-- ⚠️ Es una lista de PERMITIDAS: Storage informa la operación en `storage.operation`, y
-- una vacía o desconocida no pasa.
create or replace function public.organizaciones_de_storage()
returns setof uuid
language sql stable security definer set search_path = public
as $$
  select o.id
    from public.organizaciones o
   where o.id in (select public.mis_organizaciones())
     and (o.tipo_servicio = 'consultoria'
          or coalesce(current_setting('storage.operation', true), '') in ('storage.object.get_authenticated'))
$$;

drop policy documentos_leer on storage.objects;
create policy documentos_leer on storage.objects for select to authenticated
  using (bucket_id = 'documentos'
         and public.org_de_la_ruta(name) in (select public.organizaciones_de_storage()));

drop policy evidencias_leer on storage.objects;
create policy evidencias_leer on storage.objects for select to authenticated
  using (bucket_id = 'evidencias'
         and public.org_de_la_ruta(name) in (select public.organizaciones_de_storage()));

-- ─── C.2 · Los cuestionarios NOM-035 quedan fuera del soporte ──────────────
--
-- El panel (`panelServidor.ts`) pregunta `puedo_editar_org()` antes de usar
-- `service_role`, así que en una empresa de plataforma ya rechaza todo.
create or replace function public.cuest_organizaciones()
returns setof uuid
language sql stable security definer set search_path = public
as $$
  select o.id
    from public.organizaciones o
   where o.tipo_servicio = 'consultoria'
     and o.id in (select public.mis_organizaciones())
$$;

drop policy cuest_aplicaciones_select on public.cuest_aplicaciones;
create policy cuest_aplicaciones_select on public.cuest_aplicaciones for select to authenticated
  using (org_id in (select public.cuest_organizaciones()));

create or replace function public.cuest_soy_lector_gr1(p_org uuid)
returns boolean
language sql
stable security definer
set search_path = public
as $$
  select public.soy_interno()
     and exists (
       select 1
         from public.cuest_lectores_gr1 l
         join public.organizaciones o on o.id = l.org_id
        where l.org_id     = p_org
          and l.usuario_id = auth.uid()
          and o.es_demo    = public.soy_dev()
          and o.tipo_servicio = 'consultoria'
     )
$$;

create or replace function public.cuest_avance(p_aplicacion uuid)
returns table(total_convocado integer, participantes integer, contestaron integer, codigos integer, codigos_usados integer)
language sql
stable security definer
set search_path = public
as $$
  select a.total_convocado,
         (select count(*) from public.cuest_participantes p where p.aplicacion_id = a.id)::int,
         (select count(*) from public.cuest_respuestas   r where r.aplicacion_id = a.id)::int,
         (select count(*) from public.cuest_codigos      c where c.aplicacion_id = a.id)::int,
         (select count(*) from public.cuest_codigos      c where c.aplicacion_id = a.id and c.usado)::int
    from public.cuest_aplicaciones a
   where a.id = p_aplicacion
     and a.org_id in (select public.cuest_organizaciones())
     and exists (
       select 1 from public.usuarios u
        where u.id = auth.uid() and u.activo and u.rol in ('socio','consultor')
     )
$$;

create or replace function public.cuest_respuestas_gr3(p_aplicacion uuid)
returns table(folio text, datos_generales jsonb, respuestas jsonb, calificacion jsonb, fecha date)
language sql
stable security definer
set search_path = public
as $$
  select r.folio, r.datos_generales, r.respuestas, r.calificacion, r.fecha
    from public.cuest_respuestas r
   where r.aplicacion_id = p_aplicacion
     and r.identidad     = 'anonimo'
     and public.es_socio()
     and r.org_id in (select public.cuest_organizaciones())
   order by r.folio
$$;

-- Los renglones de cuestionarios en la bitácora. Los de lectores y los del panel van
-- con `org_id` nulo, y los lee cualquier socio: la empresa se busca en la fila, en la
-- aplicación o, si se borró, en el renglón de su alta. Sin rastro, se comporta como antes.
create or replace function public.cuest_bitacora_visible(p_org uuid, p_registro text, p_fila jsonb)
returns boolean
language sql stable security definer set search_path = public
as $$
  select not exists (
    select 1
      from public.organizaciones o
     where o.tipo_servicio = 'plataforma'
       and o.id::text = coalesce(
             p_org::text,
             p_fila ->> 'org_id',
             (select a.org_id::text from public.cuest_aplicaciones a where a.id::text = p_registro),
             (select l.org_id::text from public.audit_logs l
               where l.tabla = 'cuest_aplicaciones' and l.registro_id = p_registro and l.org_id is not null
               limit 1))
  )
$$;

drop policy audit_logs_select on public.audit_logs;
create policy audit_logs_select on public.audit_logs for select to authenticated
  using (
    (org_id in (select public.mis_organizaciones())
     or (org_id is null and public.es_socio() and not public.soy_dev()))
    and (tabla not like 'cuest\_%'
         or public.cuest_bitacora_visible(org_id, registro_id, coalesce(despues, antes)))
  );

-- ─── C.3 · Avisos ──────────────────────────────────────────────────────────
--
-- Los de una empresa de plataforma: el personal los lee con soporte y no los marca;
-- una persona del cliente, sólo los de su propia empresa.
create or replace function public.aviso_permitido(p_org uuid, p_escribir boolean)
returns boolean
language sql stable security definer set search_path = public
as $$
  select case
    when not exists (select 1 from public.organizaciones o
                      where o.id = p_org and o.tipo_servicio = 'plataforma') then true
    when public.soy_interno() then
      not p_escribir and p_org in (select public.mis_organizaciones())
    else exists (select 1 from public.acceso_de_cliente() acc
                  where acc.org_id = p_org and not acc.falta_segundo_factor)
  end
$$;

drop policy notificaciones_select on public.notificaciones;
create policy notificaciones_select on public.notificaciones for select to authenticated
  using (usuario_id = auth.uid() and (select public.mi_cuenta_activa())
         and public.aviso_permitido(org_id, false));

drop policy notificaciones_update on public.notificaciones;
create policy notificaciones_update on public.notificaciones for update to authenticated
  using      (usuario_id = auth.uid() and (select public.mi_cuenta_activa())
              and public.aviso_permitido(org_id, true))
  with check (usuario_id = auth.uid() and (select public.mi_cuenta_activa())
              and public.aviso_permitido(org_id, true));

-- Las dos de los crones, iguales salvo el filtro por `consultoria`. El estado de los
-- vencimientos sí se pone al día en todas: es un dato de la empresa, no un aviso.
create or replace function public.armar_resumen_diario()
returns table(usuario_id uuid, titulo text, cuerpo text)
language sql
stable security definer
set search_path = public
as $$
  with hoy as (select (now() at time zone 'America/Mexico_City')::date as d)
  select
    u.id,
    'Tu día en SummitApp',
    format('%s acción%s vencida%s, %s vence%s esta semana.',
           count(*) filter (where a.fecha_compromiso < (select d from hoy)),
           case when count(*) filter (where a.fecha_compromiso < (select d from hoy)) = 1 then '' else 'es' end,
           case when count(*) filter (where a.fecha_compromiso < (select d from hoy)) = 1 then '' else 's' end,
           count(*) filter (where a.fecha_compromiso between (select d from hoy) and (select d from hoy) + 7),
           case when count(*) filter (where a.fecha_compromiso between (select d from hoy) and (select d from hoy) + 7) = 1 then '' else 'n' end)
  from public.usuarios u
  join public.acciones a on a.responsable_id = u.id
  join public.organizaciones o on o.id = a.org_id and o.tipo_servicio = 'consultoria'
  where u.activo
    and a.estado in ('abierta','en_proceso','por_verificar')
    and public.quiere_aviso(u.id, 'resumen_diario')
  group by u.id
  -- Sin nada que contar no se manda: un resumen que dice «no tienes nada» todos
  -- los días es el que hace que se desactiven las notificaciones.
  having count(*) > 0
$$;

create or replace function public.correr_avisos_programados()
returns table(usuario_id uuid, categoria text, titulo text, cuerpo text, enlace text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hoy date := (now() at time zone 'America/Mexico_City')::date;
  v_dia int  := extract(day from v_hoy)::int;
  v_mes int  := extract(month from v_hoy)::int;
begin
  -- ── Acciones que vencen pronto ─────────────────────────────────────────────
  insert into public.notificaciones
    (usuario_id, org_id, categoria, titulo, cuerpo, enlace, clave_evento, registro_id)
  select
    a.responsable_id,
    a.org_id,
    'accion_por_vencer',
    format('Vence en %s día%s: %s',
           a.fecha_compromiso - v_hoy,
           case when a.fecha_compromiso - v_hoy = 1 then '' else 's' end,
           coalesce(a.folio_cliente, a.folio)),
    a.descripcion,
    '/acciones',
    format('accion:%s:vence_%s', a.id, a.fecha_compromiso - v_hoy),
    a.id::text
  from public.acciones a
  join public.organizaciones o on o.id = a.org_id and o.tipo_servicio = 'consultoria'
  where a.responsable_id is not null
    and a.estado in ('abierta','en_proceso','por_verificar')
    and (a.fecha_compromiso - v_hoy) in (7, 3, 1)
    and public.quiere_aviso(a.responsable_id, 'accion_por_vencer')
  on conflict do nothing;

  -- ── Acciones vencidas ──────────────────────────────────────────────────────
  insert into public.notificaciones
    (usuario_id, org_id, categoria, titulo, cuerpo, enlace, clave_evento, registro_id)
  select
    a.responsable_id,
    a.org_id,
    'accion_vencida',
    format('Venció: %s', coalesce(a.folio_cliente, a.folio)),
    a.descripcion,
    '/acciones',
    format('accion:%s:vencida', a.id),
    a.id::text
  from public.acciones a
  join public.organizaciones o on o.id = a.org_id and o.tipo_servicio = 'consultoria'
  where a.responsable_id is not null
    and a.estado in ('abierta','en_proceso','por_verificar')
    and a.fecha_compromiso < v_hoy
    and public.quiere_aviso(a.responsable_id, 'accion_vencida')
  on conflict do nothing;

  -- ── «Estado de las NC», BIMESTRAL · P-SG-08 §5.5 ──────────────────────────
  if v_dia = 1 and v_mes % 2 = 1 then
    insert into public.notificaciones
      (usuario_id, org_id, categoria, titulo, cuerpo, enlace, clave_evento)
    select
      uo.usuario_id,
      uo.org_id,
      'estado_nc_bimestral',
      'Estado de las no conformidades',
      format('%s abiertas y %s cerradas en el bimestre.',
             count(*) filter (where h.estado in ('abierto','en_accion','verificado')),
             count(*) filter (where h.estado = 'cerrado')),
      '/auditorias?tab=hallazgos',
      format('nc_bimestral:%s:%s-%s', uo.org_id, extract(year from v_hoy)::int, v_mes)
    from public.usuarios_organizaciones uo
    join public.hallazgos h on h.org_id = uo.org_id
    join public.organizaciones o on o.id = uo.org_id and o.tipo_servicio = 'consultoria'
    where public.quiere_aviso(uo.usuario_id, 'estado_nc_bimestral')
    group by uo.usuario_id, uo.org_id
    having count(*) > 0
    on conflict do nothing;
  end if;

  -- ── Vencimientos · F05·B2 ──────────────────────────────────────────────────
  --
  -- Primero se pone al día el estado guardado: `calcular_estado_vencimiento()`
  -- sólo corre cuando alguien escribe la fila, y un estudio que nadie toca pasa
  -- de vigente a vencido solo, con el calendario. El UPDATE sólo toca las filas
  -- que de verdad cambian — cada una deja su renglón en `audit_logs`.
  update public.vencimientos v
     set estado = case
           when v.vence_en < v_hoy                             then 'vencido'
           when v.vence_en - v_hoy <= public.dias_por_vencer() then 'por_vencer'
           else 'vigente'
         end
   where v.estado in ('vigente','por_vencer','vencido')
     and v.estado <> case
           when v.vence_en < v_hoy                             then 'vencido'
           when v.vence_en - v_hoy <= public.dias_por_vencer() then 'por_vencer'
           else 'vigente'
         end;

  -- ⚠️ Cada umbral con su propia clave: así los cuatro se mandan una vez cada
  -- uno. `en_tramite` también avisa —la renovación está pedida, pero si no
  -- llega, vence igual—; `no_aplica` no.
  insert into public.notificaciones
    (usuario_id, org_id, categoria, titulo, cuerpo, enlace, clave_evento, registro_id)
  select
    v.responsable_id,
    v.org_id,
    'obligacion_proxima',
    format('Vence en %s días: %s', v.vence_en - v_hoy, v.nombre),
    format('Vence el %s.', to_char(v.vence_en, 'DD/MM/YYYY')),
    format('/cumplimiento?tab=vencimientos&org=%s', v.org_id),
    format('vencimiento:%s:vence_%s', v.id, v.vence_en - v_hoy),
    v.id::text
  from public.vencimientos v
  join public.organizaciones o on o.id = v.org_id and o.tipo_servicio = 'consultoria'
  where v.responsable_id is not null
    and v.estado in ('vigente','por_vencer','en_tramite')
    and (v.vence_en - v_hoy) in (90, 60, 30, 7)
    and public.quiere_aviso(v.responsable_id, 'obligacion_proxima')
  on conflict do nothing;

  -- ⚠️ **Una sola vez**, con una clave que no lleva fecha. El seguimiento de lo
  -- vencido es la pantalla, no el teléfono.
  insert into public.notificaciones
    (usuario_id, org_id, categoria, titulo, cuerpo, enlace, clave_evento, registro_id)
  select
    v.responsable_id,
    v.org_id,
    'obligacion_proxima',
    format('Venció: %s', v.nombre),
    format('Venció el %s.', to_char(v.vence_en, 'DD/MM/YYYY')),
    format('/cumplimiento?tab=vencimientos&org=%s', v.org_id),
    format('vencimiento:%s:vencido', v.id),
    v.id::text
  from public.vencimientos v
  join public.organizaciones o on o.id = v.org_id and o.tipo_servicio = 'consultoria'
  where v.responsable_id is not null
    and v.estado in ('vencido','en_tramite')
    and v.vence_en < v_hoy
    and public.quiere_aviso(v.responsable_id, 'obligacion_proxima')
  on conflict do nothing;

  -- ── Lo que la ruta tiene que empujar ──────────────────────────────────────
  return query
    select n.usuario_id, n.categoria, n.titulo, n.cuerpo, n.enlace
      from public.notificaciones n
     where n.creado_en >= now() - interval '5 minutes'
       and n.leida_en is null
       -- Un aviso escrito justo antes de que la empresa pasara a plataforma.
       and not exists (select 1 from public.organizaciones o
                        where o.id = n.org_id and o.tipo_servicio = 'plataforma');
end
$$;


-- ═══════════════════════════ D · Que Summit no se autorice solo ══

-- Corre para todos, `service_role` incluido. Una empresa de plataforma admite desde
-- la app una sola escritura: su PRIMER administrador, puesto por un socio.
create or replace function public.proteger_asignacion_de_plataforma()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_orgs uuid[];
begin
  if public.es_conexion_directa() then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if tg_op <> 'INSERT' then v_orgs := array[old.org_id]; end if;
  if tg_op <> 'DELETE' then v_orgs := v_orgs || new.org_id; end if;

  -- ⚠️ El bloqueo pone en fila a dos altas simultáneas, y a un alta con el cambio de
  -- tipo: la segunda espera y vuelve a leer.
  perform 1 from public.organizaciones o where o.id = any (v_orgs) order by o.id for no key update;

  if not exists (select 1 from public.organizaciones o
                  where o.id = any (v_orgs) and o.tipo_servicio = 'plataforma') then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    raise exception 'En una empresa de plataforma, Summit no quita asignaciones' using errcode = '42501';
  end if;

  if tg_op = 'UPDATE' and new.usuario_id = old.usuario_id and new.org_id = old.org_id then
    -- `sellar_papel_de_cliente()` baja el papel de quien pasa a cliente. Aquí el papel
    -- no abre nada, y sin esta salida no se le podría cambiar el rol.
    if new.papel = 'lectura'
       and new.rol_cliente is not distinct from old.rol_cliente
       and new.contacto_id is not distinct from old.contacto_id then
      return new;
    end if;
  end if;

  if new.rol_cliente = 'administrador'
     and public.es_socio()
     and (tg_op = 'INSERT' or (new.usuario_id = old.usuario_id and new.org_id = old.org_id)) then
    -- «Nunca» incluye al que ya no está: por eso también se busca en la bitácora.
    if exists (select 1 from public.usuarios_organizaciones uo
                where uo.org_id = new.org_id and uo.rol_cliente = 'administrador')
       or exists (select 1 from public.audit_logs l
                   where l.org_id = new.org_id
                     and l.tabla  = 'usuarios_organizaciones'
                     and l.despues ->> 'rol_cliente' = 'administrador') then
      raise exception 'Esta empresa ya tuvo administrador: Summit no nombra otro' using errcode = '42501';
    end if;
    return new;
  end if;

  raise exception 'En una empresa de plataforma, Summit sólo nombra al primer administrador'
    using errcode = '42501';
end
$$;

-- ⚠️ El nombre importa: va después de `usuarios_organizaciones_cliente`, para que
-- todas las altas bloqueen en el mismo orden (primero la persona, luego la empresa).
create trigger usuarios_organizaciones_plataforma
  before insert or update or delete on public.usuarios_organizaciones
  for each row execute function public.proteger_asignacion_de_plataforma();

create or replace function public.asignar_primer_administrador(p_org uuid, p_cuenta uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.es_socio() then
    raise exception 'Sólo un socio nombra al primer administrador' using errcode = '42501';
  end if;

  if not exists (select 1 from public.organizaciones o
                  where o.id = p_org and o.es_demo = public.soy_dev() and o.tipo_servicio = 'plataforma') then
    raise exception 'Esa empresa no existe o no es de plataforma' using errcode = '23514';
  end if;

  if not exists (select 1 from public.usuarios u
                  where u.id = p_cuenta and u.activo and u.rol = 'cliente' and u.es_dev = public.soy_dev()) then
    raise exception 'El administrador tiene que ser una cuenta activa con rol «cliente»' using errcode = '23514';
  end if;

  -- El «nunca tuvo» lo decide el trigger, con la empresa ya bloqueada. El `on conflict`
  -- es para quien ya estaba asignado, por ejemplo como responsable, antes del cambio de tipo.
  insert into public.usuarios_organizaciones (usuario_id, org_id, papel, rol_cliente, creado_por)
  values (p_cuenta, p_org, 'lectura', 'administrador', auth.uid())
  on conflict (usuario_id, org_id) do update set rol_cliente = 'administrador';
end
$$;

create or replace function public.soporte_solicitar(p_org uuid, p_persona uuid, p_motivo text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_id uuid;
begin
  if not public.es_socio() then
    raise exception 'Sólo un socio pide soporte' using errcode = '42501';
  end if;

  if not exists (select 1 from public.organizaciones o
                  where o.id = p_org and o.es_demo = public.soy_dev() and o.tipo_servicio = 'plataforma') then
    raise exception 'Esa empresa no existe o no es de plataforma' using errcode = '23514';
  end if;

  if not exists (select 1 from public.usuarios u
                  where u.id = p_persona and u.activo and u.rol <> 'cliente' and u.es_dev = public.soy_dev()) then
    raise exception 'El soporte es para una persona activa de Summit' using errcode = '23514';
  end if;

  if not public.tiene_segundo_factor(p_persona, now()) then
    raise exception 'Esa persona todavía no activa su segundo factor: que lo active y se pide de nuevo'
      using errcode = '23514';
  end if;

  -- ⚠️ El bloqueo pone en fila la solicitud con la baja del último administrador.
  perform 1 from public.organizaciones o where o.id = p_org for share;
  if not public.tiene_administrador_activo(p_org) then
    raise exception 'Esa empresa no tiene un administrador activo que pueda autorizarlo' using errcode = '23514';
  end if;

  if coalesce(btrim(p_motivo), '') = '' then
    raise exception 'Falta el motivo del soporte' using errcode = '23514';
  end if;

  insert into public.soportes_autorizados (org_id, persona_id, motivo, solicitado_por)
  values (p_org, p_persona, btrim(p_motivo), auth.uid())
  returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'Ya hay una solicitud pendiente para esa persona en esa empresa' using errcode = '23505';
end
$$;

-- Los datos guardados al pedir, no los del momento: así no los cambia nadie después.
create or replace function public.cliente_soportes()
returns table (id uuid, persona text, persona_correo text, solicitante text, solicitante_correo text, motivo text, estado text, solicitado_en timestamptz,
               respondido_en timestamptz, vence_en timestamptz, revocado_en timestamptz)
language sql stable security definer set search_path = public
as $$
  select s.id, s.persona_nombre, s.persona_correo, s.solicitante_nombre, s.solicitante_correo, s.motivo, s.estado, s.solicitado_en, s.respondido_en, s.vence_en, s.revocado_en
    from public.acceso_de_cliente() acc
    join public.soportes_autorizados s on s.org_id = acc.org_id
   where not acc.falta_segundo_factor
     and acc.rol_cliente = 'administrador'
   order by s.solicitado_en desc
$$;

-- INTERNA. La empresa de quien responde, o el rechazo.
create or replace function public.empresa_que_administro()
returns uuid
language plpgsql stable security definer set search_path = public
as $$
declare
  v_org uuid;
begin
  select acc.org_id into v_org
    from public.acceso_de_cliente() acc
   where acc.rol_cliente = 'administrador' and not acc.falta_segundo_factor;
  if v_org is null then
    raise exception 'Sólo el administrador de la empresa, con su segundo factor, decide sobre el soporte'
      using errcode = '42501';
  end if;
  return v_org;
end
$$;

create or replace function public.cliente_responder_soporte(p_id uuid, p_autoriza boolean)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_org     uuid := public.empresa_que_administro();
  v_persona uuid;
  v_activa  boolean;
begin
  if p_autoriza is null then
    raise exception 'Falta decir si se autoriza' using errcode = '23514';
  end if;

  select s.persona_id into v_persona from public.soportes_autorizados s where s.id = p_id and s.org_id = v_org;

  -- ⚠️ Primero la persona y luego la solicitud, en el mismo orden que una baja.
  select u.activo and u.rol <> 'cliente' and o.es_demo = u.es_dev into v_activa
    from public.usuarios u, public.organizaciones o
   where u.id = v_persona and o.id = v_org
     for share of u;

  if p_autoriza and not v_activa then
    raise exception 'Esa persona ya no trabaja en Summit: no se puede autorizar' using errcode = '23514';
  end if;

  if p_autoriza and v_persona is not null and not public.tiene_segundo_factor(v_persona, now()) then
    raise exception 'Esa persona no tiene activo su segundo factor: no se puede autorizar' using errcode = '23514';
  end if;

  -- Lo que el administrador comprobó fue el correo guardado: tiene que seguir siendo el suyo.
  if p_autoriza and exists (
    select 1 from public.soportes_autorizados s join auth.users a on a.id = s.persona_id
     where s.id = p_id and s.org_id = v_org and s.estado = 'pendiente'
       and a.email is distinct from s.persona_correo
  ) then
    raise exception 'El correo de acceso de esa persona cambió desde que se pidió: rechaza esta solicitud y pide que Summit la haga de nuevo'
      using errcode = '23514';
  end if;

  update public.soportes_autorizados
     set estado = case when p_autoriza then 'autorizado' else 'rechazado' end
   where id = p_id and org_id = v_org and estado = 'pendiente';
  -- El mismo texto si es de otra empresa: no se dice que existe.
  if not found then
    raise exception 'Esa solicitud no existe o ya se respondió' using errcode = '23514';
  end if;
end
$$;

-- Revoca también cualquier otro soporte vigente de la misma persona: quien revoca
-- espera que deje de entrar, no que siga por una autorización anterior.
create or replace function public.cliente_revocar_soporte(p_id uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_org uuid := public.empresa_que_administro();
begin
  update public.soportes_autorizados s
     set estado = 'revocado'
   where s.org_id = v_org
     and s.estado = 'autorizado'
     and s.vence_en > now()
     and s.persona_id = (select x.persona_id from public.soportes_autorizados x
                          where x.id = p_id and x.org_id = v_org and x.estado = 'autorizado' and x.vence_en > now());
  if not found then
    raise exception 'Ese soporte no existe o ya no está vigente' using errcode = '23514';
  end if;
end
$$;


-- ═══════════════════════════════════════ E · Huecos heredados de T33 ══

-- `cambios_sgc.accion_origen_id`, de la misma empresa. Las filas viejas no se
-- revisan: `supabase/pruebas/f06_b1/revisar_accion_origen.sql` las encuentra.
create or replace function public.validar_accion_origen()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_org uuid;
begin
  if tg_table_name = 'acciones' then
    if exists (select 1 from public.cambios_sgc c where c.accion_origen_id = new.id and c.org_id <> new.org_id) then
      raise exception 'De esta acción salió un cambio del SGC: no pasa a otra organización' using errcode = '23514';
    end if;
    return null;
  end if;

  if new.accion_origen_id is null
     or (tg_op = 'UPDATE' and new.accion_origen_id is not distinct from old.accion_origen_id
                          and new.org_id = old.org_id) then
    return new;
  end if;

  select a.org_id into v_org from public.acciones a where a.id = new.accion_origen_id for share;
  if v_org is distinct from new.org_id then
    raise exception 'Esa acción de origen no pertenece a esta organización' using errcode = '23514';
  end if;
  return new;
end
$$;

create trigger cambios_sgc_accion_origen
  before insert or update on public.cambios_sgc
  for each row execute function public.validar_accion_origen();

-- La otra punta: una acción cambia de empresa si se le cambia el hallazgo del que cuelga.
create trigger acciones_vigilar_origen
  after update on public.acciones
  for each row when (old.org_id is distinct from new.org_id)
  execute function public.validar_accion_origen();

-- Lo mismo para las salidas de un hallazgo y de una queja. Sin esto, una empresa apunta
-- al cambio o plan de otra.
create or replace function public.validar_salidas_de_mejora()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  n     jsonb := to_jsonb(new);
  a     jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) end;
  v_col text;
  v_org uuid;
begin
  foreach v_col in array array['hallazgo_id','cambio_sgc_id','plan_mejora_id'] loop
    -- Lo que no cambia no se revisa: una fila vieja cruzada se tiene que poder editar.
    continue when n ->> v_col is null
               or (tg_op = 'UPDATE' and n ->> v_col = a ->> v_col and new.org_id = old.org_id);

    case v_col
      when 'hallazgo_id'   then select x.org_id into v_org from public.hallazgos x     where x.id = (n ->> v_col)::uuid for share;
      when 'cambio_sgc_id' then select x.org_id into v_org from public.cambios_sgc x   where x.id = (n ->> v_col)::uuid for share;
      else                      select x.org_id into v_org from public.planes_mejora x where x.id = (n ->> v_col)::uuid for share;
    end case;
    if v_org is distinct from new.org_id then
      raise exception '% no pertenece a esta organización',
        case v_col when 'hallazgo_id' then 'Ese hallazgo' when 'cambio_sgc_id' then 'Ese cambio del SGC' else 'Ese plan de mejora' end
        using errcode = '23514';
    end if;
  end loop;
  return new;
end
$$;

-- ⚠️ El nombre importa: va después de `hallazgos_org`, que es quien pone la `org_id`.
create trigger hallazgos_valida_salidas
  before insert or update on public.hallazgos
  for each row execute function public.validar_salidas_de_mejora();
create trigger quejas_valida_salidas
  before insert or update on public.quejas
  for each row execute function public.validar_salidas_de_mejora();

-- La otra punta: lo apuntado tampoco se muda a otra empresa.
create or replace function public.vigilar_mudanza_de_salida()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if exists (select 1 from public.quejas q
              where q.org_id <> new.org_id
                and case tg_table_name when 'hallazgos'   then q.hallazgo_id
                                       when 'cambios_sgc' then q.cambio_sgc_id
                                       else q.plan_mejora_id end = new.id)
     or (tg_table_name = 'cambios_sgc'
         and exists (select 1 from public.hallazgos h where h.cambio_sgc_id = new.id and h.org_id <> new.org_id)) then
    raise exception 'Una queja o un hallazgo de esta organización apunta aquí: no pasa a otra' using errcode = '23514';
  end if;
  return null;
end
$$;

create trigger hallazgos_vigilar_mudanza
  after update on public.hallazgos
  for each row when (old.org_id is distinct from new.org_id) execute function public.vigilar_mudanza_de_salida();
create trigger cambios_sgc_vigilar_mudanza
  after update on public.cambios_sgc
  for each row when (old.org_id is distinct from new.org_id) execute function public.vigilar_mudanza_de_salida();
create trigger planes_mejora_vigilar_mudanza
  after update on public.planes_mejora
  for each row when (old.org_id is distinct from new.org_id) execute function public.vigilar_mudanza_de_salida();

create index cambios_sgc_accion_origen_idx on public.cambios_sgc (accion_origen_id) where accion_origen_id is not null;
create index hallazgos_cambio_idx on public.hallazgos (cambio_sgc_id) where cambio_sgc_id is not null;
create index quejas_cambio_idx on public.quejas (cambio_sgc_id)  where cambio_sgc_id  is not null;
create index quejas_plan_idx   on public.quejas (plan_mejora_id) where plan_mejora_id is not null;

-- La de T33, más las quejas: una puede apuntar a la vez a un hallazgo y al cambio o
-- plan que provocó.
--   · `union`, no `union all`: descarta lo ya visitado, y por eso un ciclo termina.
--   · Un hallazgo o una queja cuentan sólo si son de la misma empresa: lo que otra
--     empresa apunte hacia aquí no cambia lo que se enseña.
--   · Una acción de origen ajena (fila vieja cruzada) oculta la acción, y ahí se deja de
--     subir: lo que haya en la otra empresa tampoco influye.
create or replace function public.cliente_acciones()
returns table(id uuid, folio text, descripcion text, estado text, fecha_compromiso date, avance_pct integer)
language sql
stable security definer
set search_path = public
as $$
  with recursive suyas as (
    select a.id, a.hallazgo_id, a.cambio_sgc_id, a.plan_mejora_id, acc.org_id
      from public.acceso_de_cliente() acc
      join public.acciones a on a.org_id = acc.org_id
     where not acc.falta_segundo_factor
       and (acc.rol_cliente in ('administrador','responsable')
            or (acc.rol_cliente = 'colaborador'
                and (a.responsable_id = auth.uid() or a.responsable_contacto_id = acc.contacto_id)))
  ),
  cadena (accion_id, org_id, hallazgo_id, cambio_sgc_id, plan_mejora_id, ajena) as (
    select s.id, s.org_id, s.hallazgo_id, s.cambio_sgc_id, s.plan_mejora_id, false from suyas s
    union
    select k.accion_id, k.org_id, origen.hallazgo_id, origen.cambio_sgc_id, origen.plan_mejora_id, origen.org_id <> k.org_id
      from cadena k
      join public.cambios_sgc c   on c.id = k.cambio_sgc_id
      join public.acciones origen on origen.id = c.accion_origen_id
     where not k.ajena
  ),
  -- Los hallazgos de cada eslabón: el de la acción, los que pidieron el cambio y los
  -- de las quejas que dieron origen al cambio o al plan.
  de_donde_viene (accion_id, hallazgo_id) as (
    select k.accion_id, k.hallazgo_id from cadena k where k.hallazgo_id is not null
    union
    select k.accion_id, h.id
      from cadena k join public.hallazgos h on h.cambio_sgc_id = k.cambio_sgc_id and h.org_id = k.org_id
    union
    select k.accion_id, q.hallazgo_id
      from cadena k join public.quejas q on q.cambio_sgc_id = k.cambio_sgc_id and q.org_id = k.org_id
     where q.hallazgo_id is not null
    union
    select k.accion_id, q.hallazgo_id
      from cadena k join public.quejas q on q.plan_mejora_id = k.plan_mejora_id and q.org_id = k.org_id
     where q.hallazgo_id is not null
  )
  select a.id, coalesce(a.folio_cliente, a.folio), a.descripcion, a.estado, a.fecha_compromiso, a.avance_pct
    from suyas s
    join public.acciones a on a.id = s.id
   where s.id not in (select k.accion_id from cadena k where k.ajena)
     and s.id not in (
           select d.accion_id
             from de_donde_viene d
            where d.hallazgo_id not in (select public.hallazgos_para_cliente(x.org_id)
                                          from (select distinct org_id from suyas) x))
   order by a.fecha_compromiso, a.folio
$$;


-- ════════════════════════════════════════════════════ Permisos ══

-- La tabla sólo se lee: ni `service_role` la escribe. El `revoke` va primero porque
-- Supabase puede conceder todo por defecto.
revoke all on public.soportes_autorizados from public, anon, authenticated, service_role;
grant select on public.soportes_autorizados to authenticated, service_role;

-- Las que llaman las políticas.
revoke all on function public.cuest_organizaciones(), public.organizaciones_de_storage(), public.cuest_bitacora_visible(uuid, text, jsonb),
                       public.aviso_permitido(uuid, boolean) from public, anon;
grant execute on function public.cuest_organizaciones(), public.organizaciones_de_storage(), public.cuest_bitacora_visible(uuid, text, jsonb),
                          public.aviso_permitido(uuid, boolean) to authenticated, service_role;

-- Internas y de trigger: nadie.
revoke all on function
  public.es_conexion_directa(), public.empresa_que_administro(), public.proteger_tipo_de_empresa(),
  public.sellar_soporte(), public.revocar_soporte_por_baja(),
  public.revocar_soporte_sin_administrador(), public.tiene_administrador_activo(uuid),
  public.tiene_segundo_factor(uuid, timestamptz), public.tengo_soporte(uuid),
  public.proteger_asignacion_de_plataforma(), public.validar_accion_origen(),
  public.validar_salidas_de_mejora(), public.vigilar_mudanza_de_salida()
from public, anon, authenticated, service_role;

-- Las que llama la app, siempre con la sesión de una persona.
revoke all on function
  public.asignar_primer_administrador(uuid, uuid), public.soporte_solicitar(uuid, uuid, text),
  public.cliente_soportes(), public.cliente_responder_soporte(uuid, boolean), public.cliente_revocar_soporte(uuid)
from public, anon, authenticated, service_role;
grant execute on function
  public.asignar_primer_administrador(uuid, uuid), public.soporte_solicitar(uuid, uuid, text),
  public.cliente_soportes(), public.cliente_responder_soporte(uuid, boolean), public.cliente_revocar_soporte(uuid)
to authenticated;
