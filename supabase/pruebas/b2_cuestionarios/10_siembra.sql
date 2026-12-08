-- Siembra para la prueba de punta a punta de B2 [TW-CESARROEL · B2].
-- SÓLO en el Supabase LOCAL (`npx supabase start`). Corre como postgres.
-- Una aplicación abierta de cada guía con 2 tokens/códigos, y una cerrada.
-- Los tokens van en claro aquí porque son de prueba; en la base sólo su hash.
insert into public.organizaciones (id, razon_social, estado) values
  ('00000000-0000-0000-0000-0000000000b1', 'César Roel Abogados (prueba local)', 'activo')
on conflict (id) do nothing;

insert into public.cuest_aplicaciones (id, org_id, definicion_id, estado, total_convocado, catalogos) values
  ('00000000-0000-0000-0000-0000000b2001', '00000000-0000-0000-0000-0000000000b1', 'nom035-gr1@1', 'abierta', 2,
   '{"grupos":[{"valor":"litigio","etiqueta":"Litigio, Amparos y Asistentes"},{"valor":"corresponsalia","etiqueta":"Corresponsalía"}]}'),
  ('00000000-0000-0000-0000-0000000b2003', '00000000-0000-0000-0000-0000000000b1', 'nom035-gr3@1', 'abierta', 2,
   '{"grupos":[{"valor":"litigio","etiqueta":"Litigio, Amparos y Asistentes"}],"tipos_puesto":[{"valor":"operativo","etiqueta":"Operativo / apoyo"}],"antiguedad":[{"valor":"mas_3","etiqueta":"Más de 3 años"}]}'),
  ('00000000-0000-0000-0000-0000000b2009', '00000000-0000-0000-0000-0000000000b1', 'nom035-gr3@1', 'cerrada', 1,
   '{"grupos":[{"valor":"litigio","etiqueta":"Litigio, Amparos y Asistentes"}],"tipos_puesto":[{"valor":"operativo","etiqueta":"Operativo / apoyo"}],"antiguedad":[{"valor":"mas_3","etiqueta":"Más de 3 años"}]}');

insert into public.cuest_participantes (aplicacion_id, nombre, puesto, grupo, token_hash) values
  ('00000000-0000-0000-0000-0000000b2001', 'Ana Prueba',  'Abogada', 'litigio', public.cuest_hash_credencial('gr1-ana-prueba-0001')),
  ('00000000-0000-0000-0000-0000000b2001', 'Beto Prueba', 'Pasante', 'litigio', public.cuest_hash_credencial('gr1-beto-prueba-0002'));

insert into public.cuest_codigos (aplicacion_id, codigo_hash) values
  ('00000000-0000-0000-0000-0000000b2003', public.cuest_hash_credencial('GR3-PRUEBA-0001')),
  ('00000000-0000-0000-0000-0000000b2003', public.cuest_hash_credencial('GR3-PRUEBA-0002')),
  ('00000000-0000-0000-0000-0000000b2009', public.cuest_hash_credencial('GR3-CERRADA-0001'));
