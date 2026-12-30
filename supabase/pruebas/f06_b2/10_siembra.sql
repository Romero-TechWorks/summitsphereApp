-- La configuración de la firma ANTES del candado, y qué podía cambiarle cada quien [F06·B2 · T46].
-- Corre como postgres, sobre las siembras de f06_b1.
\set ON_ERROR_STOP 1

update public.config_firma set
  razon_social = 'Summit de prueba', rfc = 'SUM010101AAA', direccion = 'Calle 1', telefono = '222', correo = 'firma@prueba.local',
  logotipo_url = 'data:image/png;base64,AAAA', modulos_activos = '{}', plazos_default = '{"unidad":"habiles","nc_menor":15}',
  plantillas = '{"tareas":{"iso":{"diagnostico":[{"titulo":"REAL"}]}},"verificacion":{"iso_9001":{"general":[{"pregunta":"REAL"}]}},
                 "dev":{"tareas":{"iso":{"diagnostico":[{"titulo":"DEV"}]}},"verificacion":{}}}'
 where id = 1;

-- Otro valor para esa columna, según su tipo: así una columna nueva se prueba sin tocar esto.
create function prueba.otro(p_col text) returns text language sql stable as $$
  select case when a.atttypid = 'uuid'::regtype then quote_literal(prueba.id('auditor')) || '::uuid'
              when a.atttypid = 'jsonb'::regtype then '''{"x":1}''::jsonb'
              when y.typcategory = 'A' then '''{x}'''
              when y.typcategory = 'N' then '2'
              when y.typcategory = 'B' then format('not coalesce(%I, false)', p_col)
              when y.typcategory = 'D' then '''2001-01-01'''
              else '''x''' end
    from pg_attribute a join pg_type y on y.oid = a.atttypid
   where a.attrelid = 'public.config_firma'::regclass and a.attname = p_col $$;
create function prueba.columnas_firma() returns setof text language sql stable as $$
  select attname::text from pg_attribute where attrelid = 'public.config_firma'::regclass and attnum > 0 and not attisdropped and attgenerated = '' order by attnum $$;

-- Hace ese cambio como esa persona y lo deshace. Devuelve las columnas que quedaron distintas
-- (sin `actualizado_en`), `igual`, `0 filas`, o el error.
create function prueba.firma(p_quien text, p_set text) returns text language plpgsql as $$
declare
  v text;
  q text := format('with x as (update public.config_firma c set %s where c.id = 1 returning to_jsonb(c) j)
    select coalesce((select string_agg(k, '','' order by k) from x, jsonb_object_keys(j) k
                      where k <> ''actualizado_en'' and j -> k is distinct from (select to_jsonb(y) -> k from public.config_firma y)),
                    case when exists (select 1 from x) then ''igual'' else ''0 filas'' end)', p_set);
begin
  begin
    if p_quien = 'consola' then
      begin execute q into v; exception when others then v := sqlstate || ' ' || sqlerrm; end;
    elsif p_quien = 'service_role' then v := prueba.servicio(q);
    else v := prueba.ve(p_quien, 'aal2', q); end if;
    raise exception 'se deshace' using errcode = 'ZZ002';
  exception when sqlstate 'ZZ002' then null; end;
  return v;
end $$;

create table prueba.quienes as
  select clave, es_dev from prueba.personas union all values ('service_role', false), ('consola', false);
create table prueba.firma_antes as
  select q.clave, q.es_dev, c as col, prueba.firma(q.clave, format('%I = %s', c, prueba.otro(c))) as sale
    from prueba.quienes q, prueba.columnas_firma() c;
create table prueba.firma_fila as select to_jsonb(c) - 'actualizado_en' as fila from public.config_firma c;
