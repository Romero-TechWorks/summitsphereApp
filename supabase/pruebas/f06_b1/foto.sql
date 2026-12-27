-- Qué ve y qué edita el personal ACTIVO, tabla por tabla. Se corre antes y después
-- de cada migración: las dos salidas tienen que ser idénticas.
\set ON_ERROR_STOP 1
\pset tuples_only on
\pset format unaligned
select s.quien, s.tabla, s.operacion, s.resultado
  from prueba.personas p, lateral prueba.sondeo_de(p.clave) s
 where p.rol <> 'cliente' and p.activo and s.tabla <> 'soportes_autorizados'   -- nace en T34
 order by 1, 2, 3;
