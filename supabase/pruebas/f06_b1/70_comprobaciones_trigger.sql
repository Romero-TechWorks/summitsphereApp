-- Comprobaciones de 20261227150000_sin_permiso_trigger.sql [F06·B1 · T36]. Corre como
-- postgres DESPUÉS de la migración, con las ayudas de los archivos 15 a 60. Que el
-- personal y los clientes vean y editen lo mismo se compara en correr.sh.
\set ON_ERROR_STOP 1
\set QUIET 1
\pset tuples_only on
\pset format unaligned
set client_min_messages = warning;

\echo '── T36 · 1 · Nadie de la app pone un trigger'
select prueba.igual('ningún rol de la app conserva TRIGGER en ninguna tabla de public',
  (select string_agg(r || ':' || c.relname, ',') from pg_class c, unnest(array['anon','authenticated','service_role']) r
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p','v','m','f') and has_table_privilege(r, c.oid, 'TRIGGER')), null);

-- El ataque del auditor de T35: una función propia que devuelve nulo, colgada ANTES del alta.
create function prueba.calla() returns trigger language plpgsql as $$ begin return null; end $$;
grant execute on function prueba.calla() to public;
create function prueba.cuelga_como(p_rol text, p_tabla text) returns text language plpgsql as $$
begin
  perform set_config('role', p_rol, true);
  execute format('create trigger aa_calla before insert on public.%I for each row execute function prueba.calla()', p_tabla);
  raise exception 'SE COLGÓ' using errcode = 'ZZ001';
exception when others then
  perform set_config('role', 'none', true);
  return sqlstate || ' ' || sqlerrm;
end $$;
select prueba.igual('crear un trigger en audit_logs · ' || r, prueba.cuelga_como(r, 'audit_logs'), '42501 permission denied for table audit_logs')
  from unnest(array['anon','authenticated','service_role']) r;
select prueba.igual('…y en cualquier otra tabla · ' || r,
  (select string_agg(distinct left(prueba.cuelga_como(r, c.relname), 5), ',') from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'), '42501')
  from unnest(array['anon','authenticated','service_role']) r;
-- Control: quien sí puede es el dueño. Sin esto, «42501» podría venir de la función.
begin;
select prueba.igual('control: el dueño sí lo cuelga', prueba.cuelga_como('postgres', 'audit_logs'), 'ZZ001 SE COLGÓ');
rollback;

begin;
create table public.t36_nueva (id uuid primary key);
select prueba.igual('una tabla creada después nace sin TRIGGER ni TRUNCATE, y con lo demás',
  (select string_agg(r || ':' || has_table_privilege(r, 'public.t36_nueva', 'TRIGGER, TRUNCATE') || ':'
                       || (has_table_privilege(r, 'public.t36_nueva', 'SELECT') and has_table_privilege(r, 'public.t36_nueva', 'INSERT')
                           and has_table_privilege(r, 'public.t36_nueva', 'UPDATE') and has_table_privilege(r, 'public.t36_nueva', 'DELETE')), ',')
     from unnest(array['anon','authenticated','service_role']) r), 'anon:false:true,authenticated:false:true,service_role:false:true');
select prueba.igual('…y nadie le cuelga uno · ' || r, prueba.cuelga_como(r, 't36_nueva'), '42501 permission denied for table t36_nueva')
  from unnest(array['anon','authenticated','service_role']) r;
rollback;

\echo '── T36 · 2 · Los triggers que ya existen siguen disparando'
select prueba.ultimo() as marca \gset
select prueba.ve('consultor', 'aal2', format('insert into riesgos (id, org_id, descripcion) values (%L, %L, ''T36'') returning descripcion', prueba.id('t36'), prueba.id('A'))) as x \gset
select prueba.ve('consultor', 'aal2', format('update riesgos set descripcion = ''T36 b'' where id = %L returning descripcion', prueba.id('t36'))) as x \gset
select prueba.ve('consultor', 'aal2', format('delete from riesgos where id = %L returning descripcion', prueba.id('t36'))) as x \gset
select prueba.igual('bitácora: alta, cambio y baja con sesión', prueba.renglones('riesgos', :marca),
  'INSERT consultor A - despues, UPDATE consultor A antes despues, DELETE consultor A antes -');
select prueba.ultimo() as marca \gset
select prueba.servicio(format('insert into riesgos (id, org_id, descripcion) values (%L, %L, ''T36'') returning descripcion', prueba.id('t36'), prueba.id('A'))) as x \gset
select prueba.igual('bitácora: alta con service_role', prueba.renglones('riesgos', :marca), 'INSERT A - despues');
delete from riesgos where id = prueba.id('t36');
select prueba.rechaza('candado: un enlace a otra empresa', 'consultor', 'aal2',
  format('insert into contactos (org_id, nombre, sitio_id) values (%L, ''x'', %L) returning ''x''', prueba.id('A'), prueba.id('B:sitio')), 'no pertenece');
select prueba.igual('ningún trigger de public quedó apagado',
  (select string_agg(tgrelid::regclass || '.' || tgname, ',') from pg_trigger t join pg_class c on c.oid = t.tgrelid
    where c.relnamespace = 'public'::regnamespace and not tgisinternal and tgenabled <> 'O'), null);
