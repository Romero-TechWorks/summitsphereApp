-- El buzón de las pruebas [F06·B2 · T47]: GoTrue entrega aquí cada correo en vez de mandarlo,
-- así se tienen las ligas de verdad. Sólo en la pila desechable de f06_b1/aislamiento.sh.
\set ON_ERROR_STOP 1
create table prueba.correos (n bigint generated always as identity, usuario_id uuid, para text, datos jsonb);
create function prueba.buzon(event jsonb) returns jsonb language plpgsql security definer set search_path = prueba as $$
begin
  insert into correos (usuario_id, para, datos) values ((event -> 'user' ->> 'id')::uuid, event -> 'user' ->> 'email', event -> 'email_data');
  return '{}';
end $$;
revoke all on function prueba.buzon(jsonb) from public;
grant usage on schema prueba to supabase_auth_admin;
grant execute on function prueba.buzon(jsonb) to supabase_auth_admin;
