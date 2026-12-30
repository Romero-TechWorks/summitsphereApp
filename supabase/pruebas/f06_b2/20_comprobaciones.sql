-- Comprobaciones de 20261229110000_configuracion_de_la_firma.sql [F06·B2 · T46]. Corre como
-- postgres DESPUÉS de la migración. `:de_dev` y `:de_socio` las arma correr.sh con la misma
-- conPlantilla() de la app.
\set ON_ERROR_STOP 1
\set QUIET 1
\pset tuples_only on
\pset format unaligned
set client_min_messages = warning;
\set motivo '\'^42501 Una cuenta de pruebas no cambia la configuración\''

\echo '── 1 · Columna por columna, sacadas del catálogo'
select prueba.igual('el hueco existía: el socio de pruebas cambiaba · ' || col, sale, col)
  from prueba.firma_antes where clave = 'socio_dev' and col not in ('id', 'actualizado_en');
select case when prueba.firma('socio_dev', format('%I = %s', c, prueba.otro(c))) ~ :motivo then 'OK    ' else 'FALLA ' end || 'socio_dev no cambia · ' || c
  from prueba.columnas_firma() c where c not in ('id', 'actualizado_en');
select prueba.igual('socio_dev no cambia · id (lo frena su check)', left(prueba.firma('socio_dev', 'id = 2'), 5), '23514');
select prueba.igual('socio_dev no fija · actualizado_en (lo pone la base)',
  prueba.ve('socio_dev', 'aal2', 'with x as (update public.config_firma set actualizado_en = ''2001-01-01'' where id = 1 returning actualizado_en) select (actualizado_en = now())::text from x'), 'true');
select prueba.igual('a los demás no les cambió nada · ' || clave,
  string_agg(col || '=' || prueba.firma(clave, format('%I = %s', col, prueba.otro(col))), ' ' order by col), string_agg(col || '=' || sale, ' ' order by col))
  from prueba.firma_antes where clave <> 'socio_dev' group by clave order by clave;
select prueba.igual('control: ' || clave || ' cambia todas las reales', count(*) filter (where sale = col)::text, (count(*) - 2)::text)
  from prueba.firma_antes where clave in ('socio', 'service_role', 'consola') group by clave;
select prueba.igual('control: nadie más cambia ninguna', string_agg(distinct clave, ','), null)
  from prueba.firma_antes where sale = col and clave not in ('socio', 'socio_2', 'socio_dev', 'service_role', 'consola');

\echo '── 2 · Las plantillas'
create function prueba.no_deja(p_que text, p_set text) returns text language sql as $$
  select case when v ~ '^42501 Una cuenta de pruebas no cambia la configuración' then 'OK    ' else 'FALLA ' end || 'socio_dev no puede ' || p_que || '  [' || left(v, 60) || ']'
    from (select prueba.firma('socio_dev', p_set) v) x $$;
select prueba.no_deja('vaciar plantillas', 'plantillas = ''{}''');
select prueba.no_deja('quitar las tareas reales', 'plantillas = plantillas - ''tareas''');
select prueba.no_deja('quitar la verificación real', 'plantillas = plantillas - ''verificacion''');
select prueba.no_deja('dejar sólo lo suyo', 'plantillas = jsonb_build_object(''dev'', plantillas -> ''dev'')');
select prueba.no_deja('cambiar una tarea real', 'plantillas = jsonb_set(plantillas, ''{tareas,iso}'', ''[]'')');
select prueba.no_deja('agregar una llave real', 'plantillas = plantillas || ''{"nueva":1}''');
select prueba.no_deja('cambiarla por ' || v, format('plantillas = %L', v)) from unnest(array['[]', '["dev"]', '"dev"', 'null', '7']) v;
select prueba.no_deja('colar otra columna junto a lo suyo', 'plantillas = jsonb_set(plantillas, ''{dev,tareas}'', ''{}''), telefono = ''999''');
select prueba.igual('socio_dev guarda lo suyo', prueba.firma('socio_dev', 'plantillas = jsonb_set(plantillas, ''{dev,tareas}'', ''{"x":1}'')'), 'plantillas');
select prueba.igual('socio_dev quita lo suyo', prueba.firma('socio_dev', 'plantillas = plantillas - ''dev'''), 'plantillas');
select prueba.igual('socio_dev guarda sin cambiar nada', prueba.firma('socio_dev', 'razon_social = razon_social'), 'igual');
select prueba.igual('consultor_dev no guarda', prueba.firma('consultor_dev', 'plantillas = plantillas - ''dev'''), '0 filas');

\echo '── 3 · Con lo que manda la app de verdad'
select prueba.igual('la prueba no dejó nada escrito', (select (to_jsonb(c) - 'actualizado_en')::text from config_firma c), (select fila::text from prueba.firma_fila));
select prueba.ve('socio_dev', 'aal2', format('with x as (update public.config_firma set plantillas = %L where id = 1 returning 1) select ''   guarda '' || count(*) from x', :'de_dev'));
select prueba.igual('la plantilla de dev quedó', (select plantillas #>> '{dev,tareas,app}' || (plantillas #>> '{dev,verificacion,app}') from config_firma), 'dev' || 'dev');
select prueba.igual('lo real quedó idéntico', (select (to_jsonb(c) - 'actualizado_en' #- '{plantillas,dev}')::text from config_firma c), (select (fila #- '{plantillas,dev}')::text from prueba.firma_fila));
select prueba.ve('socio', 'aal2', format('with x as (update public.config_firma set plantillas = %L, razon_social = ''Otra'', plazos_default = ''{"unidad":"naturales"}'' where id = 1 returning 1) select ''   guarda '' || count(*) from x', :'de_socio'));
select prueba.igual('el socio real guardó lo suyo', (select razon_social || (plazos_default ->> 'unidad') || (plantillas #>> '{tareas,app}') from config_firma), 'Otra' || 'naturales' || 'socio');
select prueba.igual('y no borró lo de dev', (select plantillas #>> '{dev,tareas,app}' from config_firma), 'dev');
-- La copia que dev tenía de antes ya no trae lo real de hoy: se rechaza en vez de pisarlo.
select prueba.no_deja('guardar con una copia vieja de lo real', format('plantillas = %L', :'de_dev'));

\echo '── 4 · Una columna nueva, y una plantilla dañada'
begin;
alter table public.config_firma add column futura text, add column futura_generada text generated always as (upper(razon_social)) stored;
select prueba.no_deja('cambiar una columna creada después', 'futura = ''x''');
select prueba.igual('y sigue guardando lo suyo, con una columna generada', prueba.firma('socio_dev', 'plantillas = plantillas - ''dev'''), 'plantillas');
rollback;
begin;
update public.config_firma set plantillas = '["dev","otra"]';
select prueba.no_deja('arreglar una plantilla que no es objeto', 'plantillas = ''{"dev":{}}''');
select prueba.igual('el socio real sí la arregla', prueba.firma('socio', 'plantillas = ''{}'''), 'plantillas');
rollback;

\echo '── 5 · Otras puertas'
select prueba.rechaza('socio_dev no crea la fila', 'socio_dev', 'aal2', 'with x as (insert into public.config_firma (id) values (1) on conflict (id) do update set telefono = ''9'' returning 1) select count(*)::text from x', 'row-level security');
select prueba.igual('socio_dev no la borra', prueba.ve('socio_dev', 'aal2', 'with x as (delete from public.config_firma returning 1) select count(*)::text from x'), '0');
select prueba.igual('nadie llama a la función del candado', (select string_agg(r, ',') from unnest(array['anon','authenticated','service_role']) r where has_function_privilege(r, 'public.candado_configuracion_firma()', 'EXECUTE')), null);
