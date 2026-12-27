-- Stub mínimo de `auth.mfa_factors` para el Postgres de Supabase SIN GoTrue, que es quien
-- la crea en la base real. Sólo para pruebas locales en Docker. Corre como supabase_admin,
-- y la crea su dueño real: así `postgres` recibe los mismos permisos.
set role supabase_auth_admin;
create type auth.factor_type   as enum ('totp', 'webauthn', 'phone');
create type auth.factor_status as enum ('unverified', 'verified');
create table auth.mfa_factors (
  id            uuid primary key,
  user_id       uuid not null references auth.users(id) on delete cascade,
  friendly_name text,
  factor_type   auth.factor_type not null,
  status        auth.factor_status not null,
  created_at    timestamptz not null,
  updated_at    timestamptz not null,
  secret        text
);
