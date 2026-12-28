-- Datos sembrados ANTES de 20261227140000_bitacora_completa.sql [F06·B1 · T35]. Corre
-- como postgres, sobre lo que dejó 40_comprobaciones_plataforma.sql: P y Q ya son de
-- plataforma; A y B, de consultoría.
\set ON_ERROR_STOP 1

-- Filas de A y de B a las que apuntar, con id conocido.
insert into public.tareas_etapa (id, org_id, proyecto_id, etapa, titulo)
select prueba.id(e || ':tarea'), prueba.id(e), prueba.id(e || ':proyecto'), 'diagnostico', 'T35' from unnest(array['A','B']) e;
insert into public.auditoria_items (id, org_id, auditoria_id, pregunta)
select prueba.id(e || ':item'), prueba.id(e), prueba.id(e || ':aud:sin'), 'T35' from unnest(array['A','B']) e;
insert into public.asistentes (id, org_id, sesion_id, nombre)
select prueba.id(e || ':asistente'), prueba.id(e), prueba.id(e || ':ses:2'), 'T35' from unnest(array['A','B']) e;

-- Una fila de A ya cruzada con B por CADA enlace de la parte C. El id va al final a
-- propósito: el sondeo copia la primera fila de cada tabla, y éstas ya no entran.
create function prueba.viejo(n int) returns uuid language sql immutable as
  $$ select ('ffffffff-0000-4000-8000-0000000035' || lpad(n::text, 2, '0'))::uuid $$;
insert into public.contactos (id, org_id, nombre, sitio_id) values (prueba.viejo(1), prueba.id('A'), 'Viejo', prueba.id('B:sitio'));
insert into public.documentos (id, org_id, codigo, titulo, proceso_id, proyecto_id, version_vigente_id)
values (prueba.viejo(2), prueba.id('A'), 'VIEJO', 'Viejo', prueba.id('B:proceso'), prueba.id('B:proyecto'), prueba.id('B:ver:2'));
insert into public.hallazgos (id, org_id, auditoria_id, clausula_id, consecutivo, folio, tipo, descripcion, evidencia_objetiva, fuente_nc, nuevo_riesgo, nuevo_riesgo_desc,
                              item_id, nc_origen_id, riesgo_id)
values (prueba.viejo(3), prueba.id('A'), prueba.id('A:aud:sin'), prueba.id('real:clausula:1'), 350, 'x', 'observacion', 'Viejo', 'x', 'auditoria_interna', true, 'x',
        prueba.id('B:item'), prueba.id('B:h:emitido'), prueba.id('B:riesgo'));
insert into public.indicadores (id, org_id, nombre, proceso_id) values (prueba.viejo(4), prueba.id('A'), 'Viejo', prueba.id('B:proceso'));
insert into public.riesgos (id, org_id, descripcion, proceso_id) values (prueba.viejo(5), prueba.id('A'), 'Viejo', prueba.id('B:proceso'));
-- Manda la tarea, de A; los otros ocho padres son de B.
insert into public.adjuntos (id, org_id, ruta, nombre, tarea_etapa_id, accion_id, hallazgo_id, item_id, vencimiento_id, obligacion_id, asistente_id, sesion_id, documento_id)
values (prueba.viejo(6), prueba.id('A'), prueba.id('A') || '/viejo.jpg', 'Viejo', prueba.id('A:tarea'), prueba.id('B:acc:ajena'), prueba.id('B:h:emitido'),
        prueba.id('B:item'), prueba.id('B:ven:1'), prueba.id('B:obl:1'), prueba.id('B:asistente'), prueba.id('B:ses:1'), prueba.id('B:doc:vigente'));

-- Una empresa que hoy el socio sí puede borrar, con filas en cascada.
insert into public.organizaciones (id, razon_social, estado) values (prueba.id('Z'), 'Empresa Z', 'activo');
insert into public.indicadores (id, org_id, nombre) values (prueba.id('Z:indicador'), prueba.id('Z'), 'x');
insert into public.mediciones (org_id, indicador_id, periodo, valor) select prueba.id('Z'), prueba.id('Z:indicador'), d, 1 from unnest(array['2026-01-01','2026-02-01']::date[]) d;

-- Una mudanza de A a B anotada por la función anterior: un solo renglón con las dos empresas.
insert into public.sitios (id, org_id, nombre) values (prueba.viejo(7), prueba.id('A'), 'Mudado antes');
update public.sitios set org_id = prueba.id('B') where id = prueba.viejo(7);

-- La foto compara la bitácora hasta aquí.
update prueba.corte set audit_id = (select max(id) from public.audit_logs);
