-- Datos sembrados ANTES de 20261228120000_bitacora_legible.sql [F06·B5 · T24]. Corre como
-- postgres, sobre las siembras de f06_b1: A y B son de consultoría; P y Q, de plataforma;
-- D, de la partición de pruebas.
\set ON_ERROR_STOP 1

-- Para comprobar que la migración no la toca.
create table prueba.politica as select string_agg(p::text, ';') as texto from pg_policies p where tablename = 'audit_logs';

-- Lo que hizo alguien, con su nombre, como lo dejaría la app.
create function prueba.hace(p_clave text, p_sql text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', prueba.id(p_clave)::text, true);
  execute p_sql;
  perform set_config('request.jwt.claim.sub', '', true);
end $$;

-- Un cambio de estado, uno de persona, uno largo y uno con ruido técnico.
select prueba.hace('consultor', format('update hallazgos set estado = ''en_accion'' where id = %L', prueba.id('A:h:emitido')));
select prueba.hace('consultor', format('update hallazgos set descripcion = %L, responsable_contacto_id = %L where id = %L', 'LARGO' || repeat('x', 500), prueba.id('A:contacto'), prueba.id('A:h:emitido')));
select prueba.hace('socio', format('update sitios set nombre = ''Planta Norte'' where id = %L', prueba.id('A:sitio')));
-- Una fila de A que apunta a otra de B: el nombre de la ajena no debe salir.
select prueba.hace('socio', format('update indicadores set nombre = ''Cruzado'' where id = %L', prueba.viejo(4)));
insert into audit_logs (tabla, registro_id, operacion, usuario_id, org_id, antes, despues)
values ('contactos', prueba.viejo(1)::text, 'UPDATE', prueba.id('socio'), prueba.id('A'),
        jsonb_build_object('id', prueba.viejo(1), 'nombre', 'Viejo', 'sitio_id', null), jsonb_build_object('id', prueba.viejo(1), 'nombre', 'Viejo', 'sitio_id', prueba.id('B:sitio')));
-- Alta y baja; el registro y su padre ya no existen.
select prueba.hace('consultor', format('insert into cambios_sgc (id, org_id, nombre) values (%L, %L, ''Cambio borrado'')', prueba.id('A:cambio:borrado'), prueba.id('A')));
select prueba.hace('consultor', format('insert into cambios_sgc_documentos (org_id, cambio_id, documento_id) values (%L, %L, %L)', prueba.id('A'), prueba.id('A:cambio:borrado'), prueba.id('A:doc:vigente')));
select prueba.hace('consultor', format('delete from cambios_sgc where id = %L', prueba.id('A:cambio:borrado')));
-- Una mudanza con la función vigente: dos renglones.
insert into sitios (id, org_id, nombre) values (prueba.id('mudado'), prueba.id('A'), 'Sitio mudado');
select prueba.hace('socio', format('update sitios set org_id = %L where id = %L', prueba.id('B'), prueba.id('mudado')));
update sitios set nombre = 'NOMBRE-EN-B' where id = prueba.id('mudado');
-- Alguien que ya no está, el alta de una cuenta en dos renglones y un inicio de sesión.
insert into audit_logs (tabla, registro_id, operacion, usuario_id, org_id, despues) values ('procesos', prueba.id('x')::text, 'INSERT', prueba.id('nadie'), prueba.id('A'), '{"nombre":"De nadie"}');
insert into audit_logs (tabla, registro_id, operacion, usuario_id, contexto) values
  ('usuarios', prueba.id('auditor')::text, 'UPDATE', prueba.id('socio'), 'Baja de auditor@prueba.local (cuenta bloqueada) — por socio'),
  ('auth', prueba.id('consultor')::text, 'inicio_sesion', prueba.id('consultor'), 'Inicio de sesión');
-- Los cuestionarios: lo que anota el panel, en la partición real y en la de pruebas.
insert into audit_logs (tabla, registro_id, operacion, usuario_id, contexto) values
  ('cuest_aplicaciones', prueba.id('A:gr3')::text, 'INSERT', prueba.id('socio'), 'Cuestionarios: se generaron 5 código(s) de la Guía III'),
  ('cuest_aplicaciones', prueba.id('A:gr3')::text, 'INSERT', prueba.id('socio'), 'SECRETO de un contexto desconocido'),
  ('cuest_aplicaciones', prueba.id('D:gr3')::text, 'INSERT', prueba.id('socio_dev'), 'Cuestionarios: SECRETO-DEV');
update normas set nombre = 'SECRETO-DEV' where id = prueba.id('demo:norma');
update sitios set nombre = 'SECRETO-DEV' where id = prueba.id('D:sitio');
update sitios set nombre = 'SECRETO-P' where id = prueba.id('P:sitio');

-- ─── TODA columna de TODA tabla con bitácora, con un valor reconocible ─────
-- Un cambio, un alta y una baja por tabla: `SECRETO:tabla.columna`. Lo que salga de más se
-- lee en la respuesta con su nombre.
create table prueba.con_bitacora as
  select distinct c.relname::text as tabla from pg_trigger t join pg_proc p on p.oid = t.tgfoid join pg_class c on c.oid = t.tgrelid
   where p.proname in ('registrar_bitacora', 'cuest_bitacora_lectores');
create function prueba.fila_marcada(p_tabla text, p_marca text) returns jsonb language sql stable as $$
  select jsonb_object_agg(attname, p_marca || ':' || p_tabla || '.' || attname) || jsonb_build_object('columna_futura', p_marca || ':' || p_tabla || '.columna_futura')
    from pg_attribute where attrelid = ('public.' || p_tabla)::regclass and attnum > 0 and not attisdropped and attname not in ('id', 'org_id') $$;
insert into audit_logs (tabla, registro_id, operacion, usuario_id, org_id, antes, despues, contexto)
select b.tabla, null, o.op, prueba.id('socio_2'), prueba.id('A'),
       case when o.op <> 'INSERT' then prueba.fila_marcada(b.tabla, 'VIEJO') end, case when o.op <> 'DELETE' then prueba.fila_marcada(b.tabla, 'NUEVO') end, 'marcas'
  from (select tabla from prueba.con_bitacora union all select 'cuest_respuestas') b, unnest(array['INSERT','UPDATE','DELETE']) o(op);
-- Una tabla que el código no conoce, y un archivo incrustado en un campo que sí se lee.
insert into audit_logs (tabla, registro_id, operacion, usuario_id, org_id, antes, despues, contexto) values
  ('tabla_futura', 'x', 'UPDATE', prueba.id('socio_2'), prueba.id('A'), '{"nombre":"SECRETO"}', '{"nombre":"SECRETO2"}', null),
  ('sitios', 'no-es-uuid', 'UPDATE', prueba.id('socio_2'), prueba.id('A'), '{"nombre":"data:image/png;base64,SECRETO","notas":"x"}', '{"nombre":"data:image/png;base64,SECRETO2","notas":"  data:image/png;base64,SECRETO"}', 'data:image/png;base64,SECRETO'),
  ('hallazgos', prueba.id('x')::text, 'UPDATE', prueba.id('socio_2'), prueba.id('A'), '{"folio":"H-1","causa_raiz":"a"}', '{"folio":"H-1","causa_raiz":{"objeto":"SECRETO"}}', null);

-- ─── Mudanzas anotadas en UN renglón, como antes de 20261227140000 ─────────
insert into audit_logs (tabla, registro_id, operacion, usuario_id, org_id, antes, despues)
select 'sitios', prueba.id('vieja:' || de || a), 'UPDATE', prueba.id('socio'), prueba.id('A'),
       jsonb_build_object('id', prueba.id('vieja:' || de || a), 'org_id', prueba.id(de), 'nombre', n1, 'direccion', n1),
       jsonb_build_object('id', prueba.id('vieja:' || de || a), 'org_id', prueba.id(a), 'nombre', n2, 'direccion', n2)
  from (values ('P', 'A', 'SECRETO-P', 'Ya en A'), ('D', 'A', 'SECRETO-DEV', 'Ya en A'), ('A', 'P', 'Salía de A', 'SECRETO-P')) v(de, a, n1, n2);
-- Algo de A que colgaba del que salió: su nombre es el que tuvo en A.
insert into audit_logs (tabla, registro_id, operacion, usuario_id, org_id, despues)
values ('sitio_areas', prueba.id('area:vieja')::text, 'INSERT', prueba.id('socio'), prueba.id('A'), jsonb_build_object('nombre', 'Área vieja', 'sitio_id', prueba.id('vieja:AP')));

-- ─── Algo de A ligado a catálogos de pruebas, que la base acepta ───────────
update obligacion_tipos set nombre = 'SECRETO-DEV' where id = prueba.id('demo:tipo');
select prueba.hace('consultor', format('insert into proyecto_normas (org_id, proyecto_id, norma_id) values (%L, %L, %L)', prueba.id('A'), prueba.id('A:proyecto'), prueba.id('demo:norma')));
select prueba.hace('consultor', format('insert into auditoria_normas (org_id, auditoria_id, norma_id) values (%L, %L, %L)', prueba.id('A'), prueba.id('A:aud:sin'), prueba.id('demo:norma')));
select prueba.hace('consultor', format('update obligaciones set nom_id = %L where id = %L', prueba.id('demo:nom'), prueba.id('A:obl:1')));
select prueba.hace('consultor', format('update vencimientos set tipo_id = %L where id = %L', prueba.id('demo:tipo'), prueba.id('A:ven:1')));
-- Dos normas borradas con su liga: una real, que se sigue nombrando, y una de pruebas.
insert into normas (id, clave, nombre) values (prueba.id('n:real'), 'BORRADA-REAL', 'x'), (prueba.id('n:demo'), 'SECRETO-DEV-2', 'x');
update normas set es_demo = true where id = prueba.id('n:demo');
insert into proyecto_normas (org_id, proyecto_id, norma_id) select prueba.id('A'), prueba.id('A:proyecto'), prueba.id(n) from unnest(array['n:real','n:demo']) n;
delete from proyecto_normas where norma_id in (prueba.id('n:real'), prueba.id('n:demo'));
delete from normas where id in (prueba.id('n:real'), prueba.id('n:demo'));

-- ─── Cuentas: lo propio y lo ajeno ─────────────────────────────────────────
-- Una cuenta de pruebas que ya se borró.
insert into auth.users (id, email, aud, role, raw_user_meta_data) values (prueba.id('dev_borrado'), 'dev_borrado@prueba.local', 'authenticated', 'authenticated', '{"nombre":"SECRETO-DEV"}');
update usuarios set es_dev = true where id = prueba.id('dev_borrado');
-- Y una de un cliente de plataforma que también se borra: de quién era sólo lo dice ya el
-- renglón de su asignación.
insert into auth.users (id, email, aud, role, raw_user_meta_data) values (prueba.id('cli_p_borrado'), 'cli_p_borrado@prueba.local', 'authenticated', 'authenticated', '{"nombre":"cli_p_borrado"}');
insert into usuarios_organizaciones (usuario_id, org_id, papel, rol_cliente) values (prueba.id('cli_p_borrado'), prueba.id('P'), 'lectura', 'responsable');
-- Lo que les hacen: Summit, la app y el sistema.
select prueba.hace('socio', format('update usuarios set telefono = %L where id = %L', 'AJENO ' || c, prueba.id(c))) from unnest(array['consultor_dev','cli_p_resp']) c;
insert into audit_logs (tabla, registro_id, operacion, usuario_id, contexto)
select 'usuarios', prueba.id(c), 'UPDATE', prueba.id('socio'), 'Contraseña temporal nueva para AJENO ' || c from unnest(array['consultor_dev','cli_p_resp']) c;
update usuarios set certificaciones = array['SISTEMA ' || nombre] where id in (prueba.id('consultor_dev'), prueba.id('cli_p_resp'));
-- Cada quien entra, cambia su teléfono y toca su aparato. `cli_admin` es de A, de consultoría.
insert into audit_logs (tabla, registro_id, operacion, usuario_id, contexto)
select 'auth', prueba.id(c), 'inicio_sesion', prueba.id(c), 'PROPIO ' || c from unnest(array['socio_dev','consultor_dev','dev_borrado','cli_p_resp','cli_p_admin','cli_p_borrado','cli_admin']) c;
select prueba.hace(c, format('update usuarios set telefono = %L where id = %L', 'PROPIO ' || c, prueba.id(c))) from unnest(array['socio_dev','dev_borrado','cli_p_resp','cli_p_admin','cli_p_borrado','cli_admin']) c;
select prueba.hace(c, format('update push_suscripciones set descripcion = %L where usuario_id = %L', 'PROPIO ' || c, prueba.id(c))) from unnest(array['socio_dev','cli_p_resp','cli_p_admin','cli_admin']) c;
delete from auth.users where id in (prueba.id('dev_borrado'), prueba.id('cli_p_borrado'));
