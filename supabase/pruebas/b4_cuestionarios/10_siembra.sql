-- Siembra para la prueba de punta a punta de B4 [TW-CESARROEL · B4].
-- SÓLO en el Supabase LOCAL (`npx supabase start`). Corre como postgres.
-- Las cuentas las crea `punta_a_punta.ts` con la API de administración de
-- GoTrue (local); aquí se les da rol, partición y asignación.
-- Variables de psql: manuel, socio2, consultor (uuid de cada cuenta).

-- Una organización de DEMOSTRACIÓN (partición de pruebas, es_demo = true).
insert into public.organizaciones (id, razon_social, estado) values
  ('00000000-0000-0000-0000-0000000000b4', 'Organización de demostración (B4)', 'activo')
on conflict (id) do nothing;
update public.organizaciones set es_demo = true where id = '00000000-0000-0000-0000-0000000000b4';

update public.usuarios set rol = 'socio',     es_dev = true, activo = true, nombre = 'Manuel (prueba B4)'    where id = :'manuel';
update public.usuarios set rol = 'socio',     es_dev = true, activo = true, nombre = 'Otro socio (prueba B4)' where id = :'socio2';
update public.usuarios set rol = 'consultor', es_dev = true, activo = true, nombre = 'Consultor (prueba B4)' where id = :'consultor';

insert into public.usuarios_organizaciones (usuario_id, org_id, papel) values
  (:'consultor', '00000000-0000-0000-0000-0000000000b4', 'apoyo');

-- Sólo Manuel lee la Guía I (D12). El otro socio NO.
insert into public.cuest_lectores_gr1 (org_id, usuario_id) values
  ('00000000-0000-0000-0000-0000000000b4', :'manuel');
