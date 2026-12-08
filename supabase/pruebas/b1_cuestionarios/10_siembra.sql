-- Datos sembrados ANTES de la migración B1 (el camino real, no una base vacía).
-- Corre como postgres, sin JWT: los triggers de rol y partición lo dejan pasar.
insert into auth.users (id, email, aud, role, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'manuel@prueba.local', 'authenticated', 'authenticated', '{"nombre":"Manuel García"}'),
  ('00000000-0000-0000-0000-0000000000a2', 'amara@prueba.local',  'authenticated', 'authenticated', '{"nombre":"Amara"}'),
  ('00000000-0000-0000-0000-0000000000a3', 'carla@prueba.local',  'authenticated', 'authenticated', '{"nombre":"Consultora asignada"}'),
  ('00000000-0000-0000-0000-0000000000a4', 'otro@prueba.local',   'authenticated', 'authenticated', '{"nombre":"Consultor de otra org"}'),
  ('00000000-0000-0000-0000-0000000000a5', 'dev@prueba.local',    'authenticated', 'authenticated', '{"nombre":"Socio de pruebas"}'),
  ('00000000-0000-0000-0000-0000000000a6', 'cliente@prueba.local','authenticated', 'authenticated', '{"nombre":"Contacto del despacho"}');

update public.usuarios set rol = 'socio'     where id in ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000a2');
update public.usuarios set rol = 'consultor' where id in ('00000000-0000-0000-0000-0000000000a3','00000000-0000-0000-0000-0000000000a4');
update public.usuarios set rol = 'socio', es_dev = true where id = '00000000-0000-0000-0000-0000000000a5';

insert into public.organizaciones (id, razon_social, estado) values
  ('00000000-0000-0000-0000-0000000000b1', 'César Roel Abogados (prueba)', 'activo'),
  ('00000000-0000-0000-0000-0000000000b2', 'Otra organización',            'activo'),
  ('00000000-0000-0000-0000-0000000000b3', 'Cliente de demostración',      'activo');
update public.organizaciones set es_demo = true where id = '00000000-0000-0000-0000-0000000000b3';

insert into public.usuarios_organizaciones (usuario_id, org_id, papel) values
  ('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000b1', 'lider'),
  ('00000000-0000-0000-0000-0000000000a4', '00000000-0000-0000-0000-0000000000b2', 'lider'),
  ('00000000-0000-0000-0000-0000000000a6', '00000000-0000-0000-0000-0000000000b1', 'lectura');

insert into public.proyectos (org_id, nombre, tipo, estado) values
  ('00000000-0000-0000-0000-0000000000b1', 'Cumplimiento NOM-035', 'cumplimiento', 'activo'),
  ('00000000-0000-0000-0000-0000000000b2', 'ISO 9001',             'implementacion', 'activo');
