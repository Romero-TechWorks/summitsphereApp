-- Lo que sólo usa la prueba con servicios reales (aislamiento.sh) [F06·B1 · T36]. Corre
-- como postgres, DESPUÉS de todas las migraciones y sobre las siembras 10, 30 y 50.
\set ON_ERROR_STOP 1

-- `mixto` edita A y sólo LEE B. Es quien delata un `WITH CHECK` roto: a los demás, mudar
-- una fila a otra empresa ya se lo impide no poder leerla.
insert into prueba.personas values
  ('mixto',  'consultor', true, false),
  ('nuevo',  'cliente',   true, false);   -- sin empresa: para las carreras y las altas
insert into auth.users (id, email, aud, role, raw_user_meta_data)
select prueba.id(clave), clave || '@prueba.local', 'authenticated', 'authenticated', jsonb_build_object('nombre', clave)
  from prueba.personas p where not exists (select 1 from auth.users u where u.id = prueba.id(p.clave));
update public.usuarios u set rol = p.rol from prueba.personas p where u.id = prueba.id(p.clave) and u.rol <> p.rol;
insert into public.usuarios_organizaciones (usuario_id, org_id, papel) values
  (prueba.id('mixto'), prueba.id('A'), 'lider'), (prueba.id('mixto'), prueba.id('B'), 'lectura');
insert into public.preferencias_tablero (usuario_id)
select prueba.id(clave) from prueba.personas on conflict do nothing;
insert into public.push_suscripciones (usuario_id, endpoint, p256dh, auth)
select prueba.id(clave), 'https://push.prueba.local/' || clave, 'x', 'x' from prueba.personas on conflict do nothing;
insert into public.notificaciones (usuario_id, org_id, categoria, titulo, clave_evento)
select prueba.id(clave), prueba.id(e), 'accion_por_vencer', 'Aviso de ' || e, 'aislamiento:' || e || ':' || clave
  from prueba.personas, unnest(array['A','B','D','P']) e;
-- Vacías: las únicas que un candado de borrado no salva por tener expediente. `Z` ya
-- existe y es de consultoría; `W`, de plataforma.
insert into public.organizaciones (id, razon_social, estado, tipo_servicio) values (prueba.id('W'), 'Empresa W', 'activo', 'plataforma');
-- Con la aplicación abierta, lo único que frena una credencial ajena es la credencial.
update public.cuest_aplicaciones set estado = 'abierta' where id in (prueba.id('A:gr3'), prueba.id('B:gr3'));
-- Filas sueltas de A, de B y de P, sin nada ligado: son las que se pueden mudar de empresa.
insert into public.sitios (org_id, nombre) select prueba.id(e), 'Suelto' from unnest(array['A','B','P']) e;
insert into public.procesos (org_id, nombre) select prueba.id(e), 'Suelto' from unnest(array['A','B','P']) e;
insert into public.proyectos (id, org_id, nombre, estado) select prueba.id(e || ':suelto'), prueba.id(e), 'Suelto', 'propuesta' from unnest(array['A','B','P']) e;
insert into public.planes_mejora (org_id, anio) select prueba.id(e), 2027 from unnest(array['A','B']) e;
insert into public.programa_auditorias (id, org_id, anio, nombre) select prueba.id(e || ':programa:suelto'), prueba.id(e), 2027 + n, 'Suelto' from (values ('A', 0), ('B', 1), ('P', 1)) v(e, n);
insert into public.sesiones (org_id, curso_id, fecha_inicio, fecha_fin, estado) select prueba.id(e), prueba.id('real:curso'), '2027-12-01', '2027-12-02', 'programada' from unnest(array['A','B','P']) e;
insert into public.documentos (org_id, codigo, titulo) select prueba.id(e), 'S-' || e, 'Suelto' from unnest(array['A','B','P']) e;
insert into public.cambios_sgc (org_id, nombre) select prueba.id(e), 'Suelto' from unnest(array['A','B']) e;
insert into public.indicadores (id, org_id, nombre) select prueba.id(e || ':indicador:suelto'), prueba.id(e), 'Suelto' from unnest(array['A','B','P']) e;
insert into public.cuest_aplicaciones (org_id, definicion_id, catalogos) select org_id, definicion_id, catalogos from public.cuest_aplicaciones where id in (prueba.id('A:gr3'), prueba.id('B:gr3'), prueba.id('P:gr3'));
-- Los avisos sembrados son viejos: el cron sólo reparte los de los últimos cinco minutos.
update public.notificaciones set creado_en = now() - interval '1 day';
-- Alguien del personal a quien el cron sí le avisa.
update public.vencimientos set responsable_id = prueba.id('auditor') where id = prueba.id('A:ven:1');
-- Las filas que la siembra 50 dejó cruzadas a propósito: no sirven para probar mudanzas,
-- porque ya traían lo de la otra empresa.
create table prueba.ya_cruzadas as select id as fila_id from (
  select id from public.contactos union all select id from public.documentos union all select id from public.hallazgos union all select id from public.indicadores
  union all select id from public.riesgos union all select id from public.adjuntos union all select id from public.cambios_sgc) x where id::text like 'ffffffff-%';
insert into public.bitacora_proyecto (org_id, proyecto_id, fecha, titulo, creado_por) values (prueba.id('A'), prueba.id('A:proyecto'), '2026-01-11', 'De mixto', prueba.id('mixto'));
-- Lo mismo en B y en P: quien ahí sólo lee, y edita A, no se las puede llevar.
insert into public.bitacora_proyecto (org_id, proyecto_id, fecha, titulo, creado_por) select prueba.id(e), prueba.id(e || ':proyecto'), '2026-01-11', 'De mixto', prueba.id('mixto') from unnest(array['B','P']) e;
-- Sin nadie que las use: son las que se pueden borrar para ver si la baja deja rastro.
insert into public.noms (clave, nombre) values ('PRUEBA-suelta', 'NOM suelta');
insert into public.cursos (nombre) values ('Curso suelto');
insert into public.normas (clave, nombre) values ('PRUEBA-suelta', 'ISO suelta');
-- El corte de una conversión. `cli_suelta` no es de ninguna de estas empresas: no la frena.
insert into public.accesos_cortados (usuario_id, org_id) select prueba.id('cli_suelta'), prueba.id(e) from unnest(array['A','B','D','P']) e;
-- Un correo cambiado hace una hora: ya no frena nada.
insert into public.correos_cambiados (usuario_id, desde) values (prueba.id('cli_suelta'), now() - interval '1 hour');
