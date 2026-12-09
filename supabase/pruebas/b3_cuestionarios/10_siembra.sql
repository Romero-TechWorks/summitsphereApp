-- Siembra para la prueba de punta a punta de B3 [TW-CESARROEL · B3].
-- SÓLO en el Supabase LOCAL (`npx supabase start`). Corre como postgres.
-- Las cuentas las crea `punta_a_punta.ts` con la API de administración de
-- GoTrue (local); aquí se les da rol, partición y asignación.
-- Variables de psql: manuel, consultor, inactivo (uuid de cada cuenta).

-- Dos organizaciones de DEMOSTRACIÓN (partición de pruebas, es_demo = true).
insert into public.organizaciones (id, razon_social, estado) values
  ('00000000-0000-0000-0000-0000000000d3', 'Organización de demostración (B3)', 'activo'),
  ('00000000-0000-0000-0000-0000000000d4', 'Otra organización de demostración (B3)', 'activo')
on conflict (id) do nothing;
update public.organizaciones set es_demo = true
 where id in ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000d4');

update public.usuarios set rol = 'socio',     es_dev = true, activo = true,  nombre = 'Manuel (prueba B3)'    where id = :'manuel';
update public.usuarios set rol = 'consultor', es_dev = true, activo = true,  nombre = 'Consultor (prueba B3)' where id = :'consultor';
update public.usuarios set rol = 'consultor', es_dev = true, activo = false, nombre = 'Inactivo (prueba B3)'  where id = :'inactivo';

-- El consultor y el inactivo están asignados SÓLO a la primera.
insert into public.usuarios_organizaciones (usuario_id, org_id, papel) values
  (:'consultor', '00000000-0000-0000-0000-0000000000d3', 'apoyo'),
  (:'inactivo',  '00000000-0000-0000-0000-0000000000d3', 'apoyo');

-- Sólo Manuel lee la Guía I de la primera (D12; tarea CR03 del dueño).
insert into public.cuest_lectores_gr1 (org_id, usuario_id) values
  ('00000000-0000-0000-0000-0000000000d3', :'manuel');
