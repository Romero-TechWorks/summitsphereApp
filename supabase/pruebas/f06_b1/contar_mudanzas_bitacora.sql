-- SÓLO LECTURA [F06·B1 · T35]. Renglones de la bitácora de filas que cambiaron de empresa
-- ANTES de `20261227140000`: guardan juntos los datos de la anterior (`antes`) y los de la
-- nueva (`despues`), y los lee quien tenga la nueva. Desde esa migración ya no se escriben
-- así. Si salen `hallazgos` o `proyectos`, su historial (`hallazgos_historial`,
-- `bitacora_proyecto`) también puede llevar valores de la anterior. La última fila es el total; lo normal es que sea la única, en cero.
select coalesce(l.tabla, 'TOTAL') as tabla, count(*) as renglones,
       min(l.creado_en) as el_primero, max(l.creado_en) as el_ultimo
  from public.audit_logs l
 where l.antes ? 'org_id' and l.despues ? 'org_id'
   and l.antes ->> 'org_id' is distinct from l.despues ->> 'org_id'
 group by grouping sets ((l.tabla), ())
 order by grouping(l.tabla), 1;
