-- Gente cortada ANTES de 20261230120000_recuperar_acceso.sql [F06·B2 · T48]: una empresa que ya se
-- convirtió, con su administrador y un responsable. Corre como supabase_admin, en la pila de
-- f06_b1/aislamiento.sh. Llevan identidad para que 85_cuentas_reales.sql no les ponga contraseña.
\set ON_ERROR_STOP 1
insert into public.organizaciones (id, razon_social) values (prueba.id('Antes'), 'Empresa Antes');
insert into auth.users (id, instance_id, email, aud, role, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, encrypted_password,
                        confirmation_token, recovery_token, email_change, email_change_token_new, email_change_token_current, reauthentication_token, phone_change, phone_change_token, created_at, updated_at)
select prueba.id(c), '00000000-0000-0000-0000-000000000000', c || '@prueba.local', 'authenticated', 'authenticated', now(), '{"provider":"email","providers":["email"]}', jsonb_build_object('nombre', c), 'cifrada',
       '', '', '', '', '', '', '', '', now(), now() from unnest(array['rec_antes_admin', 'rec_antes_resp']) c;
insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select id::text, id, jsonb_build_object('sub', id::text, 'email', email), 'email', now(), now(), now() from auth.users where email like 'rec\_antes\_%';
insert into public.usuarios_organizaciones (usuario_id, org_id, rol_cliente) values
  (prueba.id('rec_antes_admin'), prueba.id('Antes'), 'administrador'), (prueba.id('rec_antes_resp'), prueba.id('Antes'), 'responsable');
insert into public.push_suscripciones (usuario_id, endpoint, p256dh, auth) values (prueba.id('rec_antes_admin'), 'https://push.prueba.local/rec_antes_admin', 'x', 'x');
update public.organizaciones set tipo_servicio = 'plataforma' where id = prueba.id('Antes');
