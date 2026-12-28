-- ============================================================================
-- F06·B1 · Bitácora completa y enlaces de la misma empresa (T35)  ·  MIGRACIÓN 26
--
-- A · Las tablas que no dejaban rastro ahora lo dejan.
-- B · Ni la bitácora ni los historiales se pueden vaciar con `TRUNCATE`.
-- C · Una fila de una empresa no apunta a una fila de otra.
--
-- ⚠️ Una tabla nueva con `org_id` que apunte a otra con `org_id` lleva
-- `zz_misma_empresa`, y la apuntada, `zz_mudanza_candado` y `zz_mudanza` (parte C).
--
-- La prueba: `supabase/pruebas/f06_b1/correr.sh`. Antes de aplicarla:
-- `supabase/pruebas/f06_b1/revisar_accion_origen.sql`.
-- ============================================================================


-- ═══════════════════════════════════════════ A · Tablas que faltaban ══

-- Siguen fuera, a propósito: `cuest_codigos`, `cuest_participantes`, `cuest_respuestas`
-- y `cuest_definiciones` (anonimato); `bitacora_proyecto` y `hallazgos_historial` (ya son
-- bitácora); `notificaciones` y `preferencias_tablero` (no son un acto de nadie).
-- Las de llave compuesta no tienen `id`: `registro_id` queda nulo, y la fila va completa.
create trigger mediciones_bitacora
  after insert or update or delete on public.mediciones
  for each row execute function public.registrar_bitacora();
create trigger auditoria_normas_bitacora
  after insert or update or delete on public.auditoria_normas
  for each row execute function public.registrar_bitacora();
create trigger auditoria_sitios_bitacora
  after insert or update or delete on public.auditoria_sitios
  for each row execute function public.registrar_bitacora();
create trigger auditoria_procesos_bitacora
  after insert or update or delete on public.auditoria_procesos
  for each row execute function public.registrar_bitacora();
create trigger auditoria_equipo_bitacora
  after insert or update or delete on public.auditoria_equipo
  for each row execute function public.registrar_bitacora();
create trigger auditoria_agenda_bitacora
  after insert or update or delete on public.auditoria_agenda
  for each row execute function public.registrar_bitacora();
create trigger cambios_sgc_documentos_bitacora
  after insert or update or delete on public.cambios_sgc_documentos
  for each row execute function public.registrar_bitacora();

-- Los dos catálogos: el importador reescribe todas las cláusulas cada vez, así que un
-- `UPDATE` que no cambia nada no deja renglón.
create trigger norma_clausulas_bitacora
  after insert or delete on public.norma_clausulas
  for each row execute function public.registrar_bitacora();
create trigger norma_clausulas_bitacora_cambio
  after update on public.norma_clausulas
  for each row when (to_jsonb(old) - 'actualizado_en' is distinct from to_jsonb(new) - 'actualizado_en')
  execute function public.registrar_bitacora();
create trigger nom_requisitos_bitacora
  after insert or delete on public.nom_requisitos
  for each row execute function public.registrar_bitacora();
create trigger nom_requisitos_bitacora_cambio
  after update on public.nom_requisitos
  for each row when (to_jsonb(old) - 'actualizado_en' is distinct from to_jsonb(new) - 'actualizado_en')
  execute function public.registrar_bitacora();

-- Si una fila cambia de empresa, un solo renglón le enseñaría a la nueva los datos de la
-- anterior, y la anterior se quedaría sin rastro. Van dos, cada uno con lo suyo; ninguno
-- nombra a la otra. Sin cambio de empresa, el renglón es el de siempre.
create or replace function public.registrar_bitacora()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_antes    jsonb;
  v_despues  jsonb;
  v_fila     jsonb;
  v_org      uuid;
  v_registro text;
  v_contexto text := nullif(current_setting('app.contexto', true), '');
begin
  if tg_op <> 'INSERT' then v_antes   := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then v_despues := to_jsonb(new); end if;

  if tg_op = 'UPDATE' and v_antes ->> 'org_id' is distinct from v_despues ->> 'org_id' then
    insert into public.audit_logs
      (tabla, registro_id, operacion, usuario_id, org_id, antes, despues, contexto)
    values
      (tg_table_name, v_antes ->> 'id', tg_op, auth.uid(), (v_antes ->> 'org_id')::uuid, v_antes, null,
       concat_ws(' · ', v_contexto, 'Salió hacia otra organización')),
      (tg_table_name, v_despues ->> 'id', tg_op, auth.uid(), (v_despues ->> 'org_id')::uuid, null, v_despues,
       concat_ws(' · ', v_contexto, 'Entró desde otra organización'));
    return new;
  end if;

  v_fila     := coalesce(v_despues, v_antes);
  v_registro := v_fila ->> 'id';

  -- La organización sale de la propia fila. Las tablas sin `org_id` —usuarios,
  -- config_firma— dejan la columna en null y entonces sólo el socio ve el
  -- registro en /admin?tab=bitacora.
  v_org := nullif(v_fila ->> 'org_id', '')::uuid;
  if tg_table_name = 'organizaciones' then
    v_org := v_registro::uuid;
  end if;

  insert into public.audit_logs
    (tabla, registro_id, operacion, usuario_id, org_id, antes, despues, contexto)
  values
    (tg_table_name, v_registro, tg_op, auth.uid(), v_org, v_antes, v_despues, v_contexto);

  return coalesce(new, old);
end
$$;


-- Lo mismo en los dos historiales, que se leen con la empresa nueva. Si la fila se muda, el
-- renglón no lleva el valor anterior, ni el motivo si es el que ya traía. En la empresa
-- anterior no se escribe nada: apuntaría a una fila ajena, y la salida ya está en
-- `audit_logs`. Sin mudanza, todo queda como estaba.
create or replace function public.registrar_historial_hallazgo()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mudada boolean := new.org_id is distinct from old.org_id;
begin
  insert into public.hallazgos_historial (org_id, hallazgo_id, campo, antes, despues, motivo, hecho_por)
  select new.org_id, new.id, c.campo,
         case when not v_mudada then c.antes end,
         c.despues,
         case when not v_mudada or new.motivo_cambio is distinct from old.motivo_cambio
              then nullif(btrim(coalesce(new.motivo_cambio,'')), '') end,
         auth.uid()
    from (values
      ('tipo',                    old.tipo,                                        new.tipo),
      ('estado',                  old.estado,                                      new.estado),
      ('clausula_id',             old.clausula_id::text,                           new.clausula_id::text),
      ('descripcion',             old.descripcion,                                 new.descripcion),
      ('evidencia_objetiva',      old.evidencia_objetiva,                          new.evidencia_objetiva),
      ('requisito_incumplido',    old.requisito_incumplido,                        new.requisito_incumplido),
      ('fecha_compromiso',        to_char(old.fecha_compromiso, 'YYYY-MM-DD'),     to_char(new.fecha_compromiso, 'YYYY-MM-DD')),
      ('responsable_contacto_id', old.responsable_contacto_id::text,               new.responsable_contacto_id::text),
      ('motivo_anulacion',        old.motivo_anulacion,                            new.motivo_anulacion),
      -- F04·B0
      ('fuente_nc',               old.fuente_nc,                                   new.fuente_nc),
      ('fuente_detalle',          old.fuente_detalle,                              new.fuente_detalle),
      ('auditoria_id',            old.auditoria_id::text,                          new.auditoria_id::text),
      -- F04·B1
      ('aceptada',                old.aceptada::text,                              new.aceptada::text),
      ('causa_raiz',              old.causa_raiz,                                  new.causa_raiz),
      ('nc_origen_id',            old.nc_origen_id::text,                          new.nc_origen_id::text)
    ) as c(campo, antes, despues)
   where c.antes is distinct from c.despues;

  return null;
end
$$;

create or replace function public.registrar_cambio_etapa()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.etapa is distinct from old.etapa then
    insert into public.bitacora_proyecto
      (org_id, proyecto_id, tipo, fecha, titulo, detalle, creado_por)
    values (
      new.org_id,
      new.id,
      'cambio_etapa',
      (now() at time zone 'America/Mexico_City')::date,
      'Cambio de etapa: ' || case when new.org_id = old.org_id then old.etapa || ' → ' else '' end || new.etapa,
      null,
      auth.uid()
    );
  end if;

  return new;
end
$$;


-- ═══════════════════════════════════════ B · Que no se pueda vaciar ══

-- `TRUNCATE` no dispara los triggers por fila. Éste corre para cualquiera, también para
-- el dueño y cuando llega por `CASCADE`.
create or replace function public.impedir_vaciado()
returns trigger
language plpgsql set search_path = public
as $$
begin
  raise exception '% no se vacía: sus renglones son evidencia', tg_table_name using errcode = '42501';
end
$$;

create trigger bitacora_sin_vaciar
  before truncate on public.audit_logs
  for each statement execute function public.impedir_vaciado();
create trigger hallazgos_historial_sin_vaciar
  before truncate on public.hallazgos_historial
  for each statement execute function public.impedir_vaciado();
create trigger bitacora_proyecto_sin_vaciar
  before truncate on public.bitacora_proyecto
  for each statement execute function public.impedir_vaciado();
create trigger soportes_autorizados_sin_vaciar
  before truncate on public.soportes_autorizados
  for each statement execute function public.impedir_vaciado();

-- Los permisos (el `revoke`) van al final del archivo.


-- ═══════════════════════════ C · Enlaces de la misma empresa ══

-- Al guardar una fila que HEREDA la empresa y cuyo origen ya estaba en otra, la base la
-- pasa a esa otra aunque nadie la haya movido. Si eso termina en rechazo, el error lo dice.
create or replace function public.origen_en_otra_empresa(p_tabla regclass, p_antes jsonb, p_despues jsonb)
returns boolean
language plpgsql stable security definer set search_path = public
as $$
declare
  r         record;
  v_cruzada boolean;
begin
  if p_antes ->> 'org_id' = p_despues ->> 'org_id' then return false; end if;
  for r in
    select c.confrelid::regclass as apuntada, a.attname as columna
      from pg_constraint c
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
     where c.contype = 'f' and c.conrelid = p_tabla and cardinality(c.conkey) = 1
       and p_antes ->> a.attname = p_despues ->> a.attname
       and exists (select 1 from pg_attribute o
                    where o.attrelid = c.confrelid and o.attname = 'org_id' and not o.attisdropped)
  loop
    execute format('select exists (select 1 from %s where id = $1 and org_id = $2)', r.apuntada)
       into v_cruzada using (p_despues ->> r.columna)::uuid, (p_despues ->> 'org_id')::uuid;
    if v_cruzada then return true; end if;
  end loop;
  return false;
end
$$;

-- El RLS comprueba que la fila sea de una de tus empresas, no que lo apuntado sea de la
-- misma. Recibe pares (columna, tabla apuntada).
--
-- ⚠️ `for key share` choca con el `for update` de `vigilar_mudanza()`: si alguien está
-- mudando lo apuntado, espera y lee la empresa nueva. No estorba a las ediciones normales.
create or replace function public.validar_misma_empresa()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  n     jsonb := to_jsonb(new);
  a     jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) end;
  v_col text;
  v_org uuid;
begin
  for i in 0 .. tg_nargs - 1 by 2 loop
    v_col := tg_argv[i];
    -- Lo que no cambia no se revisa: una fila vieja cruzada se tiene que poder editar.
    continue when n ->> v_col is null
               or (tg_op = 'UPDATE' and n ->> v_col = a ->> v_col and new.org_id = old.org_id);

    v_org := null;
    execute format('select org_id from public.%I where id = $1 for key share', tg_argv[i + 1])
       into v_org using (n ->> v_col)::uuid;
    -- Igual si no existe que si es de otra: el error no dice cuál de las dos.
    if v_org is distinct from new.org_id then
      if tg_op = 'UPDATE' and n ->> v_col = a ->> v_col and public.origen_en_otra_empresa(tg_relid, a, n) then
        raise exception 'El registro de origen de éste es de otra organización: corrige ese enlace para poder guardar' using errcode = '23514';
      end if;
      raise exception '% no pertenece a esta organización',
        case tg_argv[i + 1]
          when 'acciones'             then 'Esa acción'
          when 'asistentes'           then 'Ese asistente'
          when 'auditoria_items'      then 'Ese punto de verificación'
          when 'auditorias'           then 'Esa auditoría'
          when 'cambios_sgc'          then 'Ese cambio del SGC'
          when 'contactos'            then 'Ese contacto'
          when 'dnc'                  then 'Ese renglón del programa de capacitación'
          when 'documento_versiones'  then 'Esa versión del documento'
          when 'documentos'           then 'Ese documento'
          when 'hallazgos'            then 'Ese hallazgo'
          when 'indicadores'          then 'Ese indicador'
          when 'obligaciones'         then 'Esa obligación'
          when 'planes_mejora'        then 'Ese plan de mejora'
          when 'procesos'             then 'Ese proceso'
          when 'programa_auditorias'  then 'Ese programa de auditorías'
          when 'proyectos'            then 'Ese proyecto'
          when 'riesgos'              then 'Ese riesgo'
          when 'sesiones'             then 'Esa sesión'
          when 'sitio_areas'          then 'Esa área'
          when 'sitios'               then 'Ese sitio'
          when 'tareas_etapa'         then 'Esa tarea'
          when 'vencimientos'         then 'Ese vencimiento'
          else 'Un registro ligado'
        end using errcode = '23514';
    end if;
  end loop;
  return new;
end
$$;

-- La otra punta: lo apuntado no se muda si dejaría a alguien apuntando a otra empresa.
-- Antes de mudar se bloquea la fila (espera a quien la esté apuntando); después se busca
-- en el catálogo quién apunta a ella, así que un enlace nuevo entra solo.
create or replace function public.vigilar_mudanza()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  r       record;
  v_queda boolean;
begin
  if tg_when = 'BEFORE' then
    execute format('select 1 from %s where id = $1 for update', tg_relid::regclass) using new.id;
    return new;
  end if;

  for r in
    select c.conrelid::regclass as tabla, a.attname as columna
      from pg_constraint c
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
     where c.contype = 'f' and c.confrelid = tg_relid and cardinality(c.conkey) = 1
       and exists (select 1 from pg_attribute o
                    where o.attrelid = c.conrelid and o.attname = 'org_id' and not o.attisdropped)
  loop
    execute format('select exists (select 1 from %s where %I = $1 and org_id <> $2)', r.tabla, r.columna)
       into v_queda using new.id, new.org_id;
    if v_queda then
      if public.origen_en_otra_empresa(tg_relid, to_jsonb(old), to_jsonb(new)) then
        raise exception 'El registro de origen de éste es de otra organización: corrige ese enlace para poder guardar' using errcode = '23514';
      end if;
      raise exception 'Este registro tiene información ligada en su organización: no pasa a otra' using errcode = '23514';
    end if;
  end loop;
  return null;
end
$$;

-- Los triggers salen del catálogo: TODA clave foránea entre dos tablas con `org_id`.
--   · `adjuntos`, `contactos`, `documentos`, `hallazgos`, `indicadores` y `riesgos` no
--     comprobaban las suyas.
--   · Las demás ya lo hacen, pero sin bloquear lo apuntado: una mudanza simultánea las
--     cruzaba.
--   · Las cinco de `validar_accion_origen()` y `validar_salidas_de_mejora()` ya bloquean:
--     aquí sólo se vigila su otra punta.
--   · `cuest_*` no entra: su clave hacia la aplicación ya incluye `org_id`.
-- ⚠️ El nombre importa: `zz_` va después de los que ponen la `org_id`.
do $$
declare
  r record;
begin
  create temp table enlaces on commit drop as
    select c.conrelid::regclass as tabla, a.attname as columna,
           c.confrelid::regclass as apuntada, b.relname as nombre_apuntada
      from pg_constraint c
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
      join pg_class t on t.oid = c.conrelid
      join pg_class b on b.oid = c.confrelid
     where c.contype = 'f' and cardinality(c.conkey) = 1
       and t.relnamespace = 'public'::regnamespace and b.relnamespace = 'public'::regnamespace
       and t.relname not like 'cuest\_%'
       and (select count(*) from pg_attribute o
             where o.attrelid in (c.conrelid, c.confrelid) and o.attname = 'org_id' and not o.attisdropped)
           = case when c.conrelid = c.confrelid then 1 else 2 end;

  for r in
    select tabla, string_agg(format('%L, %L', columna, nombre_apuntada), ', ' order by columna) as pares
      from enlaces
     where (tabla::text, columna) not in (
             ('cambios_sgc', 'accion_origen_id'), ('hallazgos', 'cambio_sgc_id'),
             ('quejas', 'hallazgo_id'), ('quejas', 'cambio_sgc_id'), ('quejas', 'plan_mejora_id'))
     group by tabla
  loop
    execute format('create trigger zz_misma_empresa before insert or update on %s
                    for each row execute function public.validar_misma_empresa(%s)', r.tabla, r.pares);
  end loop;

  for r in select distinct apuntada from enlaces loop
    execute format('create trigger zz_mudanza_candado before update on %s
                    for each row when (old.org_id is distinct from new.org_id)
                    execute function public.vigilar_mudanza()', r.apuntada);
    execute format('create trigger zz_mudanza after update on %s
                    for each row when (old.org_id is distinct from new.org_id)
                    execute function public.vigilar_mudanza()', r.apuntada);
  end loop;
end
$$;


-- ════════════════════════════════════════════════════ Permisos ══

-- Vaciar cualquier tabla no dejaría rastro: ningún rol de la app puede, ni en las tablas
-- que se creen después.
revoke truncate on all tables in schema public from public, anon, authenticated, service_role;
alter default privileges in schema public revoke truncate on tables from anon, authenticated, service_role;

-- A la bitácora escriben sus funciones, que corren como dueño, y `service_role`.
revoke insert on public.audit_logs from public, anon, authenticated;
-- Con `setval()` se repetirían los números y fallaría toda escritura con bitácora. Las
-- altas no lo necesitan: la columna es `identity`.
revoke update on sequence public.audit_logs_id_seq from public, anon, authenticated, service_role;

-- De trigger, o de uso interno: nadie las llama.
revoke all on function public.impedir_vaciado(), public.validar_misma_empresa(), public.vigilar_mudanza(),
  public.origen_en_otra_empresa(regclass, jsonb, jsonb)
  from public, anon, authenticated, service_role;
