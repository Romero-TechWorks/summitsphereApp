-- SÓLO LECTURA [F06·B1 · T34 y T35]. Filas que apuntan a algo de OTRA empresa: por
-- ejemplo, un documento de una al proceso de otra. Recorre el catálogo: toda clave
-- foránea entre dos tablas con `org_id`. `20261227130000` y `20261227140000` impiden
-- crearlas, pero no revisan las que ya existieran.
-- Lo normal es cero filas.
select x.tabla, x.columna, x.fila_id, x.fila, oa.razon_social as empresa,
       x.apunta_a, ob.razon_social as empresa_apuntada
  from (
    select e.tabla, e.columna, f.fila_id, f.fila, f.org_id, f.apunta_a, f.org_apuntada
      from (
        select c.conrelid::regclass::text as tabla, a.attname::text as columna,
               -- Los caracteres de control (pegados de Word) no caben en XML: van como espacio.
               -- La fila completa en jsonb: no todas las tablas tienen `id` ni nombre.
               query_to_xml(format(
                 'select j ->> ''id'' as fila_id,
                         left(regexp_replace(coalesce(j ->> ''folio'', j ->> ''codigo'', j ->> ''nombre'', j ->> ''titulo'', j ->> ''descripcion'', j ->> ''version''),
                                             ''[\u0001-\u001F\uFFFE\uFFFF]'', '' '', ''g''), 80) as fila,
                         x.org_id, y.id as apunta_a, y.org_id as org_apuntada
                    from (select t.*, to_jsonb(t) as j from %s t) x join %s y on y.id = x.%I
                   where x.org_id <> y.org_id',
                 c.conrelid::regclass, c.confrelid::regclass, a.attname), true, false, '') as filas
          from pg_constraint c
          join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
         where c.contype = 'f' and c.connamespace = 'public'::regnamespace and cardinality(c.conkey) = 1
           and exists (select 1 from pg_attribute o where o.attrelid = c.conrelid  and o.attname = 'org_id' and not o.attisdropped)
           and exists (select 1 from pg_attribute o where o.attrelid = c.confrelid and o.attname = 'org_id' and not o.attisdropped)
      ) e,
      xmltable('/table/row' passing e.filas columns
        fila_id uuid path 'fila_id', fila text path 'fila', org_id uuid path 'org_id',
        apunta_a uuid path 'apunta_a', org_apuntada uuid path 'org_apuntada') f
  ) x
  join public.organizaciones oa on oa.id = x.org_id
  join public.organizaciones ob on ob.id = x.org_apuntada
 order by x.tabla, x.columna, oa.razon_social, x.fila;
