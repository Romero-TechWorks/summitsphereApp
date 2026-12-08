-- Comprobaciones de 20261208120000_cuestionarios_nom035.sql [TW-CESARROEL · B1].
-- Corre como postgres DESPUÉS de la migración. Cada línea sale «OK …» o «FALLA …».
-- El doble envío simultáneo se prueba aparte, en correr.sh (dos sesiones).
\set ON_ERROR_STOP 1
\set QUIET 1
\pset tuples_only on
\pset format unaligned

-- ─── Ayudantes (esquema solo de pruebas) ──────────────────────────────────
create schema prueba;
create function prueba.ok(p_nombre text, p_cond boolean) returns text language sql as
  $$ select case when coalesce(p_cond, false) then 'OK    ' else 'FALLA ' end || p_nombre $$;
-- Debe fallar: OK si la sentencia lanza error (y no deja nada: corre en un subbloque).
create function prueba.falla(p_nombre text, p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return 'FALLA ' || p_nombre || ' (no dio error)';
exception when others then
  return 'OK    ' || p_nombre || '  [' || left(sqlerrm, 70) || ']';
end $$;
-- Quién soy: pone el JWT como lo pone PostgREST.
create function prueba.jwt(p_rol text, p_sub text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', coalesce(p_sub, ''), false),
         set_config('request.jwt.claims',
                    json_build_object('role', p_rol, 'sub', p_sub)::text, false);
$$;
grant usage on schema prueba to anon, authenticated, service_role;
grant execute on all functions in schema prueba to anon, authenticated, service_role;

\set como_postgres 'reset role; select prueba.jwt(\'\', null);'
\set como_anon     'reset role; select prueba.jwt(\'anon\', null); set role anon;'
\set como_service  'reset role; select prueba.jwt(\'service_role\', null); set role service_role;'
\set como_manuel   'reset role; select prueba.jwt(\'authenticated\', \'00000000-0000-0000-0000-0000000000a1\'); set role authenticated;'
\set como_amara    'reset role; select prueba.jwt(\'authenticated\', \'00000000-0000-0000-0000-0000000000a2\'); set role authenticated;'
\set como_carla    'reset role; select prueba.jwt(\'authenticated\', \'00000000-0000-0000-0000-0000000000a3\'); set role authenticated;'
\set como_otro     'reset role; select prueba.jwt(\'authenticated\', \'00000000-0000-0000-0000-0000000000a4\'); set role authenticated;'
\set como_dev      'reset role; select prueba.jwt(\'authenticated\', \'00000000-0000-0000-0000-0000000000a5\'); set role authenticated;'
\set como_cliente  'reset role; select prueba.jwt(\'authenticated\', \'00000000-0000-0000-0000-0000000000a6\'); set role authenticated;'

\echo '── 1 · Forma de la migración'
:como_postgres
select prueba.ok('regresión: los datos sembrados siguen (3 orgs, 6 usuarios, 2 proyectos)',
  (select count(*) from organizaciones) = 3 and (select count(*) from usuarios) = 6 and (select count(*) from proyectos) = 2);
select prueba.ok('6 tablas cuest_* con RLS activo',
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and c.relname like 'cuest\_%' and c.relrowsecurity) = 6);
select prueba.ok('rls-check §6: authenticated tiene SELECT en las 6',
  (select bool_and(has_table_privilege('authenticated', format('public.%I', t), 'SELECT'))
     from unnest(array['cuest_definiciones','cuest_aplicaciones','cuest_lectores_gr1','cuest_participantes','cuest_codigos','cuest_respuestas']) t));
select prueba.ok('anon no tiene ningún privilegio en las 6 tablas',
  not exists (select 1 from unnest(array['cuest_definiciones','cuest_aplicaciones','cuest_lectores_gr1','cuest_participantes','cuest_codigos','cuest_respuestas']) t,
                     unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p
               where has_table_privilege('anon', format('public.%I', t), p)));
select prueba.ok('anon no ejecuta ninguna función cuest_*',
  not exists (select 1 from pg_proc f join pg_namespace n on n.oid = f.pronamespace
               where n.nspname = 'public' and f.proname like 'cuest\_%' and has_function_privilege('anon', f.oid, 'EXECUTE')));
select prueba.ok('cuest_enviar: sólo service_role la ejecuta',
  not has_function_privilege('authenticated', 'public.cuest_enviar(uuid,text,jsonb,jsonb,jsonb,text,text)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.cuest_enviar(uuid,text,jsonb,jsonb,jsonb,text,text)', 'EXECUTE')
  and has_function_privilege('service_role', 'public.cuest_enviar(uuid,text,jsonb,jsonb,jsonb,text,text)', 'EXECUTE'));
select prueba.ok('anonimato: respuestas y códigos sin columnas de hora',
  not exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name in ('cuest_respuestas','cuest_codigos')
                 and (data_type like 'timestamp%' or data_type like 'time%' or data_type = 'interval')));
select prueba.ok('anonimato: respuestas sin columnas de código, IP ni navegador',
  not exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'cuest_respuestas'
                 and column_name ~ '(^|_)(codigo|ip|navegador|agente|user_agent|token)(_|$)'));
select prueba.ok('anonimato: ninguna FK de respuestas hacia códigos',
  not exists (select 1 from pg_constraint where conrelid = 'public.cuest_respuestas'::regclass
                and confrelid = 'public.cuest_codigos'::regclass));
select prueba.ok('anonimato: respuestas sin triggers; códigos sólo el que hereda org (sin hora)',
  not exists (select 1 from pg_trigger t join pg_proc f on f.oid = t.tgfoid
               where not t.tgisinternal
                 and (t.tgrelid = 'public.cuest_respuestas'::regclass
                      or (t.tgrelid = 'public.cuest_codigos'::regclass and f.proname <> 'cuest_heredar_de_aplicacion'))));
select prueba.ok('privacidad: participantes, códigos y respuestas sin bitácora',
  not exists (select 1 from pg_trigger t join pg_proc f on f.oid = t.tgfoid
               where not t.tgisinternal and f.proname = 'registrar_bitacora'
                 and t.tgrelid in ('public.cuest_respuestas'::regclass, 'public.cuest_codigos'::regclass,
                                   'public.cuest_participantes'::regclass)));
select prueba.ok('folio sin secuencia (ningún default nextval en cuest_*)',
  not exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name like 'cuest\_%' and column_default like 'nextval%'));
select prueba.ok('cuest_lectores_gr1 nace vacía', (select count(*) from cuest_lectores_gr1) = 0);
select prueba.ok('cuest_definiciones sembrada: gr1 nominativa {grupos}, gr3 anónima {grupos,tipos_puesto,antiguedad}',
  (select array_agg(id || ':' || identidad || ':' || catalogos_requeridos::text order by id) from cuest_definiciones)
  = array['nom035-gr1@1:nominativo:{grupos}', 'nom035-gr3@1:anonimo:{grupos,tipos_puesto,antiguedad}']);
select prueba.ok('authenticated no puede escribir token_hash ni estado de participantes',
  not has_column_privilege('authenticated', 'public.cuest_participantes', 'token_hash', 'UPDATE')
  and not has_column_privilege('authenticated', 'public.cuest_participantes', 'estado', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.cuest_participantes', 'INSERT')
  and has_column_privilege('authenticated', 'public.cuest_participantes', 'nombre', 'UPDATE'));

\echo '── 2 · Restricciones de la aplicación'
\set CAT3 '\'{"grupos":[{"valor":"litigio","etiqueta":"L"}],"tipos_puesto":[{"valor":"operativo","etiqueta":"O"}],"antiguedad":[{"valor":"menos_1","etiqueta":"M"}]}\''
select prueba.falla('minimo_grupo = 4 se rechaza',
  $$insert into cuest_aplicaciones (org_id, definicion_id, minimo_grupo, catalogos)
    values ('00000000-0000-0000-0000-0000000000b1', 'nom035-gr3@1', 4, '{"grupos":[{"valor":"a","etiqueta":"A"}],"tipos_puesto":[{"valor":"a","etiqueta":"A"}],"antiguedad":[{"valor":"a","etiqueta":"A"}]}')$$);
select prueba.falla('catálogo requerido ausente se rechaza (gr3 sin catálogos)',
  $$insert into cuest_aplicaciones (org_id, definicion_id) values ('00000000-0000-0000-0000-0000000000b1', 'nom035-gr3@1')$$);
select prueba.falla('catálogo con opción sin etiqueta se rechaza',
  $$insert into cuest_aplicaciones (org_id, definicion_id, catalogos)
    values ('00000000-0000-0000-0000-0000000000b1', 'nom035-gr1@1', '{"grupos":[{"valor":"x"}]}')$$);
select prueba.falla('definicion_id que no está en cuest_definiciones se rechaza',
  $$insert into cuest_aplicaciones (org_id, definicion_id, catalogos) values ('00000000-0000-0000-0000-0000000000b1', 'nom035-gr2@1', '{}')$$);
select prueba.falla('H1: nom035-gr3@1 como nominativa se rechaza',
  $$insert into cuest_aplicaciones (org_id, definicion_id, identidad, catalogos)
    values ('00000000-0000-0000-0000-0000000000b1', 'nom035-gr3@1', 'nominativo', '{"grupos":[{"valor":"a","etiqueta":"A"}],"tipos_puesto":[{"valor":"a","etiqueta":"A"}],"antiguedad":[{"valor":"a","etiqueta":"A"}]}')$$);
select prueba.falla('H1: nom035-gr3@1 con catalogos_requeridos = {} se rechaza',
  $$insert into cuest_aplicaciones (org_id, definicion_id, catalogos_requeridos, catalogos)
    values ('00000000-0000-0000-0000-0000000000b1', 'nom035-gr3@1', '{}', '{}')$$);
select prueba.falla('H1: nom035-gr1@1 como anónima se rechaza',
  $$insert into cuest_aplicaciones (org_id, definicion_id, identidad, catalogos)
    values ('00000000-0000-0000-0000-0000000000b1', 'nom035-gr1@1', 'anonimo', '{"grupos":[{"valor":"a","etiqueta":"A"}]}')$$);
:como_carla
select prueba.falla('H1: la consultora tampoco crea una gr3 nominativa (reproducción del dictamen)',
  $$insert into cuest_aplicaciones (org_id, definicion_id, identidad, catalogos) values ('00000000-0000-0000-0000-0000000000b1','nom035-gr3@1','nominativo','{"grupos":[{"valor":"a","etiqueta":"A"}],"tipos_puesto":[{"valor":"a","etiqueta":"A"}],"antiguedad":[{"valor":"a","etiqueta":"A"}]}')$$);
select prueba.falla('H1: la consultora no escribe cuest_definiciones',
  $$insert into cuest_definiciones (id, identidad, catalogos_requeridos) values ('nom035-gr3@9', 'nominativo', '{}')$$);
select prueba.ok('la consultora lee cuest_definiciones', (select count(*) from cuest_definiciones) = 2);
:como_postgres

-- Datos de la prueba.
-- Sin identidad ni catalogos_requeridos: los pone la definición.
insert into cuest_aplicaciones (id, org_id, definicion_id, estado, total_convocado, catalogos) values
  ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-0000000000b1', 'nom035-gr1@1', 'borrador', 3,
   '{"grupos":[{"valor":"litigio","etiqueta":"Litigio, Amparos y Asistentes"}]}'),
  ('00000000-0000-0000-0000-00000000c003', '00000000-0000-0000-0000-0000000000b1', 'nom035-gr3@1', 'borrador', 6, :CAT3),
  ('00000000-0000-0000-0000-00000000c0cc', '00000000-0000-0000-0000-0000000000b1', 'nom035-gr3@1', 'borrador', 1, :CAT3),
  ('00000000-0000-0000-0000-00000000c0b2', '00000000-0000-0000-0000-0000000000b2', 'nom035-gr3@1', 'borrador', 1, :CAT3),
  ('00000000-0000-0000-0000-00000000c0d3', '00000000-0000-0000-0000-0000000000b3', 'nom035-gr3@1', 'borrador', 1, :CAT3);
select prueba.ok('H1: identidad y catálogos requeridos salen de la definición',
  (select (identidad, catalogos_requeridos) = ('nominativo', '{grupos}'::text[]) from cuest_aplicaciones where id = '00000000-0000-0000-0000-00000000c001')
  and (select (identidad, catalogos_requeridos) = ('anonimo', '{grupos,tipos_puesto,antiguedad}'::text[]) from cuest_aplicaciones where id = '00000000-0000-0000-0000-00000000c003'));
insert into cuest_participantes (aplicacion_id, nombre, puesto, grupo, token_hash) values
  ('00000000-0000-0000-0000-00000000c001', 'Persona Uno',  'Abogado', 'litigio', cuest_hash_credencial('tok-1')),
  ('00000000-0000-0000-0000-00000000c001', 'Persona Dos',  'Pasante', 'litigio', cuest_hash_credencial('tok-2')),
  ('00000000-0000-0000-0000-00000000c001', 'Persona Tres', 'Archivo', 'litigio', cuest_hash_credencial('tok-3'));
insert into cuest_codigos (aplicacion_id, codigo_hash)
  select '00000000-0000-0000-0000-00000000c003', cuest_hash_credencial('cod-' || i) from generate_series(1, 6) i;
insert into cuest_codigos (aplicacion_id, codigo_hash) values
  ('00000000-0000-0000-0000-00000000c0cc', cuest_hash_credencial('cod-cerrada')),
  ('00000000-0000-0000-0000-00000000c0b2', cuest_hash_credencial('cod-otra')),
  ('00000000-0000-0000-0000-00000000c0d3', cuest_hash_credencial('cod-demo'));
update cuest_aplicaciones set estado = 'abierta' where id <> '00000000-0000-0000-0000-00000000c0cc';
update cuest_aplicaciones set estado = 'cerrada' where id =  '00000000-0000-0000-0000-00000000c0cc';
insert into cuest_lectores_gr1 (org_id, usuario_id) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1');

select prueba.ok('participantes y códigos heredan org e identidad de la aplicación',
  (select bool_and(org_id = '00000000-0000-0000-0000-0000000000b1' and identidad = 'nominativo') from cuest_participantes)
  and (select bool_and(identidad = 'anonimo') from cuest_codigos));
select prueba.ok('el hash guardado no es el token', not exists (select 1 from cuest_participantes where token_hash like 'tok%'));
select prueba.falla('un participante en una aplicación de Guía III se rechaza',
  $$insert into cuest_participantes (aplicacion_id, nombre, token_hash)
    values ('00000000-0000-0000-0000-00000000c003', 'X', cuest_hash_credencial('tok-x'))$$);
select prueba.falla('un código en una aplicación de Guía I se rechaza',
  $$insert into cuest_codigos (aplicacion_id, codigo_hash) values ('00000000-0000-0000-0000-00000000c001', cuest_hash_credencial('cod-x'))$$);
select prueba.falla('token guardado en claro (no hash) se rechaza',
  $$insert into cuest_participantes (aplicacion_id, nombre, token_hash) values ('00000000-0000-0000-0000-00000000c001', 'X', 'tok-claro')$$);
select prueba.falla('aplicación abierta no cambia de cuestionario',
  $$update cuest_aplicaciones set definicion_id = 'nom035-gr3@2' where id = '00000000-0000-0000-0000-00000000c003'$$);
select prueba.falla('aplicación abierta no cambia catálogos',
  $$update cuest_aplicaciones set catalogos = catalogos || '{"x":[]}' where id = '00000000-0000-0000-0000-00000000c003'$$);
select prueba.falla('aplicación abierta no vuelve a borrador',
  $$update cuest_aplicaciones set estado = 'borrador' where id = '00000000-0000-0000-0000-00000000c003'$$);
select prueba.falla('aplicación abierta no cambia total_convocado',
  $$update cuest_aplicaciones set total_convocado = 99 where id = '00000000-0000-0000-0000-00000000c003'$$);
select prueba.falla('aplicación abierta no cambia de identidad',
  $$update cuest_aplicaciones set identidad = 'nominativo' where id = '00000000-0000-0000-0000-00000000c003'$$);
select prueba.falla('aplicación cerrada no se reabre',
  $$update cuest_aplicaciones set estado = 'abierta' where id = '00000000-0000-0000-0000-00000000c0cc'$$);

\echo '── 3 · anon: nada'
:como_anon
select prueba.falla('anon no lee cuest_aplicaciones',  'select 1 from cuest_aplicaciones');
select prueba.falla('anon no lee cuest_participantes', 'select 1 from cuest_participantes');
select prueba.falla('anon no lee cuest_codigos',       'select 1 from cuest_codigos');
select prueba.falla('anon no lee cuest_respuestas',    'select 1 from cuest_respuestas');
select prueba.falla('anon no lee cuest_lectores_gr1',  'select 1 from cuest_lectores_gr1');
select prueba.falla('anon no ejecuta cuest_avance',    $$select * from cuest_avance('00000000-0000-0000-0000-00000000c003')$$);
select prueba.falla('anon no ejecuta cuest_enviar',
  $$select cuest_enviar('00000000-0000-0000-0000-00000000c003', 'cod-6', '{}', '{}', '{}')$$);
select prueba.falla('anon no ejecuta cuest_hash_credencial', $$select cuest_hash_credencial('x')$$);

\echo '── 4 · cuest_enviar'
:como_carla
select prueba.falla('consultor (authenticated) no ejecuta cuest_enviar',
  $$select cuest_enviar('00000000-0000-0000-0000-00000000c003', 'cod-6', '{}', '{}', '{}')$$);
:como_service
select prueba.ok('Guía I con token válido entra y devuelve folio aleatorio',
  cuest_enviar('00000000-0000-0000-0000-00000000c001', 'tok-1',
    '{"nombre":"Persona Uno","puesto":"Abogado","grupo":"litigio"}', '{"I.1":"no"}',
    '{"tipo":"conteo","requiereValoracion":false}', 'Texto del consentimiento', 'v1') ~ '^[0-9A-F]{12}$');
select prueba.falla('Guía I: token ya usado falla',
  $$select cuest_enviar('00000000-0000-0000-0000-00000000c001', 'tok-1', '{}', '{}', '{}', 'T', 'v1')$$);
select prueba.falla('Guía I: token falso falla',
  $$select cuest_enviar('00000000-0000-0000-0000-00000000c001', 'tok-falso', '{}', '{}', '{}', 'T', 'v1')$$);
select prueba.falla('Guía I: sin consentimiento falla',
  $$select cuest_enviar('00000000-0000-0000-0000-00000000c001', 'tok-2', '{}', '{}', '{}')$$);
select prueba.ok('Guía I: el fallo sin consentimiento no gastó el token',
  (select estado from cuest_participantes where token_hash = cuest_hash_credencial('tok-2')) = 'pendiente');
select prueba.ok('Guía III con código válido entra',
  cuest_enviar('00000000-0000-0000-0000-00000000c003', 'cod-1',
    '{"grupo":"litigio","tipo_puesto":"operativo","antiguedad":"menos_1"}', '{"1":"siempre"}',
    '{"tipo":"suma"}') ~ '^[0-9A-F]{12}$');
select prueba.falla('Guía III: código ya usado falla',
  $$select cuest_enviar('00000000-0000-0000-0000-00000000c003', 'cod-1', '{}', '{}', '{}')$$);
select prueba.falla('Guía III: código falso falla',
  $$select cuest_enviar('00000000-0000-0000-0000-00000000c003', 'cod-falso', '{}', '{}', '{}')$$);
select prueba.falla('Guía III: aplicación cerrada falla',
  $$select cuest_enviar('00000000-0000-0000-0000-00000000c0cc', 'cod-cerrada', '{}', '{}', '{}')$$);
select prueba.falla('Guía III: código de otra aplicación falla',
  $$select cuest_enviar('00000000-0000-0000-0000-00000000c003', 'cod-otra', '{}', '{}', '{}')$$);
select prueba.falla('Guía III: con consentimiento nominativo falla',
  $$select cuest_enviar('00000000-0000-0000-0000-00000000c003', 'cod-2', '{}', '{}', '{}', 'T', 'v1')$$);
select prueba.falla('Guía III: respuesta inválida (null) falla…',
  $$select cuest_enviar('00000000-0000-0000-0000-00000000c003', 'cod-3', '{}', null, '{}')$$);
select prueba.ok('…y es atómica: el código no quedó usado',
  not (select usado from cuest_codigos where codigo_hash = cuest_hash_credencial('cod-3')));
select prueba.ok('Guía III entra también en otra org y en la demo',
  cuest_enviar('00000000-0000-0000-0000-00000000c0b2', 'cod-otra', '{}', '{}', '{}') is not null
  and cuest_enviar('00000000-0000-0000-0000-00000000c0d3', 'cod-demo', '{}', '{}', '{}') is not null);
-- Cuatro respuestas más de la Guía III de César Roel (para conteos).
select count(cuest_enviar('00000000-0000-0000-0000-00000000c003', 'cod-' || i, '{}', '{}', '{}')) from generate_series(4, 6) i;

:como_postgres
select prueba.ok('Guía I: participante marcado contesto y respuesta con persona y consentimiento',
  (select estado from cuest_participantes where token_hash = cuest_hash_credencial('tok-1')) = 'contesto'
  and exists (select 1 from cuest_respuestas r join cuest_participantes p on p.id = r.participante_id
               where r.identidad = 'nominativo' and r.consentimiento_version = 'v1' and r.consentimiento_fecha is not null));
select prueba.ok('Guía III: la fila no tiene participante ni consentimiento',
  (select bool_and(participante_id is null and consentimiento_texto is null and consentimiento_fecha is null)
     from cuest_respuestas where identidad = 'anonimo'));
select prueba.ok('fecha = el día de hoy en México (sin hora)',
  (select bool_and(fecha = (now() at time zone 'America/Mexico_City')::date) from cuest_respuestas));
select prueba.ok('folios únicos y no consecutivos',
  (select count(distinct folio) = count(*) from cuest_respuestas));
select prueba.ok('nada de participantes, códigos ni respuestas en audit_logs',
  not exists (select 1 from audit_logs where tabla in ('cuest_participantes','cuest_codigos','cuest_respuestas')));
select prueba.ok('la aplicación y la lista de lectores sí van a la bitácora (lectores sin org_id)',
  exists (select 1 from audit_logs where tabla = 'cuest_aplicaciones')
  and exists (select 1 from audit_logs where tabla = 'cuest_lectores_gr1')
  and not exists (select 1 from audit_logs where tabla = 'cuest_lectores_gr1' and org_id is not null));
select prueba.falla('CHECK: respuesta anónima con persona/consentimiento se rechaza (directo)',
  $$insert into cuest_respuestas (aplicacion_id, org_id, identidad, definicion_id, folio, datos_generales, respuestas, calificacion, fecha, consentimiento_texto)
    values ('00000000-0000-0000-0000-00000000c003', '00000000-0000-0000-0000-0000000000b1', 'anonimo', 'nom035-gr3@1', 'AAAAAAAAAAAA', '{}', '{}', '{}', current_date, 'x')$$);
select prueba.falla('FK: respuesta con definición distinta de su aplicación se rechaza',
  $$insert into cuest_respuestas (aplicacion_id, org_id, identidad, definicion_id, folio, datos_generales, respuestas, calificacion, fecha)
    values ('00000000-0000-0000-0000-00000000c003', '00000000-0000-0000-0000-0000000000b1', 'anonimo', 'nom035-gr1@1', 'BBBBBBBBBBBB', '{}', '{}', '{}', current_date)$$);
select prueba.falla('un token devuelto a pendiente no sirve dos veces (índice único)',
  $q$do $x$ begin
      update cuest_participantes set estado = 'pendiente' where token_hash = cuest_hash_credencial('tok-1');
      perform cuest_enviar('00000000-0000-0000-0000-00000000c001', 'tok-1', '{}', '{}', '{}', 'T', 'v1');
    end $x$$q$);

\echo '── 5 · Quién ve qué'
:como_manuel
select prueba.ok('Manuel (lector) ve la Guía I con nombre: 1 respuesta, 3 participantes',
  (select count(*) from cuest_respuestas where identidad = 'nominativo') = 1 and (select count(*) from cuest_participantes) = 3);
select prueba.ok('Manuel (socio) ve la Guía III de César Roel por la función: 4 respuestas, en orden de folio',
  (select count(*) from cuest_respuestas_gr3('00000000-0000-0000-0000-00000000c003')) = 4
  and (select array_agg(folio) from cuest_respuestas_gr3('00000000-0000-0000-0000-00000000c003'))
      = (select array_agg(folio order by folio) from cuest_respuestas_gr3('00000000-0000-0000-0000-00000000c003')));
select prueba.ok('xmin: ningún socio lee filas de la Guía III en la tabla (ni xmin ni ctid)',
  (select count(xmin::text) from cuest_respuestas where identidad = 'anonimo') = 0);
select prueba.ok('xmin: la función no expone columnas de sistema ni id',
  (select array_agg(a order by a) from unnest((select proargnames from pg_proc where proname = 'cuest_respuestas_gr3')) a)
  = array['calificacion','datos_generales','fecha','folio','p_aplicacion','respuestas']);
select prueba.falla('H2: el lector no da de alta participantes (el token lo fija service_role)',
  $$insert into cuest_participantes (aplicacion_id, nombre, token_hash) values ('00000000-0000-0000-0000-00000000c001', 'X', cuest_hash_credencial('tok-m'))$$);
select prueba.falla('H2: el lector no cambia el nombre de quien ya contestó',
  $$update cuest_participantes set nombre = 'Otra Persona' where estado = 'contesto'$$);
select prueba.falla('H2: el lector no cambia el grupo de quien ya contestó',
  $$update cuest_participantes set grupo = 'corresponsalia' where estado = 'contesto'$$);
select prueba.falla('H2: el lector no fija token_hash',
  $$update cuest_participantes set token_hash = cuest_hash_credencial('forjado') where estado = 'pendiente'$$);
select prueba.falla('H2: el lector no cambia estado',
  $$update cuest_participantes set estado = 'pendiente' where estado = 'contesto'$$);
with u as (update cuest_participantes set nombre = 'Persona Dos Corregida', contacto = 'x@y' where token_hash = cuest_hash_credencial('tok-2') returning 1)
select prueba.ok('H2: el lector sí corrige nombre y contacto de quien no ha contestado', count(*) = 1) from u;
select prueba.ok('Manuel no ve los códigos', (select count(*) from cuest_codigos) = 0);
select prueba.ok('Manuel ve su renglón de lectores', (select count(*) from cuest_lectores_gr1) = 1);
select prueba.falla('Manuel no puede bajar minimo_grupo',
  $$update cuest_aplicaciones set minimo_grupo = 4 where id = '00000000-0000-0000-0000-00000000c003'$$);

:como_amara
select prueba.ok('Amara (socia, no lectora) NO ve la Guía I: 0 respuestas, 0 participantes',
  (select count(*) from cuest_respuestas where identidad = 'nominativo') = 0 and (select count(*) from cuest_participantes) = 0);
select prueba.ok('Amara ve la Guía III de César Roel sin identidad por la función (4)',
  (select count(*) from cuest_respuestas_gr3('00000000-0000-0000-0000-00000000c003')) = 4);
select prueba.ok('Amara no lee filas de la tabla de respuestas (sin xmin)',
  (select count(*) from cuest_respuestas) = 0);
select prueba.ok('Amara no ve la lista de lectores', (select count(*) from cuest_lectores_gr1) = 0);
select prueba.falla('Amara no se puede agregar como lectora',
  $$insert into cuest_lectores_gr1 (org_id, usuario_id) values ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a2')$$);
select prueba.falla('Amara no puede dar de alta un participante',
  $$insert into cuest_participantes (aplicacion_id, nombre, token_hash) values ('00000000-0000-0000-0000-00000000c001', 'X', cuest_hash_credencial('tok-am'))$$);
select prueba.falla('Amara no puede escribir respuestas directo',
  $$insert into cuest_respuestas (aplicacion_id, org_id, identidad, definicion_id, folio, datos_generales, respuestas, calificacion, fecha)
    values ('00000000-0000-0000-0000-00000000c003', '00000000-0000-0000-0000-0000000000b1', 'anonimo', 'nom035-gr3@1', 'CCCCCCCCCCCC', '{}', '{}', '{}', current_date)$$);
select prueba.falla('Amara no puede reactivar un código', $$update cuest_codigos set usado = false$$);

:como_carla
select prueba.ok('consultora asignada ve las 3 aplicaciones de César Roel',
  (select count(*) from cuest_aplicaciones) = 3);
select prueba.ok('consultora NO ve la Guía I individual (0 respuestas, 0 participantes)',
  (select count(*) from cuest_respuestas where identidad = 'nominativo') = 0 and (select count(*) from cuest_participantes) = 0);
select prueba.ok('consultora NO ve filas de la Guía III ni códigos (tabla ni función)',
  (select count(*) from cuest_respuestas) = 0 and (select count(*) from cuest_codigos) = 0
  and (select count(*) from cuest_respuestas_gr3('00000000-0000-0000-0000-00000000c003')) = 0);
select prueba.ok('consultora no ve en audit_logs quién está en cuest_lectores_gr1',
  (select count(*) from audit_logs where tabla = 'cuest_lectores_gr1') = 0);
select prueba.ok('consultora ve el avance de la Guía III: 6 convocados, 4 contestaron, 4 de 6 códigos',
  (select (total_convocado, contestaron, codigos, codigos_usados) = (6, 4, 6, 4)
     from cuest_avance('00000000-0000-0000-0000-00000000c003')));
select prueba.ok('consultora ve el avance de la Guía I: 1 de 3',
  (select (participantes, contestaron) = (3, 1) from cuest_avance('00000000-0000-0000-0000-00000000c001')));
with u as (update cuest_aplicaciones set estado = 'cerrada' where id = '00000000-0000-0000-0000-00000000c001' returning 1)
select prueba.ok('consultora cierra una aplicación (trigger de protección corre como authenticated)', count(*) = 1) from u;
select prueba.falla('consultora no reabre una aplicación cerrada',
  $$update cuest_aplicaciones set estado = 'abierta' where id = '00000000-0000-0000-0000-00000000c001'$$);
select prueba.falla('consultora no se puede agregar como lectora',
  $$insert into cuest_lectores_gr1 (org_id, usuario_id) values ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a3')$$);
select prueba.falla('consultora no puede bajar minimo_grupo al crear',
  $$insert into cuest_aplicaciones (org_id, definicion_id, minimo_grupo, catalogos) values ('00000000-0000-0000-0000-0000000000b1', 'nom035-gr1@1', 3, '{"grupos":[{"valor":"a","etiqueta":"A"}]}')$$);

:como_cliente
select prueba.ok('contacto del despacho (rol cliente) sin filas de respuestas ni avance',
  (select count(*) from cuest_respuestas) = 0
  and not exists (select 1 from cuest_avance('00000000-0000-0000-0000-00000000c003')));

:como_otro
select prueba.ok('otra organización: no ve nada de César Roel',
  not exists (select 1 from cuest_aplicaciones where org_id = '00000000-0000-0000-0000-0000000000b1')
  and (select count(*) from cuest_respuestas) = 0
  and not exists (select 1 from cuest_avance('00000000-0000-0000-0000-00000000c003')));
select prueba.ok('otra organización: ve el avance de la suya',
  (select contestaron = 1 from cuest_avance('00000000-0000-0000-0000-00000000c0b2')));

-- Partición: el socio de pruebas, aunque lo pongan en la lista de lectores de César Roel.
:como_postgres
insert into cuest_lectores_gr1 (org_id, usuario_id) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a5');
:como_dev
select prueba.ok('partición: socio de pruebas no ve aplicaciones reales y sí la demo',
  not exists (select 1 from cuest_aplicaciones where org_id <> '00000000-0000-0000-0000-0000000000b3')
  and exists (select 1 from cuest_aplicaciones where org_id = '00000000-0000-0000-0000-0000000000b3'));
select prueba.ok('partición: socio de pruebas en la lista de lectores reales NO ve la Guía I real',
  (select count(*) from cuest_respuestas where org_id = '00000000-0000-0000-0000-0000000000b1') = 0
  and (select count(*) from cuest_participantes) = 0);
select prueba.ok('partición: socio de pruebas ve la Guía III demo y su avance, no el real',
  (select count(*) from cuest_respuestas_gr3('00000000-0000-0000-0000-00000000c0d3')) = 1
  and (select count(*) from cuest_respuestas_gr3('00000000-0000-0000-0000-00000000c003')) = 0
  and exists (select 1 from cuest_avance('00000000-0000-0000-0000-00000000c0d3'))
  and not exists (select 1 from cuest_avance('00000000-0000-0000-0000-00000000c003')));

:como_postgres
delete from cuest_lectores_gr1 where usuario_id = '00000000-0000-0000-0000-0000000000a5';
update usuarios set activo = false where id = '00000000-0000-0000-0000-0000000000a1';
:como_manuel
select prueba.ok('lector dado de baja (activo = false) ya no ve la Guía I',
  (select count(*) from cuest_respuestas where identidad = 'nominativo') = 0);
:como_postgres
update usuarios set activo = true where id = '00000000-0000-0000-0000-0000000000a1';
