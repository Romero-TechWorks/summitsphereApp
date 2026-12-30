-- Convierte las cuentas sembradas en cuentas con las que GoTrue deja entrar [F06·B1 · T36].
-- Corre como supabase_admin, sólo en la pila desechable de aislamiento.sh, que define `clave`.
\set ON_ERROR_STOP 1
delete from auth.mfa_factors;
update auth.users
   set encrypted_password = extensions.crypt(:'clave', extensions.gen_salt('bf', 4)), email_confirmed_at = now(),
       instance_id = '00000000-0000-0000-0000-000000000000', raw_app_meta_data = '{"provider":"email","providers":["email"]}',
       confirmation_token = '', recovery_token = '', email_change_token_new = '', email_change = '', email_change_token_current = '',
       reauthentication_token = '', phone_change = '', phone_change_token = '', created_at = now(), updated_at = now()
 -- Las que ya creó GoTrue (f06_b2/ligas_de_antes.mjs) se quedan como están, con sus ligas.
 where not exists (select 1 from auth.identities i where i.user_id = users.id);
insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select id::text, id, jsonb_build_object('sub', id::text, 'email', email), 'email', now(), now(), now() from auth.users
 where not exists (select 1 from auth.identities i where i.user_id = users.id);
