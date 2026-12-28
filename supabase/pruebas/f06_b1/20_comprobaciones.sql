-- Comprobaciones de 20261227120000_permisos_del_cliente.sql [F06·B1 · T33].
-- Corre como postgres DESPUÉS de la migración. Cada línea sale «OK …» o «FALLA …».
-- Que el personal vea y edite lo mismo se compara aparte, en correr.sh (foto.sql).
\set ON_ERROR_STOP 1
\set QUIET 1
\pset tuples_only on
\pset format unaligned

create function prueba.ok(p_nombre text, p_cond boolean) returns text language sql as
  $$ select case when coalesce(p_cond, false) then 'OK    ' else 'FALLA ' end || p_nombre $$;
create function prueba.igual(p_nombre text, p_real text, p_esperado text) returns text language sql as $$
  select case when p_real is not distinct from p_esperado then 'OK    ' || p_nombre
              else 'FALLA ' || p_nombre || E'\n        salió:    ' || coalesce(p_real, '(null)')
                                        || E'\n        esperado: ' || coalesce(p_esperado, '(null)') end $$;
-- Debe fallar, y por el motivo que se espera. No deja nada escrito.
create function prueba.falla(p_nombre text, p_sql text, p_motivo text) returns text language plpgsql as $$
begin
  begin
    execute p_sql;
    raise exception 'no dio error' using errcode = 'ZZ001';
  exception when others then
    return case when sqlerrm ~ p_motivo then 'OK    ' else 'FALLA ' end || p_nombre || '  [' || left(sqlerrm, 80) || ']';
  end;
end $$;

\echo '── 1 · Siembra previa y forma'
select prueba.igual('las cuentas cliente que ya tenían papel quedaron en `lectura`, sin rol_cliente',
  (select string_agg(distinct uo.papel || '/' || coalesce(uo.rol_cliente, 'nulo'), ',')
     from usuarios_organizaciones uo join usuarios u on u.id = uo.usuario_id where u.rol = 'cliente'), 'lectura/nulo');
select prueba.igual('el personal conserva su papel',
  (select string_agg(p.clave || ':' || uo.papel, ',' order by p.clave, uo.papel)
     from usuarios_organizaciones uo join prueba.personas p on prueba.id(p.clave) = uo.usuario_id where p.rol <> 'cliente'),
  'administracion:apoyo,auditor:auditor,consultor:apoyo,consultor:lider,consultor_baja:lider,consultor_dev:lider,lectura:lectura');
select prueba.igual('ninguna tabla se quedó sin sembrar para la empresa A',
  (select string_agg(t::text, ',') from prueba.tablas() t where prueba.muestra(t, prueba.id('A')) is null), null);
select prueba.igual('ninguna política deja pasar a todos (using true)',
  (select string_agg(tablename || '.' || policyname, ',') from pg_policies
    where schemaname in ('public','storage') and (qual = 'true' or with_check = 'true')), null);
select prueba.igual('toda función definer lleva search_path fijo',
  (select string_agg(proname, ',') from pg_proc where pronamespace = 'public'::regnamespace and prosecdef
      and not coalesce(array_to_string(proconfig, ',') ~ 'search_path', false)), null);
select prueba.igual('columnas exactas de cada función cliente_*',
  (select string_agg(proname || '(' || pg_get_function_arguments(oid) || ') ' || pg_get_function_result(oid), E'\n' order by proname)
     from pg_proc where pronamespace = 'public'::regnamespace and proname like 'cliente\_%'),
  'cliente_acciones() TABLE(id uuid, folio text, descripcion text, estado text, fecha_compromiso date, avance_pct integer)
cliente_avance() TABLE(norma text, nombre text, total integer, no_iniciado integer, documentado integer, implementado integer, evidenciado integer, no_aplica integer)
cliente_dc3_pendientes() TABLE(curso text, fecha date, pendientes integer)
cliente_documentos() TABLE(id uuid, codigo text, titulo text, tipo text, version text, fecha_aprobacion date, fecha_vigencia date)
cliente_hallazgos() TABLE(id uuid, folio text, tipo text, descripcion text, fecha_compromiso date, abierto boolean)
cliente_informes() TABLE(auditoria_id uuid, folio text, titulo text, fecha_emision date)
cliente_mi_acceso() TABLE(empresa text, rol_cliente text, falta_segundo_factor boolean)
cliente_semaforo_nom() TABLE(nom text, nombre text, total integer, cumple integer, parcial integer, no_cumple integer, en_proceso integer, sin_evaluar integer)
cliente_vencimientos() TABLE(id uuid, nombre text, sitio text, vence_en date, estado text)
cliente_visitas() TABLE(id uuid, titulo text, tipo text, fecha_inicio date, fecha_fin date)');
select prueba.ok('las 10 son definer y stable, y sólo las ejecuta authenticated (ni anon ni service_role)',
  (select count(*) = 10 and bool_and(prosecdef and provolatile = 's'
      and has_function_privilege('authenticated', oid, 'EXECUTE')
      and not has_function_privilege('anon', oid, 'EXECUTE')
      and not has_function_privilege('service_role', oid, 'EXECUTE'))
     from pg_proc where pronamespace = 'public'::regnamespace and proname like 'cliente\_%'));
select prueba.ok('las internas no las ejecuta nadie desde la API',
  (select count(*) = 5 and not bool_or(has_function_privilege('authenticated', oid, 'EXECUTE') or has_function_privilege('anon', oid, 'EXECUTE'))
     from pg_proc where pronamespace = 'public'::regnamespace
      and proname in ('acceso_de_cliente','hallazgos_para_cliente','validar_asignacion_de_cliente',
                      'impedir_ascenso_de_cliente','sellar_papel_de_cliente')));
select prueba.ok('anon no ejecuta soy_interno, mi_cuenta_activa ni quiere_aviso; authenticated tampoco quiere_aviso',
  not has_function_privilege('anon', 'soy_interno()', 'EXECUTE')
  and not has_function_privilege('anon', 'mi_cuenta_activa()', 'EXECUTE')
  and not has_function_privilege('anon', 'quiere_aviso(uuid,text)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'quiere_aviso(uuid,text)', 'EXECUTE')
  and has_function_privilege('service_role', 'quiere_aviso(uuid,text)', 'EXECUTE'));

\echo '── 2 · Candados de la asignación'
select prueba.falla('rol_cliente en un consultor',
  format('update usuarios_organizaciones set rol_cliente = %L where usuario_id = %L', 'responsable', prueba.id('consultor')), 'sólo se da a cuentas');
select prueba.falla('rol_cliente desconocido',
  format('update usuarios_organizaciones set rol_cliente = %L where usuario_id = %L', 'jefe', prueba.id('cli_apoyo')), 'rol_cliente_check');
select prueba.falla('encender el rol a quien está en dos empresas',
  format('update usuarios_organizaciones set rol_cliente = %L where usuario_id = %L and org_id = %L', 'responsable', prueba.id('cli_dos'), prueba.id('A')), 'una sola empresa');

insert into usuarios_organizaciones (usuario_id, org_id, papel, rol_cliente, contacto_id)
select prueba.id(p), prueba.id(e), papel, r, case when p = 'cli_colaborador' then prueba.id('A:contacto') end from (values
  ('cli_admin', 'A', 'lider', 'administrador'),           ('cli_responsable', 'A', 'apoyo', 'responsable'),
  ('cli_colaborador', 'A', 'apoyo', 'colaborador'),       ('cli_dueno', 'A', 'lectura', 'dueno_proceso'),
  ('cli_auditor_int', 'A', 'auditor', 'auditor_interno'), ('cli_auditor_ext', 'A', 'auditor', 'auditor_externo'),
  ('cli_b', 'B', 'lider', 'responsable'),                 ('cli_dev', 'D', 'lider', 'responsable'),
  ('cli_real_en_demo', 'D', 'lider', 'responsable')) v(p, e, papel, r);
update usuarios_organizaciones set rol_cliente = 'responsable' where usuario_id = prueba.id('cli_baja');

select prueba.igual('el papel de un cliente se sella en `lectura`, se pida lo que se pida',
  (select string_agg(distinct papel, ',') from usuarios_organizaciones where rol_cliente is not null), 'lectura');
update usuarios_organizaciones set papel = 'lider' where usuario_id = prueba.id('cli_admin');
select prueba.igual('…tampoco cambiándolo después',
  (select papel from usuarios_organizaciones where usuario_id = prueba.id('cli_admin')), 'lectura');
select prueba.falla('segunda empresa para una persona del cliente',
  format('insert into usuarios_organizaciones (usuario_id, org_id) values (%L, %L)', prueba.id('cli_admin'), prueba.id('B')), 'una sola empresa');
select prueba.falla('contacto de otra empresa',
  format('update usuarios_organizaciones set contacto_id = %L where usuario_id = %L', prueba.id('B:contacto'), prueba.id('cli_admin')), 'no pertenece a esta organización');
select prueba.falla('ascender una cuenta con rol_cliente (también con service_role)',
  format('update usuarios set rol = %L where id = %L', 'consultor', prueba.id('cli_admin')), 'quítale esa asignación antes');
begin;
delete from usuarios_organizaciones where usuario_id = prueba.id('cli_admin');
update usuarios set rol = 'consultor' where id = prueba.id('cli_admin');
select prueba.igual('sin la asignación, el ascenso sí pasa', (select rol from usuarios where id = prueba.id('cli_admin')), 'consultor');
rollback;
begin;
update usuarios set rol = 'cliente' where id = prueba.id('consultor');
select prueba.igual('quien pasa a cliente pierde el papel con el que editaba',
  (select string_agg(distinct papel, ',') from usuarios_organizaciones where usuario_id = prueba.id('consultor')), 'lectura');
rollback;
begin;
select prueba.igual('un socio asigna con upsert, como la app',
  prueba.ve('socio', 'aal2', format(
    'insert into usuarios_organizaciones (usuario_id, org_id, papel) values (%L, %L, %L)
     on conflict (usuario_id, org_id) do update set papel = excluded.papel returning papel',
    prueba.id('sin_asignar'), prueba.id('B'), 'apoyo')), 'apoyo');
rollback;

\echo '── 3 · Tablas, vista, buscador y Storage: nada para un cliente ni una cuenta de baja'
create table prueba.sondeo as
  select s.* from prueba.personas p, lateral prueba.sondeo_de(p.clave) s where p.rol = 'cliente' or not p.activo;
select prueba.ok('se sondeó todo: ' || count(distinct tabla) || ' objetos por ' || count(distinct quien) || ' personas',
  count(distinct tabla) >= 56 and count(distinct quien) = 15) from prueba.sondeo;
-- Lo suyo: su fila, y sus avisos, preferencias y push. Las de baja, ni sus avisos.
create view prueba.fuera as
  select s.* from prueba.sondeo s join prueba.personas p on p.clave = s.quien
   where not case
     when s.operacion like 'select%' then
       s.resultado = case when s.tabla in ('usuarios','preferencias_tablero','push_suscripciones')
                            or (s.tabla = 'notificaciones' and p.activo) then '1' else '0' end
     when s.operacion = 'update' then
       s.resultado in ('0','42501')
       or (s.tabla in ('usuarios','preferencias_tablero','push_suscripciones','notificaciones') and s.resultado = '1')
     when s.operacion = 'delete' then
       s.resultado in ('0','42501') or (s.tabla = 'push_suscripciones' and s.resultado = '1')
     -- 23505: la muestra resultó ser su propia fila de una tabla personal.
     else s.resultado in ('42501','sin muestra')
       or (s.tabla in ('preferencias_tablero','push_suscripciones') and s.resultado = '23505') end;
select prueba.igual('leer, crear, modificar o borrar fuera de lo suyo: ninguno',
  (select string_agg(quien || ' ' || tabla || ' ' || operacion || '=' || resultado, ', ') from prueba.fuera), null);
select prueba.igual('de `usuarios`, sólo su propia fila',
  prueba.ve('cli_admin', 'aal2', 'select string_agg(nombre, '','') from usuarios'), 'cli_admin');
select prueba.igual('un consultor de baja no ve empresas', prueba.ve('consultor_baja', 'aal2', 'select count(*)::text from mis_organizaciones()'), '0');
select prueba.igual('un socio de baja no ve empresas', prueba.ve('socio_baja', 'aal2', 'select count(*)::text from mis_organizaciones()'), '0');
select prueba.igual('un cliente en la lista de lectores de la Guía I sigue sin leerla',
  prueba.ve('cli_apoyo', 'aal2', format('select cuest_soy_lector_gr1(%L)::text', prueba.id('A'))), 'false');
select prueba.igual('puedo_editar_org y puedo_borrar_* = false para un cliente',
  prueba.ve('cli_admin', 'aal2', format(
    'select concat_ws('','', puedo_editar_org(%L), puedo_borrar_org(%L), puedo_borrar_proyecto(%L), puedo_borrar_documento(%L))',
    prueba.id('A'), prueba.id('A'), prueba.id('A:propuesta'), prueba.id('A:doc:borrador'))), 'f,f,f,f');
select prueba.igual('cuestionarios: ni avance ni respuestas',
  prueba.ve('cli_admin', 'aal2', format('select (select count(*) from cuest_avance(%L)) || '','' || (select count(*) from cuest_respuestas_gr3(%L))',
    prueba.id('A:gr3'), prueba.id('A:gr3'))), '0,0');

\echo '── 4 · Su fila de usuarios y los avisos'
select prueba.ok('no cambia ' || c || '  [' || left(coalesce(r, 'pasó'), 60) || ']', r like '42501%')
  from (select c, prueba.ve('cli_responsable', 'aal2', format('update usuarios set %s where id = %L returning ''pasó''', c, prueba.id('cli_responsable'))) r
          from unnest(array['rol = ''socio''', 'activo = false', 'es_dev = true', 'correo = ''otro@x.mx''', 'certificaciones = ''{ISO}''']) c) x;
select prueba.igual('sí cambia su teléfono',
  prueba.ve('cli_responsable', 'aal2', format('update usuarios set telefono = ''55'' where id = %L returning telefono', prueba.id('cli_responsable'))), '55');
select prueba.igual('un consultor sigue cambiando sus certificaciones',
  prueba.ve('consultor', 'aal1', format('update usuarios set certificaciones = ''{ISO}'' where id = %L returning certificaciones::text', prueba.id('consultor'))), '{ISO}');
select prueba.igual('quiere_aviso(): personal sí; cliente, baja e inexistente no',
  concat_ws(',', quiere_aviso(prueba.id('consultor'), 'accion_vencida'), quiere_aviso(prueba.id('cli_admin'), 'accion_vencida'),
                 quiere_aviso(prueba.id('consultor_baja'), 'accion_vencida'), quiere_aviso(prueba.id('nadie'), 'accion_vencida')), 't,f,f,f');
begin;
update usuarios set preferencias_aviso = '{"accion_vencida": false}' where id = prueba.id('consultor');
select prueba.igual('…y respeta lo que el personal apagó', quiere_aviso(prueba.id('consultor'), 'accion_vencida')::text, 'false');
rollback;
begin;
-- Control: con el consultor de responsable, el cron sí escribe.
update acciones set responsable_id = prueba.id('consultor') where id = prueba.id('A:acc:ajena');
create temp table corrida as select * from correr_avisos_programados();
select prueba.igual('el cron avisa al personal y a ningún cliente',
  (select string_agg(distinct u.nombre, ',') from notificaciones n join usuarios u on u.id = n.usuario_id
    where n.clave_evento like 'accion:%'), 'consultor');
rollback;

\echo '── 5 · La lista blanca: qué devuelve cada función'
create function prueba.lista(p_clave text, p_aal text, p_fn text) returns text language sql as
  $$ select prueba.ve(p_clave, p_aal, format('select coalesce(string_agg(x::text, '' '' order by x::text), ''nada'') from %s() x', p_fn)) $$;

select prueba.igual('mi_acceso · administrador aal1', prueba.lista('cli_admin', 'aal1', 'cliente_mi_acceso'), '("Empresa A",administrador,t)');
select prueba.igual('mi_acceso · administrador aal2', prueba.lista('cli_admin', 'aal2', 'cliente_mi_acceso'), '("Empresa A",administrador,f)');
select prueba.igual('mi_acceso · responsable aal1', prueba.lista('cli_responsable', 'aal1', 'cliente_mi_acceso'), '("Empresa A",responsable,f)');
select prueba.igual('avance: 4 auditables del alcance, sin el proyecto en propuesta',
  prueba.lista('cli_responsable', 'aal1', 'cliente_avance'), '(PRUEBA-real,"ISO de prueba real",4,2,1,0,1,0)');
select prueba.igual('hallazgos: sin anulados ni los de informe sin emitir',
  prueba.ve('cli_responsable', 'aal1', 'select string_agg(descripcion || ''='' || abierto, '','' order by descripcion) from cliente_hallazgos()'),
  'H cerrado A=false,H emitido A=true,H suelto A=true');
select prueba.igual('acciones · responsable: ninguna que salga de un hallazgo oculto',
  prueba.ve('cli_responsable', 'aal1', 'select string_agg(descripcion, '','' order by descripcion) from cliente_acciones()'),
  'ajena A,de emitido A,del plan A,suelta A');
select prueba.igual('acciones · colaborador: sólo las suyas (por usuario y por contacto)',
  prueba.ve('cli_colaborador', 'aal1', 'select string_agg(descripcion, '','' order by descripcion) from cliente_acciones()'),
  'de emitido A,suelta A');
-- La cadena acción → cambio → acción de origen, sin límite de niveles.
begin;
set local statement_timeout = '20s';   -- si un ciclo cuelga la función, la prueba truena
-- Cuelga `p_niveles` acciones una tras otra a partir de `p_origen`: «<nombre> 1», «<nombre> 2»…
create function prueba.encadenar(p_nombre text, p_origen uuid, p_niveles int) returns void language plpgsql as $$
declare origen uuid := p_origen; k text;
begin
  for i in 1..p_niveles loop
    k := p_nombre || ' ' || i;
    insert into cambios_sgc (id, org_id, nombre, accion_origen_id) values (prueba.id('cad:cambio:' || k), prueba.id('A'), k, origen);
    insert into acciones (id, org_id, cambio_sgc_id, consecutivo, folio, descripcion, responsable_id, fecha_compromiso)
    values (prueba.id('cad:' || k), prueba.id('A'), prueba.id('cad:cambio:' || k), 100, 'x', 'CAD ' || k, prueba.id('cli_colaborador'), '2027-01-10');
    origen := prueba.id('cad:' || k);
  end loop;
end $$;
select prueba.encadenar('visible', prueba.id('A:acc:de emitido'), 3);
select prueba.encadenar('oculta', prueba.id('A:acc:de oculto'), 3);
select prueba.encadenar('anulada', prueba.id('A:acc:de anulado'), 3);
select prueba.encadenar('cambio oculto', prueba.id('A:acc:del cambio oculto'), 3);
select prueba.encadenar('otra empresa', prueba.id('B:acc:de emitido'), 2);
-- Ciclos: el primer cambio sale de la última acción. Uno limpio, uno de un solo
-- eslabón y uno con un hallazgo oculto dentro.
select prueba.encadenar('ciclo', null, 3);
select prueba.encadenar('ciclo propio', null, 1);
select prueba.encadenar('ciclo oculto', null, 3);
update cambios_sgc set accion_origen_id = prueba.id('cad:ciclo 3')        where id = prueba.id('cad:cambio:ciclo 1');
update cambios_sgc set accion_origen_id = prueba.id('cad:ciclo propio 1') where id = prueba.id('cad:cambio:ciclo propio 1');
update cambios_sgc set accion_origen_id = prueba.id('cad:ciclo oculto 3') where id = prueba.id('cad:cambio:ciclo oculto 1');
update acciones set hallazgo_id = prueba.id('A:h:oculto') where id = prueba.id('cad:ciclo oculto 2');
select prueba.igual('cadena: las 21 acciones quedaron sembradas',
  (select count(*)::text from acciones where descripcion like 'CAD %'), '21');
select prueba.igual('cadena de 1 a 3 niveles y ciclos · ' || c || ': sale la visible y ninguna con un hallazgo oculto',
  prueba.ve(c, aal, 'select string_agg(descripcion, '','' order by descripcion collate "C") from cliente_acciones() where descripcion like ''CAD %'''),
  'CAD ciclo 1,CAD ciclo 2,CAD ciclo 3,CAD ciclo propio 1,CAD visible 1,CAD visible 2,CAD visible 3')
  from (values ('cli_admin', 'aal2'), ('cli_responsable', 'aal1'), ('cli_colaborador', 'aal1')) x(c, aal);
update auditorias set informe_emitido_en = null where id = prueba.id('A:aud:emitida');
select prueba.igual('…y si el hallazgo de origen deja de enseñarse, su cadena entera deja de salir',
  prueba.ve('cli_responsable', 'aal1', 'select string_agg(descripcion, '','' order by descripcion collate "C") from cliente_acciones() where descripcion like ''CAD %'''),
  'CAD ciclo 1,CAD ciclo 2,CAD ciclo 3,CAD ciclo propio 1');
rollback;
select prueba.igual('vencimientos, con el estado al día',
  prueba.ve('cli_responsable', 'aal1', 'select string_agg(nombre || ''/'' || coalesce(sitio, ''-'') || ''/'' || estado, '','' order by nombre) from cliente_vencimientos()'),
  'Lejano A/-/vigente,Vencido A/Planta A/vencido');
select prueba.igual('semáforo: sólo lo que aplica', prueba.lista('cli_responsable', 'aal1', 'cliente_semaforo_nom'), '(PRUEBA-1-real,"NOM uno real",2,1,0,0,0,1)');
select prueba.igual('visitas: sin canceladas ni sin fecha',
  prueba.ve('cli_responsable', 'aal1', 'select string_agg(titulo, '','' order by titulo) from cliente_visitas()'), 'Emitida A,Sin emitir A');
select prueba.igual('documentos: sólo la versión vigente aprobada',
  prueba.ve('cli_colaborador', 'aal1', 'select string_agg(titulo || '' v'' || version, '','') from cliente_documentos()'), 'Vigente A v1');
select prueba.igual('informes: sólo emitidos', prueba.ve('cli_responsable', 'aal1', 'select string_agg(titulo, '','') from cliente_informes()'), 'Emitida A');
select prueba.igual('dc3: cuántos, sin reprobados, ausentes ni sesiones futuras',
  prueba.lista('cli_responsable', 'aal1', 'cliente_dc3_pendientes'), '("Curso real",2026-02-01,2)');
begin;
update documentos set version_vigente_id = prueba.id('B:ver:1') where id = prueba.id('A:doc:vigente');
select prueba.igual('una versión vigente mal apuntada a otra empresa no sale', prueba.lista('cli_responsable', 'aal1', 'cliente_documentos'), 'nada');
rollback;

\echo '── 6 · La lista blanca: a quién le responde'
create table prueba.alcance as
  select p.clave, a.aal, f.proname::text as fn, prueba.lista(p.clave, a.aal, f.proname::text) as r
    from prueba.personas p, (values ('aal1'), ('aal2')) a(aal), pg_proc f
   where f.pronamespace = 'public'::regnamespace and f.proname like 'cliente\_%';
select prueba.igual('responden exactamente a quien dice el encargo (personal, bajas y roles apagados: nada)',
  (select string_agg(clave || '/' || aal || ':' || n, ' ' order by clave, aal) from
    (select clave, aal, count(*) n from prueba.alcance where r <> 'nada' group by 1, 2) x),
  'cli_admin/aal1:1 cli_admin/aal2:10 cli_b/aal1:10 cli_b/aal2:10 cli_colaborador/aal1:3 cli_colaborador/aal2:3 cli_dev/aal1:10 cli_dev/aal2:10 cli_responsable/aal1:10 cli_responsable/aal2:10');
select prueba.igual('administrador con aal1: sólo cliente_mi_acceso',
  (select string_agg(fn, ',') from prueba.alcance where clave = 'cli_admin' and aal = 'aal1' and r <> 'nada'), 'cliente_mi_acceso');
select prueba.igual('colaborador: acceso, acciones y documentos',
  (select string_agg(fn, ',' order by fn) from prueba.alcance where clave = 'cli_colaborador' and aal = 'aal1' and r <> 'nada'),
  'cliente_acciones,cliente_documentos,cliente_mi_acceso');
select prueba.igual('administrador con aal2 ve lo mismo que el responsable',
  (select string_agg(a.fn, ',') from prueba.alcance a join prueba.alcance b using (fn, aal)
    where a.clave = 'cli_admin' and b.clave = 'cli_responsable' and aal = 'aal2' and fn <> 'cliente_mi_acceso' and a.r <> b.r), null);
select prueba.ok('ninguna respuesta lleva algo INTERNO, montos ni datos de otra empresa',
  not exists (select 1 from prueba.alcance where r ~ 'INTERNO|999999|888888|AAAA00')
  and not exists (select 1 from prueba.alcance where clave in ('cli_admin','cli_responsable','cli_colaborador') and r ~ ' [BD][",)]')
  and not exists (select 1 from prueba.alcance where clave = 'cli_b'   and r ~ ' [AD][",)]')
  and not exists (select 1 from prueba.alcance where clave = 'cli_dev' and r ~ ' [AB][",)]')
  and exists (select 1 from prueba.alcance where clave = 'cli_b' and r ~ ' B[",)]'));
