-- Comprobaciones de 20261228120000_bitacora_legible.sql [F06·B5 · T24]. Corre como
-- postgres DESPUÉS de la migración, sobre 10_siembra.sql y las siembras de f06_b1.
\set ON_ERROR_STOP 1
\set QUIET 1
\pset tuples_only on
\pset format unaligned
set client_min_messages = warning;

-- Una consulta de UN valor sobre TODA la bitácora legible, página por página, como esa
-- persona. `p_args`: los filtros, con coma al final. Si un renglón no baja del anterior, lo
-- entrega repetido y ahí termina: así falla quien cuenta, en vez de no acabar nunca.
create function prueba.hojear(p_args text) returns setof jsonb language plpgsql as $$
declare v_id bigint; v_n int; f jsonb;
begin
  loop
    v_n := 0;
    for f in execute format('select to_jsonb(b) from public.bitacora_legible(%s p_antes_de => %L) b', p_args, v_id) loop
      return next f;
      if (f ->> 'id')::bigint >= v_id then return; end if;
      v_n := v_n + 1; v_id := (f ->> 'id')::bigint;
    end loop;
    exit when v_n = 0;
  end loop;
end $$;
create function prueba.lee(p_clave text, p_args text, p_valor text, p_donde text default 'true') returns text language sql as $$
  select prueba.ve(p_clave, 'aal2', format('select (%s)::text from prueba.hojear(%L) f where %s', p_valor, p_args, p_donde)) $$;
grant execute on all functions in schema prueba to authenticated, service_role, anon;
grant select on all tables in schema prueba to authenticated;
\set todo '\'p_con_ruido => true,\''

\echo '── 1 · Quién puede'
select prueba.igual('sólo authenticated la ejecuta',
  (select string_agg(r || ':' || has_function_privilege(r, p.oid, 'EXECUTE'), ',' order by r) from pg_proc p, unnest(array['anon','authenticated','service_role']) r where p.proname = 'bitacora_legible'),
  'anon:false,authenticated:true,service_role:false');
select prueba.igual('es de quien la llama y no escribe', (select prosecdef || ' ' || provolatile::text from pg_proc where proname = 'bitacora_legible'), 'false s');
select prueba.rechaza('no la llama · ' || clave, clave, 'aal2', 'select count(*)::text from bitacora_legible(p_con_ruido => true)', 'Sólo un socio')
  from prueba.personas where rol <> 'socio' or not activo order by clave;
select prueba.rechaza('no la llama · service_role', 'service_role', 'aal2', 'select count(*)::text from bitacora_legible()', 'permission denied');
select prueba.igual('la política de audit_logs es la de antes', (select string_agg(p::text, ';') from pg_policies p where tablename = 'audit_logs'), (select texto from prueba.politica));

\echo '── 2 · Qué renglones'
-- Contra la tabla misma, con la política, menos lo que se aparta. Quién es quién, a mano.
create table prueba.cuentas as
  select prueba.id(clave) as id, 'dev' as de from prueba.personas where es_dev
  union all select prueba.id('dev_borrado'), 'dev'
  union all select prueba.id(c), 'plataforma' from unnest(array['cli_p_resp','cli_p_colab','cli_p_borrado']) c;
create view prueba.apartados with (security_invoker = true) as
  select l.id from public.audit_logs l where
    (l.org_id is null and l.registro_id in (select a.registro_id from public.audit_logs a where a.org_id is null and coalesce(a.despues, a.antes) ->> 'es_demo' = 'true'))
    or l.usuario_id in (select id from prueba.cuentas where de = 'dev')
    or (l.tabla = 'usuarios' and l.registro_id in (select id::text from prueba.cuentas where de = 'dev'))
    or (l.tabla in ('usuarios_organizaciones','push_suscripciones','accesos_cortados','cuest_lectores_gr1') and coalesce(l.despues, l.antes) ->> 'usuario_id' in (select id::text from prueba.cuentas where de = 'dev'))
    or (l.tabla in ('auth','usuarios','usuarios_organizaciones','push_suscripciones') and l.usuario_id in (select id from prueba.cuentas where de = 'plataforma'));
grant select on prueba.cuentas, prueba.apartados to authenticated;
select prueba.igual('el socio recibe lo que la política le deja ver, completo',
  prueba.lee('socio', :todo, 'string_agg(f ->> ''id'', '','' order by (f ->> ''id'')::bigint)'),
  prueba.ve('socio', 'aal2', $$select string_agg(id::text, ',' order by id) from audit_logs where id not in (select id from prueba.apartados)$$));
select prueba.igual('sus empresas, y lo que no tiene empresa',
  prueba.lee('socio', :todo, 'string_agg(distinct coalesce((select e from unnest(array[''A'',''B'',''D'',''P'',''Q'',''R'',''Z'']) e where prueba.id(e)::text = f ->> ''org_id''), case when f ->> ''org_id'' is null then ''ninguna'' else ''otra'' end), '','')'), 'A,B,ninguna,Z');
select prueba.igual('el socio de pruebas, sólo la suya', prueba.lee('socio_dev', :todo, 'string_agg(distinct f ->> ''empresa'', '','') || count(*) filter (where f ->> ''org_id'' is null)'), 'Empresa D0');
select prueba.igual('nada de pruebas ni de plataforma en lo del socio', prueba.lee('socio', :todo, 'count(*)', 'f::text ~ ''SECRETO-(DEV|P)|Empresa [DPQ]'''), '0');
select prueba.igual('pedir P sin soporte no da nada', prueba.lee('socio', format('p_con_ruido => true, p_org => %L,', prueba.id('P')), 'count(*)'), '0');
select prueba.igual('pedir D, tampoco', prueba.lee('socio', format('p_con_ruido => true, p_org => %L,', prueba.id('D')), 'count(*)'), '0');


-- Lo que cada quien hace en su cuenta, y lo que le hacen.
create function prueba.de_cuentas(p_marca text) returns text language sql as $$
  select coalesce(prueba.lee('socio', 'p_con_ruido => true,', format('string_agg(distinct substring(f::text from %L), '','')', p_marca || ' ([a-z_]+)')), 'nada') $$;
select prueba.igual('lo propio: sólo el cliente de consultoría', prueba.de_cuentas('PROPIO'), 'cli_admin,cli_p_admin');   -- cli_p_admin todavía no es de P
select prueba.igual('lo que Summit les hace: sólo al de plataforma', prueba.de_cuentas('AJENO'), 'cli_p_resp');
select prueba.igual('y con autor', prueba.lee('socio', :todo, 'string_agg(distinct f ->> ''autor'', '','') || count(*)', 'f::text like ''%AJENO%'''), 'socio2');
select prueba.igual('lo que hace el sistema, igual', prueba.de_cuentas('SISTEMA'), 'cli_p_resp');
select prueba.igual('el alta de una cuenta de plataforma sale', prueba.lee('socio', :todo, 'count(*)', format('f ->> ''registro_id'' = %L and f ->> ''operacion'' = ''INSERT'' and f ->> ''tabla'' = ''usuarios''', prueba.id('cli_p_resp'))), '1');
select prueba.igual('pedir a una persona dev no da nada', prueba.lee('socio', format('p_con_ruido => true, p_persona => %L,', prueba.id('socio_dev')), 'count(*)'), '0');
select prueba.igual('una cuenta dev sí se ve en lo suyo', prueba.lee('socio_dev', :todo, 'bool_or(f ->> ''usuario_id'' is not null) or count(*) > 0'), 'true');

select prueba.igual('cuentas_de_plataforma(): las de P, a un socio',
  prueba.ve('socio', 'aal2', 'select string_agg(p.clave, '','' order by p.clave) from cuentas_de_plataforma() c join prueba.personas p on prueba.id(p.clave) = c'), 'cli_p_colab,cli_p_resp');
select prueba.igual('cuentas_de_plataforma(): también la que ya se borró',
  prueba.ve('socio', 'aal2', 'select (not exists (select 1 from usuarios where id = prueba.id(''cli_p_borrado''))) || '' '' || count(*) from cuentas_de_plataforma() c where c = prueba.id(''cli_p_borrado'')'), 'true 1');
select prueba.igual('lo propio de una cuenta de plataforma ya borrada no sale', prueba.lee('socio', :todo, 'count(*)', format('f ->> ''usuario_id'' = %L', prueba.id('cli_p_borrado'))), '0');
select prueba.igual('y sí está en la tabla', (select (count(*) >= 2)::text from audit_logs where usuario_id = prueba.id('cli_p_borrado')), 'true');
select prueba.igual('cuentas_de_plataforma(): a nadie más', string_agg(prueba.ve(clave, 'aal2', 'select count(*)::text from cuentas_de_plataforma()'), ',' ), '0,0,0,0') from unnest(array['consultor','cli_admin','socio_baja','socio_dev']) clave;
select prueba.rechaza('cuentas_de_plataforma() · service_role', 'service_role', 'aal2', 'select count(*)::text from cuentas_de_plataforma()', 'permission denied');

\echo '── 3 · Con soporte vigente'
select prueba.igual('nombrar administrador', prueba.ve('socio', 'aal2', format('select ''listo'' from asignar_primer_administrador(%L, %L)', prueba.id('P'), prueba.id('cli_p_admin'))), 'listo');
select prueba.igual('pedir soporte', prueba.ve('socio', 'aal2', format('select ''listo'' from soporte_solicitar(%L, %L, ''prueba'')', prueba.id('P'), prueba.id('socio'))), 'listo');
select prueba.igual('pendiente todavía no abre', prueba.lee('socio', format('p_org => %L,', prueba.id('P')), 'count(*)'), '0');
select prueba.igual('autorizarlo', prueba.ve('cli_p_admin', 'aal2', format('select ''listo'' from cliente_responder_soporte(%L, true)', (select id from soportes_autorizados where org_id = prueba.id('P')))), 'listo');
select prueba.igual('con soporte se lee P', prueba.lee('socio', format('p_org => %L,', prueba.id('P')), 'count(*) > 0 and bool_and(f ->> ''empresa'' = ''Empresa P'')'), 'true');
select prueba.igual('y nada de sus cuestionarios', prueba.lee('socio', format('p_org => %L,', prueba.id('P')), 'count(*)', 'f ->> ''tabla'' like ''cuest%'''), '0');
select prueba.igual('ni lo propio de su gente, ya con administrador', prueba.de_cuentas('PROPIO'), 'cli_admin');
select prueba.igual('pero sí lo que Summit les hace', prueba.de_cuentas('AJENO'), 'cli_p_resp');
select prueba.igual('otro socio, sin soporte, sigue sin verla', prueba.lee('socio_2', format('p_org => %L,', prueba.id('P')), 'count(*)'), '0');
select prueba.igual('revocarlo', prueba.ve('cli_p_admin', 'aal2', format('select ''listo'' from cliente_revocar_soporte(%L)', (select id from soportes_autorizados where org_id = prueba.id('P')))), 'listo');
select prueba.igual('revocado, se cierra', prueba.lee('socio', format('p_org => %L,', prueba.id('P')), 'count(*)'), '0');

\echo '── 4 · Qué valores'
-- Escrito a mano: TODO lo que no se lee, por tabla. Lo que no esté aquí tiene que salir, y
-- lo que esté, no. Una columna nueva cae en «columna nueva» hasta decidirse.
create temp table callan (tabla text, columnas text);
insert into callan values
  ('organizaciones', 'es_demo logotipo_url'), ('usuarios', 'avatar_url preferencias_aviso'), ('config_firma', 'logotipo_url plantillas plazos_default'),
  ('documento_versiones', 'archivo_ruta archivo_tamano archivo_tipo avisos_conversion markdown'), ('adjuntos', 'ruta'), ('hallazgos', 'causa_analisis'),
  ('asistentes', 'curp'), ('push_suscripciones', 'auth endpoint fallos p256dh ultimo_envio_en usuario_id'),
  ('soportes_autorizados', 'persona_id respondido_en respondido_por revocado_en revocado_por solicitado_en solicitado_por solicitante_correo'),
  ('accesos_cortados', 'cortado_en cortado_por'),
  ('normas', 'es_demo'), ('norma_clausulas', 'es_demo orden'), ('noms', 'es_demo'), ('nom_requisitos', 'es_demo orden'), ('obligacion_tipos', 'es_demo orden'),
  ('cursos', 'es_demo'), ('proveedores_capacitacion', 'es_demo'),
  ('procesos', 'orden'), ('sitio_areas', 'orden'), ('tareas_etapa', 'orden'), ('programa_procesos', 'orden'), ('auditoria_agenda', 'orden'), ('auditoria_items', 'orden'), ('obligaciones', 'orden'),
  ('acciones', 'consecutivo_cliente');
create temp table respuesta as
  select f from (select prueba.lee('socio_2', format('p_con_ruido => true, p_persona => %L,', prueba.id('socio_2')), 'jsonb_agg(f)') as j) x, jsonb_array_elements(x.j::jsonb) f;
create temp table tecnicas as select unnest(array['creado_en','creado_por','actualizado_en','actualizado_por','consecutivo','evaluado_en','evaluado_por','evaluado_por_id','hecha_en','hecha_por']) as c;

select prueba.igual('en un cambio sale cada columna, y sin valor justo las decididas', coalesce(string_agg(mal, '; '), 'bien'), 'bien') from (
  select b.tabla || ': de más [' || coalesce(string_agg(x.campo, ' ') filter (where x.calla and not x.debe), '') || '] de menos [' || coalesce(string_agg(x.campo, ' ') filter (where x.debe and not x.calla), '') || ']' as mal
    from prueba.con_bitacora b
    join respuesta r on r.f ->> 'tabla' = b.tabla and r.f ->> 'operacion' = 'UPDATE' and r.f ->> 'contexto' is not distinct from case when b.tabla like 'cuest%' then null else 'marcas' end
    cross join lateral (select c ->> 'campo' as campo, coalesce((c ->> 'oculto')::boolean, false) as calla,
                               b.tabla like 'cuest%' or c ->> 'campo' = 'columna_futura'
                               or c ->> 'campo' = any (string_to_array(coalesce((select columnas from callan where tabla = b.tabla), ''), ' ')) as debe
                          from jsonb_array_elements(r.f -> 'cambios') c) x
   group by b.tabla having bool_or(x.calla <> x.debe)) y;
select prueba.igual('ninguna columna cambiada se queda sin decir', coalesce(string_agg(b.tabla || '.' || a.attname, ' '), 'bien'), 'bien')
  from prueba.con_bitacora b join pg_attribute a on a.attrelid = ('public.' || b.tabla)::regclass and a.attnum > 0 and not a.attisdropped and a.attname not in ('id', 'org_id')
 where a.attname not in (select c from tecnicas)
   and not exists (select 1 from respuesta r, jsonb_array_elements(r.f -> 'cambios') c where r.f ->> 'tabla' = b.tabla and r.f ->> 'operacion' = 'UPDATE' and c ->> 'campo' = a.attname);
select prueba.igual('el ruido técnico no sale', (select count(*) from respuesta r, jsonb_array_elements(r.f -> 'cambios') c where c ->> 'campo' in (select t.c from tecnicas t))::text, '0');
select prueba.igual('ningún valor callado en toda la respuesta, tampoco en altas y bajas',
  coalesce((select string_agg(distinct m[1], ' ') from respuesta r, regexp_matches(r.f::text, '(?:VIEJO|NUEVO):([a-z0-9_]+\.[a-z0-9_]+)', 'g') m
    where m[1] like 'cuest%' or m[1] like '%.columna_futura' or split_part(m[1], '.', 2) in (select c from tecnicas)
       or exists (select 1 from callan c where c.tabla = split_part(m[1], '.', 1) and split_part(m[1], '.', 2) = any (string_to_array(c.columnas, ' ')))), 'ninguno'), 'ninguno');
select prueba.igual('la prueba sí vería un valor de más', (select (count(*) > 200)::text from respuesta r, regexp_matches(r.f::text, 'NUEVO:([a-z0-9_]+\.[a-z0-9_]+)', 'g') m), 'true');
select prueba.igual('un identificador que no se resuelve no sale crudo', (select count(*) from respuesta r where r.f::text ~ '(VIEJO|NUEVO):[a-z_]+\.[a-z_]*_id"')::text, '0');
select prueba.igual('altas y bajas: sólo lo que identifica', (select max(jsonb_array_length(f -> 'cambios'))::text from respuesta where f ->> 'operacion' <> 'UPDATE' and f ->> 'tabla' <> 'adjuntos'), '3');
select prueba.igual('tabla desconocida, archivo incrustado, objeto y contexto de cuestionarios', prueba.lee('socio', :todo, 'count(*)', 'f::text ~ ''SECRETO|data:|base64'''), '0');
select prueba.igual('un texto largo se corta en 200', prueba.lee('socio', :todo, 'max(length(f #>> ''{cambios,0,despues}''))', 'f::text like ''%LARGO%'''), '200');
select prueba.igual('ningún texto pasa de 200',
  prueba.lee('socio', :todo, 'max(greatest(length(f ->> ''registro''), length(f ->> ''contexto''), (select max(length(t #>> ''{}'')) from jsonb_path_query(f -> ''cambios'', ''strict $.**'') t where jsonb_typeof(t) = ''string''))) <= 200'), 'true');
select prueba.igual('no hay ninguna columna con la fila entera', (select string_agg(k, ',' order by k) from (select distinct jsonb_object_keys(f) k from respuesta) x),
  'auditoria_id,autor,cambios,contexto,creado_en,empresa,id,mudanza,operacion,org_id,partes,registro,registro_id,tabla,usuario_id,vivo');

\echo '── 5 · Los nombres'
select prueba.igual('cambio con persona del cliente', prueba.lee('socio', '', 'f #>> ''{cambios,1,despues}''', 'f::text like ''%LARGO%'''), 'Contacto A');
select prueba.igual('lo que apunta a otra empresa no trae su nombre', prueba.lee('socio', '', 'f -> ''cambios''', format('f ->> ''registro_id'' = %L and f ->> ''operacion'' = ''UPDATE''', prueba.viejo(1))),
  '[{"antes": null, "campo": "sitio_id", "despues": {"sin_nombre": true}}]');
select prueba.igual('de lo borrado, el nombre que quedó', prueba.lee('socio', '', 'string_agg(f #>> ''{partes,cambio_id}'' || '' '' || (f ->> ''vivo''), '','')', 'f ->> ''tabla'' = ''cambios_sgc_documentos'' and f #>> ''{partes,cambio_id}'' = ''Cambio borrado'''), 'Cambio borrado false,Cambio borrado false');
select prueba.igual('autor que ya no existe', prueba.lee('socio', '', '(f ->> ''autor'') is null and f ->> ''usuario_id'' is not null', 'f ->> ''registro'' = ''De nadie'''), 'true');
select prueba.igual('sin autor', prueba.lee('socio', '', 'bool_and(f ->> ''autor'' is null)', 'f ->> ''usuario_id'' is null'), 'true');
select prueba.igual('una cuenta, por su nombre', prueba.lee('socio', '', 'f ->> ''registro''', 'f ->> ''contexto'' like ''Baja de auditor%'''), 'auditor');
select prueba.igual('mudanza: dos renglones, cada uno en su empresa', prueba.lee('socio', '', 'string_agg((f ->> ''empresa'') || '' '' || (f ->> ''mudanza'') || '' '' || (f ->> ''vivo''), '','' order by f ->> ''mudanza'')', format('f ->> ''registro_id'' = %L and f ->> ''mudanza'' is not null', prueba.id('mudado'))),
  'Empresa B entro true,Empresa A salio false');
select prueba.igual('el de salida no nombra a la otra ni lleva su nombre nuevo', prueba.lee('socio', format('p_org => %L,', prueba.id('A')), 'count(*)', 'f ->> ''mudanza'' = ''salio'' and f::text ~ ''NOMBRE-EN-B|Empresa B'''), '0');
select prueba.igual('mudanza en un solo renglón: se anuncia, y sólo con lo de esta empresa',
  prueba.lee('socio', '', 'string_agg((f ->> ''mudanza'') || '' '' || (f ->> ''registro'') || '' '' || (f -> ''cambios''), ''; '' order by f ->> ''mudanza'', f ->> ''id'')',
             format('f ->> ''registro_id'' in (%L, %L, %L)', prueba.id('vieja:PA'), prueba.id('vieja:DA'), prueba.id('vieja:AP'))),
  'entro Ya en A [{"campo": "nombre", "despues": "Ya en A"}]; entro Ya en A [{"campo": "nombre", "despues": "Ya en A"}]; salio Salía de A [{"antes": "Salía de A", "campo": "nombre"}]');
select prueba.igual('la que dejó el trigger de antes, también',
  prueba.lee('socio', '', 'string_agg((f ->> ''empresa'') || '' '' || (f ->> ''mudanza'') || '' '' || (f -> ''cambios''), '','')', format('f ->> ''registro_id'' = %L and f ->> ''operacion'' = ''UPDATE''', prueba.viejo(7))),
  'Empresa B entro [{"campo": "nombre", "despues": "Mudado antes"}]');
select prueba.igual('lo que colgaba de ella, con el nombre que tuvo aquí', prueba.lee('socio', '', 'f #>> ''{partes,sitio_id}''', 'f ->> ''registro'' = ''Área vieja'''), 'Salía de A');
select prueba.igual('ningún nombre de un catálogo de pruebas', prueba.lee('socio', :todo, 'count(*)', 'f::text ~ ''SECRETO-DEV|PRUEBA-([12]-)?demo'''), '0');
select prueba.igual('ligado a uno de pruebas, se dice que no hay nombre',
  prueba.lee('socio', format('p_persona => %L, p_tablas => array[''proyecto_normas'',''auditoria_normas'',''obligaciones'',''vencimientos''],', prueba.id('consultor')),
             'string_agg(f ->> ''tabla'', '','' order by f ->> ''tabla'')', 'f -> ''cambios'' @> ''[{"despues":{"sin_nombre":true}}]'''), 'auditoria_normas,obligaciones,proyecto_normas,vencimientos');
select prueba.igual('una norma real ya borrada conserva su nombre', prueba.lee('socio', 'p_tablas => array[''proyecto_normas''],', 'string_agg(f #>> ''{partes,norma_id}'', '','')', 'f::text like ''%BORRADA-REAL%'''), 'BORRADA-REAL,BORRADA-REAL');
select prueba.igual('un hallazgo vivo trae su auditoría', prueba.lee('socio', '', 'bool_and(f ->> ''vivo'' = ''true'' and f ->> ''auditoria_id'' = prueba.id(''A:aud:emitida'')::text)', format('f ->> ''registro_id'' = %L', prueba.id('A:h:emitido'))), 'true');

\echo '── 6 · Filtros y páginas'
select prueba.igual('mediciones e inicios de sesión, ocultos de entrada', prueba.lee('socio', '', 'count(*)', 'f ->> ''tabla'' = ''mediciones'' or f ->> ''operacion'' = ''inicio_sesion'''), '0');
select prueba.igual('y visibles con la casilla', prueba.lee('socio', :todo, 'count(*) filter (where f ->> ''tabla'' = ''mediciones'') > 0 and count(*) filter (where f ->> ''operacion'' = ''inicio_sesion'') > 0'), 'true');
select prueba.igual('por persona', prueba.lee('socio', format('p_persona => %L,', prueba.id('consultor')), 'string_agg(distinct f ->> ''autor'', '','')'), 'consultor');
select prueba.igual('por tablas', prueba.lee('socio', 'p_tablas => array[''hallazgos'',''sitios''],', 'string_agg(distinct f ->> ''tabla'', '','')'), 'hallazgos,sitios');
select prueba.igual('sin ninguna tabla, nada', prueba.lee('socio', 'p_tablas => ''{}'',', 'count(*)'), '0');
insert into audit_logs (tabla, registro_id, operacion, org_id, despues, creado_en) values
  ('procesos', prueba.id('f1')::text, 'INSERT', prueba.id('A'), '{"nombre":"23:30 del 5"}', '2025-03-06 05:30Z'), ('procesos', prueba.id('f2')::text, 'INSERT', prueba.id('A'), '{"nombre":"00:30 del 6"}', '2025-03-06 06:30Z');
select prueba.igual('los días son los de Ciudad de México', prueba.lee('socio', 'p_desde => ''2025-03-05'', p_hasta => ''2025-03-05'',', 'string_agg(f ->> ''registro'', '','')'), '23:30 del 5');
select prueba.igual('el día de cierre entra completo', prueba.lee('socio', 'p_desde => ''2025-03-06'', p_hasta => ''2025-03-06'',', 'string_agg(f ->> ''registro'', '','')'), '00:30 del 6');
select prueba.igual('fechas al revés, nada y sin error', prueba.lee('socio', 'p_desde => ''2025-03-06'', p_hasta => ''2025-03-01'',', 'count(*)'), '0');

select prueba.igual('ningún renglón sale dos veces', prueba.lee('socio', :todo, 'count(*) - count(distinct f ->> ''id'')'), '0');
-- Se lee una página, entran renglones y se sigue: ni repite ni salta.
create function prueba.con_altas() returns text language plpgsql as $$
declare
  todos bigint[] := (select array_agg((f ->> 'id')::bigint) from (select jsonb_array_elements(prueba.lee('socio', 'p_con_ruido => true,', 'jsonb_agg(f)')::jsonb) f) x);
  vistos bigint[] := '{}'; pag bigint[]; hojas int := 0;
begin
  loop
    pag := prueba.ve('socio', 'aal2', format('select array_agg(id order by id desc)::text from bitacora_legible(p_con_ruido => true, p_antes_de => %L)', vistos[cardinality(vistos)]))::bigint[];
    exit when pag is null;
    if pag[1] >= vistos[cardinality(vistos)] then return 'repite el renglón ' || pag[1]; end if;
    vistos := vistos || pag; hojas := hojas + 1;
    insert into audit_logs (tabla, operacion, org_id, despues) select 'procesos', 'INSERT', prueba.id('A'), '{"nombre":"entra mientras se lee"}' from generate_series(1, 7);
  end loop;
  return (vistos = todos) || ' ' || (hojas > 5) || ' ' || (cardinality(vistos) = (select count(distinct v) from unnest(vistos) v));
end $$;
select prueba.igual('paginar mientras entran renglones', prueba.con_altas(), 'true true true');
select prueba.igual('cada página trae 50', prueba.ve('socio', 'aal2', 'select count(*)::text from bitacora_legible()'), '50');
insert into audit_logs (tabla, registro_id, operacion, usuario_id, contexto) select 'auth', prueba.id('socio_dev'), 'inicio_sesion', prueba.id('socio_dev'), 'x' from generate_series(1, 60);
select prueba.igual('lo apartado no descuadra la página', prueba.ve('socio', 'aal2', 'select count(*) || '' '' || bool_or(usuario_id is not distinct from prueba.id(''socio_dev'')) from bitacora_legible(p_con_ruido => true)'), '50 false');
