-- Datos sembrados ANTES de 20261227120000_permisos_del_cliente.sql [F06·B1 · T33].
-- Corre como postgres, sin JWT. Tres empresas (A, B y una de pruebas) con al menos
-- una fila en CADA tabla de dominio: un «cero filas» sobre una tabla vacía no
-- demuestra nada, y 20_comprobaciones.sql falla si alguna queda sin sembrar.
\set ON_ERROR_STOP 1

create schema prueba;

-- Identificadores estables y legibles: prueba.id('A:hallazgo:emitido').
create function prueba.id(p text) returns uuid language sql immutable as $$ select md5(p)::uuid $$;

-- ─── Personas ──────────────────────────────────────────────────────────────
create table prueba.personas (clave text primary key, rol text, activo boolean, es_dev boolean);
insert into prueba.personas values
  ('socio',            'socio',          true,  false),
  ('consultor',        'consultor',      true,  false),
  ('auditor',          'auditor',        true,  false),
  ('lectura',          'consultor',      true,  false),
  ('administracion',   'administracion', true,  false),
  ('sin_asignar',      'consultor',      true,  false),
  ('socio_dev',        'socio',          true,  true),
  ('consultor_dev',    'consultor',      true,  true),
  ('consultor_baja',   'consultor',      false, false),
  ('socio_baja',       'socio',          false, false),
  ('cli_admin',        'cliente',        true,  false),
  ('cli_responsable',  'cliente',        true,  false),
  ('cli_colaborador',  'cliente',        true,  false),
  ('cli_dueno',        'cliente',        true,  false),
  ('cli_auditor_int',  'cliente',        true,  false),
  ('cli_auditor_ext',  'cliente',        true,  false),
  ('cli_b',            'cliente',        true,  false),
  ('cli_apoyo',        'cliente',        true,  false),   -- ya asignada con papel `apoyo`, sin rol_cliente
  ('cli_dos',          'cliente',        true,  false),   -- ya asignada a DOS empresas
  ('cli_suelta',       'cliente',        true,  false),
  ('cli_baja',         'cliente',        false, false),
  ('cli_dev',          'cliente',        true,  true),
  ('cli_real_en_demo', 'cliente',        true,  false);   -- cuenta real asignada a la empresa de pruebas

insert into auth.users (id, email, aud, role, raw_user_meta_data)
select prueba.id(clave), clave || '@prueba.local', 'authenticated', 'authenticated', jsonb_build_object('nombre', clave)
  from prueba.personas;
update public.usuarios u set rol = p.rol, activo = p.activo, es_dev = p.es_dev
  from prueba.personas p where u.id = prueba.id(p.clave);

insert into public.push_suscripciones (usuario_id, endpoint, p256dh, auth)
select prueba.id(clave), 'https://push.prueba.local/' || clave, 'x', 'x' from prueba.personas;
insert into public.preferencias_tablero (usuario_id) select prueba.id(clave) from prueba.personas;

-- ─── Una empresa completa ──────────────────────────────────────────────────
create function prueba.sembrar_empresa(e text, p_demo boolean) returns void language plpgsql as $$
declare
  o     uuid := prueba.id(e);
  autor uuid := prueba.id(case when p_demo then 'socio_dev' else 'socio' end);
  -- Los catálogos son uno por partición: A y B comparten el real.
  k     text := case when p_demo then 'demo' else 'real' end;
begin
  insert into organizaciones (id, razon_social, estado, notas) values (o, 'Empresa ' || e, 'activo', 'INTERNO');
  update organizaciones set es_demo = p_demo where id = o;

  if not exists (select 1 from normas where id = prueba.id(k || ':norma')) then
    insert into normas (id, clave, nombre) values (prueba.id(k || ':norma'), 'PRUEBA-' || k, 'ISO de prueba ' || k);
    insert into norma_clausulas (id, norma_id, numero, titulo, auditable)
    select prueba.id(k || ':clausula:' || n), prueba.id(k || ':norma'), n::text, 'Cláusula ' || n, n <> 5
      from generate_series(1, 5) n;                                    -- la 5 no es auditable
    insert into noms (id, clave, nombre) values (prueba.id(k || ':nom'), 'PRUEBA-1-' || k, 'NOM uno ' || k),
                                                (prueba.id(k || ':nom2'), 'PRUEBA-2-' || k, 'NOM dos ' || k);
    insert into nom_requisitos (id, nom_id, elemento, descripcion)
    values (prueba.id(k || ':nomreq'), prueba.id(k || ':nom'), '1', 'Requisito ' || k);
    insert into obligacion_tipos (id, clave, nombre) values (prueba.id(k || ':tipo'), 'prueba-' || k, 'Dictamen');
    insert into cursos (id, nombre) values (prueba.id(k || ':curso'), 'Curso ' || k);
    insert into proveedores_capacitacion (id, nombre) values (prueba.id(k || ':prov'), 'Agente ' || k);
    if p_demo then
      update normas                   set es_demo = true where id = prueba.id(k || ':norma');
      update norma_clausulas          set es_demo = true where norma_id = prueba.id(k || ':norma');
      update noms                     set es_demo = true where id in (prueba.id(k || ':nom'), prueba.id(k || ':nom2'));
      update nom_requisitos           set es_demo = true where nom_id = prueba.id(k || ':nom');
      update obligacion_tipos         set es_demo = true where id = prueba.id(k || ':tipo');
      update cursos                   set es_demo = true where id = prueba.id(k || ':curso');
      update proveedores_capacitacion set es_demo = true where id = prueba.id(k || ':prov');
    end if;
  end if;

  insert into sitios (id, org_id, nombre) values (prueba.id(e || ':sitio'), o, 'Planta ' || e);
  insert into sitio_areas (id, org_id, sitio_id, nombre) values (prueba.id(e || ':area'), o, prueba.id(e || ':sitio'), 'Área');
  insert into contactos (id, org_id, nombre, notas) values
    (prueba.id(e || ':contacto'), o, 'Contacto ' || e, 'INTERNO'), (prueba.id(e || ':contacto2'), o, 'Otro ' || e, null);
  insert into procesos (id, org_id, nombre) values (prueba.id(e || ':proceso'), o, 'Proceso');

  insert into proyectos (id, org_id, nombre, estado, monto) values
    (prueba.id(e || ':proyecto'),  o, 'Implementación', 'activo',    999999),
    (prueba.id(e || ':propuesta'), o, 'Sin firmar',     'propuesta', 888888);
  insert into proyecto_normas (proyecto_id, norma_id, org_id) values
    (prueba.id(e || ':proyecto'),  prueba.id(k || ':norma'), o),
    (prueba.id(e || ':propuesta'), prueba.id(k || ':norma'), o);
  insert into proyecto_sitios (proyecto_id, sitio_id, org_id) values (prueba.id(e || ':proyecto'), prueba.id(e || ':sitio'), o);
  insert into bitacora_proyecto (org_id, proyecto_id, fecha, titulo, creado_por) values (o, prueba.id(e || ':proyecto'), '2026-01-10', 'INTERNO', autor);
  insert into tareas_etapa (org_id, proyecto_id, etapa, titulo) values (o, prueba.id(e || ':proyecto'), 'diagnostico', 'INTERNO');
  -- 2 evaluadas de 4 auditables.
  insert into requisitos (org_id, proyecto_id, clausula_id, estado) values
    (o, prueba.id(e || ':proyecto'), prueba.id(k || ':clausula:1'), 'evidenciado'),
    (o, prueba.id(e || ':proyecto'), prueba.id(k || ':clausula:2'), 'documentado');

  -- Documentos: vigente · sólo borrador · obsoleto · con versión nueva en revisión.
  insert into documentos (id, org_id, codigo, titulo) values
    (prueba.id(e || ':doc:vigente'),  o, 'D-1', 'Vigente ' || e),
    (prueba.id(e || ':doc:borrador'), o, 'D-2', 'Borrador ' || e),
    (prueba.id(e || ':doc:obsoleto'), o, 'D-3', 'Obsoleto ' || e);
  insert into documento_versiones (id, org_id, documento_id, version, estado, markdown, archivo_ruta) values
    (prueba.id(e || ':ver:1'), o, prueba.id(e || ':doc:vigente'),  '1', 'aprobado', 'INTERNO', o || '/x/1.pdf'),
    (prueba.id(e || ':ver:2'), o, prueba.id(e || ':doc:vigente'),  '2', 'borrador', 'INTERNO', o || '/x/2.pdf'),
    (prueba.id(e || ':ver:3'), o, prueba.id(e || ':doc:borrador'), '1', 'borrador', 'INTERNO', o || '/x/3.pdf'),
    (prueba.id(e || ':ver:4'), o, prueba.id(e || ':doc:obsoleto'), '1', 'aprobado', 'INTERNO', o || '/x/4.pdf');
  update documentos set estado = 'obsoleto' where id = prueba.id(e || ':doc:obsoleto');
  insert into documento_clausulas (documento_id, clausula_id, org_id) values (prueba.id(e || ':doc:vigente'), prueba.id(k || ':clausula:1'), o);

  insert into riesgos (id, org_id, descripcion) values (prueba.id(e || ':riesgo'), o, 'INTERNO');
  insert into indicadores (id, org_id, nombre) values (prueba.id(e || ':indicador'), o, 'Indicador');
  insert into mediciones (org_id, indicador_id, periodo, valor) values (o, prueba.id(e || ':indicador'), '2026-01-01', 1);

  -- Auditorías: con informe emitido · sin emitir · cancelada · sin fecha.
  insert into programa_auditorias (id, org_id, anio, nombre) values (prueba.id(e || ':programa'), o, 2026, 'Programa');
  insert into programa_procesos (org_id, programa_id, proceso_id, valor) values (o, prueba.id(e || ':programa'), prueba.id(e || ':proceso'), 1);
  insert into auditorias (id, org_id, titulo, estado, fecha_inicio, fecha_fin, informe_emitido_en, conclusiones) values
    (prueba.id(e || ':aud:emitida'),   o, 'Emitida ' || e,    'cerrada',   '2026-03-01', '2026-03-02', now(), 'INTERNO'),
    (prueba.id(e || ':aud:sin'),       o, 'Sin emitir ' || e, 'en_curso',  '2026-06-01', '2026-06-02', null,  'INTERNO'),
    (prueba.id(e || ':aud:cancelada'), o, 'Cancelada ' || e,  'cancelada', '2026-07-01', null,         null,  null),
    (prueba.id(e || ':aud:sinfecha'),  o, 'Sin fecha ' || e,  'planeada',  null,         null,         null,  null);
  insert into auditoria_normas   (auditoria_id, norma_id, org_id)   values (prueba.id(e || ':aud:sin'), prueba.id(k || ':norma'), o);
  insert into auditoria_sitios   (auditoria_id, sitio_id, org_id)   values (prueba.id(e || ':aud:sin'), prueba.id(e || ':sitio'), o);
  insert into auditoria_procesos (auditoria_id, proceso_id, org_id) values (prueba.id(e || ':aud:sin'), prueba.id(e || ':proceso'), o);
  insert into auditoria_equipo   (auditoria_id, usuario_id, org_id) values (prueba.id(e || ':aud:sin'), autor, o);
  insert into auditoria_agenda   (org_id, auditoria_id, fecha, tema) values (o, prueba.id(e || ':aud:sin'), '2026-06-01', 'INTERNO');
  insert into auditoria_items    (org_id, auditoria_id, pregunta)    values (o, prueba.id(e || ':aud:sin'), 'INTERNO');

  insert into cambios_sgc (id, org_id, nombre) values
    (prueba.id(e || ':cambio'), o, 'Cambio'), (prueba.id(e || ':cambio2'), o, 'Cambio por acción oculta');
  insert into cambios_sgc_documentos (org_id, cambio_id, documento_id) values (o, prueba.id(e || ':cambio'), prueba.id(e || ':doc:vigente'));
  insert into planes_mejora (id, org_id, anio) values (prueba.id(e || ':plan'), o, 2026);

  insert into hallazgos (id, org_id, auditoria_id, clausula_id, consecutivo, folio, tipo, descripcion, evidencia_objetiva,
                         estado, motivo_anulacion, fuente_nc, requiere_cambio_sgc, requiere_cambio_sgc_desc, cambio_sgc_id) values
    (prueba.id(e || ':h:emitido'), o, prueba.id(e || ':aud:emitida'), prueba.id(k || ':clausula:1'), 1, 'x', 'nc_menor', 'H emitido ' || e, 'INTERNO', 'abierto', null, 'auditoria_interna', false, null, null),
    (prueba.id(e || ':h:cerrado'), o, prueba.id(e || ':aud:emitida'), prueba.id(k || ':clausula:1'), 2, 'x', 'nc_mayor', 'H cerrado ' || e, 'INTERNO', 'cerrado', null, 'auditoria_interna', false, null, null),
    (prueba.id(e || ':h:anulado'), o, prueba.id(e || ':aud:emitida'), prueba.id(k || ':clausula:1'), 3, 'x', 'nc_menor', 'H anulado ' || e, 'INTERNO', 'anulado', 'error', 'auditoria_interna', false, null, null),
    (prueba.id(e || ':h:oculto'),  o, prueba.id(e || ':aud:sin'),     prueba.id(k || ':clausula:1'), 1, 'x', 'nc_mayor', 'H sin informe ' || e, 'INTERNO', 'abierto', null, 'auditoria_interna', true, 'cambiar', prueba.id(e || ':cambio')),
    (prueba.id(e || ':h:suelto'),  o, null,                           prueba.id(k || ':clausula:1'), 1, 'x', 'observacion', 'H suelto ' || e, 'INTERNO', 'verificado', null, 'seguimiento_interno', false, null, null);
  update hallazgos set descripcion = descripcion || '.', motivo_cambio = 'ajuste' where id = prueba.id(e || ':h:oculto');
  insert into hallazgos_historial (org_id, hallazgo_id, campo) values (o, prueba.id(e || ':h:oculto'), 'descripcion');

  insert into quejas (org_id, consecutivo, folio, descripcion) values (o, 1, 'x', 'INTERNO');

  insert into obligaciones (id, org_id, nom_id, obligacion, aplica, justificacion, estado_cumplimiento) values
    (prueba.id(e || ':obl:1'), o, prueba.id(k || ':nom'),  'Cumple',      true,  'sí', 'cumple'),
    (prueba.id(e || ':obl:2'), o, prueba.id(k || ':nom'),  'Falta',       true,  'sí', 'sin_evaluar'),
    (prueba.id(e || ':obl:3'), o, prueba.id(k || ':nom'),  'Sin decidir', null,  null, 'sin_evaluar'),
    (prueba.id(e || ':obl:4'), o, prueba.id(k || ':nom2'), 'No aplica',   false, 'no', 'sin_evaluar');
  insert into vencimientos (id, org_id, sitio_id, nombre, vence_en, notas) values
    (prueba.id(e || ':ven:1'), o, prueba.id(e || ':sitio'), 'Vencido ' || e, '2026-01-01', 'INTERNO'),
    (prueba.id(e || ':ven:2'), o, null,                     'Lejano ' || e,  '2099-01-01', 'INTERNO');

  insert into dnc (id, org_id, anio, mes, curso_id) values (prueba.id(e || ':dnc'), o, 2026, 1, prueba.id(k || ':curso'));
  insert into sesiones (id, org_id, curso_id, fecha_inicio, fecha_fin, estado) values
    (prueba.id(e || ':ses:1'), o, prueba.id(k || ':curso'), '2026-02-01', '2026-02-02', 'impartida'),
    (prueba.id(e || ':ses:2'), o, prueba.id(k || ':curso'), '2026-12-01', '2026-12-02', 'programada');
  insert into asistentes (org_id, sesion_id, nombre, curp, asistio, calificacion, folio_dc3) values
    (o, prueba.id(e || ':ses:1'), 'INTERNO 1', 'AAAA000101HDFBBB09', true,  90,   null),
    (o, prueba.id(e || ':ses:1'), 'INTERNO 2', null,                 true,  null, null),
    (o, prueba.id(e || ':ses:1'), 'INTERNO 3', null,                 true,  60,   null),
    (o, prueba.id(e || ':ses:1'), 'INTERNO 4', null,                 false, null, null),
    (o, prueba.id(e || ':ses:1'), 'INTERNO 5', null,                 true,  95,   'F-1'),
    (o, prueba.id(e || ':ses:2'), 'INTERNO 6', null,                 true,  null, null);

  insert into cuest_aplicaciones (id, org_id, definicion_id, catalogos) values
    (prueba.id(e || ':gr1'), o, 'nom035-gr1@1', '{"grupos":[{"valor":"Planta","etiqueta":"Planta"}]}'),
    (prueba.id(e || ':gr3'), o, 'nom035-gr3@1', '{"grupos":[{"valor":"Planta","etiqueta":"Planta"}],"tipos_puesto":[{"valor":"Operativo","etiqueta":"Operativo"}],"antiguedad":[{"valor":"1","etiqueta":"1"}]}');
  insert into cuest_participantes (id, aplicacion_id, org_id, nombre, token_hash) values
    (prueba.id(e || ':part'), prueba.id(e || ':gr1'), o, 'INTERNO', encode(sha256(e::bytea), 'hex'));
  insert into cuest_codigos (aplicacion_id, org_id, codigo_hash) values (prueba.id(e || ':gr3'), o, encode(sha256((e || 'c')::bytea), 'hex'));
  insert into cuest_respuestas (aplicacion_id, org_id, identidad, definicion_id, folio, datos_generales, respuestas, calificacion, fecha,
                                participante_id, consentimiento_texto, consentimiento_version, consentimiento_fecha) values
    (prueba.id(e || ':gr1'), o, 'nominativo', 'nom035-gr1@1', upper(left(md5(e || '1'), 12)), '{}', '{}', '{}', '2026-01-01', prueba.id(e || ':part'), 'sí', '1', '2026-01-01'),
    (prueba.id(e || ':gr3'), o, 'anonimo',    'nom035-gr3@1', upper(left(md5(e || '3'), 12)), '{}', '{}', '{}', '2026-01-01', null, null, null, null);

  insert into storage.objects (bucket_id, name) values
    ('documentos', o || '/doc/1.pdf'), ('evidencias', o || '/2026/foto.jpg');
end $$;

select prueba.sembrar_empresa('A', false);
select prueba.sembrar_empresa('B', false);
select prueba.sembrar_empresa('D', true);

-- ─── Quién está asignado a qué ─────────────────────────────────────────────
insert into public.usuarios_organizaciones (usuario_id, org_id, papel)
select prueba.id(p), prueba.id(e), papel from (values
  ('consultor', 'A', 'lider'),      ('consultor', 'B', 'apoyo'),
  ('auditor', 'A', 'auditor'),      ('lectura', 'A', 'lectura'),
  ('administracion', 'B', 'apoyo'), ('consultor_dev', 'D', 'lider'),
  ('consultor_baja', 'A', 'lider'),
  ('cli_apoyo', 'A', 'apoyo'),      ('cli_dos', 'A', 'lider'), ('cli_dos', 'B', 'apoyo'),
  ('cli_baja', 'A', 'apoyo')) v(p, e, papel);

-- Un lector de la Guía I de la firma, y un cliente al que alguien metió en esa lista.
insert into public.cuest_lectores_gr1 (org_id, usuario_id) values
  (prueba.id('A'), prueba.id('consultor')), (prueba.id('A'), prueba.id('cli_apoyo')), (prueba.id('A'), prueba.id('consultor_baja')),
  (prueba.id('B'), prueba.id('socio')), (prueba.id('D'), prueba.id('socio_dev'));

insert into public.notificaciones (usuario_id, org_id, categoria, titulo, clave_evento)
select prueba.id(clave), prueba.id('A'), 'accion_por_vencer', 'Aviso viejo', 'viejo:' || clave from prueba.personas;

-- ─── Acciones: quién responde y de dónde cuelgan ───────────────────────────
insert into public.acciones (id, org_id, hallazgo_id, plan_mejora_id, cambio_sgc_id, consecutivo, folio, descripcion,
                             responsable_id, responsable_contacto_id, fecha_compromiso)
select prueba.id(e || ':acc:' || n), prueba.id(e), prueba.id(e || ':h:' || h), prueba.id(e || ':' || pl), prueba.id(e || ':' || ca),
       ord, 'x', n || ' ' || e,
       case when resp and e = 'A' then prueba.id('cli_colaborador') end,
       case when cont then prueba.id(e || ':contacto') end,
       (now() at time zone 'America/Mexico_City')::date + 3
  from (values ('A'), ('B'), ('D')) x(e),
       (values (1, 'de emitido',        'emitido', null,   null,      true,  false),
               (2, 'de oculto',         'oculto',  null,   null,      true,  false),
               (3, 'de anulado',        'anulado', null,   null,      true,  false),
               (4, 'suelta',            null,      null,   null,      false, true),
               (5, 'ajena',             null,      null,   null,      false, false),
               (6, 'del plan',          null,      'plan', null,      false, false),
               (7, 'del cambio oculto', null,      null,   'cambio',  true,  false),
               (8, 'del cambio 2',      null,      null,   'cambio2', true,  false)) y(ord, n, h, pl, ca, resp, cont);
update public.cambios_sgc set accion_origen_id = prueba.id(e || ':acc:de oculto')
  from (values ('A'), ('B'), ('D')) x(e) where id = prueba.id(e || ':cambio2');

insert into public.adjuntos (org_id, accion_id, ruta, nombre)
select prueba.id(e), prueba.id(e || ':acc:de emitido'), prueba.id(e) || '/2026/foto.jpg', 'INTERNO' from (values ('A'), ('B'), ('D')) x(e);
