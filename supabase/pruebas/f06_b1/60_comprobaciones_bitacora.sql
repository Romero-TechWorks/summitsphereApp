-- Comprobaciones de 20261227140000_bitacora_completa.sql [F06·B1 · T35]. Corre como
-- postgres DESPUÉS de la migración, con las ayudas de los archivos 15 a 50. Las carreras
-- entre apuntar y mudar de empresa se comprueban en correr.sh.
\set ON_ERROR_STOP 1
\set QUIET 1
\pset tuples_only on
\pset format unaligned
set client_min_messages = warning;

create function prueba.ultimo() returns bigint language sql security definer as $$ select max(id) from public.audit_logs $$;
-- Con la identidad de alguien pero como dueño: para lo que ninguna política deja hacer.
create function prueba.a_nombre_de(p_clave text, p_sql text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', prueba.id(p_clave)::text, false);
  execute p_sql;
  perform prueba.salir();
end $$;
-- Los renglones de una tabla desde esa marca: operación, autor, empresa y qué guardó.
create function prueba.renglones(p_tabla text, p_desde bigint) returns text language sql security definer as $$
  select string_agg(concat_ws(' ', l.operacion, p.clave, coalesce(e.e, 'sin empresa'),
                              case when l.antes is null then '-' else 'antes' end, case when l.despues is null then '-' else 'despues' end), ', ' order by l.id)
    from public.audit_logs l
    left join prueba.personas p on prueba.id(p.clave) = l.usuario_id
    left join unnest(array['A','B','D','P','Z']) e(e) on prueba.id(e.e) = l.org_id
   where l.tabla = p_tabla and l.id > p_desde $$;

\echo '── T35 · 1 · Las tablas que faltaban'
select prueba.igual('las únicas tablas sin bitácora son las que se decidió',
  (select string_agg(c.relname, ',' order by c.relname) from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
      and not exists (select 1 from pg_trigger t join pg_proc p on p.oid = t.tgfoid
                       where t.tgrelid = c.oid and p.proname in ('registrar_bitacora','cuest_bitacora_lectores'))),
  'audit_logs,bitacora_proyecto,cuest_codigos,cuest_definiciones,cuest_participantes,cuest_respuestas,hallazgos_historial,notificaciones,preferencias_tablero');

create table prueba.casos (tabla text, quien text, empresa text, alta text, cambio text, baja text);
insert into prueba.casos
select t, 'consultor', 'A', format('insert into %s (org_id, %s) values (%L, %s)', t, cols, prueba.id('A'), vals),
       format('update %s set %s where %s', t, cambio, donde), format('delete from %s where %s', t, donde)
  from (values
    ('mediciones', 'indicador_id, periodo, valor', format('%L, ''2027-05-01'', 1', prueba.id('A:indicador')), 'valor = 2', 'periodo = ''2027-05-01'''),
    ('auditoria_normas', 'auditoria_id, norma_id', format('%L, %L', prueba.id('A:aud:sinfecha'), prueba.id('real:norma')), 'creado_en = now() + interval ''1 day''', format('auditoria_id = %L', prueba.id('A:aud:sinfecha'))),
    ('auditoria_sitios', 'auditoria_id, sitio_id', format('%L, %L', prueba.id('A:aud:sinfecha'), prueba.id('A:sitio')), 'creado_en = now() + interval ''1 day''', format('auditoria_id = %L', prueba.id('A:aud:sinfecha'))),
    ('auditoria_procesos', 'auditoria_id, proceso_id', format('%L, %L', prueba.id('A:aud:sinfecha'), prueba.id('A:proceso')), 'creado_en = now() + interval ''1 day''', format('auditoria_id = %L', prueba.id('A:aud:sinfecha'))),
    ('auditoria_equipo', 'auditoria_id, usuario_id', format('%L, %L', prueba.id('A:aud:sinfecha'), prueba.id('auditor')), 'creado_en = now() + interval ''1 day''', format('auditoria_id = %L', prueba.id('A:aud:sinfecha'))),
    ('auditoria_agenda', 'auditoria_id, fecha, tema', format('%L, ''2027-05-01'', ''x''', prueba.id('A:aud:sinfecha')), 'tema = ''y''', format('auditoria_id = %L', prueba.id('A:aud:sinfecha'))),
    ('cambios_sgc_documentos', 'cambio_id, documento_id', format('%L, %L', prueba.id('A:cambio2'), prueba.id('A:doc:vigente')), 'nota = ''y''', format('cambio_id = %L', prueba.id('A:cambio2')))
  ) v(t, cols, vals, cambio, donde)
union all values
  ('norma_clausulas', 'socio', 'sin empresa', format('insert into norma_clausulas (norma_id, numero, titulo) values (%L, ''35'', ''x'')', prueba.id('real:norma')),
   'update norma_clausulas set titulo = ''y'' where numero = ''35''', 'delete from norma_clausulas where numero = ''35'''),
  ('nom_requisitos', 'socio', 'sin empresa', format('insert into nom_requisitos (nom_id, elemento, descripcion) values (%L, ''35'', ''x'')', prueba.id('real:nom')),
   'update nom_requisitos set descripcion = ''y'' where elemento = ''35''', 'delete from nom_requisitos where elemento = ''35''');
create function prueba.rastro(c prueba.casos) returns text language plpgsql as $$
declare m bigint := prueba.ultimo();
begin
  perform prueba.a_nombre_de(c.quien, c.alta), prueba.a_nombre_de(c.quien, c.cambio), prueba.a_nombre_de(c.quien, c.baja);
  return prueba.renglones(c.tabla, m);
end $$;
select prueba.igual('crear, corregir y borrar · ' || tabla, prueba.rastro(c),
  format('INSERT %1$s %2$s - despues, UPDATE %1$s %2$s antes despues, DELETE %1$s %2$s antes -', quien, empresa)) from prueba.casos c;

select prueba.ultimo() as marca \gset
select prueba.ve('consultor', 'aal2', format('update mediciones set valor = 7 where indicador_id = %L returning valor::int::text', prueba.id('A:indicador'))) as x \gset
select prueba.igual('corregir una medición vieja, con sesión, conserva el valor anterior', :'x' || ' ' || (select concat_ws('>', (antes ->> 'valor')::numeric::int, (despues ->> 'valor')::numeric::int) || ' ' || (usuario_id = prueba.id('consultor'))
               from audit_logs where tabla = 'mediciones' and id > :marca), '7 1>7 true');
select prueba.igual('una llave compuesta deja registro_id nulo y la fila completa',
  (select string_agg(distinct (registro_id is null) || ' ' || (coalesce(despues, antes) ->> 'auditoria_id' = prueba.id('A:aud:sinfecha')::text), ',')
     from audit_logs where tabla = 'auditoria_sitios' and id > (select audit_id from prueba.corte)), 'true true');

-- Como escribe src/lib/queries/normas.ts, con la sesión del socio.
create function prueba.importar(p_titulo text) returns text language sql as $$
  select prueba.ve('socio', 'aal2', format('with x as (
    insert into norma_clausulas (norma_id, numero, titulo, resumen, auditable, orden, padre_id, activa)
    select norma_id, numero, case when numero = ''1'' then coalesce(%L, titulo) else titulo end, resumen, auditable, orden, padre_id, true
      from norma_clausulas where norma_id = %L
    on conflict (norma_id, numero) do update set titulo = excluded.titulo, resumen = excluded.resumen, auditable = excluded.auditable,
      orden = excluded.orden, padre_id = excluded.padre_id, activa = excluded.activa returning 1) select count(*)::text from x', p_titulo, prueba.id('real:norma'))) $$;
select prueba.ultimo() as marca \gset
select prueba.igual('volver a importar la misma norma escribe 5 cláusulas y deja cero renglones',
  prueba.importar(null) || ' ' || coalesce(prueba.renglones('norma_clausulas', :marca), 'nada'), '5 nada');
select prueba.igual('importarla con un título cambiado deja uno',
  prueba.importar('Otro título') || ' ' || coalesce(prueba.renglones('norma_clausulas', :marca), 'nada'), '5 UPDATE socio sin empresa antes despues');
select prueba.ultimo() as marca \gset
update nom_requisitos set descripcion = descripcion;
select prueba.igual('reescribir igual los requisitos de las NOM: cero renglones', prueba.renglones('nom_requisitos', :marca), null);

\echo '── T35 · 2 · Borrar en cascada sigue funcionando'
select prueba.ultimo() as marca \gset
select prueba.igual('el socio borra una empresa de prueba', prueba.ve('socio', 'aal2',
  format('delete from organizaciones where id = %L returning razon_social', prueba.id('Z'))), 'Empresa Z');
select prueba.igual('…y sus mediciones quedan registradas, con autor', prueba.renglones('mediciones', :marca), 'DELETE socio Z antes -, DELETE socio Z antes -');
-- Nadie borra una auditoría desde la app; quien la depura por conexión directa quita antes ese candado.
begin;
insert into auditorias (id, org_id, titulo) values (prueba.id('Z:aud'), prueba.id('A'), 'De prueba');
insert into auditoria_normas   (auditoria_id, norma_id, org_id)   values (prueba.id('Z:aud'), prueba.id('real:norma'), prueba.id('A'));
insert into auditoria_sitios   (auditoria_id, sitio_id, org_id)   values (prueba.id('Z:aud'), prueba.id('A:sitio'), prueba.id('A'));
insert into auditoria_procesos (auditoria_id, proceso_id, org_id) values (prueba.id('Z:aud'), prueba.id('A:proceso'), prueba.id('A'));
insert into auditoria_equipo   (auditoria_id, usuario_id, org_id) values (prueba.id('Z:aud'), prueba.id('socio'), prueba.id('A'));
insert into auditoria_agenda   (org_id, auditoria_id, fecha, tema) values (prueba.id('A'), prueba.id('Z:aud'), '2027-01-01', 'x');
alter table auditorias disable trigger auditorias_inmutables;
select prueba.ultimo() as marca \gset
delete from auditorias where id = prueba.id('Z:aud');
select prueba.igual('borrar una auditoría registra su alcance, equipo y agenda',
  (select string_agg(tabla || ' ' || operacion, ',' order by tabla) from audit_logs where id > :marca and org_id = prueba.id('A')),
  'auditoria_agenda DELETE,auditoria_equipo DELETE,auditoria_normas DELETE,auditoria_procesos DELETE,auditoria_sitios DELETE,auditorias DELETE');
rollback;

\echo '── T35 · 3 · Quién lee los renglones nuevos'
begin;
update usuarios set activo = true where id = prueba.id('cli_p_admin');
select prueba.ultimo() as marca \gset
update mediciones set valor = valor + 1 where indicador_id in (select prueba.id(e || ':indicador') from unnest(array['A','B','D','P']) e);
update auditoria_equipo set creado_en = creado_en + interval '1 second' where auditoria_id in (select prueba.id(e || ':aud:sin') from unnest(array['A','B','D','P']) e);
update norma_clausulas set titulo = titulo || '.' where id = prueba.id('real:clausula:2');
update nom_requisitos set descripcion = descripcion || '.' where id = prueba.id('real:nomreq');
create function prueba.lee_nuevos(p_clave text, p_desde bigint) returns text language sql as $$
  select prueba.ve(p_clave, 'aal2', format('select coalesce(string_agg(q, '','' order by q), ''nada'') from (
     select coalesce(e, ''catálogo'') || ''='' || count(*) as q from audit_logs l left join unnest(array[''A'',''B'',''D'',''P'']) e on prueba.id(e) = l.org_id
      where l.id > %s and l.tabla in (''mediciones'',''auditoria_equipo'',''norma_clausulas'',''nom_requisitos'') group by e) x', p_desde)) $$;
select prueba.igual('lee · ' || clave, prueba.lee_nuevos(clave, :marca),
  case when clave in ('socio','socio_2') then 'A=2,B=2,catálogo=2' when clave = 'consultor' then 'A=2,B=2'
       when clave in ('auditor','lectura') then 'A=2' when clave = 'administracion' then 'B=2'
       when clave in ('socio_dev','consultor_dev') then 'D=2' else 'nada' end) from prueba.personas;
select prueba.ve('socio', 'aal2', prueba.pedir('P', 'consultor_p')) as x \gset
select prueba.ve('cli_p_admin', 'aal2', prueba.responder(prueba.pendiente('P', 'consultor_p'), true)) as x \gset
select prueba.ok('control: P autoriza un soporte',
  (select count(*) = 1 from soportes_autorizados where org_id = prueba.id('P') and persona_id = prueba.id('consultor_p') and estado = 'autorizado' and vence_en > now()));
select prueba.igual('con soporte vigente, esa persona lee los de P, y nadie más',
  (select string_agg(clave || ':' || prueba.lee_nuevos(clave, :marca), ' ' order by clave) from prueba.personas where prueba.lee_nuevos(clave, :marca) ~ 'P='), 'consultor_p:P=2');
rollback;

\echo '── T35 · 4 · Que no se pueda vaciar'
select prueba.igual('ningún rol de la app conserva TRUNCATE en ninguna tabla de public',
  (select string_agg(r || ':' || c.relname, ',') from pg_class c, unnest(array['anon','authenticated','service_role']) r
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p','v','m','f') and has_table_privilege(r, c.oid, 'TRUNCATE')), null);
create function prueba.vacia_como(p_rol text, p_tabla text) returns text language plpgsql as $$
begin
  perform set_config('role', p_rol, true);
  execute format('truncate public.%I cascade', p_tabla);
  raise exception 'SE VACIÓ' using errcode = 'ZZ001';
exception when others then
  perform set_config('role', 'none', true);
  return sqlstate;
end $$;
select prueba.igual('TRUNCATE de verdad, tabla por tabla · ' || r,
  (select string_agg(distinct prueba.vacia_como(r, c.relname), ',') from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'), '42501')
  from unnest(array['anon','authenticated','service_role']) r;
select prueba.falla('postgres no vacía ' || t || modo, format('truncate public.%I%s', t, modo), t || ' no se vacía')
  from unnest(array['audit_logs','hallazgos_historial','bitacora_proyecto','soportes_autorizados']) t, unnest(array['',' cascade']) modo;
select prueba.falla('…ni llegando desde organizaciones por CASCADE', 'truncate organizaciones cascade', 'no se vacía');
begin;
create table public.t35_nueva (id uuid primary key);
select prueba.igual('una tabla creada después nace sin TRUNCATE, y con lo demás',
  (select string_agg(r || ':' || has_table_privilege(r, 'public.t35_nueva', 'TRUNCATE') || ':' || has_table_privilege(r, 'public.t35_nueva', 'SELECT, INSERT'), ',')
     from unnest(array['anon','authenticated','service_role']) r), 'anon:false:true,authenticated:false:true,service_role:false:true');
-- Hoy nada apunta a otra tabla desde audit_logs: se le pone un enlace para probar el CASCADE.
alter table audit_logs add column t35 uuid references public.t35_nueva;
select prueba.falla('audit_logs tampoco se vacía por CASCADE', 'truncate public.t35_nueva cascade', 'audit_logs no se vacía');
rollback;
select prueba.falla('UPDATE en audit_logs sigue rechazado, también al dueño', 'update audit_logs set contexto = ''x''', 'inmutable');
select prueba.falla('DELETE también', 'delete from audit_logs', 'inmutable');
select prueba.igual('en audit_logs sólo inserta service_role',
  (select string_agg(r || ':' || has_table_privilege(r, 'audit_logs', 'INSERT') || ':' || has_table_privilege(r, 'audit_logs', 'UPDATE, DELETE'), ',')
     from unnest(array['anon','authenticated','service_role']) r), 'anon:false:false,authenticated:false:false,service_role:true:false');
select prueba.igual('nadie mueve el contador de audit_logs',
  (select string_agg(r || ':' || has_sequence_privilege(r, 'audit_logs_id_seq', 'UPDATE'), ',') from unnest(array['anon','authenticated','service_role']) r),
  'anon:false,authenticated:false,service_role:false');
select prueba.rechaza('…ni con setval', q, 'aal2', 'select setval(''audit_logs_id_seq'', 1)::text', 'permission denied') from unnest(array['socio','service_role']) q;
select prueba.ultimo() as marca \gset
select prueba.ve('auditor', 'aal1', 'select registrar_inicio_sesion()::text') as x \gset
select prueba.servicio('insert into audit_logs (tabla, operacion, contexto) values (''usuarios'', ''UPDATE'', ''aviso'') returning contexto') as x \gset
select prueba.igual('registrar_inicio_sesion() y service_role siguen escribiendo',
  (select string_agg(concat_ws(' ', operacion, contexto), ', ' order by id) from audit_logs where id > :marca), 'inicio_sesion Inicio de sesión, UPDATE aviso');

\echo '── T35 · 5 · Enlaces de la misma empresa: forma'
create view prueba.enlaces as
  select c.conrelid as tabla, a.attname::text as columna, c.confrelid as apuntada, b.relname as nombre_apuntada
    from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1] join pg_class b on b.oid = c.confrelid
   where c.contype = 'f' and c.connamespace = 'public'::regnamespace and cardinality(c.conkey) = 1 and c.conrelid::regclass::text not like 'cuest\_%'
     and exists (select 1 from pg_attribute o where o.attrelid = c.conrelid and o.attname = 'org_id')
     and exists (select 1 from pg_attribute o where o.attrelid = c.confrelid and o.attname = 'org_id');
select prueba.ok('hay enlaces que revisar', (select count(*) > 70 from prueba.enlaces));
select prueba.igual('toda clave foránea entre tablas con org_id se comprueba, salvo las cinco que ya cerró T34',
  (select string_agg(e.tabla::regclass || '.' || e.columna, ',' order by e.tabla::regclass::text, e.columna) from prueba.enlaces e
    where not exists (select 1 from pg_trigger t where t.tgrelid = e.tabla and t.tgname = 'zz_misma_empresa' and t.tgenabled = 'O'
       and position(format('%L, %L', e.columna, e.nombre_apuntada) in pg_get_triggerdef(t.oid)) > 0)),
  'cambios_sgc.accion_origen_id,hallazgos.cambio_sgc_id,quejas.cambio_sgc_id,quejas.hallazgo_id,quejas.plan_mejora_id');
select prueba.igual('…y toda tabla apuntada vigila sus mudanzas',
  (select string_agg(distinct e.apuntada::regclass::text, ',') from prueba.enlaces e
    where (select count(*) from pg_trigger t where t.tgrelid = e.apuntada and t.tgname in ('zz_mudanza','zz_mudanza_candado')) <> 2), null);
select prueba.igual('zz_misma_empresa es el último BEFORE por fila de su tabla (sin contar la mudanza)',
  (select string_agg(distinct t.tgrelid::regclass || '.' || t.tgname, ',') from pg_trigger t
    where not t.tgisinternal and t.tgtype & 3 = 3 and t.tgname > 'zz_misma_empresa' and t.tgname <> 'zz_mudanza_candado'
      and t.tgrelid in (select tabla from prueba.enlaces)), null);
select prueba.igual('las de los cuestionarios ya llevan la empresa en la clave (sólo se informa)',
  (select string_agg(conrelid::regclass::text, ',' order by conrelid::regclass::text) from pg_constraint
    where contype = 'f' and confrelid = 'cuest_aplicaciones'::regclass and pg_get_constraintdef(oid) like 'FOREIGN KEY (aplicacion_id, org_id%'),
  'cuest_codigos,cuest_participantes,cuest_respuestas');
select prueba.ok('las cuatro funciones nuevas no las llama nadie, y llevan search_path',
  (select count(*) = 4 and bool_and(array_to_string(proconfig, ',') ~ 'search_path') and not bool_or(has_function_privilege('authenticated', oid, 'EXECUTE')
      or has_function_privilege('anon', oid, 'EXECUTE') or has_function_privilege('service_role', oid, 'EXECUTE'))
     from pg_proc where pronamespace = 'public'::regnamespace and proname in ('impedir_vaciado','validar_misma_empresa','vigilar_mudanza','origen_en_otra_empresa')));

\echo '── T35 · 6 · Enlaces: crear, cambiar y mudar'
-- Una fila recién hecha de esa empresa, sin nada ligado; y cómo se muda a B.
create function prueba.nuevo(t text, e text, i uuid) returns text language sql as $$
  select format(case t
    when 'sitios'              then 'insert into sitios (id, org_id, nombre) values (%1$L, %2$L, ''n'')'
    when 'procesos'            then 'insert into procesos (id, org_id, nombre) values (%1$L, %2$L, ''n'')'
    when 'proyectos'           then 'insert into proyectos (id, org_id, nombre) values (%1$L, %2$L, ''n'')'
    when 'riesgos'             then 'insert into riesgos (id, org_id, descripcion) values (%1$L, %2$L, ''n'')'
    when 'documentos'          then 'insert into documentos (id, org_id, codigo, titulo) values (%1$L, %2$L, %1$L, ''n'')'
    when 'documento_versiones' then 'insert into documento_versiones (id, org_id, documento_id, version) values (%1$L, %2$L, md5(%3$L || '':doc:borrador'')::uuid, %1$L)'
    when 'auditoria_items'     then 'insert into auditoria_items (id, org_id, auditoria_id, pregunta) values (%1$L, %2$L, md5(%3$L || '':aud:sin'')::uuid, ''n'')'
    when 'tareas_etapa'        then 'insert into tareas_etapa (id, org_id, proyecto_id, etapa, titulo) values (%1$L, %2$L, md5(%3$L || '':proyecto'')::uuid, ''diagnostico'', ''n'')'
    when 'asistentes'          then 'insert into asistentes (id, org_id, sesion_id, nombre) values (%1$L, %2$L, md5(%3$L || '':ses:2'')::uuid, ''n'')'
    when 'sesiones'            then 'insert into sesiones (id, org_id, curso_id, fecha_inicio, fecha_fin) values (%1$L, %2$L, md5(''real:curso'')::uuid, ''2027-01-01'', ''2027-01-01'')'
    when 'vencimientos'        then 'insert into vencimientos (id, org_id, nombre, vence_en) values (%1$L, %2$L, ''n'', ''2099-01-01'')'
    when 'obligaciones'        then 'insert into obligaciones (id, org_id, nom_id, obligacion) values (%1$L, %2$L, md5(''real:nom'')::uuid, ''n'')'
    when 'hallazgos'           then 'insert into hallazgos (id, org_id, auditoria_id, clausula_id, consecutivo, folio, tipo, descripcion, evidencia_objetiva, fuente_nc)
                                     values (%1$L, %2$L, md5(%3$L || '':aud:sin'')::uuid, md5(''real:clausula:1'')::uuid, 400, ''x'', ''observacion'', ''n'', ''n'', ''auditoria_interna'')'
    when 'acciones'            then 'insert into acciones (id, org_id, hallazgo_id, consecutivo, folio, descripcion, fecha_compromiso)
                                     values (%1$L, %2$L, md5(%3$L || '':h:emitido'')::uuid, 400, ''x'', ''n'', ''2027-01-01'')' end
    || ' returning ''hecho''', i, prueba.id(e), e) $$;
create function prueba.mudar(t text, i uuid) returns text language sql as $$
  select format('update %I set %s = %L where id = %L returning ''hecho''', t, col, prueba.id('B' || clave), i)
    from (select case t when 'documento_versiones' then 'documento_id' when 'auditoria_items' then 'auditoria_id' when 'hallazgos' then 'auditoria_id'
                        when 'tareas_etapa' then 'proyecto_id' when 'asistentes' then 'sesion_id' when 'acciones' then 'hallazgo_id' else 'org_id' end,
                 case t when 'documento_versiones' then ':doc:borrador' when 'auditoria_items' then ':aud:sin' when 'hallazgos' then ':aud:sin'
                        when 'tareas_etapa' then ':proyecto' when 'asistentes' then ':ses:2' when 'acciones' then ':h:emitido' else '' end) v(col, clave) $$;
-- La fila de A que apunta. Un adjunto lleva además una tarea de A (o una acción, si se prueba la tarea).
create function prueba.apunta(t text, col text, i uuid, p_destino uuid) returns text language sql as $$
  select format(case t
    when 'contactos'   then 'insert into contactos (id, org_id, nombre, %3$I) values (%1$L, %2$L, ''n'', %4$L)'
    when 'documentos'  then 'insert into documentos (id, org_id, codigo, titulo, %3$I) values (%1$L, %2$L, %1$L, ''n'', %4$L)'
    when 'indicadores' then 'insert into indicadores (id, org_id, nombre, %3$I) values (%1$L, %2$L, ''n'', %4$L)'
    when 'riesgos'     then 'insert into riesgos (id, org_id, descripcion, %3$I) values (%1$L, %2$L, ''n'', %4$L)'
    when 'hallazgos'   then 'insert into hallazgos (id, org_id, auditoria_id, clausula_id, consecutivo, folio, tipo, descripcion, evidencia_objetiva, fuente_nc, nuevo_riesgo, nuevo_riesgo_desc, %3$I)
                             values (%1$L, %2$L, md5(''A:aud:sin'')::uuid, md5(''real:clausula:1'')::uuid, 401, ''x'', ''observacion'', ''n'', ''n'', ''auditoria_interna'', true, ''n'', %4$L)'
    else case when col = 'tarea_etapa_id' then 'insert into adjuntos (id, org_id, ruta, nombre, accion_id, %3$I) values (%1$L, %2$L, ''x/n'', ''n'', md5(''A:acc:suelta'')::uuid, %4$L)'
                                          else 'insert into adjuntos (id, org_id, ruta, nombre, tarea_etapa_id, %3$I) values (%1$L, %2$L, ''x/n'', ''n'', md5(''A:tarea'')::uuid, %4$L)' end end
    || ' returning ''hecho''', i, prueba.id('A'), col, p_destino) $$;
-- Nada queda escrito. Devuelve lo que salió de cada paso.
create function prueba.probar_enlace(p_quien text, t text, col text, destino text) returns text language plpgsql as $$
declare
  da uuid := gen_random_uuid(); db uuid := gen_random_uuid(); f uuid := gen_random_uuid();
  sale text := '';
  paso record;
  v text;
begin
  for paso in select * from (values
      (1, 'destino A', prueba.nuevo(destino, 'A', da)), (2, 'destino B', prueba.nuevo(destino, 'B', db)),
      (3, 'crear cruzado', prueba.apunta(t, col, gen_random_uuid(), db)),
      (4, 'crear nulo', prueba.apunta(t, col, gen_random_uuid(), null)),
      (5, 'crear igual', prueba.apunta(t, col, f, da)),
      (6, 'cambiar', format('update %I set %I = %L where id = %L returning ''hecho''', t, col, db, f)),
      (7, 'mudar apuntado', prueba.mudar(destino, da)),
      (8, 'soltar', format('update %I set %I = null where id = %L returning ''hecho''', t, col, f)),
      (9, 'mudar suelto', prueba.mudar(destino, da))) p(n, nombre, sql) order by n loop
    v := case when p_quien = 'service_role' then prueba.servicio(paso.sql) else prueba.ve(p_quien, 'aal2', paso.sql) end;
    sale := sale || paso.nombre || '=' || case when v = 'hecho' then 'sí'
              when v ~ '^23514 (Es[ae] .*|El .*) no pertenece a (esta|la) organización$' then 'ajeno'
              when v ~ '^23514 .*no pasa a otra' then 'no se muda' else coalesce(v, 'cero filas') end || '; ';
  end loop;
  raise exception '%', sale using errcode = 'ZZ001';
exception when sqlstate 'ZZ001' then return sale;
end $$;
select prueba.igual(t || '.' || col || ' · ' || q, prueba.probar_enlace(q, t, col, d),
  'destino A=sí; destino B=sí; crear cruzado=ajeno; crear nulo=sí; crear igual=sí; cambiar=ajeno; mudar apuntado=no se muda; soltar=sí; mudar suelto=sí; ')
  from (values
    ('contactos', 'sitio_id', 'sitios'),
    ('documentos', 'proceso_id', 'procesos'), ('documentos', 'proyecto_id', 'proyectos'), ('documentos', 'version_vigente_id', 'documento_versiones'),
    ('hallazgos', 'item_id', 'auditoria_items'), ('hallazgos', 'nc_origen_id', 'hallazgos'), ('hallazgos', 'riesgo_id', 'riesgos'),
    ('indicadores', 'proceso_id', 'procesos'), ('riesgos', 'proceso_id', 'procesos'),
    ('adjuntos', 'tarea_etapa_id', 'tareas_etapa'), ('adjuntos', 'accion_id', 'acciones'), ('adjuntos', 'hallazgo_id', 'hallazgos'),
    ('adjuntos', 'item_id', 'auditoria_items'), ('adjuntos', 'vencimiento_id', 'vencimientos'), ('adjuntos', 'obligacion_id', 'obligaciones'),
    ('adjuntos', 'asistente_id', 'asistentes'), ('adjuntos', 'sesion_id', 'sesiones'), ('adjuntos', 'documento_id', 'documentos')) v(t, col, d),
  unnest(array['consultor','service_role']) q;
select prueba.rechaza('mudar la fila que apunta también se rechaza', 'consultor', 'aal2',
  format('with x as (insert into contactos (id, org_id, nombre, sitio_id) values (%1$L, %2$L, ''n'', %3$L) returning 1) select ''x'' from x', prueba.id('t35:c'), prueba.id('B'), prueba.id('A:sitio')), 'Ese sitio no pertenece a esta organización');
begin;
update contactos set sitio_id = prueba.id('A:sitio') where id = prueba.id('A:contacto2');
select prueba.rechaza('…al cambiarle la empresa', 'consultor', 'aal2',
  format('update contactos set org_id = %L where id = %L returning ''x''', prueba.id('B'), prueba.id('A:contacto2')), 'Ese sitio no pertenece a esta organización');
rollback;
select prueba.igual('el error es el mismo si lo apuntado es de otra empresa o no existe',
  prueba.ve('consultor', 'aal2', prueba.apunta('riesgos', 'proceso_id', gen_random_uuid(), prueba.id('P:proceso'))),
  prueba.ve('consultor', 'aal2', prueba.apunta('riesgos', 'proceso_id', gen_random_uuid(), prueba.id('no existe'))));

\echo '── T35 · 6b · Una fila que cambia de empresa'
-- `consultor` (A y B) muda a B una fila suelta de A y la corrige a la vez. Quien sólo tiene
-- B no lee nada de lo viejo; quien sólo tiene A ve que salió.
begin;
insert into auditorias (id, org_id, titulo) select prueba.id('m:aud:' || e), prueba.id(e), 'x' from unnest(array['A','B']) e;
insert into mediciones (id, org_id, indicador_id, periodo, valor, comentario) values (prueba.id('m:med'), prueba.id('A'), prueba.id('A:indicador'), '2027-07-01', 777, 'SOLO DE A');
insert into auditoria_agenda (id, org_id, auditoria_id, fecha, tema) values (prueba.id('m:age'), prueba.id('A'), prueba.id('m:aud:A'), '2027-07-01', 'SOLO DE A');
insert into auditoria_equipo (org_id, auditoria_id, usuario_id, papel) values (prueba.id('A'), prueba.id('m:aud:A'), prueba.id('auditor'), 'lider');
insert into contactos (id, org_id, nombre) values (prueba.id('m:con'), prueba.id('A'), 'SOLO DE A');
insert into documentos (id, org_id, codigo, titulo) values (prueba.id('m:doc'), prueba.id('A'), 'M', 'SOLO DE A');
insert into contactos (id, org_id, nombre) select prueba.id('m:resp:' || e), prueba.id(e), 'x' from unnest(array['A','B']) e;
insert into hallazgos (id, org_id, auditoria_id, clausula_id, consecutivo, folio, tipo, descripcion, evidencia_objetiva, requisito_incumplido, fuente_nc, responsable_contacto_id, motivo_cambio)
values (prueba.id('m:hal'), prueba.id('A'), prueba.id('m:aud:A'), prueba.id('real:clausula:1'), 1, 'x', 'observacion', 'SOLO DE A', 'SOLO DE A', 'SOLO DE A', 'auditoria_interna', prueba.id('m:resp:A'), 'MOTIVO DE A');
insert into proyectos (id, org_id, nombre, etapa) values (prueba.id('m:pro'), prueba.id('A'), 'SOLO DE A', 'diagnostico');
create table prueba.mudanzas (tabla text, sql text, viejo text);
insert into prueba.mudanzas values
  ('mediciones', format('update mediciones set indicador_id = %L, org_id = %L, valor = 5, comentario = ''de B'' where id = %L returning ''hecho''', prueba.id('B:indicador'), prueba.id('B'), prueba.id('m:med')), 'SOLO DE A'),
  ('auditoria_agenda', format('update auditoria_agenda set auditoria_id = %L, org_id = %L, tema = ''de B'' where id = %L returning ''hecho''', prueba.id('m:aud:B'), prueba.id('B'), prueba.id('m:age')), 'SOLO DE A'),
  ('auditoria_equipo', format('update auditoria_equipo set auditoria_id = %L, org_id = %L, usuario_id = %L where auditoria_id = %L returning ''hecho''', prueba.id('m:aud:B'), prueba.id('B'), prueba.id('consultor'), prueba.id('m:aud:A')), prueba.id('auditor')::text),
  ('contactos', format('update contactos set org_id = %L, nombre = ''de B'' where id = %L returning ''hecho''', prueba.id('B'), prueba.id('m:con')), 'SOLO DE A'),
  ('documentos', format('update documentos set org_id = %L, titulo = ''de B'' where id = %L returning ''hecho''', prueba.id('B'), prueba.id('m:doc')), 'SOLO DE A'),
  ('hallazgos', format('update hallazgos set auditoria_id = %L, org_id = %L, descripcion = ''de B'', evidencia_objetiva = ''de B'', requisito_incumplido = null, responsable_contacto_id = %L where id = %L returning ''hecho''', prueba.id('m:aud:B'), prueba.id('B'), prueba.id('m:resp:B'), prueba.id('m:hal')), 'SOLO DE A'),
  ('proyectos', format('update proyectos set org_id = %L, nombre = ''de B'', etapa = ''documentacion'' where id = %L returning ''hecho''', prueba.id('B'), prueba.id('m:pro')), 'SOLO DE A');
grant select on prueba.mudanzas to authenticated;
select total as viejas from (select renglones as total from prueba.mudanzas_viejas where tabla = 'TOTAL') x \gset
select prueba.ultimo() as marca \gset
select prueba.igual('se muda y se corrige · ' || tabla, prueba.ve('consultor', 'aal2', sql), 'hecho') from prueba.mudanzas;
-- Lo que esa persona lee de lo nuevo: operación, qué guardó, contexto y si enseña lo viejo o a la otra empresa.
create function prueba.lee_mudanza(p_clave text, p_tabla text, p_desde bigint, p_otra text) returns text language sql as $$
  select prueba.ve(p_clave, 'aal2', format('select coalesce(string_agg(concat_ws('' '', l.operacion, case when l.antes is null then ''-'' else ''antes'' end,
        case when l.despues is null then ''-'' else ''despues'' end, l.contexto,
        case when to_jsonb(l)::text like ''%%'' || m.viejo || ''%%'' then ''con lo viejo'' else ''sin lo viejo'' end,
        case when to_jsonb(l)::text like ''%%%s%%'' then ''NOMBRA A LA OTRA'' end), '', '' order by l.id), ''nada'')
      from audit_logs l join prueba.mudanzas m on m.tabla = l.tabla where l.id > %s and l.tabla = %L', prueba.id(p_otra), p_desde, p_tabla)) $$;
select prueba.igual('sólo B: entró, sin nada de A · ' || tabla, prueba.lee_mudanza('administracion', tabla, :marca, 'A'),
  'UPDATE - despues Entró desde otra organización sin lo viejo') from prueba.mudanzas;
select prueba.igual('sólo A: salió, con lo que tenía · ' || tabla, prueba.lee_mudanza('auditor', tabla, :marca, 'B'),
  'UPDATE antes - Salió hacia otra organización con lo viejo') from prueba.mudanzas;
-- Los dos historiales se leen con la empresa nueva: tampoco enseñan nada de la anterior.
create function prueba.lee_historial(p_clave text) returns text language sql as $$
  select prueba.ve(p_clave, 'aal2', format('select coalesce(string_agg(concat_ws('' '', campo, coalesce(antes, ''-''), coalesce(despues, ''-''), coalesce(motivo, ''-'')), '', '' order by campo), ''nada'')
    from hallazgos_historial where hallazgo_id = %L', prueba.id('m:hal'))) $$;
create function prueba.lee_etapas(p_clave text) returns text language sql as $$
  select prueba.ve(p_clave, 'aal2', format('select coalesce(string_agg(titulo, '', '' order by length(titulo)), ''nada'') from bitacora_proyecto where proyecto_id = %L', prueba.id('m:pro'))) $$;
select prueba.igual('historial del hallazgo · sólo B: qué cambió, sin nada de A', prueba.lee_historial('administracion'),
  format('auditoria_id - %s -, descripcion - de B -, evidencia_objetiva - de B -, requisito_incumplido - - -, responsable_contacto_id - %s -', prueba.id('m:aud:B'), prueba.id('m:resp:B')));
select prueba.igual('historial del hallazgo · sólo A: nada', prueba.lee_historial('auditor'), 'nada');
select prueba.igual('etapas del proyecto · sólo B: no nombra la anterior', prueba.lee_etapas('administracion'), 'Cambio de etapa: documentacion');
select prueba.igual('etapas del proyecto · sólo A: nada', prueba.lee_etapas('auditor'), 'nada');
-- Ya en B, sin mudanza, los dos anotan como siempre. El motivo nuevo sí va al mudarse.
savepoint sin_mudanza;
update hallazgos set descripcion = 'otra', motivo_cambio = 'porque sí' where id = prueba.id('m:hal');
update hallazgos set descripcion = 'y otra' where id = prueba.id('m:hal');
update proyectos set etapa = 'auditoria_interna' where id = prueba.id('m:pro');
select prueba.igual('historial del hallazgo · sin mudanza, antes, después y motivo',
  (select string_agg(concat_ws(' > ', antes, despues, motivo), ', ' order by despues) from hallazgos_historial where hallazgo_id = prueba.id('m:hal') and campo = 'descripcion' and antes is not null),
  'de B > otra > porque sí, otra > y otra > porque sí');
select prueba.igual('etapas del proyecto · sin mudanza, nombra las dos', prueba.lee_etapas('administracion'),
  'Cambio de etapa: documentacion, Cambio de etapa: documentacion → auditoria_interna');
rollback to savepoint sin_mudanza;
insert into hallazgos (id, org_id, auditoria_id, clausula_id, consecutivo, folio, tipo, descripcion, evidencia_objetiva, fuente_nc, motivo_cambio)
values (prueba.id('m:hal2'), prueba.id('A'), prueba.id('m:aud:A'), prueba.id('real:clausula:1'), 2, 'x', 'observacion', 'x', 'x', 'auditoria_interna', 'MOTIVO DE A');
update hallazgos set auditoria_id = prueba.id('m:aud:B'), motivo_cambio = 'mal capturado' where id = prueba.id('m:hal2');
select prueba.igual('historial del hallazgo · el motivo escrito al mudar sí queda',
  (select string_agg(concat_ws(' ', campo, coalesce(antes, '-'), motivo), ', ') from hallazgos_historial where hallazgo_id = prueba.id('m:hal2')), 'auditoria_id - mal capturado');
-- Un trigger nuevo que escriba en otra tabla con valores de la fila vieja tiene que pasar por aquí.
select prueba.igual('las funciones de trigger que escriben en otra tabla y miran la fila vieja son las revisadas',
  (select string_agg(proname, ',' order by proname) from pg_proc where pronamespace = 'public'::regnamespace and prorettype = 'trigger'::regtype
      and prosrc ~* '\mold\M' and prosrc ~* '(insert\s+into|update\s+public\.|delete\s+from)'),
  'cuest_bitacora_lectores,jubilar_vencimiento_anterior,jubilar_version_anterior,propagar_particion_de_la_nom,propagar_particion_de_la_norma,registrar_bitacora,registrar_cambio_etapa,registrar_historial_hallazgo,revocar_soporte_sin_administrador');
select prueba.igual('los dos renglones llevan autor y el mismo registro',
  (select string_agg(n || ' ' || autor || ' ' || registros, ',') from (
     select count(*) as n, bool_and(usuario_id = prueba.id('consultor')) as autor, count(distinct registro_id) as registros
       from audit_logs where id > :marca and tabla in ('mediciones','contactos') group by tabla) x), '2 true 1,2 true 1');
select prueba.ultimo() as marca \gset
select set_config('app.contexto', 'Motivo previo', true) as x \gset
update contactos set org_id = prueba.id('A') where id = prueba.id('m:con');
update contactos set nombre = 'otra vez' where id = prueba.id('m:con');
select set_config('app.contexto', '', true) as x \gset
update contactos set nombre = 'y otra' where id = prueba.id('m:con');
select prueba.igual('el contexto que ya hubiera se conserva; sin mudanza, un renglón como siempre',
  (select string_agg(concat_ws(' ', e, case when antes is null then '-' else 'antes' end, case when despues is null then '-' else 'despues' end, coalesce(contexto, 'nulo')), ', ' order by l.id)
     from audit_logs l join unnest(array['A','B']) e on prueba.id(e) = l.org_id where l.id > :marca),
  'B antes - Motivo previo · Salió hacia otra organización, A - despues Motivo previo · Entró desde otra organización, A antes despues Motivo previo, A antes despues nulo');
select prueba.igual('contar_mudanzas_bitacora.sql cuenta la mudanza vieja, y ninguna de las nuevas',
  (select renglones::text from prueba.mudanzas_viejas where tabla = 'sitios') || ' ' || (select renglones = :viejas from prueba.mudanzas_viejas where tabla = 'TOTAL'), '1 true');
rollback;
-- «Nunca tuvo administrador» se consulta en la bitácora: mudar la asignación no lo borra.
begin;
insert into auth.users (id, email, aud, role, raw_user_meta_data) values (prueba.id('cli_m'), 'cli_m@prueba.local', 'authenticated', 'authenticated', '{"nombre":"cli_m"}');
insert into organizaciones (id, razon_social, estado) select prueba.id('m:' || n), 'M' || n, 'activo' from generate_series(1, 3) n;
insert into usuarios_organizaciones (usuario_id, org_id, rol_cliente) values (prueba.id('cli_m'), prueba.id('m:1'), 'administrador');
update usuarios_organizaciones set org_id = prueba.id('m:2') where usuario_id = prueba.id('cli_m');
delete from usuarios_organizaciones where usuario_id = prueba.id('cli_m');
update organizaciones set tipo_servicio = 'plataforma' where razon_social in ('M1','M2','M3');
select prueba.igual('primer administrador tras mudar una asignación · ' || que,
  regexp_replace(prueba.ve('socio', 'aal2', format('select asignar_primer_administrador(%L, %L)::text', prueba.id('m:' || n), prueba.id('cli_m'))), '^42501 Esta empresa (ya tuvo administrador).*', '\1'), sale)
  from (values (1, 'la que lo tuvo', 'ya tuvo administrador'), (2, 'la que lo recibió', 'ya tuvo administrador'), (3, 'control: la que nunca', '')) v(n, que, sale);
rollback;

\echo '── T35 · 7 · Filas viejas cruzadas'
select prueba.igual('revisar_accion_origen.sql encuentra cada enlace viejo, y ninguno más',
  (select string_agg(tabla || '.' || columna, ',' order by tabla, columna) from prueba.cruzadas where empresa = 'Empresa A' and empresa_apuntada = 'Empresa B')
  || ' ' || (select count(*) from prueba.cruzadas),
  'adjuntos.accion_id,adjuntos.asistente_id,adjuntos.documento_id,adjuntos.hallazgo_id,adjuntos.item_id,adjuntos.obligacion_id,adjuntos.sesion_id,adjuntos.vencimiento_id,'
  'cambios_sgc.accion_origen_id,contactos.sitio_id,documentos.proceso_id,documentos.proyecto_id,documentos.version_vigente_id,'
  'hallazgos.item_id,hallazgos.nc_origen_id,hallazgos.riesgo_id,indicadores.proceso_id,riesgos.proceso_id 18');
begin;
select prueba.igual('se sigue pudiendo editar · ' || t, prueba.ve('consultor', 'aal2',
  format('update %I set %I = ''Editado'' where id = %L returning %I', t, c, prueba.viejo(n), c)), 'Editado')
  from (values (1, 'contactos', 'nombre'), (2, 'documentos', 'titulo'), (3, 'hallazgos', 'evidencia_objetiva'),
               (4, 'indicadores', 'nombre'), (5, 'riesgos', 'descripcion'), (6, 'adjuntos', 'titulo')) v(n, t, c);
select prueba.igual('…y corregir, apuntando a lo suyo', prueba.ve('consultor', 'aal2',
  format('update documentos set proceso_id = %L where id = %L returning ''hecho''', prueba.id('A:proceso'), prueba.viejo(2))), 'hecho');
rollback;
-- Heredan la empresa: acciones de A cuyo hallazgo ya está en B. Con algo ligado, la base no
-- las puede pasar a B; el error dice qué corregir, y corregirlo funciona.
begin;
insert into hallazgos (id, org_id, auditoria_id, clausula_id, consecutivo, folio, tipo, descripcion, evidencia_objetiva, fuente_nc)
select prueba.id('c:h:' || e), prueba.id(e), prueba.id(e || ':aud:sin'), prueba.id('real:clausula:1'), 450, 'x', 'observacion', 'x', 'x', 'auditoria_interna' from unnest(array['A','B']) e;
insert into acciones (id, org_id, hallazgo_id, consecutivo, folio, descripcion, fecha_compromiso)
select prueba.id('c:acc:' || n), prueba.id('A'), prueba.id('c:h:A'), 450 + n, 'x', 'x', '2027-01-01' from generate_series(1, 2) n;
insert into adjuntos (id, org_id, ruta, nombre, accion_id) values (prueba.id('c:adj'), prueba.id('A'), 'x/n', 'n', prueba.id('c:acc:1'));
insert into adjuntos (id, org_id, ruta, nombre, accion_id, tarea_etapa_id) values (prueba.id('c:adj2'), prueba.id('A'), 'x/n2', 'n', prueba.id('c:acc:1'), prueba.id('A:tarea'));
alter table acciones disable trigger user;
update acciones set hallazgo_id = prueba.id('c:h:B') where id in (prueba.id('c:acc:1'), prueba.id('c:acc:2'));
alter table acciones enable trigger user;
select prueba.rechaza('editar una fila cruzada con algo ligado dice qué corregir', 'consultor', 'aal2',
  format('update acciones set descripcion = ''y'' where id = %L returning ''x''', prueba.id('c:acc:1')), 'El registro de origen de éste es de otra organización: corrige ese enlace para poder guardar$');
select prueba.igual('…corregir el enlace funciona, y sin nada ligado se edita', prueba.ve('consultor', 'aal2',
  format('update acciones set hallazgo_id = %L, descripcion = ''y'' where id = %L returning ''hecho''', prueba.id('c:h:A'), prueba.id('c:acc:1')))
  || ' ' || prueba.ve('consultor', 'aal2', format('update acciones set descripcion = ''y'' where id = %L returning ''hecho''', prueba.id('c:acc:2'))), 'hecho hecho');
alter table adjuntos disable trigger user;
update adjuntos set tarea_etapa_id = prueba.id('B:tarea') where id = prueba.id('c:adj2');
alter table adjuntos enable trigger user;
select prueba.rechaza('…lo mismo si lo que estorba es otro enlace de la propia fila', 'consultor', 'aal2',
  format('update adjuntos set titulo = ''y'' where id = %L returning ''x''', prueba.id('c:adj2')), 'El registro de origen de éste es de otra organización');
select prueba.rechaza('mudar a propósito una fila sana con algo ligado conserva su mensaje', 'consultor', 'aal2',
  format('update acciones set hallazgo_id = %L where id = %L returning ''x''', prueba.id('c:h:B'), prueba.id('c:acc:1')), 'tiene información ligada en su organización: no pasa a otra');
rollback;
begin;
update contactos set nombre = E'Con\x0bcontrol\x01 & <b>' where id = prueba.viejo(1);
select prueba.igual('revisar_accion_origen.sql no truena con caracteres de control',
  (select fila from prueba.cruzadas where fila_id = prueba.viejo(1)) || ' ' || (select count(*) from prueba.cruzadas), 'Con control  & <b> 18');
rollback;
