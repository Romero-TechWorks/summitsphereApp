-- Qué ve y qué edita el personal ACTIVO, tabla por tabla. Se corre antes y después
-- de cada migración: las dos salidas tienen que ser idénticas.
\set ON_ERROR_STOP 1
-- Como informa Storage la subida normal, la única con la que se escribe desde T37.
set storage.operation = 'storage.object.upload';
\pset tuples_only on
\pset format unaligned
select s.quien, s.tabla, s.operacion, s.resultado
  from prueba.personas p, lateral prueba.sondeo_de(p.clave) s
 where p.rol <> 'cliente' and p.activo and s.tabla not in ('soportes_autorizados', 'accesos_cortados')   -- nacen en T34 y T37
 order by 1, 2, 3;
