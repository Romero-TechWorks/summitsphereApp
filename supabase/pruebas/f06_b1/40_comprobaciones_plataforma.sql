-- Comprobaciones de 20261227130000_empresas_de_plataforma.sql [F06·B1 · T34].
-- Corre como postgres DESPUÉS de la migración, con las ayudas de los archivos 15, 20 y
-- 30. Cada línea sale «OK …» o «FALLA …». Lo que sigue igual en consultoría, y las dos
-- altas simultáneas, se comprueban en correr.sh.
\set ON_ERROR_STOP 1
\set QUIET 1
\pset tuples_only on
\pset format unaligned

\echo '── T34 · 1 · Forma'
select prueba.igual('todas las empresas quedaron de consultoría',
  (select string_agg(distinct tipo_servicio, ',') from organizaciones), 'consultoria');
select prueba.igual('toda función definer lleva search_path fijo',
  (select string_agg(proname, ',') from pg_proc where pronamespace = 'public'::regnamespace and prosecdef
      and not coalesce(array_to_string(proconfig, ',') ~ 'search_path', false)), null);
select prueba.igual('soportes_autorizados: RLS, y sólo SELECT para la app',
  (select c.relrowsecurity || ' ' || string_agg(distinct g.grantee || ':' || g.privilege_type, ',' order by g.grantee || ':' || g.privilege_type)
     from pg_class c, information_schema.role_table_grants g
    where c.oid = 'soportes_autorizados'::regclass and g.table_name = 'soportes_autorizados'
      and g.grantee in ('anon','authenticated','service_role','PUBLIC') group by c.relrowsecurity),
  'true authenticated:SELECT,service_role:SELECT');
select prueba.igual('ninguna política que escribe se apoya en mis_organizaciones()',
  (select string_agg(tablename || '.' || policyname, ',') from pg_policies
    where schemaname in ('public','storage') and cmd <> 'SELECT' and coalesce(qual, '') || coalesce(with_check, '') ~ 'mis_organizaciones'), null);
select prueba.ok('las que llama la app: sólo authenticated',
  (select count(*) = 5 and bool_and(prosecdef and has_function_privilege('authenticated', oid, 'EXECUTE')
      and not has_function_privilege('anon', oid, 'EXECUTE') and not has_function_privilege('service_role', oid, 'EXECUTE'))
     from pg_proc where pronamespace = 'public'::regnamespace and proname in
      ('asignar_primer_administrador','soporte_solicitar','cliente_soportes','cliente_responder_soporte','cliente_revocar_soporte')));
select prueba.ok('las internas: nadie desde la API',
  (select count(*) = 13 and not bool_or(has_function_privilege('authenticated', oid, 'EXECUTE')
      or has_function_privilege('anon', oid, 'EXECUTE') or has_function_privilege('service_role', oid, 'EXECUTE'))
     from pg_proc where pronamespace = 'public'::regnamespace and proname in
      ('es_conexion_directa','empresa_que_administro','proteger_tipo_de_empresa','sellar_soporte',
       'revocar_soporte_por_baja','revocar_soporte_sin_administrador','tiene_administrador_activo',
       'tiene_segundo_factor','tengo_soporte','validar_salidas_de_mejora','vigilar_mudanza_de_salida','proteger_asignacion_de_plataforma','validar_accion_origen')));

\echo '── T34 · 2 · Pasar a plataforma'
create table prueba.antes as
  select 'cliente' as que, prueba.consultas('cli_p_%') as v
  union all select 'consultor', prueba.lo_que_alcanza('consultor', 'P')
  union all select 'escribe',   prueba.lo_que_escribe('consultor', 'P');
select prueba.ok('control: de consultoría, el consultor asignado lee y escribe P',
  (select v ~ 'hallazgos=5' and v ~ 'cuest_avance' and v ~ 'storage.objects=2' from prueba.antes where que = 'consultor')
  and (select v ~ 'hallazgos update=5' from prueba.antes where que = 'escribe'));
select prueba.igual('un consultor asignado no cambia el tipo',
  prueba.ve('consultor', 'aal2', format('update organizaciones set tipo_servicio = ''plataforma'' where id = %L returning tipo_servicio', prueba.id('P'))),
  '42501 Sólo un socio decide que una empresa sea de plataforma');
select prueba.rechaza('…ni service_role', 'service_role', null,
  format('update organizaciones set tipo_servicio = ''plataforma'' where id = %L returning id::text', prueba.id('P')), 'Sólo un socio');
select prueba.rechaza('…ni service_role al crear', 'service_role', null,
  'insert into organizaciones (razon_social, tipo_servicio) values (''X'', ''plataforma'') returning id::text', 'Sólo un socio');
select prueba.falla('un tipo desconocido no entra', 'update organizaciones set tipo_servicio = ''mixta''', 'tipo_servicio_check');
select prueba.igual('un socio sí: convierte P', prueba.ve('socio', 'aal2',
  format('update organizaciones set tipo_servicio = ''plataforma'' where id = %L returning tipo_servicio', prueba.id('P'))), 'plataforma');
select prueba.igual('…y Q', prueba.ve('socio', 'aal2',
  format('update organizaciones set tipo_servicio = ''plataforma'' where id = %L returning tipo_servicio', prueba.id('Q'))), 'plataforma');
select prueba.igual('…y crea R ya de plataforma', prueba.ve('socio', 'aal2',
  format('insert into organizaciones (id, razon_social, tipo_servicio) values (%L, ''Empresa R'', ''plataforma'') returning tipo_servicio', prueba.id('R'))), 'plataforma');
select prueba.igual('el socio no la regresa (cero filas)', coalesce(prueba.ve('socio', 'aal2',
  format('update organizaciones set tipo_servicio = ''consultoria'' where id = %L returning tipo_servicio', prueba.id('P'))), 'nada'), 'nada');
select prueba.rechaza('service_role tampoco', 'service_role', null,
  format('update organizaciones set tipo_servicio = ''consultoria'' where id = %L returning id::text', prueba.id('P')), 'no regresa a consultoría');
begin;
update organizaciones set tipo_servicio = 'consultoria' where id = prueba.id('P');
select prueba.igual('por conexión directa sí', (select tipo_servicio from organizaciones where id = prueba.id('P')), 'consultoria');
rollback;

\echo '── T34 · 3 · Sin soporte: nada'
select prueba.igual('sin soporte · ' || p.clave || ' lee de P', prueba.lo_que_alcanza(p.clave, 'P'),
                    -- El socio, la ficha: en su tabla, en la vista y en el buscador.
                    case when p.clave in ('socio','socio_2') then 'indice_busqueda_global=1,organizaciones=1' else 'nada' end)
  from prueba.personas p where p.rol <> 'cliente';
select prueba.igual('sin soporte, nadie escribe en P (su gente sólo marca sus propios avisos)',
  (select string_agg(p.clave || ': ' || r, ' | ' order by p.clave) from prueba.personas p,
     lateral (select prueba.lo_que_escribe(p.clave, 'P') r) x where r <> 'nada'),
  'cli_p_colab: notificaciones update=1 | cli_p_resp: notificaciones update=1');
select prueba.igual('puedo_* = false para el socio', prueba.ve('socio', 'aal2', format(
    'select concat_ws('','', puedo_editar_org(%1$L), puedo_borrar_org(%1$L), puedo_borrar_org(%2$L), puedo_borrar_proyecto(%3$L), puedo_borrar_documento(%4$L), cuest_soy_lector_gr1(%1$L))',
    prueba.id('P'), prueba.id('R'), prueba.id('P:propuesta'), prueba.id('P:doc:borrador'))), 'f,f,f,f,f,f');
select prueba.igual('la bitácora del panel de P no la ve el socio; la de A, sí', prueba.ve('socio', 'aal2',
  'select string_agg(contexto, '','' order by contexto) from audit_logs where contexto like ''panel %'''), 'panel A:gr1');
select prueba.igual('las diez consultas del cliente no cambian al convertir la empresa',
  prueba.consultas('cli_p_%'), (select v from prueba.antes where que = 'cliente'));

\echo '── T34 · 4 · Avisos'
begin;
insert into notificaciones (usuario_id, org_id, categoria, titulo, clave_evento)
values (prueba.id('consultor'), prueba.id('P'), 'accion_por_vencer', 'Recién creado en P', 'reciente-p');
create temp table corrida as select * from correr_avisos_programados();
select prueba.igual('el cron no crea avisos de P ni empuja los que ya tenía',
  (select count(*) from notificaciones where org_id = prueba.id('P') and (clave_evento like 'accion:%' or clave_evento like 'vencimiento:%'))
  || ',' || (select count(*) from corrida where titulo ~ ' P$'), '0,0');
select prueba.igual('el resumen no cuenta lo de P: `auditor` sólo responde ahí',
  (select count(*)::text from armar_resumen_diario() where usuario_id = prueba.id('auditor')), '0');
update organizaciones set tipo_servicio = 'consultoria' where id = prueba.id('P');
create temp table corrida2 as select * from correr_avisos_programados();
select prueba.igual('control: si P fuera de consultoría, avisaría de las dos acciones y del vencimiento, y contaría en el resumen',
  (select count(*) from notificaciones where org_id = prueba.id('P') and (clave_evento like 'accion:%' or clave_evento like 'vencimiento:%'))
  || ',' || (select count(*) from armar_resumen_diario() where usuario_id = prueba.id('auditor')), '3,1');
rollback;
select prueba.igual('sus avisos viejos de P no se leen; los de A, sí', prueba.ve('consultor', 'aal2',
  'select string_agg(titulo, '','' order by titulo) from notificaciones'), 'Aviso viejo');
select prueba.igual('quien pasa a cliente tampoco lee los de una empresa que no es suya',
  prueba.ve('cli_b', 'aal2', 'select string_agg(titulo, '','' order by titulo) from notificaciones'), 'Aviso viejo');
select prueba.igual('una persona de P sí lee los suyos',
  prueba.ve('cli_p_resp', 'aal1', 'select string_agg(titulo, '','' order by titulo) from notificaciones'), 'Aviso de P');

\echo '── T34 · 5 · El primer administrador'
create function prueba.nombrar(p_quien text, e text, p_cuenta text) returns text language sql as $$
  select prueba.ve(p_quien, 'aal2', format('select ''hecho'' || asignar_primer_administrador(%L, %L)::text', prueba.id(e), prueba.id(p_cuenta))) $$;
create function prueba.sql_nombrar(e text, p_cuenta text) returns text language sql as $$
  select format('select ''hecho'' || asignar_primer_administrador(%L, %L)::text', prueba.id(e), prueba.id(p_cuenta)) $$;
grant execute on all functions in schema prueba to authenticated;
select prueba.rechaza('un consultor no lo nombra', 'consultor', 'aal2', prueba.sql_nombrar('P', 'cli_p_admin'), 'Sólo un socio');
select prueba.rechaza('una persona del cliente tampoco', 'cli_p_resp', 'aal2', prueba.sql_nombrar('P', 'cli_p_resp'), 'Sólo un socio');
select prueba.rechaza('un socio de pruebas no toca una empresa real', 'socio_dev', 'aal2', prueba.sql_nombrar('P', 'cli_p_admin'), 'no existe o no es de plataforma');
select prueba.rechaza('en una empresa de consultoría, no', 'socio', 'aal2', prueba.sql_nombrar('A', 'cli_p_admin'), 'no es de plataforma');
select prueba.rechaza('una persona de Summit no es administradora', 'socio', 'aal2', prueba.sql_nombrar('P', 'consultor_p'), 'cuenta activa con rol');
select prueba.rechaza('una cuenta de otra empresa no', 'socio', 'aal2', prueba.sql_nombrar('P', 'cli_b'), 'una sola empresa');
select prueba.igual('el socio nombra al primero de P', prueba.nombrar('socio', 'P', 'cli_p_admin'), 'hecho');
select prueba.igual('…y al de Q', prueba.nombrar('socio', 'Q', 'cli_q_admin'), 'hecho');
select prueba.igual('queda con su rol, con autor en la bitácora',
  (select uo.rol_cliente || ',' || uo.papel || ',' || u.nombre from usuarios_organizaciones uo
     join audit_logs l on l.tabla = 'usuarios_organizaciones' and l.org_id = uo.org_id and l.despues ->> 'usuario_id' = uo.usuario_id::text
     join usuarios u on u.id = l.usuario_id where uo.usuario_id = prueba.id('cli_p_admin')), 'administrador,lectura,socio');
select prueba.rechaza('un segundo administrador, no', 'socio', 'aal2', prueba.sql_nombrar('P', 'cli_p_otra'), 'ya tuvo administrador');
select prueba.rechaza('…ni ascendiendo al responsable', 'socio', 'aal2', prueba.sql_nombrar('P', 'cli_p_resp'), 'ya tuvo administrador');
begin;
update usuarios set activo = false where id = prueba.id('cli_p_admin');
select prueba.rechaza('…ni con el anterior de baja', 'socio', 'aal2', prueba.sql_nombrar('P', 'cli_p_otra'), 'ya tuvo administrador');
delete from usuarios_organizaciones where usuario_id = prueba.id('cli_p_admin');
select prueba.rechaza('…ni si su asignación ya no existe', 'socio', 'aal2', prueba.sql_nombrar('P', 'cli_p_otra'), 'ya tuvo administrador');
rollback;
begin;
insert into usuarios_organizaciones (usuario_id, org_id, rol_cliente) values (prueba.id('cli_r_1'), prueba.id('R'), 'responsable');
select prueba.igual('quien ya era responsable puede ser el primero', prueba.nombrar('socio', 'R', 'cli_r_1'), 'hecho');
select prueba.igual('…y queda de administrador',
  (select rol_cliente from usuarios_organizaciones where usuario_id = prueba.id('cli_r_1')), 'administrador');
rollback;

\echo '── T34 · 6 · Summit no toca las asignaciones'
create table prueba.intentos (nombre text, sql text);
insert into prueba.intentos values
  ('asignarse',                      format('insert into usuarios_organizaciones (usuario_id, org_id, papel) values (%L, %L, ''lider'') returning papel', prueba.id('socio'), prueba.id('P'))),
  ('asignar a un consultor',         format('insert into usuarios_organizaciones (usuario_id, org_id, papel) values (%L, %L, ''lider'') returning papel', prueba.id('consultor_p'), prueba.id('P'))),
  ('dar de alta a otra persona',     format('insert into usuarios_organizaciones (usuario_id, org_id, rol_cliente) values (%L, %L, ''responsable'') returning papel', prueba.id('cli_p_otra'), prueba.id('P'))),
  ('nombrar otro administrador',     format('insert into usuarios_organizaciones (usuario_id, org_id, rol_cliente) values (%L, %L, ''administrador'') returning papel', prueba.id('cli_p_otra'), prueba.id('P'))),
  ('nombrar al primero sin la función', format('insert into usuarios_organizaciones (usuario_id, org_id, rol_cliente) values (%L, %L, ''administrador'') returning papel', prueba.id('cli_p_otra'), prueba.id('R'))),
  ('ascender al responsable',        format('update usuarios_organizaciones set rol_cliente = ''administrador'' where usuario_id = %L returning papel', prueba.id('cli_p_resp'))),
  ('traer una asignación de A',      format('update usuarios_organizaciones set org_id = %L where usuario_id = %L and org_id = %L returning papel', prueba.id('P'), prueba.id('auditor'), prueba.id('A'))),
  ('llevarse una a A',               format('update usuarios_organizaciones set org_id = %L where usuario_id = %L returning papel', prueba.id('A'), prueba.id('cli_p_resp'))),
  ('poner a otra persona en la del administrador', format('update usuarios_organizaciones set usuario_id = %L where usuario_id = %L returning papel', prueba.id('cli_p_otra'), prueba.id('cli_p_admin'))),
  ('quitar al administrador',        format('delete from usuarios_organizaciones where usuario_id = %L returning papel', prueba.id('cli_p_admin')));
select prueba.ok('socio · ' || nombre || '  [' || left(coalesce(r, 'cero filas'), 70) || ']', coalesce(r, '42501') like '42501%')
  from (select nombre, prueba.ve('socio', 'aal2', sql) r from prueba.intentos) x;
select prueba.rechaza('service_role · ' || nombre, 'service_role', null, sql, 'plataforma|ya tuvo administrador') from prueba.intentos;
begin;
select prueba.igual('un consultor con asignación vieja en P sí puede pasar a cliente (y no gana nada)',
  prueba.ve('socio', 'aal2', format('update usuarios set rol = ''cliente'' where id = %L returning rol', prueba.id('administracion')))
  || ',' || prueba.lo_que_alcanza('administracion', 'P'), 'cliente,nada');
rollback;

\echo '── T34 · 7 · Pedir, responder y revocar'
create function prueba.pedir(e text, p_persona text, p_motivo text default 'Revisar un hallazgo') returns text language sql as $$
  select format('select ''pedido'' || left(soporte_solicitar(%L, %L, %L)::text, 0)', prueba.id(e), prueba.id(p_persona), p_motivo) $$;
create function prueba.pendiente(e text, p_persona text) returns uuid language sql security definer as $$
  select id from public.soportes_autorizados where org_id = prueba.id(e) and persona_id = prueba.id(p_persona) order by solicitado_en desc, estado = 'pendiente' desc limit 1 $$;
create function prueba.responder(p_id uuid, p_si boolean) returns text language sql as $$
  select format('select ''hecho'' || cliente_responder_soporte(%L, %L)::text', p_id, p_si) $$;
create function prueba.revocar(p_id uuid) returns text language sql as $$
  select format('select ''hecho'' || cliente_revocar_soporte(%L)::text', p_id) $$;
grant execute on all functions in schema prueba to authenticated, service_role;

select prueba.rechaza('un consultor no pide', 'consultor', 'aal2', prueba.pedir('P', 'consultor'), 'Sólo un socio');
select prueba.rechaza('un socio de baja no pide', 'socio_baja', 'aal2', prueba.pedir('P', 'consultor_p'), 'Sólo un socio');
select prueba.rechaza('un socio de pruebas no pide para una empresa real', 'socio_dev', 'aal2', prueba.pedir('P', 'socio_dev'), 'no existe o no es de plataforma');
select prueba.rechaza('para una empresa de consultoría no hace falta', 'socio', 'aal2', prueba.pedir('A', 'consultor_p'), 'no es de plataforma');
select prueba.rechaza('para alguien del cliente, no', 'socio', 'aal2', prueba.pedir('P', 'cli_p_otra'), 'persona activa de Summit');
select prueba.rechaza('para alguien de baja, no', 'socio', 'aal2', prueba.pedir('P', 'consultor_baja'), 'persona activa de Summit');
select prueba.rechaza('para una cuenta de pruebas, no', 'socio', 'aal2', prueba.pedir('P', 'consultor_dev'), 'persona activa de Summit');
select prueba.rechaza('sin motivo, no', 'socio', 'aal2', prueba.pedir('P', 'consultor_p', '  '), 'Falta el motivo');
select prueba.rechaza('para alguien con su segundo factor a medias, no', 'socio', 'aal2', prueba.pedir('P', 'sin_asignar'), 'todavía no activa su segundo factor');
select prueba.rechaza('a una empresa sin administrador, no', 'socio', 'aal2', prueba.pedir('R', 'consultor_p'), 'no tiene un administrador activo');
select prueba.igual('el socio pide para consultor_p', prueba.ve('socio', 'aal2', prueba.pedir('P', 'consultor_p')), 'pedido');
select prueba.rechaza('una sola pendiente por persona y empresa', 'socio_2', 'aal2', prueba.pedir('P', 'consultor_p'), 'Ya hay una solicitud pendiente');
select prueba.igual('la misma persona, en Q, sí', prueba.ve('socio', 'aal2', prueba.pedir('Q', 'consultor_p')), 'pedido');
select prueba.igual('y para sí mismo, también', prueba.ve('socio', 'aal2', prueba.pedir('P', 'socio')), 'pedido');

select prueba.igual('pendiente: consultor_p no lee nada', prueba.lo_que_alcanza('consultor_p', 'P'), 'soportes_autorizados=1');
select prueba.rechaza('no responde · ' || c || '/' || aal, c, aal, prueba.responder(prueba.pendiente('P', 'consultor_p'), true), m) from (values
  ('socio', 'aal2', 'Sólo el administrador'), ('consultor_p', 'aal2', 'Sólo el administrador'),
  ('cli_p_resp', 'aal2', 'Sólo el administrador'), ('cli_p_colab', 'aal2', 'Sólo el administrador'),
  ('cli_p_admin', 'aal1', 'Sólo el administrador'), ('cli_q_admin', 'aal2', 'no existe o ya se respondió'),
  ('cli_admin', 'aal2', 'no existe o ya se respondió')) v(c, aal, m);
select prueba.igual('ven la lista: sólo el administrador de P con aal2',
  (select string_agg(p.clave || '/' || a.aal || ':' || r, ' ' order by p.clave, a.aal) from prueba.personas p, (values ('aal1'),('aal2')) a(aal),
     lateral (select prueba.ve(p.clave, a.aal, 'select count(*)::text from cliente_soportes()') r) x where r <> '0'),
  'cli_p_admin/aal2:2 cli_q_admin/aal2:1');
select prueba.igual('la lista enseña nombre, motivo y estado', prueba.ve('cli_p_admin', 'aal2',
  'select string_agg(persona || ''/'' || motivo || ''/'' || estado, '','' order by persona) from cliente_soportes()'),
  'consultor_p/Revisar un hallazgo/pendiente,socio/Revisar un hallazgo/pendiente');
select prueba.igual('…y el correo de acceso de la persona y de quien pide', prueba.ve('cli_p_admin', 'aal2',
  'select string_agg(concat_ws(''/'', persona_correo, solicitante, solicitante_correo), '','' order by persona) from cliente_soportes()'),
  'consultor_p@prueba.local/socio/socio@prueba.local,socio@prueba.local/socio/socio@prueba.local');
select prueba.igual('nadie del cliente lee la tabla', prueba.ve('cli_p_admin', 'aal2', 'select count(*)::text from soportes_autorizados'), '0');
select prueba.rechaza('escribir la tabla · ' || c || ' · ' || left(s, 34), c, 'aal2', s, 'permission denied')
  from unnest(array['socio','consultor_p','cli_p_admin','service_role']) c, unnest(array[
    format('insert into soportes_autorizados (org_id, persona_id, motivo, solicitado_por) values (%L, %L, ''x'', %L) returning estado', prueba.id('P'), prueba.id('socio_2'), prueba.id('socio')),
    'update soportes_autorizados set estado = ''autorizado'' returning estado',
    'update soportes_autorizados set vence_en = now() + interval ''1 year'' returning estado',
    'delete from soportes_autorizados returning estado']) s;

select prueba.igual('el administrador rechaza la del socio', prueba.ve('cli_p_admin', 'aal2', prueba.responder(prueba.pendiente('P', 'socio'), false)), 'hecho');
select prueba.igual('rechazado: el socio sigue sólo con la ficha y sus solicitudes', prueba.lo_que_alcanza('socio', 'P'), 'indice_busqueda_global=1,organizaciones=1,soportes_autorizados=2');
select prueba.rechaza('una ya respondida no se responde otra vez', 'cli_p_admin', 'aal2', prueba.responder(prueba.pendiente('P', 'socio'), true), 'ya se respondió');
begin;
update usuarios set activo = false where id = prueba.id('consultor_p');
select prueba.rechaza('no se autoriza a quien ya causó baja', 'cli_p_admin', 'aal2', prueba.responder(prueba.pendiente('P', 'consultor_p'), true), 'ya no trabaja');
rollback;
begin;
delete from auth.mfa_factors where user_id = prueba.id('consultor_p');
select prueba.rechaza('no se autoriza a quien se quedó sin segundo factor', 'cli_p_admin', 'aal2', prueba.responder(prueba.pendiente('P', 'consultor_p'), true), 'no tiene activo su segundo factor');
select prueba.igual('…pero sí se puede rechazar', prueba.ve('cli_p_admin', 'aal2', prueba.responder(prueba.pendiente('P', 'consultor_p'), false)), 'hecho');
rollback;
-- Quién es: el nombre y `usuarios.correo` los edita cada quien; el correo de acceso, no.
create function prueba.quien_pide(p_persona text) returns text language sql as $$
  select prueba.ve('cli_p_admin', 'aal2', format('select concat_ws(''/'', persona, persona_correo, solicitante, solicitante_correo) from cliente_soportes() where id = %L',
    prueba.pendiente('P', p_persona))) $$;
create function prueba.disfrazarse(p_quien text, p_nombre text) returns text language sql as $$
  select prueba.ve(p_quien, 'aal2', format('update usuarios set nombre = %L, correo = %L where id = %L returning nombre || ''/'' || correo',
    p_nombre, p_nombre || '@prueba.local', prueba.id(p_quien))) $$;
begin;
select prueba.igual('socio_2 se pone el nombre y el `usuarios.correo` de consultor_p', prueba.disfrazarse('socio_2', 'consultor_p'), 'consultor_p/consultor_p@prueba.local');
select prueba.igual('…pide para sí', prueba.ve('socio_2', 'aal2', prueba.pedir('P', 'socio_2')), 'pedido');
select prueba.igual('…y el administrador ve su correo de acceso real', prueba.quien_pide('socio_2'), 'consultor_p/socio_2@prueba.local/consultor_p/socio_2@prueba.local');
select prueba.igual('se cambia los dos después de pedir', prueba.disfrazarse('socio_2', 'otra'), 'otra/otra@prueba.local');
select prueba.igual('…y la solicitud no cambia', prueba.quien_pide('socio_2'), 'consultor_p/socio_2@prueba.local/consultor_p/socio_2@prueba.local');
select prueba.igual('se autoriza: cambiar `usuarios.correo` no estorba', prueba.ve('cli_p_admin', 'aal2', prueba.responder(prueba.pendiente('P', 'socio_2'), true)), 'hecho');
select prueba.disfrazarse('socio_2', 'socio_2') = 'x' as x \gset
select prueba.igual('…y después tampoco cambia lo guardado', prueba.quien_pide('socio_2'), 'consultor_p/socio_2@prueba.local/consultor_p/socio_2@prueba.local');
update soportes_autorizados set estado = 'revocado', persona_nombre = 'x', persona_correo = 'x', solicitante_nombre = 'x', solicitante_correo = 'x'
 where id = prueba.pendiente('P', 'socio_2');
select prueba.igual('…ni al revocar por conexión directa', prueba.quien_pide('socio_2'), 'consultor_p/socio_2@prueba.local/consultor_p/socio_2@prueba.local');
rollback;
select prueba.falla('lo guardado no se cambia · ' || c, format('update soportes_autorizados set %I = ''x'' where id = %L', c, prueba.pendiente('P', 'consultor_p')), 'no se cambia')
  from unnest(array['persona_nombre','persona_correo','solicitante_nombre','solicitante_correo']) c;
select prueba.rechaza('…ni con service_role · ' || c, 'service_role', null, format('update soportes_autorizados set %I = ''x'' returning estado', c), 'permission denied')
  from unnest(array['persona_nombre','persona_correo','solicitante_nombre','solicitante_correo']) c;
begin;
insert into soportes_autorizados (org_id, persona_id, motivo, solicitado_por, persona_nombre, persona_correo, solicitante_nombre, solicitante_correo)
values (prueba.id('P'), prueba.id('socio_2'), 'x', prueba.id('socio'), 'x', 'x', 'x', 'x');
select prueba.igual('al crear los pone la base, no quien inserta', prueba.quien_pide('socio_2'), 'socio_2/socio_2@prueba.local/socio/socio@prueba.local');
rollback;
begin;
update auth.users set email = 'nuevo@prueba.local' where id = prueba.id('consultor_p');
select prueba.rechaza('si el correo de acceso cambió desde que se pidió, no se autoriza', 'cli_p_admin', 'aal2', prueba.responder(prueba.pendiente('P', 'consultor_p'), true), 'cambió desde que se pidió');
select prueba.igual('…sigue pendiente y con el correo de antes', prueba.quien_pide('consultor_p'), 'consultor_p/consultor_p@prueba.local/socio/socio@prueba.local');
select prueba.igual('…se puede rechazar', prueba.ve('cli_p_admin', 'aal2', prueba.responder(prueba.pendiente('P', 'consultor_p'), false)), 'hecho');
select prueba.igual('…pedir de nuevo', prueba.ve('socio', 'aal2', prueba.pedir('P', 'consultor_p')), 'pedido');
select prueba.igual('…y autorizar con el correo nuevo', prueba.ve('cli_p_admin', 'aal2', prueba.responder(
  (select id from soportes_autorizados where persona_id = prueba.id('consultor_p') and org_id = prueba.id('P') and estado = 'pendiente'), true)), 'hecho');
select prueba.igual('…que es el que enseña la lista', prueba.ve('cli_p_admin', 'aal2', 'select persona_correo from cliente_soportes() where estado = ''autorizado'''), 'nuevo@prueba.local');
rollback;
begin;
update auth.users set email = null where id = prueba.id('socio_2');
select prueba.rechaza('para una cuenta sin correo de acceso, no', 'socio', 'aal2', prueba.pedir('P', 'socio_2'), 'Falta el correo de acceso');
rollback;
select prueba.igual('el administrador autoriza a consultor_p', prueba.ve('cli_p_admin', 'aal2', prueba.responder(prueba.pendiente('P', 'consultor_p'), true)), 'hecho');
select prueba.igual('vence exactamente a los 7 días de autorizarse',
  (select (vence_en - respondido_en)::text from soportes_autorizados where id = prueba.pendiente('P', 'consultor_p')), '7 days');
select prueba.falla('el plazo no se alarga, ni por conexión directa',
  format('update soportes_autorizados set vence_en = now() + interval ''1 year'' where id = %L', prueba.pendiente('P', 'consultor_p')), 'no se cambia');
select prueba.falla('ni se borra', 'delete from soportes_autorizados', 'no se borra');
select prueba.igual('ven el estado: el socio, las de su partición; los demás, las suyas',
  (select string_agg(p.clave || ':' || r, ' ' order by p.clave) from prueba.personas p,
     lateral (select prueba.ve(p.clave, 'aal2', 'select count(*)::text from soportes_autorizados') r) x where r <> '0'),
  'consultor_p:2 socio:3 socio_2:3');

\echo '── T34 · 8 · Con soporte vigente'
-- Lo que hay en P, contado sin RLS, menos lo que queda fuera del soporte.
create function prueba.esperado(p_clave text) returns text language sql as $$
  select string_agg(objeto || '=' || case
           when objeto = 'notificaciones' then 1
           when objeto = 'soportes_autorizados' then (select count(*) from soportes_autorizados where org_id = prueba.id('P') and (persona_id = prueba.id(p_clave) or p_clave = 'socio'))
           when objeto = 'audit_logs' then (select count(*) from audit_logs where org_id = prueba.id('P') and tabla not like 'cuest%')
           when objeto = 'mis_organizaciones()' then 1
           else n end, ',' order by objeto)
    from (select * from prueba.alcanza('P') union all select 'mis_organizaciones()', 1) x
   -- Los archivos, aparte: dependen de la operación que informa Storage.
   where n > 0 and objeto <> 'storage.objects' and objeto not like 'cuest%' and objeto <> 'bitácora de cuestionarios' $$;
select prueba.igual('consultor_p lee el expediente completo, y nada de cuestionarios', prueba.lo_que_alcanza('consultor_p', 'P'), prueba.esperado('consultor_p'));
select prueba.ok('…que son más de 40 objetos con filas', (select count(*) > 40 from regexp_split_to_table(prueba.esperado('consultor_p'), ',')));
select prueba.igual('consultor_p no escribe ni borra nada en P', prueba.lo_que_escribe('consultor_p', 'P'), 'nada');
select prueba.igual('consultor_p no lee Q (pendiente) ni A', prueba.lo_que_alcanza('consultor_p', 'Q') || ' ' || prueba.lo_que_alcanza('consultor_p', 'A'), 'soportes_autorizados=1 nada');
select prueba.igual('los demás siguen igual',
  (select string_agg(p.clave || ': ' || r, ' | ' order by p.clave) from prueba.personas p, lateral (select prueba.lo_que_alcanza(p.clave, 'P') r) x
    where p.rol <> 'cliente' and p.clave <> 'consultor_p' and r <> 'nada'),
  'socio: indice_busqueda_global=1,organizaciones=1,soportes_autorizados=2 | socio_2: indice_busqueda_global=1,organizaciones=1,soportes_autorizados=2');
select prueba.igual('con `aal1` (contraseña cambiada por otro): nada', prueba.lo_que_alcanza_aal1('consultor_p', 'P'), 'soportes_autorizados=1');
begin;
delete from auth.mfa_factors where user_id = prueba.id('consultor_p');
select prueba.igual('sin su segundo factor: nada, aunque la sesión diga `aal2`', prueba.lo_que_alcanza('consultor_p', 'P'), 'soportes_autorizados=1');
insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at)
values (gen_random_uuid(), prueba.id('consultor_p'), 'totp', 'verified', now() + interval '1 second', now());
select prueba.igual('…y uno registrado después de autorizar no hereda el soporte', prueba.lo_que_alcanza('consultor_p', 'P'), 'soportes_autorizados=1');
rollback;
create table prueba.operaciones as select unnest(array['', 'inventada', 'object.get_authenticated', 'storage.object.sign', 'storage.object.sign_many',
  'storage.object.get_signed', 'storage.object.list', 'storage.object.list_v2', 'storage.object.info_authenticated', 'object.get_authenticated_info',
  'object.head_authenticated_info', 'storage.object.copy', 'storage.object.move', 'storage.object.upload', 'storage.object.sign_upload_url',
  'storage.object.delete', 'storage.object.delete_many', 'storage.render.image_authenticated', 'storage.render.image_sign',
  'storage.s3.object.get', 'storage.s3.object.list', 'storage.s3.object.info', 'storage.s3.object.copy', 'storage.object.get_authenticated']) as op;
select prueba.igual('Storage con soporte: sólo la descarga con sesión, en los dos buckets',
  (select string_agg(op || '=' || n, ',') from (select op, prueba.archivos('consultor_p', 'P', op) n from prueba.operaciones) x where n <> '0'),
  'storage.object.get_authenticated=2');
select prueba.igual('Storage sin soporte: nadie más, ni con esa operación',
  (select string_agg(clave || '=' || n, ',') from (select clave, prueba.archivos(clave, 'P', 'storage.object.get_authenticated') n from prueba.personas
    where clave <> 'consultor_p') x where n <> '0'), null);
select prueba.igual('Storage en consultoría: igual con cualquier operación',
  (select string_agg(distinct prueba.archivos('consultor', 'A', op), ',') from prueba.operaciones), '2');
begin;
select prueba.ve('socio', 'aal2', prueba.pedir('P', 'socio')) = 'pedido' as x \gset
select prueba.igual('con soporte para un socio: se autoriza', prueba.ve('cli_p_admin', 'aal2', prueba.responder(
  (select id from soportes_autorizados where persona_id = prueba.id('socio') and estado = 'pendiente'), true)), 'hecho');
select prueba.igual('…lee lo mismo', prueba.lo_que_alcanza('socio', 'P'), prueba.esperado('socio'));
select prueba.igual('…y no escribe ni borra: adjuntos, Storage, asignaciones ni nada', prueba.lo_que_escribe('socio', 'P'), 'nada');
select prueba.igual('…ni lee el panel de cuestionarios de P', prueba.ve('socio', 'aal2',
  'select string_agg(contexto, '','' order by contexto) from audit_logs where contexto like ''panel %'''), 'panel A:gr1');
rollback;
-- Las tres formas de terminar, cada una en su transacción.
begin;
alter table soportes_autorizados disable trigger soportes_autorizados_sellar;
update soportes_autorizados set vence_en = now() - interval '1 second' where id = prueba.pendiente('P', 'consultor_p');
alter table soportes_autorizados enable trigger soportes_autorizados_sellar;
select prueba.igual('vencido: nada, sin cron', prueba.lo_que_alcanza('consultor_p', 'P'), 'soportes_autorizados=1');
select prueba.rechaza('…y ya no se revoca', 'cli_p_admin', 'aal2', prueba.revocar(prueba.pendiente('P', 'consultor_p')), 'ya no está vigente');
select prueba.igual('…pero se puede pedir otro', prueba.ve('socio', 'aal2', prueba.pedir('P', 'consultor_p')), 'pedido');
rollback;
begin;
select prueba.igual('baja con service_role', prueba.servicio(format('update usuarios set activo = false where id = %L returning activo::text', prueba.id('consultor_p'))), 'false');
select prueba.igual('de baja: nada', prueba.lo_que_alcanza('consultor_p', 'P'), 'nada');
update usuarios set activo = true where id = prueba.id('consultor_p');
select prueba.igual('…y si la reactivan, el soporte no revive', prueba.lo_que_alcanza('consultor_p', 'P'), 'soportes_autorizados=1');
rollback;
begin;
select prueba.igual('se pide otro antes de que venza el primero', prueba.ve('socio', 'aal2', prueba.pedir('P', 'consultor_p')), 'pedido');
select prueba.igual('…se autoriza', prueba.ve('cli_p_admin', 'aal2', prueba.responder((select id from soportes_autorizados where org_id = prueba.id('P') and persona_id = prueba.id('consultor_p') and estado = 'pendiente'), true)), 'hecho');
select prueba.igual('…y revocar uno termina los dos', prueba.ve('cli_p_admin', 'aal2', prueba.revocar(
  (select id from soportes_autorizados where org_id = prueba.id('P') and persona_id = prueba.id('consultor_p') limit 1))), 'hecho');
select prueba.igual('…de verdad los dos', prueba.lo_que_alcanza('consultor_p', 'P'), 'soportes_autorizados=2');
rollback;
-- Sin administrador no hay soporte. P tiene uno vigente y uno pendiente; Q, uno pendiente.
create function prueba.soportes(e text) returns text language sql security definer as $$
  select string_agg(persona || ':' || estado, ',' order by persona, estado) from (select u.nombre persona, s.estado
    from public.soportes_autorizados s join public.usuarios u on u.id = s.persona_id where s.org_id = prueba.id(e) and s.estado <> 'rechazado') x $$;
create function prueba.sin_administrador(p_como text, p_sql text) returns text language plpgsql as $$
declare v text;
begin
  -- Se deshace al salir: cada forma de quedarse sin administrador parte de lo mismo.
  begin
    if p_como = 'directa' then execute p_sql;
    elsif p_como = 'service_role' then perform prueba.servicio(p_sql);
    else perform prueba.ve(p_como, 'aal2', p_sql); end if;
    v := prueba.soportes('P') || ' | ' || prueba.soportes('Q') || ' | ' || prueba.lo_que_alcanza('consultor_p', 'P');
    update public.usuarios set activo = true, es_dev = false where id = prueba.id('cli_p_admin');
    insert into public.usuarios_organizaciones (usuario_id, org_id, rol_cliente) values (prueba.id('cli_p_admin'), prueba.id('P'), 'administrador')
      on conflict (usuario_id, org_id) do update set rol_cliente = 'administrador';
    v := v || ' | ' || prueba.soportes('P') || ' | ' || prueba.lo_que_alcanza('consultor_p', 'P');
    raise exception '%', v using errcode = 'ZZ001';
  exception when sqlstate 'ZZ001' then return sqlerrm; end;
end $$;
begin;
select prueba.igual('queda además una pendiente en P', prueba.ve('socio', 'aal2', prueba.pedir('P', 'socio_2')), 'pedido');
select prueba.igual('control: antes', prueba.soportes('P') || ' | ' || prueba.soportes('Q'), 'consultor_p:autorizado,socio_2:pendiente | consultor_p:pendiente');
create temp table caidas (nombre text, como text, sql text);
insert into caidas values
  ('baja por el socio',        'socio',        format('update usuarios set activo = false where id = %L returning activo::text', prueba.id('cli_p_admin'))),
  ('baja con service_role',    'service_role', format('update usuarios set activo = false where id = %L returning activo::text', prueba.id('cli_p_admin'))),
  ('pasa a cuenta de pruebas', 'service_role', format('update usuarios set es_dev = true where id = %L returning activo::text', prueba.id('cli_p_admin'))),
  ('cambia su rol en la empresa', 'directa',   format('update usuarios_organizaciones set rol_cliente = ''responsable'' where usuario_id = %L', prueba.id('cli_p_admin'))),
  ('se borra su asignación',   'directa',      format('delete from usuarios_organizaciones where usuario_id = %L', prueba.id('cli_p_admin')));
select prueba.igual('sin administrador · ' || nombre || ': todo revocado en P, nada en Q, y al volver no revive', prueba.sin_administrador(como, sql),
  'consultor_p:revocado,socio_2:revocado | consultor_p:pendiente | soportes_autorizados=1 | consultor_p:revocado,socio_2:revocado | soportes_autorizados=1') from caidas;
insert into usuarios_organizaciones (usuario_id, org_id, rol_cliente) values (prueba.id('cli_p_otra'), prueba.id('P'), 'administrador');
update usuarios set activo = false where id = prueba.id('cli_p_admin');
select prueba.igual('si queda otro administrador activo, el soporte sigue', prueba.soportes('P'), 'consultor_p:autorizado,socio_2:pendiente');
update usuarios set activo = false where id = prueba.id('cli_p_otra');
select prueba.igual('…hasta que se va el último', prueba.soportes('P'), 'consultor_p:revocado,socio_2:revocado');
select prueba.igual('…una pendiente que se cierra así no lleva respuesta ni plazo, y queda en la bitácora',
  (select concat_ws(',', s.respondido_en is null, s.vence_en is null, s.revocado_en is not null, l.antes ->> 'estado', l.despues ->> 'estado')
     from soportes_autorizados s join audit_logs l on l.registro_id = s.id::text and l.operacion = 'UPDATE'
    where s.org_id = prueba.id('P') and s.persona_id = prueba.id('socio_2')), 't,t,t,pendiente,revocado');
rollback;
select prueba.rechaza('no revoca · ' || c || '/' || aal, c, aal, prueba.revocar(prueba.pendiente('P', 'consultor_p')), m) from (values
  ('socio', 'aal2', 'Sólo el administrador'), ('cli_p_resp', 'aal2', 'Sólo el administrador'),
  ('cli_p_admin', 'aal1', 'Sólo el administrador'), ('cli_q_admin', 'aal2', 'no existe o ya no está vigente')) v(c, aal, m);
select prueba.igual('el administrador revoca', prueba.ve('cli_p_admin', 'aal2', prueba.revocar(prueba.pendiente('P', 'consultor_p'))), 'hecho');
select prueba.igual('revocado: nada en la siguiente consulta', prueba.lo_que_alcanza('consultor_p', 'P'), 'soportes_autorizados=1');
select prueba.igual('pedir, responder y revocar quedan en la bitácora con autor, antes y después',
  (select string_agg(l.operacion || ' ' || u.nombre || ' ' || coalesce(l.antes ->> 'estado', '-') || '>' || (l.despues ->> 'estado'), ', ' order by l.id)
     from audit_logs l join usuarios u on u.id = l.usuario_id
    where l.tabla = 'soportes_autorizados' and l.org_id = prueba.id('P') and l.registro_id = prueba.pendiente('P', 'consultor_p')::text),
  'INSERT socio ->pendiente, UPDATE cli_p_admin pendiente>autorizado, UPDATE cli_p_admin autorizado>revocado');

\echo '── T34 · 9 · Huecos de T33'
create function prueba.cambio(e text, p_accion text) returns text language sql as $$
  select format('insert into cambios_sgc (org_id, nombre, accion_origen_id) values (%L, ''x'', %L) returning nombre', prueba.id(e), prueba.id(p_accion)) $$;
select prueba.rechaza('un cambio de A con una acción de B', 'consultor', 'aal2', prueba.cambio('A', 'B:acc:ajena'), 'no pertenece a esta organización');
select prueba.rechaza('…tampoco con service_role', 'service_role', null, prueba.cambio('A', 'B:acc:ajena'), 'no pertenece a esta organización');
select prueba.rechaza('…ni cambiándolo después', 'consultor', 'aal2',
  format('update cambios_sgc set accion_origen_id = %L where id = %L returning nombre', prueba.id('B:acc:ajena'), prueba.id('A:cambio')), 'no pertenece a esta organización');
begin;
select prueba.igual('con una acción de A, sí', prueba.ve('consultor', 'aal2', prueba.cambio('A', 'A:acc:ajena')), 'x');
select prueba.igual('una fila vieja cruzada se sigue pudiendo editar', prueba.ve('consultor', 'aal2',
  format('update cambios_sgc set nombre = ''Cruzado 2'' where id = %L returning nombre', 'ffffffff-0000-4000-8000-000000000001')), 'Cruzado 2');
rollback;
select prueba.rechaza('la acción de origen no se muda a otra empresa', 'consultor', 'aal2',
  format('update acciones set hallazgo_id = %L where id = %L returning descripcion', prueba.id('B:h:emitido'), prueba.id('A:acc:de oculto')), 'no pasa a otra organización');
-- correr.sh la dejó como vista.
select prueba.igual('revisar_accion_origen.sql encuentra la fila vieja cruzada, y sólo ésa',
  (select string_agg(fila || ':' || empresa || '>' || empresa_apuntada, ',') from prueba.cruzadas), 'Cruzado:Empresa A>Empresa B');

-- Una empresa no altera a otra. `auditor` y `consultor` trabajan en A y no entran a P.
create table prueba.cruces (nombre text, tabla text, sql text);
insert into prueba.cruces values
  ('hallazgo de A con cambio de P', 'hallazgos', format('update hallazgos set cambio_sgc_id = %L where id = %L returning tipo', prueba.id('P:cambio'), prueba.id('A:h:oculto'))),
  ('queja de A con cambio de P', 'quejas', format('update quejas set procede = true, cambio_sgc_id = %L where org_id = %L returning tipo', prueba.id('P:cambio'), prueba.id('A'))),
  ('queja de A con plan de P', 'quejas', format('update quejas set procede = true, plan_mejora_id = %L where org_id = %L returning tipo', prueba.id('P:plan'), prueba.id('A'))),
  ('queja de A con hallazgo de P', 'quejas', format('update quejas set procede = true, hallazgo_id = %L where org_id = %L returning tipo', prueba.id('P:h:oculto'), prueba.id('A'))),
  ('queja nueva de A con plan de B', 'quejas', format('insert into quejas (org_id, consecutivo, folio, descripcion, procede, plan_mejora_id) values (%L, 90, ''x'', ''x'', true, %L) returning tipo', prueba.id('A'), prueba.id('B:plan'))),
  ('hallazgo nuevo de A con cambio de B', 'hallazgos', format('insert into hallazgos (org_id, clausula_id, consecutivo, folio, tipo, descripcion, evidencia_objetiva, fuente_nc, requiere_cambio_sgc, requiere_cambio_sgc_desc, cambio_sgc_id) values (%L, %L, 90, ''x'', ''observacion'', ''x'', ''x'', ''seguimiento_interno'', true, ''x'', %L) returning tipo', prueba.id('A'), prueba.id('real:clausula:1'), prueba.id('B:cambio')));
select prueba.rechaza('cruce · ' || nombre || ' · ' || c, c, 'aal2', sql, 'no pertenece a esta organización')
  from prueba.cruces, unnest(array['consultor','service_role']) c;
begin;
select prueba.igual('control: lo mismo dentro de A sí entra',
  prueba.ve('consultor', 'aal2', format('update quejas set procede = true, hallazgo_id = %L, cambio_sgc_id = %L, plan_mejora_id = %L where org_id = %L returning tipo',
    prueba.id('A:h:emitido'), prueba.id('A:cambio'), prueba.id('A:plan'), prueba.id('A')))
  || ',' || prueba.ve('consultor', 'aal2', format('update hallazgos set cambio_sgc_id = %L where id = %L returning tipo', prueba.id('A:cambio2'), prueba.id('A:h:oculto'))), 'queja,nc_mayor');
select prueba.rechaza('lo apuntado no se muda a otra empresa · ' || t, 'consultor', 'aal2',
  format('update %I set org_id = %L where id = %L returning id::text', t, prueba.id('B'), prueba.id(i)), 'no pasa a otra')
  from (values ('cambios_sgc', 'A:cambio'), ('planes_mejora', 'A:plan')) v(t, i);
rollback;
-- Filas viejas cruzadas, como las que pudo haber antes del candado.
begin;
insert into acciones (id, org_id, cambio_sgc_id, plan_mejora_id, consecutivo, folio, descripcion, fecha_compromiso) values
  (prueba.id('c:1'), prueba.id('P'), prueba.id('P:cambio2'), null, 301, 'x', 'C del cambio', '2027-01-10'),
  (prueba.id('c:2'), prueba.id('P'), null, prueba.id('P:plan'), 302, 'x', 'C del plan', '2027-01-10');
create temp table antes_c as select prueba.ve('cli_p_admin', 'aal2', 'select string_agg(descripcion, '','' order by descripcion collate "C") from cliente_acciones()') v;
select prueba.ok('control: el cliente de P ve sus dos acciones', (select v ~ 'C del cambio,C del plan' from antes_c));
alter table hallazgos disable trigger hallazgos_valida_salidas;
alter table quejas disable trigger quejas_valida_salidas;
update hallazgos set requiere_cambio_sgc = true, requiere_cambio_sgc_desc = 'x', cambio_sgc_id = prueba.id('P:cambio2') where id = prueba.id('A:h:oculto');
update quejas set procede = true, hallazgo_id = prueba.id('A:h:oculto'), cambio_sgc_id = prueba.id('P:cambio2'), plan_mejora_id = prueba.id('P:plan') where org_id = prueba.id('A');
alter table hallazgos enable trigger hallazgos_valida_salidas;
alter table quejas enable trigger quejas_valida_salidas;
select prueba.igual('un hallazgo y una queja de A que apuntan a P no le quitan nada al cliente de P',
  prueba.ve('cli_p_admin', 'aal2', 'select string_agg(descripcion, '','' order by descripcion collate "C") from cliente_acciones()'), (select v from antes_c));
select prueba.igual('una fila vieja cruzada se sigue pudiendo editar', prueba.ve('consultor', 'aal2',
  format('update quejas set observaciones = ''y'' where org_id = %L returning observaciones', prueba.id('A'))), 'y');
select prueba.igual('revisar_accion_origen.sql encuentra también ésas',
  (select string_agg(tabla || '.' || columna, ',' order by tabla, columna) from prueba.cruzadas), 'cambios_sgc.accion_origen_id,hallazgos.cambio_sgc_id,quejas.cambio_sgc_id,quejas.plan_mejora_id');
-- Al revés: lo ajeno en la SUBIDA sigue ocultando, venga o no de un hallazgo.
alter table cambios_sgc disable trigger cambios_sgc_accion_origen;
update cambios_sgc set accion_origen_id = prueba.id('B:acc:ajena') where id = prueba.id('P:cambio2');
alter table cambios_sgc enable trigger cambios_sgc_accion_origen;
select prueba.ok('una acción de origen ajena la oculta, aunque no tenga hallazgo', (select v ~ 'C del plan' and v !~ 'C del cambio' from (select
  prueba.ve('cli_p_admin', 'aal2', 'select string_agg(descripcion, '','' order by descripcion collate "C") from cliente_acciones()') v) x));
rollback;

begin;
insert into cambios_sgc (id, org_id, nombre) select prueba.id('q:cambio:' || x), prueba.id('A'), x from unnest(array['oculto','visible','sin hallazgo']) x;
insert into planes_mejora (id, org_id, anio) select prueba.id('q:plan:' || x), prueba.id('A'), 2030 + n from unnest(array['anulado','visible']) with ordinality u(x, n);
insert into quejas (org_id, consecutivo, folio, descripcion, procede, hallazgo_id, cambio_sgc_id, plan_mejora_id)
select prueba.id('A'), n, 'x', 'INTERNO', true, prueba.id('A:h:' || h), prueba.id('q:cambio:' || c), prueba.id('q:plan:' || p) from (values
  (11, 'oculto', 'oculto', null), (12, 'emitido', 'visible', null), (13, null, 'sin hallazgo', null),
  (14, 'anulado', null, 'anulado'), (15, 'emitido', null, 'visible')) v(n, h, c, p);
insert into acciones (id, org_id, cambio_sgc_id, plan_mejora_id, consecutivo, folio, descripcion, responsable_id, fecha_compromiso)
select prueba.id('q:' || d), prueba.id('A'), prueba.id('q:cambio:' || c), prueba.id('q:plan:' || p), n, 'x', 'Q ' || d, prueba.id('cli_colaborador'), '2027-01-10' from (values
  (201, 'cambio oculto', 'oculto', null), (202, 'cambio visible', 'visible', null), (203, 'cambio sin hallazgo', 'sin hallazgo', null),
  (204, 'plan anulado', null, 'anulado'), (205, 'plan visible', null, 'visible')) v(n, d, c, p);
-- Y más abajo en la cadena: de la acción sale otro cambio, y de él otra acción.
insert into cambios_sgc (id, org_id, nombre, accion_origen_id)
select prueba.id('q:cambio2:' || x), prueba.id('A'), x, prueba.id('q:' || x) from unnest(array['cambio oculto','plan anulado','plan visible']) x;
insert into acciones (id, org_id, cambio_sgc_id, consecutivo, folio, descripcion, responsable_id, fecha_compromiso)
select prueba.id('q:2:' || x), prueba.id('A'), prueba.id('q:cambio2:' || x), 210 + n, 'x', 'Q 2 ' || x, prueba.id('cli_colaborador'), '2027-01-10'
  from unnest(array['cambio oculto','plan anulado','plan visible']) with ordinality u(x, n);
select prueba.igual('acciones por queja · ' || c || ': no sale la que viene de un hallazgo que no se enseña, en ningún nivel',
  prueba.ve(c, aal, 'select string_agg(descripcion, '','' order by descripcion collate "C") from cliente_acciones() where descripcion like ''Q %'''),
  'Q 2 plan visible,Q cambio sin hallazgo,Q cambio visible,Q plan visible')
  from (values ('cli_admin', 'aal2'), ('cli_responsable', 'aal1'), ('cli_colaborador', 'aal1')) x(c, aal);
rollback;
