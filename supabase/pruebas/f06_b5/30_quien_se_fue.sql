-- Quien ya no está en una empresa de plataforma [F06·B2 · T41]. Corre como postgres después de
-- 20_comprobaciones.sql. `correr.sh` lo pasa dos veces: con la función de T24, que lo volvía a enseñar, y con la de
-- 20261231120000_gente_de_la_empresa.sql.
\pset tuples_only on
\pset format unaligned
\if :nueva
  select prueba.igual('quien ya no está en la empresa: lo suyo sigue aparte', prueba.de_cuentas('PROPIO'), 'cli_admin');
  select prueba.igual('sus inicios de sesión, tampoco', prueba.lee('socio', 'p_con_ruido => true,', 'count(*)', format('f ->> ''usuario_id'' = %L', prueba.id('cli_p_resp'))), '0');
  select prueba.igual('cuentas_de_plataforma(): las de P, la que se fue y la que se borró', prueba.ve('socio', 'aal2', 'select count(*) || '' '' || bool_or(c = prueba.id(''cli_p_resp'')) from cuentas_de_plataforma() c'), '4 true');
  -- Si la cuenta pasa a ser de Summit, es trabajo de Summit y se lee.
  begin;
  update usuarios set rol = 'consultor' where id = prueba.id('cli_p_resp');
  select prueba.igual('y si hoy es personal de Summit, se lee', prueba.ve('socio', 'aal2', 'select count(*)::text from cuentas_de_plataforma() c where c = prueba.id(''cli_p_resp'')'), '0');
  rollback;
\else
  delete from usuarios_organizaciones where usuario_id = prueba.id('cli_p_resp');
  select prueba.igual('control: con la función anterior, al irse se volvía a leer', prueba.de_cuentas('PROPIO'), 'cli_admin,cli_p_resp');
\endif
