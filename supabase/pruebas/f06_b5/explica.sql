-- Los planes de bitacora_legible() con 200,000 renglones, sin y con el índice de la fecha
-- [F06·B5 · T24]. La corre correr.sh con EXPLICA=1, como supabase_admin (auto_explain).
-- Todo se deshace al final. correr.sh deja sólo el tiempo y cómo se llegó a la página.
\set ON_ERROR_STOP 1
\pset tuples_only on
\pset format unaligned
begin;
-- Dos años: A lleva 7 de cada 10 renglones, B 3 y Z ninguno; `lectura` hizo 1 de cada 5,000.
insert into public.audit_logs (tabla, registro_id, operacion, usuario_id, org_id, antes, despues, creado_en)
select (array['auditoria_items','hallazgos','acciones','mediciones','documentos'])[1 + n % 5], md5(n::text)::uuid::text, 'UPDATE',
       prueba.id(case when n % 5000 = 0 then 'lectura' else 'consultor' end), prueba.id(case when n % 10 < 7 then 'A' else 'B' end),
       jsonb_build_object('folio', n, 'estado', 'abierto', 'descripcion', repeat(md5(n::text), 20)), jsonb_build_object('folio', n, 'estado', 'cerrado', 'descripcion', repeat(md5(n::text), 20)),
       now() - interval '730 days' + n * interval '315 seconds'
  from generate_series(1, 200000) n;
analyze public.audit_logs;

load 'auto_explain';
set local auto_explain.log_min_duration = 0;
set local auto_explain.log_analyze = on;
set local auto_explain.log_nested_statements = on;
set local auto_explain.log_timing = off;
set local auto_explain.log_level = 'notice';
create function prueba.plan(p_que text, p_args text) returns text language plpgsql as $$
declare t timestamptz; n int;
begin
  t := clock_timestamp();
  execute 'select count(*) from public.bitacora_legible(' || p_args || ')' into n;
  return format('%s · %s renglones · %s ms', rpad(p_que, 34), n, round(extract(epoch from clock_timestamp() - t) * 1000));
end $$;
create temp table casos (o int, que text, args text);
insert into casos values
  (1, 'sin filtros', ''), (2, 'página a la mitad', 'p_antes_de => 100000'), (3, 'empresa grande', format('p_org => %L', prueba.id('A'))),
  (4, 'empresa sin renglones nuevos', format('p_org => %L', prueba.id('Z'))), (5, 'persona con pocos', format('p_persona => %L', prueba.id('lectura'))),
  (6, 'tablas', 'p_tablas => array[''hallazgos'',''acciones'']'), (7, 'tabla rara', 'p_tablas => array[''usuarios'']'),
  (8, 'fechas de hace dos años', format('p_desde => %L, p_hasta => %L', now()::date - 725, now()::date - 720)),
  (9, 'fechas y empresa', format('p_desde => %L, p_hasta => %L, p_org => %L', now()::date - 725, now()::date - 720, prueba.id('B')));
grant all on casos to authenticated;
\o /dev/null
select prueba.como('socio');
\o
\echo '── con el índice'
select prueba.plan(que, args) from casos order by o;
select prueba.salir();
savepoint s;
drop index public.audit_logs_creado_en_idx;
select prueba.como('socio');
\echo '── sin el índice'
select prueba.plan(que, args) from casos order by o;
select prueba.salir();
rollback to s;
rollback;
