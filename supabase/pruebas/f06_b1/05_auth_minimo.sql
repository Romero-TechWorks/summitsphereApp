-- Stub mínimo de `auth` para el Postgres de Supabase SIN GoTrue, que es quien crea estas
-- tablas y columnas en la base real. Sólo para pruebas locales en Docker. Corre como supabase_admin,
-- y la crea su dueño real: así `postgres` recibe los mismos permisos.
-- A `storage.objects` le falta quién subió cada archivo [T37].
alter table storage.objects add column owner_id text;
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
-- Lo que toca el corte al convertir una empresa [T37].
alter table auth.users
  add column phone text unique, add column phone_confirmed_at timestamptz, add column phone_change text default '', add column phone_change_token text default '',
  add column email_change_token_new text default '', add column email_change_token_current text default '',
  add column email_change_confirm_status smallint default 0, add column reauthentication_token text default '';
create table auth.sessions (id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade, created_at timestamptz, updated_at timestamptz);
create table auth.one_time_tokens (id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade, token_type text not null, token_hash text not null);
create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, provider text not null, provider_id text not null);
