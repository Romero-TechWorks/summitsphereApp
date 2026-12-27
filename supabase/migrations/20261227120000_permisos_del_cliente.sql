-- ============================================================================
-- F06·B1 · Permisos por rol y lista blanca del cliente (T33)  ·  MIGRACIÓN 24
--
-- **La decisión: el cliente NO lee tablas, lee funciones.** `mis_organizaciones()`
-- y `puedo_editar_org()` dejan de responderle a una cuenta `cliente`, así que
-- ninguna política de dominio le enseña una fila, y **una tabla nueva nace
-- cerrada para él**. Lo que sí ve sale de las funciones `cliente_*` del final,
-- con las columnas escritas una por una.
--
-- ⚠️ No añadas `or soy_cliente()` a una política para «abrirle» una tabla: con la
-- fila se va todo lo interno (montos, notas, evidencia). Se añade una columna a su
-- función, o una función nueva.
--
-- De paso cierra otro hueco: `mis_organizaciones()` no miraba `activo`, y a una
-- cuenta dada de baja le seguía respondiendo mientras su token viviera.
--
-- Para el personal ACTIVO de la firma nada cambia, y se comprueba comparando
-- antes y después: `supabase/pruebas/f06_b1/correr.sh`.
-- ============================================================================


-- ════════════════════════════════════════════════════ A · Cerrar ══

-- ─── A.1 · Quién es personal de la firma ───────────────────────────────────
create or replace function public.soy_interno()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.usuarios
     where id = auth.uid() and activo and rol <> 'cliente'
  )
$$;

comment on function public.soy_interno() is
  'Cuenta activa y con rol distinto de cliente. La exigen mis_organizaciones(), puedo_editar_org() y los catálogos sin org_id. [F06·B1]';

-- Cualquier rol, con tal de que la cuenta siga viva.
create or replace function public.mi_cuenta_activa()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.usuarios where id = auth.uid() and activo)
$$;

create or replace function public.mis_organizaciones()
returns setof uuid
language sql stable security definer set search_path = public
as $$
  select o.id
    from public.organizaciones o
   where public.soy_interno()
     and o.es_demo = public.soy_dev()
     and (
       public.es_socio()
       or exists (
         select 1
           from public.usuarios_organizaciones uo
          where uo.usuario_id = auth.uid()
            and uo.org_id     = o.id
       )
     )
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

create or replace function public.cuest_soy_lector_gr1(p_org uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.soy_interno()
     and exists (
       select 1
         from public.cuest_lectores_gr1 l
         join public.organizaciones o on o.id = l.org_id
        where l.org_id     = p_org
          and l.usuario_id = auth.uid()
          and o.es_demo    = public.soy_dev()
     )
$$;

-- ─── A.2 · Lo que no pasaba por esas funciones ─────────────────────────────
--
-- ⚠️ `(select …)` a propósito: se evalúa una vez por consulta, no por fila.
drop policy config_firma_select on public.config_firma;
create policy config_firma_select on public.config_firma for select to authenticated
  using ((select public.soy_interno()));

drop policy cuest_definiciones_select on public.cuest_definiciones;
create policy cuest_definiciones_select on public.cuest_definiciones for select to authenticated
  using ((select public.soy_interno()));

drop policy normas_select on public.normas;
create policy normas_select on public.normas for select to authenticated
  using ((select public.soy_interno()) and es_demo = public.soy_dev());

drop policy norma_clausulas_select on public.norma_clausulas;
create policy norma_clausulas_select on public.norma_clausulas for select to authenticated
  using ((select public.soy_interno()) and es_demo = public.soy_dev());

drop policy noms_select on public.noms;
create policy noms_select on public.noms for select to authenticated
  using ((select public.soy_interno()) and es_demo = public.soy_dev());

drop policy nom_requisitos_select on public.nom_requisitos;
create policy nom_requisitos_select on public.nom_requisitos for select to authenticated
  using ((select public.soy_interno()) and es_demo = public.soy_dev());

drop policy obligacion_tipos_select on public.obligacion_tipos;
create policy obligacion_tipos_select on public.obligacion_tipos for select to authenticated
  using ((select public.soy_interno()) and es_demo = public.soy_dev());

drop policy cursos_select on public.cursos;
create policy cursos_select on public.cursos for select to authenticated
  using ((select public.soy_interno()) and es_demo = public.soy_dev());

drop policy proveedores_capacitacion_select on public.proveedores_capacitacion;
create policy proveedores_capacitacion_select on public.proveedores_capacitacion for select to authenticated
  using ((select public.soy_interno()) and es_demo = public.soy_dev());

-- Los avisos llevan dentro texto del expediente (la descripción de una acción):
-- una cuenta de baja tampoco los lee.
drop policy notificaciones_select on public.notificaciones;
create policy notificaciones_select on public.notificaciones for select to authenticated
  using (usuario_id = auth.uid() and (select public.mi_cuenta_activa()));

drop policy notificaciones_update on public.notificaciones;
create policy notificaciones_update on public.notificaciones for update to authenticated
  using      (usuario_id = auth.uid() and (select public.mi_cuenta_activa()))
  with check (usuario_id = auth.uid() and (select public.mi_cuenta_activa()));

-- ─── A.3 · El rol dentro de la empresa ─────────────────────────────────────
alter table public.usuarios_organizaciones
  add column rol_cliente text
    constraint usuarios_organizaciones_rol_cliente_check
    check (rol_cliente in ('administrador','responsable','colaborador',
                           'dueno_proceso','auditor_interno','auditor_externo')),
  add column contacto_id uuid references public.contactos(id) on delete set null;

comment on column public.usuarios_organizaciones.rol_cliente is
  'Rol de una cuenta `cliente` en su empresa. Dan acceso administrador, responsable y colaborador; los demás, en la Fase 09. Sin él, no ve nada. [F06·B1]';
comment on column public.usuarios_organizaciones.contacto_id is
  'Qué contacto de la empresa es esta persona: por él se reconocen «sus» acciones. [F06·B1]';

create index usuarios_organizaciones_contacto_idx
  on public.usuarios_organizaciones (contacto_id) where contacto_id is not null;

create unique index usuarios_organizaciones_una_empresa_idx
  on public.usuarios_organizaciones (usuario_id) where rol_cliente is not null;

-- Las cuentas `cliente` que ya estuvieran asignadas con un papel que edita.
update public.usuarios_organizaciones uo
   set papel = 'lectura'
  from public.usuarios u
 where u.id = uo.usuario_id
   and u.rol = 'cliente'
   and uo.papel <> 'lectura';

-- ─── A.4 · Candados de la asignación ───────────────────────────────────────
--
-- Corren para todos, `service_role` incluido: /api/users usa esa llave.
create or replace function public.validar_asignacion_de_cliente()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_rol text;
begin
  -- ⚠️ El bloqueo es lo que hace cierto el candado con dos sesiones a la vez:
  -- sin él, una enciende `rol_cliente` mientras la otra asciende la cuenta.
  select u.rol into v_rol
    from public.usuarios u
   where u.id = new.usuario_id
     for no key update;

  if v_rol is distinct from 'cliente' then
    if new.rol_cliente is not null then
      raise exception 'El rol dentro de la empresa sólo se da a cuentas con rol «cliente»'
        using errcode = '23514';
    end if;
    return new;
  end if;

  -- El `papel` es del personal de la firma. En un cliente no abre nada, y se
  -- sella para que tampoco lo aparente.
  new.papel := 'lectura';

  -- ⚠️ Sólo cuando se asigna o se enciende: una cuenta que ya tuviera dos
  -- empresas se tiene que poder corregir.
  if (tg_op = 'INSERT'
      or new.usuario_id is distinct from old.usuario_id
      or new.org_id     is distinct from old.org_id
      or (new.rol_cliente is not null and old.rol_cliente is null))
     and exists (
       select 1 from public.usuarios_organizaciones uo
        where uo.usuario_id = new.usuario_id
          and uo.org_id    <> new.org_id
          and (tg_op = 'INSERT' or uo.org_id <> old.org_id)
     ) then
    raise exception 'Una persona del cliente pertenece a una sola empresa: quítale antes la otra asignación'
      using errcode = '23514';
  end if;

  return new;
end
$$;

create trigger usuarios_organizaciones_cliente
  before insert or update on public.usuarios_organizaciones
  for each row execute function public.validar_asignacion_de_cliente();

-- La misma guarda de las demás tablas: mira `contacto_id` contra `org_id`.
create trigger usuarios_organizaciones_valida
  before insert or update on public.usuarios_organizaciones
  for each row execute function public.validar_referencia_de_la_org();

create or replace function public.impedir_ascenso_de_cliente()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if exists (select 1 from public.usuarios_organizaciones
              where usuario_id = new.id and rol_cliente is not null) then
    raise exception 'Esta cuenta es de una persona del cliente y tiene un rol en su empresa: quítale esa asignación antes de hacerla personal de la firma'
      using errcode = '23514';
  end if;
  return new;
end
$$;

-- ⚠️ El nombre importa: va DESPUÉS de `usuarios_proteger_rol` en orden alfabético,
-- para que quien no es socio reciba «sólo un socio…» y no este motivo.
create trigger usuarios_vigilar_ascenso
  before update on public.usuarios
  for each row
  when (old.rol = 'cliente' and new.rol <> 'cliente')
  execute function public.impedir_ascenso_de_cliente();

-- Y al revés: quien pasa a `cliente` pierde el papel con el que editaba.
create or replace function public.sellar_papel_de_cliente()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  update public.usuarios_organizaciones
     set papel = 'lectura'
   where usuario_id = new.id and papel <> 'lectura';
  return null;
end
$$;

create trigger usuarios_sellar_papel
  after update on public.usuarios
  for each row
  when (new.rol = 'cliente' and old.rol <> 'cliente')
  execute function public.sellar_papel_de_cliente();

-- ─── A.5 · La fila propia y los avisos ─────────────────────────────────────
--
-- Que un cliente lea sólo SU fila ya sale de `usuarios_select`: la rama de
-- compañeros cuelga de `mis_organizaciones()`, que a él no le devuelve nada.
create or replace function public.proteger_rol_usuario()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_rol_jwt text := coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '');
begin
  -- 'authenticated' es una persona con sesión. El `service_role` (el alta de
  -- usuarios de /api/users) y las conexiones directas sin JWT (migraciones,
  -- respaldos) pasan.
  if v_rol_jwt <> 'authenticated' then
    return new;
  end if;

  if new.rol    is distinct from old.rol
  or new.activo is distinct from old.activo
  or new.es_dev is distinct from old.es_dev then
    if not public.es_socio() then
      raise exception 'Sólo un socio puede cambiar el rol o el estado de un usuario'
        using errcode = '42501';
    end if;

    if public.soy_dev() and (
         new.es_dev is distinct from old.es_dev
      or not old.es_dev
    ) then
      raise exception 'Una cuenta de pruebas sólo administra cuentas de pruebas, y nunca la marca de pruebas'
        using errcode = '42501';
    end if;
  end if;

  -- El correo es con lo que la firma lo identifica, y las certificaciones se
  -- imprimen en los informes: ninguna la escribe un cliente (ni una cuenta de baja).
  if (new.correo          is distinct from old.correo
   or new.certificaciones is distinct from old.certificaciones)
  and not public.soy_interno() then
    raise exception 'Tu correo y tus certificaciones los cambia la firma'
      using errcode = '42501';
  end if;

  return new;
end
$$;

-- `correr_avisos_programados()` avisa a los asignados y a los responsables: sin
-- esto, a un cliente le llegaría texto interno al teléfono.
create or replace function public.quiere_aviso(p_usuario uuid, p_categoria text)
returns boolean
language sql stable security definer set search_path = public
as $$
  -- Ausente = encendido. Inactivo, `cliente` o inexistente = no.
  select coalesce(
    (select coalesce((u.preferencias_aviso ->> p_categoria)::boolean, true)
       from public.usuarios u
      where u.id = p_usuario and u.activo and u.rol <> 'cliente'),
    false
  )
$$;


-- ═══════════════════════════════════════ B · Lista blanca de lectura ══
--
-- Reglas de toda función `cliente_*`:
--   · sin parámetro de empresa: sale de la sesión, por `acceso_de_cliente()`;
--   · columnas escritas una por una, nunca `select *`;
--   · `not falta_segundo_factor` en todas menos en `cliente_mi_acceso()`;
--   · `revoke` a todos y `grant` sólo a `authenticated`, al final del archivo.

-- INTERNA: nadie la ejecuta desde fuera. Cero filas = sin acceso.
create or replace function public.acceso_de_cliente()
returns table (org_id uuid, rol_cliente text, contacto_id uuid, falta_segundo_factor boolean)
language sql stable security definer set search_path = public
as $$
  select uo.org_id,
         uo.rol_cliente,
         uo.contacto_id,
         uo.rol_cliente = 'administrador'
           and coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal', '') <> 'aal2'
    from public.usuarios u
    join public.usuarios_organizaciones uo on uo.usuario_id = u.id
    join public.organizaciones o           on o.id = uo.org_id
   where u.id = auth.uid()
     and u.activo
     and u.rol = 'cliente'
     and uo.rol_cliente in ('administrador','responsable','colaborador')
     and o.es_demo = public.soy_dev()
$$;

-- INTERNA: qué hallazgos se enseñan. La comparten hallazgos y acciones, para que
-- no se separen.
create or replace function public.hallazgos_para_cliente(p_org uuid)
returns setof uuid
language sql stable security definer set search_path = public
as $$
  select h.id
    from public.hallazgos h
    left join public.auditorias a on a.id = h.auditoria_id
   where h.org_id = p_org
     and h.estado <> 'anulado'
     and (h.auditoria_id is null or a.informe_emitido_en is not null)
$$;

create or replace function public.cliente_mi_acceso()
returns table (empresa text, rol_cliente text, falta_segundo_factor boolean)
language sql stable security definer set search_path = public
as $$
  select coalesce(nullif(btrim(o.nombre_comercial), ''), o.razon_social),
         acc.rol_cliente,
         acc.falta_segundo_factor
    from public.acceso_de_cliente() acc
    join public.organizaciones o on o.id = acc.org_id
$$;

-- ⚠️ Cuenta las cláusulas auditables del ALCANCE, no las filas de `requisitos`:
-- una cláusula sin evaluar no tiene fila y vale `no_iniciado`, igual que en
-- `PanelRequisitos.tsx`. Contando filas, 3 evaluadas de 40 saldrían como 100 %.
create or replace function public.cliente_avance()
returns table (norma text, nombre text, total int, no_iniciado int, documentado int,
               implementado int, evidenciado int, no_aplica int)
language sql stable security definer set search_path = public
as $$
  select n.clave,
         n.nombre,
         count(*)::int,
         count(*) filter (where coalesce(r.estado, 'no_iniciado') = 'no_iniciado')::int,
         count(*) filter (where r.estado = 'documentado')::int,
         count(*) filter (where r.estado = 'implementado')::int,
         count(*) filter (where r.estado = 'evidenciado')::int,
         count(*) filter (where r.estado = 'no_aplica')::int
    from public.acceso_de_cliente() acc
    -- Una propuesta sin firmar y un proyecto cancelado no son avance.
    join public.proyectos p        on p.org_id = acc.org_id and p.estado in ('activo','pausado','cerrado')
    join public.proyecto_normas pn on pn.proyecto_id = p.id
    join public.normas n           on n.id = pn.norma_id
    join public.norma_clausulas c  on c.norma_id = n.id and c.auditable and c.activa
    left join public.requisitos r  on r.proyecto_id = p.id and r.clausula_id = c.id
   where not acc.falta_segundo_factor
     and acc.rol_cliente in ('administrador','responsable')
   group by n.id, n.clave, n.nombre
   order by n.nombre
$$;

create or replace function public.cliente_hallazgos()
returns table (id uuid, folio text, tipo text, descripcion text, fecha_compromiso date, abierto boolean)
language sql stable security definer set search_path = public
as $$
  select h.id, h.folio, h.tipo, h.descripcion, h.fecha_compromiso, h.estado <> 'cerrado'
    from public.acceso_de_cliente() acc
    join public.hallazgos h on h.org_id = acc.org_id
   where not acc.falta_segundo_factor
     and acc.rol_cliente in ('administrador','responsable')
     and h.id in (select public.hallazgos_para_cliente(acc.org_id))
   order by h.fecha_compromiso nulls last, h.folio
$$;

-- ⚠️ Una acción puede venir de un hallazgo por un camino largo: cuelga de un cambio
-- del SGC, que salió de otra acción, que cuelga de otro cambio… Se sube TODA la
-- cadena, y basta un hallazgo que no se enseña para que la acción no salga.
--   · `union`, no `union all`: descarta lo ya visitado, y por eso un ciclo termina.
--     No le agregues un contador de nivel: volvería distinta cada vuelta.
--   · La subida no filtra por empresa: la base no valida la de `accion_origen_id`, y
--     un hallazgo de otra empresa cuenta como uno que no se enseña.
create or replace function public.cliente_acciones()
returns table (id uuid, folio text, descripcion text, estado text, fecha_compromiso date, avance_pct int)
language sql stable security definer set search_path = public
as $$
  with recursive suyas as (
    select a.id, a.hallazgo_id, a.cambio_sgc_id, acc.org_id
      from public.acceso_de_cliente() acc
      join public.acciones a on a.org_id = acc.org_id
     where not acc.falta_segundo_factor
       and (acc.rol_cliente in ('administrador','responsable')
            or (acc.rol_cliente = 'colaborador'
                and (a.responsable_id = auth.uid() or a.responsable_contacto_id = acc.contacto_id)))
  ),
  cadena (accion_id, hallazgo_id, cambio_sgc_id) as (
    select s.id, s.hallazgo_id, s.cambio_sgc_id from suyas s
    union
    select k.accion_id, origen.hallazgo_id, origen.cambio_sgc_id
      from cadena k
      join public.cambios_sgc c   on c.id = k.cambio_sgc_id
      join public.acciones origen on origen.id = c.accion_origen_id
  ),
  -- Los hallazgos de cada eslabón: el de la acción y los que pidieron el cambio.
  de_donde_viene (accion_id, hallazgo_id) as (
    select k.accion_id, k.hallazgo_id from cadena k where k.hallazgo_id is not null
    union
    select k.accion_id, h.id from cadena k join public.hallazgos h on h.cambio_sgc_id = k.cambio_sgc_id
  )
  select a.id, coalesce(a.folio_cliente, a.folio), a.descripcion, a.estado, a.fecha_compromiso, a.avance_pct
    from suyas s
    join public.acciones a on a.id = s.id
   where s.id not in (
           select d.accion_id
             from de_donde_viene d
            where d.hallazgo_id not in (select public.hallazgos_para_cliente(x.org_id)
                                          from (select distinct org_id from suyas) x))
   order by a.fecha_compromiso, a.folio
$$;

-- El estado se recalcula contra la fecha, como `estadoVisible()` en la app: el
-- guardado lo pone al día el cron, y una corrida perdida diría «vigente».
create or replace function public.cliente_vencimientos()
returns table (id uuid, nombre text, sitio text, vence_en date, estado text)
language sql stable security definer set search_path = public
as $$
  select v.id, v.nombre, s.nombre, v.vence_en,
         case
           when v.estado not in ('vigente','por_vencer','vencido')         then v.estado
           when v.vence_en < hoy.d                                        then 'vencido'
           when v.vence_en - hoy.d <= public.dias_por_vencer()            then 'por_vencer'
           else 'vigente'
         end
    from public.acceso_de_cliente() acc
    cross join (select (now() at time zone 'America/Mexico_City')::date as d) hoy
    join public.vencimientos v on v.org_id = acc.org_id
    left join public.sitios s  on s.id = v.sitio_id and s.org_id = acc.org_id
   where not acc.falta_segundo_factor
     and acc.rol_cliente in ('administrador','responsable')
   order by v.vence_en, v.nombre
$$;

create or replace function public.cliente_semaforo_nom()
returns table (nom text, nombre text, total int, cumple int, parcial int, no_cumple int,
               en_proceso int, sin_evaluar int)
language sql stable security definer set search_path = public
as $$
  select n.clave,
         n.nombre,
         count(*)::int,
         count(*) filter (where o.estado_cumplimiento = 'cumple')::int,
         count(*) filter (where o.estado_cumplimiento = 'parcial')::int,
         count(*) filter (where o.estado_cumplimiento = 'no_cumple')::int,
         count(*) filter (where o.estado_cumplimiento = 'en_proceso')::int,
         count(*) filter (where o.estado_cumplimiento = 'sin_evaluar')::int
    from public.acceso_de_cliente() acc
    -- `aplica` en null es «sin decidir»: no se enseña.
    join public.obligaciones o on o.org_id = acc.org_id and o.aplica is true
    join public.noms n         on n.id = o.nom_id
   where not acc.falta_segundo_factor
     and acc.rol_cliente in ('administrador','responsable')
   group by n.id, n.clave, n.nombre
   order by n.clave
$$;

-- Sin canceladas ni sin fecha: no hay columna de estado que lo aclare, y en un
-- calendario se leerían como visitas que sí van a ocurrir.
create or replace function public.cliente_visitas()
returns table (id uuid, titulo text, tipo text, fecha_inicio date, fecha_fin date)
language sql stable security definer set search_path = public
as $$
  select a.id, a.titulo, a.tipo, a.fecha_inicio, a.fecha_fin
    from public.acceso_de_cliente() acc
    join public.auditorias a on a.org_id = acc.org_id
   where not acc.falta_segundo_factor
     and acc.rol_cliente in ('administrador','responsable')
     and a.estado <> 'cancelada'
     and a.fecha_inicio is not null
   order by a.fecha_inicio, a.titulo
$$;

-- ⚠️ `v.documento_id = d.id` además de la vigente: `version_vigente_id` es una FK
-- suelta, y sin eso podría apuntar a la versión de otro documento.
create or replace function public.cliente_documentos()
returns table (id uuid, codigo text, titulo text, tipo text, version text,
               fecha_aprobacion date, fecha_vigencia date)
language sql stable security definer set search_path = public
as $$
  select d.id, d.codigo, d.titulo, d.tipo, v.version, v.fecha_aprobacion, v.fecha_vigencia
    from public.acceso_de_cliente() acc
    join public.documentos d          on d.org_id = acc.org_id and d.estado = 'vigente'
    join public.documento_versiones v on v.id = d.version_vigente_id
                                     and v.documento_id = d.id
                                     and v.estado = 'aprobado'
   where not acc.falta_segundo_factor
     and acc.rol_cliente in ('administrador','responsable','colaborador')
   order by d.codigo
$$;

create or replace function public.cliente_informes()
returns table (auditoria_id uuid, folio text, titulo text, fecha_emision date)
language sql stable security definer set search_path = public
as $$
  select a.id, a.folio, a.titulo, (a.informe_emitido_en at time zone 'America/Mexico_City')::date
    from public.acceso_de_cliente() acc
    join public.auditorias a on a.org_id = acc.org_id
   where not acc.falta_segundo_factor
     and acc.rol_cliente in ('administrador','responsable')
     and a.informe_emitido_en is not null
   order by a.informe_emitido_en desc
$$;

-- «Pendiente» es lo mismo que en `estadoDc3()`: asistió, sin folio y sin
-- calificación reprobatoria (80 = UMBRAL_APROBACION).
create or replace function public.cliente_dc3_pendientes()
returns table (curso text, fecha date, pendientes int)
language sql stable security definer set search_path = public
as $$
  select c.nombre, s.fecha_inicio, count(*)::int
    from public.acceso_de_cliente() acc
    join public.sesiones s    on s.org_id = acc.org_id and s.estado = 'impartida'
    join public.cursos c      on c.id = s.curso_id
    join public.asistentes t  on t.sesion_id = s.id
   where not acc.falta_segundo_factor
     and acc.rol_cliente in ('administrador','responsable')
     and t.asistio
     and t.folio_dc3 is null
     and (t.calificacion is null or t.calificacion >= 80)
   group by s.id, c.nombre, s.fecha_inicio
   order by s.fecha_inicio, c.nombre
$$;


-- ════════════════════════════════════════════════════ Permisos ══
--
-- ⚠️ `revoke … from public` no basta: Supabase concede EXECUTE por defecto a
-- `anon`, `authenticated` y `service_role`, uno por uno.

-- Las que llaman las políticas.
revoke all on function public.soy_interno(), public.mi_cuenta_activa() from public, anon;
grant execute on function public.soy_interno(), public.mi_cuenta_activa() to authenticated, service_role;

-- Internas y de trigger: nadie.
revoke all on function
  public.acceso_de_cliente(),
  public.hallazgos_para_cliente(uuid),
  public.validar_asignacion_de_cliente(),
  public.impedir_ascenso_de_cliente(),
  public.sellar_papel_de_cliente()
from public, anon, authenticated, service_role;

-- Con el uuid de otra persona contestaba si su cuenta está activa y qué avisos
-- apagó. La app no la llama; sólo los dos crones, que corren como su dueño.
revoke all on function public.quiere_aviso(uuid, text) from public, anon, authenticated;

-- La lista blanca.
revoke all on function
  public.cliente_mi_acceso(), public.cliente_avance(), public.cliente_hallazgos(),
  public.cliente_acciones(), public.cliente_vencimientos(), public.cliente_semaforo_nom(),
  public.cliente_visitas(), public.cliente_documentos(), public.cliente_informes(),
  public.cliente_dc3_pendientes()
from public, anon, authenticated, service_role;
grant execute on function
  public.cliente_mi_acceso(), public.cliente_avance(), public.cliente_hallazgos(),
  public.cliente_acciones(), public.cliente_vencimientos(), public.cliente_semaforo_nom(),
  public.cliente_visitas(), public.cliente_documentos(), public.cliente_informes(),
  public.cliente_dc3_pendientes()
to authenticated;
